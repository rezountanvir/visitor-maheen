export type WhatsAppConnectionStatus =
  | 'disconnected'
  | 'initializing'
  | 'qr'
  | 'connected';

export interface WhatsAppServerStatus {
  status: WhatsAppConnectionStatus;
  qrDataUrl: string | null;
  connectedPhone: string | null;
  connectedName: string | null;
  lastError: string | null;
  hasSavedSession?: boolean;
  updatedAt?: number;
}

export interface SendWhatsAppImageRequest {
  phoneNumber: string;
  imageBase64: string;
  caption?: string;
  filename?: string;
}

export interface SendWhatsAppImageResponse {
  ok: boolean;
  messageId: string | null;
  recipient: string;
  senderPhone: string | null;
}

const BACKEND_URL_STORAGE_KEY = 'maheen_whatsapp_backend_url';

export function normalizeBackendBaseUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Server URL must be a valid http:// or https:// URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Server URL must start with http:// or https://.');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

export function getSavedWhatsAppBackendUrl(): string {
  try {
    const raw = localStorage.getItem(BACKEND_URL_STORAGE_KEY) || '';
    if (!raw) return '';
    return normalizeBackendBaseUrl(raw);
  } catch {
    return '';
  }
}

export function setSavedWhatsAppBackendUrl(raw: string): string {
  const normalized = raw.trim() ? normalizeBackendBaseUrl(raw) : '';
  try {
    if (normalized) {
      localStorage.setItem(BACKEND_URL_STORAGE_KEY, normalized);
    } else {
      localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
  return normalized;
}

function buildApiUrl(path: string, customBaseUrl?: string): string {
  const base =
    customBaseUrl !== undefined
      ? customBaseUrl.trim()
        ? normalizeBackendBaseUrl(customBaseUrl)
        : ''
      : getSavedWhatsAppBackendUrl();
  return `${base}${path}`;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'WhatsApp server endpoint not reachable. Start the Node server (npm start / npm run dev) or configure the Server URL.'
    );
  }
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function getWhatsAppStatus(
  customBaseUrl?: string
): Promise<WhatsAppServerStatus> {
  const res = await fetch(buildApiUrl('/api/whatsapp/status', customBaseUrl), {
    method: 'GET',
    cache: 'no-store',
  });
  return parseJsonResponse<WhatsAppServerStatus>(res);
}

export async function connectWhatsApp(
  options?: { forceNewQr?: boolean; customBaseUrl?: string }
): Promise<WhatsAppServerStatus> {
  const res = await fetch(buildApiUrl('/api/whatsapp/connect', options?.customBaseUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ forceNewQr: Boolean(options?.forceNewQr) }),
  });
  return parseJsonResponse<WhatsAppServerStatus>(res);
}

export async function disconnectWhatsApp(
  customBaseUrl?: string
): Promise<WhatsAppServerStatus> {
  const res = await fetch(buildApiUrl('/api/whatsapp/disconnect', customBaseUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseJsonResponse<WhatsAppServerStatus>(res);
}

export async function sendWhatsAppImage(
  payload: SendWhatsAppImageRequest,
  customBaseUrl?: string
): Promise<SendWhatsAppImageResponse> {
  const res = await fetch(buildApiUrl('/api/whatsapp/send-image', customBaseUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<SendWhatsAppImageResponse>(res);
}
