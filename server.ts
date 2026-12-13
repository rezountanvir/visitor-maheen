import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import pino from 'pino';
import QRCode from 'qrcode';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';

type WhatsAppSocket = ReturnType<typeof makeWASocket>;
type ConnectionStatus = 'disconnected' | 'initializing' | 'qr' | 'connected';

interface WhatsAppSessionSnapshot {
  status: ConnectionStatus;
  qrDataUrl: string | null;
  connectedPhone: string | null;
  connectedName: string | null;
  lastError: string | null;
  updatedAt: number;
}

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const authDir = path.resolve(rootDir, '.whatsapp-auth');
const distDir = path.resolve(rootDir, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const MAX_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB safety cap

let activeSocket: WhatsAppSocket | null = null;
let connectPromise: Promise<void> | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let manualDisconnect = false;

const waState: WhatsAppSessionSnapshot = {
  status: 'disconnected',
  qrDataUrl: null,
  connectedPhone: null,
  connectedName: null,
  lastError: null,
  updatedAt: Date.now(),
};

function touchState(patch: Partial<WhatsAppSessionSnapshot>): void {
  Object.assign(waState, patch, { updatedAt: Date.now() });
}

function sanitizePhoneDigits(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (/^01[3-9]\d{8}$/.test(digits)) {
    digits = `88${digits}`;
  }
  return digits.slice(0, 20);
}

function extractPhoneFromJid(jid?: string | null): string | null {
  if (!jid) return null;
  const userPart = jid.split('@')[0] || '';
  const phone = userPart.split(':')[0]?.replace(/[^\d]/g, '') || '';
  return phone || null;
}

function hasSavedCredentials(): boolean {
  try {
    return fs.existsSync(path.join(authDir, 'creds.json'));
  } catch {
    return false;
  }
}

function clearSavedCredentials(): void {
  try {
    if (fs.existsSync(authDir)) {
      fs.rmSync(authDir, { recursive: true, force: true });
    }
  } catch {
    // Ignore cleanup errors
  }
}

function clearReconnectTimer(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function closeActiveSocket(): void {
  if (!activeSocket) return;
  try {
    activeSocket.end(undefined);
  } catch {
    // Ignore close errors
  }
  activeSocket = null;
}

async function startWhatsAppSocket(): Promise<void> {
  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    clearReconnectTimer();
    manualDisconnect = false;
    closeActiveSocket();

    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true });
    }

    touchState({
      status: 'initializing',
      lastError: null,
    });

    const { state, saveCreds } = await useMultiFileAuthState(authDir);

    let waVersion: [number, number, number] | undefined;
    try {
      const latest = await fetchLatestBaileysVersion();
      waVersion = latest.version;
    } catch {
      // Fallback to Baileys default bundled WA Web version if offline check fails
      waVersion = undefined;
    }

    const sock = makeWASocket({
      auth: state,
      version: waVersion,
      logger: pino({ level: 'silent' }),
      browser: Browsers.ubuntu('Maheen Visitor Register'),
      printQRInTerminal: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });

    activeSocket = sock;

    sock.ev.on('creds.update', async () => {
      try {
        await saveCreds();
      } catch {
        // Ignore transient cred save failures
      }
    });

    sock.ev.on('connection.update', async (update) => {
      if (activeSocket !== sock) {
        return;
      }

      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        try {
          const qrDataUrl = await QRCode.toDataURL(qr, {
            width: 320,
            margin: 2,
            color: {
              dark: '#0f172a',
              light: '#ffffff',
            },
          });
          touchState({
            status: 'qr',
            qrDataUrl,
            connectedPhone: null,
            connectedName: null,
            lastError: null,
          });
        } catch (err) {
          touchState({
            lastError: err instanceof Error ? err.message : 'Failed to render QR code.',
          });
        }
      }

      if (connection === 'open') {
        const phone = extractPhoneFromJid(sock.user?.id);
        const name = sock.user?.name?.trim() || null;
        touchState({
          status: 'connected',
          qrDataUrl: null,
          connectedPhone: phone,
          connectedName: name,
          lastError: null,
        });
      }

      if (connection === 'close') {
        activeSocket = null;
        const statusCode = (
          lastDisconnect?.error as { output?: { statusCode?: number } } | undefined
        )?.output?.statusCode;

        if (manualDisconnect) {
          touchState({
            status: 'disconnected',
            qrDataUrl: null,
            connectedPhone: null,
            connectedName: null,
            lastError: null,
          });
          return;
        }

        if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
          clearSavedCredentials();
          touchState({
            status: 'disconnected',
            qrDataUrl: null,
            connectedPhone: null,
            connectedName: null,
            lastError: 'WhatsApp session was logged out. Scan the QR code again to reconnect.',
          });
          return;
        }

        const shouldFastReconnect =
          statusCode === DisconnectReason.restartRequired || statusCode === 515;
        const delayMs = shouldFastReconnect ? 400 : 2500;

        touchState({
          status: 'initializing',
          qrDataUrl: null,
          lastError: shouldFastReconnect
            ? null
            : 'Reconnecting WhatsApp session...',
        });

        clearReconnectTimer();
        reconnectTimer = setTimeout(() => {
          void startWhatsAppSocket().catch((err) => {
            touchState({
              status: 'disconnected',
              qrDataUrl: null,
              lastError: err instanceof Error ? err.message : 'WhatsApp connection failed.',
            });
          });
        }, delayMs);
      }
    });
  })().finally(() => {
    connectPromise = null;
  });

  return connectPromise;
}

async function disconnectWhatsApp(): Promise<void> {
  manualDisconnect = true;
  clearReconnectTimer();
  const sock = activeSocket;
  activeSocket = null;

  if (sock) {
    try {
      await sock.logout();
    } catch {
      try {
        sock.end(undefined);
      } catch {
        // ignore
      }
    }
  }

  clearSavedCredentials();
  touchState({
    status: 'disconnected',
    qrDataUrl: null,
    connectedPhone: null,
    connectedName: null,
    lastError: null,
  });
}

function decodeBase64Image(raw: unknown): { buffer: Buffer; mimetype: 'image/jpeg' | 'image/png' } {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new Error('Image data is required.');
  }

  const trimmed = raw.trim();
  let declaredMime: 'image/jpeg' | 'image/png' | null = null;
  let base64Body = trimmed;

  const dataUrlMatch = /^data:(image\/(?:jpeg|jpg|png));base64,(.+)$/i.exec(trimmed);
  if (dataUrlMatch) {
    declaredMime = dataUrlMatch[1].toLowerCase() === 'image/png' ? 'image/png' : 'image/jpeg';
    base64Body = dataUrlMatch[2];
  } else if (trimmed.startsWith('data:')) {
    throw new Error('Unsupported image format. Only JPEG and PNG are allowed.');
  }

  const buffer = Buffer.from(base64Body, 'base64');
  if (!buffer.length) {
    throw new Error('Image payload is empty or invalid.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image file exceeds maximum allowed size (12 MB).');
  }

  const isJpeg =
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;

  if (!isJpeg && !isPng) {
    throw new Error('Invalid image encoding. Please send a valid JPEG or PNG image.');
  }

  const mimetype: 'image/jpeg' | 'image/png' = isPng
    ? 'image/png'
    : declaredMime === 'image/png'
      ? 'image/png'
      : 'image/jpeg';

  return { buffer, mimetype };
}

async function createApp(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  // Allow cross-origin requests when a static frontend points to a remote Node server
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '16mb' }));

  // Current WhatsApp link status + QR code data URL
  app.get('/api/whatsapp/status', (_req: Request, res: Response) => {
    res.json({
      ...waState,
      hasSavedSession: hasSavedCredentials(),
    });
  });

  // Start or resume WhatsApp Web socket and generate QR code if not already linked
  app.post('/api/whatsapp/connect', async (req: Request, res: Response) => {
    try {
      const forceNewQr = Boolean((req.body as { forceNewQr?: boolean } | undefined)?.forceNewQr);
      if (forceNewQr) {
        await disconnectWhatsApp();
      } else if (waState.status === 'connected' && activeSocket) {
        res.json({ ...waState, hasSavedSession: hasSavedCredentials() });
        return;
      }

      await startWhatsAppSocket();
      res.json({ ...waState, hasSavedSession: hasSavedCredentials() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to start WhatsApp connection.';
      touchState({ status: 'disconnected', lastError: message });
      res.status(500).json({ error: message, ...waState });
    }
  });

  // Logout & clear saved WhatsApp credentials
  app.post('/api/whatsapp/disconnect', async (_req: Request, res: Response) => {
    try {
      await disconnectWhatsApp();
      res.json({ ok: true, ...waState, hasSavedSession: false });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to disconnect WhatsApp session.',
      });
    }
  });

  // Directly send Full HD register image via the linked personal WhatsApp account
  app.post('/api/whatsapp/send-image', async (req: Request, res: Response) => {
    try {
      if (waState.status !== 'connected' || !activeSocket) {
        res.status(409).json({
          error: 'Personal WhatsApp is not connected. Please ask Admin to scan the WhatsApp QR code first.',
          code: 'WHATSAPP_NOT_CONNECTED',
        });
        return;
      }

      const body = req.body as {
        phoneNumber?: unknown;
        imageBase64?: unknown;
        caption?: unknown;
        filename?: unknown;
      };

      const digits = sanitizePhoneDigits(body?.phoneNumber);
      if (!digits || digits.length < 7) {
        res.status(400).json({
          error: 'Invalid recipient WhatsApp number. Please configure a valid phone number.',
        });
        return;
      }

      const { buffer, mimetype } = decodeBase64Image(body?.imageBase64);
      const caption =
        typeof body?.caption === 'string' ? body.caption.trim().slice(0, 1000) : undefined;
      const safeFileName =
        typeof body?.filename === 'string' && body.filename.trim()
          ? body.filename.trim().replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120)
          : 'visitor-register.jpg';

      const candidateJid = `${digits}@s.whatsapp.net`;
      let targetJid = candidateJid;

      try {
        const lookupResults = await activeSocket.onWhatsApp(digits);
        const match = Array.isArray(lookupResults) ? lookupResults[0] : undefined;
        if (match) {
          if (!match.exists) {
            res.status(404).json({
              error: `The number +${digits} is not registered on WhatsApp.`,
            });
            return;
          }
          if (match.jid) {
            targetJid = match.jid;
          }
        }
      } catch {
        // Proceed with candidateJid if onWhatsApp lookup temporarily fails
      }

      const sentMsg = await activeSocket.sendMessage(targetJid, {
        image: buffer,
        mimetype,
        fileName: safeFileName,
        caption: caption || undefined,
      });

      res.json({
        ok: true,
        messageId: sentMsg?.key?.id || null,
        recipient: digits,
        senderPhone: waState.connectedPhone,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to send image on WhatsApp.',
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Visitor Register server listening on http://0.0.0.0:${PORT}`);
    if (hasSavedCredentials()) {
      void startWhatsAppSocket().catch((err) => {
        console.error('Auto-resume WhatsApp session failed:', err);
      });
    }
  });
}

void createApp();
