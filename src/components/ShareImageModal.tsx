import React, { useEffect, useState } from 'react';
import { X, Download, Copy, Check, Loader2, Image as ImageIcon } from 'lucide-react';
import { VisitorRecord } from '../types/visitor';
import {
  copyRegisterImageToClipboard,
  downloadRegisterJpg,
  renderRegisterCanvas,
} from '../lib/exportUtils';

interface ShareImageModalProps {
  open: boolean;
  visitors: VisitorRecord[];
  selectedDate: string;
  onClose: () => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const ShareImageModal: React.FC<ShareImageModalProps> = ({
  open,
  visitors,
  selectedDate,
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

  useEffect(() => {
    if (!open) {
      setCopied(false);
      return;
    }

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

    void render();
    return () => {
      cancelled = true;
    };
  }, [open, visitors, selectedDate]);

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

        {/* Download Image / Copy Image Action Buttons */}
        <div className="px-6 py-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 text-center">
            Choose to download the high-resolution image locally or copy it directly to your clipboard.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          </div>
        </div>
      </div>
    </div>
  );
};
