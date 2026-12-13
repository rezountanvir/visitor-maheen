import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  Copy,
  Check,
  Loader2,
  Image as ImageIcon,
  MessageCircle,
  Pencil,
  QrCode,
  Send,
} from 'lucide-react';
import {
  AppUserSession,
  VisitorRecord,
  WhatsAppConfig,
  isOperatorAdmin,
} from '../types/visitor';
import {
  buildRegisterCaption,
  canvasToJpgDataUrl,
  copyRegisterImageToClipboard,
  downloadRegisterJpg,
  formatWhatsAppDisplay,
  renderRegisterCanvas,
  sanitizeWhatsAppNumber,
} from '../lib/exportUtils';
import { saveWhatsAppConfigOnline } from '../lib/visitorService';
import {
  getWhatsAppStatus,
  sendWhatsAppImage,
  WhatsAppServerStatus,
} from '../lib/whatsappClient';

interface ShareImageModalProps {
  open: boolean;
  visitors: VisitorRecord[];
  selectedDate: string;
  session: AppUserSession;
  whatsAppConfig: WhatsAppConfig;
  onUpdateWhatsAppConfig: (next: WhatsAppConfig) => void;
  onOpenWhatsAppSettings: () => void;
  onClose: () => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const ShareImageModal: React.FC<ShareImageModalProps> = ({
  open,
  visitors,
  selectedDate,
  session,
  whatsAppConfig,
  onUpdateWhatsAppConfig,
  onOpenWhatsAppSettings,
  onClose,
  onNotify,
}) => {
  const [canvasData, setCanvasData] = useState<{
    canvas: HTMLCanvasElement;
    filename: string;
    previewUrl: string;
  } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);

  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [sentWhatsApp, setSentWhatsApp] = useState(false);
  const [waServerStatus, setWaServerStatus] = useState<WhatsAppServerStatus | null>(null);
  const [waServerOffline, setWaServerOffline] = useState(false);

  const [editingNumber, setEditingNumber] = useState(false);
  const [numberDraft, setNumberDraft] = useState('');
  const [savingNumber, setSavingNumber] = useState(false);

  const isAdmin = isOperatorAdmin(session);
  const configuredDigits = sanitizeWhatsAppNumber(whatsAppConfig.phoneNumber || '');

  useEffect(() => {
    if (!open) {
      setCopied(false);
      setSentWhatsApp(false);
      setEditingNumber(false);
      return;
    }

    setNumberDraft(whatsAppConfig.phoneNumber || '');

    let cancelled = false;
    const render = async () => {
      try {
        if (typeof document !== 'undefined' && document.fonts?.ready) {
          await document.fonts.ready;
        }
      } catch {
        // Proceed with available fonts if font loading API fails
      }
      if (cancelled) return;
      const { canvas, filename } = renderRegisterCanvas(visitors, selectedDate);
      const previewUrl = canvas.toDataURL('image/jpeg', 0.96);
      setCanvasData({ canvas, filename, previewUrl });
    };

    const pollStatus = async () => {
      try {
        const status = await getWhatsAppStatus();
        if (!cancelled) {
          setWaServerStatus(status);
          setWaServerOffline(false);
        }
      } catch {
        if (!cancelled) {
          setWaServerOffline(true);
        }
      }
    };

    void render();
    void pollStatus();
    const timer = window.setInterval(() => void pollStatus(), 4000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, visitors, selectedDate, whatsAppConfig.phoneNumber]);

  if (!open) return null;

  const handleDownload = async () => {
    if (!canvasData) return;
    setDownloading(true);
    try {
      await downloadRegisterJpg(canvasData.canvas, canvasData.filename);
      onNotify(`Downloaded ${canvasData.filename}`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to download register image.',
        'error'
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    if (!canvasData) return;
    setCopying(true);
    try {
      await copyRegisterImageToClipboard(canvasData.canvas);
      setCopied(true);
      onNotify('Register image copied to clipboard!', 'success');
      window.setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Unable to copy image to clipboard. Try downloading instead.',
        'error'
      );
    } finally {
      setCopying(false);
    }
  };

  const handleDirectWhatsAppSend = async () => {
    if (!canvasData) return;

    if (!configuredDigits || configuredDigits.length < 7) {
      if (isAdmin) {
        setEditingNumber(true);
        onNotify('Please enter and save the target WhatsApp number first.', 'info');
      } else {
        onNotify('Recipient WhatsApp number is not set yet. Ask an Admin to set it.', 'warning');
      }
      return;
    }

    if (waServerOffline) {
      onNotify(
        'WhatsApp server is unreachable. Start the server or configure Server URL in WhatsApp Setup.',
        'error'
      );
      return;
    }

    if (waServerStatus && waServerStatus.status !== 'connected') {
      if (isAdmin) {
        onNotify('Personal WhatsApp is not linked yet. Scan the QR code to connect.', 'warning');
        onOpenWhatsAppSettings();
      } else {
        onNotify('Personal WhatsApp sender is not linked yet. Ask an Admin to scan QR.', 'warning');
      }
      return;
    }

    setSendingWhatsApp(true);
    try {
      const imageBase64 = canvasToJpgDataUrl(canvasData.canvas, 0.96);
      const caption = buildRegisterCaption(visitors, selectedDate);
      await sendWhatsAppImage({
        phoneNumber: configuredDigits,
        imageBase64,
        caption,
        filename: canvasData.filename,
      });

      setSentWhatsApp(true);
      onNotify(
        `Register HD image sent directly to ${formatWhatsAppDisplay(configuredDigits)}!`,
        'success'
      );
      window.setTimeout(() => setSentWhatsApp(false), 3000);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to send image on WhatsApp.',
        'error'
      );
    } finally {
      setSendingWhatsApp(false);
    }
  };

  const handleSaveInlineNumber = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeWhatsAppNumber(numberDraft);
    if (!clean || clean.length < 7) {
      onNotify('Enter a valid WhatsApp number (e.g. 017XXXXXXXX or +88017XXXXXXXX).', 'warning');
      return;
    }

    setSavingNumber(true);
    try {
      const saved = await saveWhatsAppConfigOnline(clean, session);
      onUpdateWhatsAppConfig(saved);
      setEditingNumber(false);
      onNotify(`WhatsApp number saved: ${formatWhatsAppDisplay(saved.phoneNumber)}`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to save WhatsApp number.',
        'error'
      );
    } finally {
      setSavingNumber(false);
    }
  };

  const isSenderConnected = waServerStatus?.status === 'connected';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-image-modal-title"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0D47A1] dark:text-sky-400 flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="share-image-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate"
              >
                Share Register Image
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {selectedDate} · {visitors.length} visitor(s) · Full HD
                {canvasData ? ` (${canvasData.canvas.width}×${canvasData.canvas.height}px)` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* High-Res Image Preview */}
        <div className="p-5 overflow-y-auto bg-slate-100/80 dark:bg-slate-950/70 flex-1">
          {canvasData ? (
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white shadow-sm">
              <img
                src={canvasData.previewUrl}
                alt={`Maheen Accessories Ltd. Visitor Register for ${selectedDate}`}
                className="w-full h-auto block"
              />
            </div>
          ) : (
            <div className="h-56 flex items-center justify-center text-slate-400 text-sm gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Preparing register image...
            </div>
          )}
        </div>

        {/* Download Image / Copy Image / Direct WhatsApp Auto-Send */}
        <div className="px-6 py-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {/* WhatsApp Target & Sender Status Bar */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 space-y-2">
            {!editingNumber ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <MessageCircle className="w-4 h-4 text-[#128C7E] dark:text-emerald-400 shrink-0" />
                  <span className="text-slate-500 dark:text-slate-400">Send To:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white truncate">
                    {configuredDigits ? formatWhatsAppDisplay(configuredDigits) : 'Not set'}
                  </span>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setEditingNumber(true)}
                    className="inline-flex items-center gap-1 font-semibold text-[#0D47A1] dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    {configuredDigits ? 'Change' : 'Set Number'}
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleSaveInlineNumber} className="flex flex-wrap items-center gap-2">
                <input
                  type="tel"
                  value={numberDraft}
                  onChange={(e) => setNumberDraft(e.target.value)}
                  placeholder="Enter WhatsApp number (e.g. 017XXXXXXXX)"
                  autoFocus
                  disabled={savingNumber}
                  className="flex-1 min-w-[180px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#128C7E]"
                />
                <button
                  type="submit"
                  disabled={savingNumber}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#128C7E] hover:bg-[#0e7165] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingNumber ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingNumber(false)}
                  disabled={savingNumber}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1.5 border-t border-slate-200/80 dark:border-slate-700/70">
              <span className="text-slate-500 dark:text-slate-400">
                Sender Account:{' '}
                <strong
                  className={
                    isSenderConnected
                      ? 'text-[#128C7E] dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }
                >
                  {waServerOffline
                    ? 'Server Offline'
                    : isSenderConnected
                      ? `Linked (${waServerStatus?.connectedPhone ? `+${waServerStatus.connectedPhone}` : 'Active'})`
                      : 'Not Linked (QR Required)'}
                </strong>
              </span>

              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenWhatsAppSettings}
                  className="inline-flex items-center gap-1 font-semibold text-[#128C7E] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  <QrCode className="w-3 h-3" />
                  {isSenderConnected ? 'WhatsApp Settings' : 'Link QR'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!canvasData || downloading}
              className="py-3 px-4 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] active:scale-[0.99] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {downloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>Download Image</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!canvasData || copying}
              className={`py-3 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50 ${
                copied
                  ? 'bg-[#2E7D32] text-white border border-[#2E7D32]'
                  : 'bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900'
              }`}
            >
              {copying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : copied ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copied ? 'Image Copied!' : 'Copy Image'}</span>
            </button>

            <button
              type="button"
              onClick={handleDirectWhatsAppSend}
              disabled={!canvasData || sendingWhatsApp}
              className={`py-3 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50 ${
                sentWhatsApp
                  ? 'bg-[#2E7D32] text-white'
                  : 'bg-[#128C7E] hover:bg-[#0e7165] text-white'
              }`}
            >
              {sendingWhatsApp ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : sentWhatsApp ? (
                <Check className="w-4 h-4" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>
                {sendingWhatsApp
                  ? 'Sending...'
                  : sentWhatsApp
                    ? 'Sent!'
                    : 'WhatsApp'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
