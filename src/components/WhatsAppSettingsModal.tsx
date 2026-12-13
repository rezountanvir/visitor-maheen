import React, { useCallback, useEffect, useState } from 'react';
import {
  X,
  MessageCircle,
  Loader2,
  Check,
  Trash2,
  Phone,
  QrCode,
  RefreshCw,
  LogOut,
  Wifi,
  WifiOff,
  Server,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AppUserSession, WhatsAppConfig } from '../types/visitor';
import { saveWhatsAppConfigOnline } from '../lib/visitorService';
import { formatWhatsAppDisplay, sanitizeWhatsAppNumber } from '../lib/exportUtils';
import {
  connectWhatsApp,
  disconnectWhatsApp,
  getSavedWhatsAppBackendUrl,
  getWhatsAppStatus,
  setSavedWhatsAppBackendUrl,
  WhatsAppServerStatus,
} from '../lib/whatsappClient';

interface WhatsAppSettingsModalProps {
  open: boolean;
  session: AppUserSession;
  config: WhatsAppConfig;
  onSaved: (nextConfig: WhatsAppConfig) => void;
  onClose: () => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const WhatsAppSettingsModal: React.FC<WhatsAppSettingsModalProps> = ({
  open,
  session,
  config,
  onSaved,
  onClose,
  onNotify,
}) => {
  const [phoneInput, setPhoneInput] = useState(config.phoneNumber || '');
  const [savingNumber, setSavingNumber] = useState(false);
  const [numberError, setNumberError] = useState<string | null>(null);

  const [waStatus, setWaStatus] = useState<WhatsAppServerStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [showAdvancedServer, setShowAdvancedServer] = useState(false);
  const [backendUrlInput, setBackendUrlInput] = useState(() => getSavedWhatsAppBackendUrl());

  const refreshStatus = useCallback(async (silent = false) => {
    if (!silent) setStatusLoading(true);
    try {
      const status = await getWhatsAppStatus();
      setWaStatus(status);
      setServerError(null);
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : 'WhatsApp server is not reachable.'
      );
    } finally {
      if (!silent) setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setPhoneInput(config.phoneNumber || '');
    setNumberError(null);
    setBackendUrlInput(getSavedWhatsAppBackendUrl());
    void refreshStatus(false);

    const timer = window.setInterval(() => {
      void refreshStatus(true);
    }, 2000);

    return () => window.clearInterval(timer);
  }, [open, config.phoneNumber, refreshStatus]);

  if (!open) return null;

  const previewDigits = sanitizeWhatsAppNumber(phoneInput);

  const handleGenerateQr = async (forceNewQr = false) => {
    setActionBusy(true);
    setServerError(null);
    try {
      const next = await connectWhatsApp({ forceNewQr });
      setWaStatus(next);
      onNotify(
        next.status === 'connected'
          ? 'Personal WhatsApp account connected!'
          : 'Scan the QR code from WhatsApp → Linked Devices.',
        'info'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to initialize WhatsApp QR login.';
      setServerError(msg);
      onNotify(msg, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setActionBusy(true);
    setServerError(null);
    try {
      const next = await disconnectWhatsApp();
      setWaStatus(next);
      onNotify('WhatsApp account unlinked from server.', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to unlink WhatsApp account.';
      setServerError(msg);
      onNotify(msg, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveNumber = async (e: React.FormEvent) => {
    e.preventDefault();
    setNumberError(null);

    if (!previewDigits || previewDigits.length < 7) {
      setNumberError('Enter a valid WhatsApp number (e.g. 017XXXXXXXX or +88017XXXXXXXX).');
      return;
    }

    setSavingNumber(true);
    try {
      const saved = await saveWhatsAppConfigOnline(previewDigits, session);
      onSaved(saved);
      onNotify(`Target recipient updated to ${formatWhatsAppDisplay(saved.phoneNumber)}.`, 'success');
    } catch (err) {
      setNumberError(err instanceof Error ? err.message : 'Unable to save WhatsApp number.');
    } finally {
      setSavingNumber(false);
    }
  };

  const handleClearNumber = async () => {
    setSavingNumber(true);
    setNumberError(null);
    try {
      const saved = await saveWhatsAppConfigOnline('', session);
      onSaved(saved);
      setPhoneInput('');
      onNotify('Saved WhatsApp recipient number cleared.', 'info');
    } catch (err) {
      setNumberError(err instanceof Error ? err.message : 'Unable to clear WhatsApp number.');
    } finally {
      setSavingNumber(false);
    }
  };

  const handleSaveBackendUrl = () => {
    try {
      const saved = setSavedWhatsAppBackendUrl(backendUrlInput);
      setBackendUrlInput(saved);
      setServerError(null);
      onNotify(
        saved ? `WhatsApp server set to ${saved}` : 'Using built-in WhatsApp server endpoint.',
        'success'
      );
      void refreshStatus(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid Server URL.';
      setServerError(msg);
    }
  };

  const isConnected = waStatus?.status === 'connected';
  const isWaitingQr = waStatus?.status === 'qr' && Boolean(waStatus.qrDataUrl);
  const isInitializing = waStatus?.status === 'initializing';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="whatsapp-settings-title"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#128C7E] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="whatsapp-settings-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white"
              >
                WhatsApp Auto-Send Setup
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Link personal WhatsApp via QR &amp; set target recipient
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp settings"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Section 1: Personal WhatsApp Account QR Session */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#128C7E] dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  1. Personal WhatsApp Login (Sender)
                </h3>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                  isConnected
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-[#128C7E] dark:text-emerald-300'
                    : serverError
                      ? 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isConnected ? (
                  <>
                    <Wifi className="w-3 h-3" />
                    Connected
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3" />
                    {isWaitingQr ? 'Scan QR' : isInitializing ? 'Connecting...' : 'Not Linked'}
                  </>
                )}
              </span>
            </div>

            {serverError && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {serverError}
              </div>
            )}

            {waStatus?.lastError && !isConnected && !serverError && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                {waStatus.lastError}
              </div>
            )}

            {isConnected && (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 p-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {waStatus.connectedName || 'Personal WhatsApp Account'}
                  </p>
                  <p className="text-xs font-mono text-[#128C7E] dark:text-emerald-400">
                    {waStatus.connectedPhone ? `+${waStatus.connectedPhone}` : 'Active Linked Session'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {actionBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5" />
                  )}
                  Unlink Account
                </button>
              </div>
            )}

            {isWaitingQr && waStatus?.qrDataUrl && (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 flex flex-col items-center text-center space-y-3">
                <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-sm">
                  <img
                    src={waStatus.qrDataUrl}
                    alt="WhatsApp Link QR Code"
                    className="w-52 h-52 block"
                  />
                </div>
                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Scan with your Personal WhatsApp
                  </p>
                  <p>
                    Open WhatsApp on your phone → <strong>Linked Devices</strong> → <strong>Link a Device</strong> and point your camera here.
                  </p>
                </div>
              </div>
            )}

            {!isConnected && !isWaitingQr && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {statusLoading || isInitializing
                    ? 'Starting WhatsApp session and generating QR...'
                    : 'Link your personal WhatsApp once so Share → WhatsApp sends images automatically.'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGenerateQr(false)}
                    disabled={actionBusy || statusLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#128C7E] hover:bg-[#0e7165] text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {actionBusy || isInitializing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <QrCode className="w-3.5 h-3.5" />
                    )}
                    {isInitializing ? 'Generating QR...' : 'Generate QR Code'}
                  </button>
                </div>
              </div>
            )}

            {isWaitingQr && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleGenerateQr(true)}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${actionBusy ? 'animate-spin' : ''}`} />
                  Refresh QR
                </button>
              </div>
            )}

            {/* Collapsible Optional Backend URL Override (for GitHub Pages + external Node server) */}
            <div className="pt-1 border-t border-slate-200/80 dark:border-slate-700/70">
              <button
                type="button"
                onClick={() => setShowAdvancedServer((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <Server className="w-3.5 h-3.5" />
                <span>Custom WhatsApp Server URL (Optional)</span>
                {showAdvancedServer ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showAdvancedServer && (
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="url"
                    value={backendUrlInput}
                    onChange={(e) => setBackendUrlInput(e.target.value)}
                    placeholder="Leave blank for built-in server (or e.g. http://localhost:3000)"
                    className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#128C7E]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveBackendUrl}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Recipient WhatsApp Number */}
          <form onSubmit={handleSaveNumber} className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              2. Target Recipient Number (Receiver)
            </h3>

            {numberError && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                {numberError}
              </div>
            )}

            <div>
              <label
                htmlFor="wa-target-number"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Recipient WhatsApp Number (Admin can change anytime)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="wa-target-number"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="e.g. +8801712345678 or 01712345678"
                  disabled={savingNumber}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-4 py-2.5 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#128C7E]"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Bangladeshi 11-digit numbers starting with <span className="font-mono">01</span> automatically include <span className="font-mono">+88</span>.
              </p>
            </div>

            {previewDigits.length >= 7 && (
              <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/50 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-emerald-900 dark:text-emerald-200 font-medium">
                  Active Target:
                </span>
                <span className="font-mono font-bold text-[#128C7E] dark:text-emerald-400">
                  {formatWhatsAppDisplay(previewDigits)}
                </span>
              </div>
            )}

            <div className="pt-1 flex items-center justify-between gap-3">
              {config.phoneNumber ? (
                <button
                  type="button"
                  onClick={handleClearNumber}
                  disabled={savingNumber}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Number
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={savingNumber}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#128C7E] hover:bg-[#0e7165] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingNumber ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  Save Number
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
