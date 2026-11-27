import React, { useState } from 'react';
import { X, BadgeCheck, Mail, Copy, Check } from 'lucide-react';

interface AboutDeveloperModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (message: string) => void;
}

const DEVELOPER_EMAIL = 'mdtanvirhossain287@gmail.com';

export const AboutDeveloperModal: React.FC<AboutDeveloperModalProps> = ({
  open,
  onClose,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(DEVELOPER_EMAIL);
      setCopied(true);
      onNotify('Developer email copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(`Email: ${DEVELOPER_EMAIL}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-developer-title"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2
            id="about-developer-title"
            className="text-lg font-bold text-slate-900 dark:text-white"
          >
            About Developer
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close about developer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Identity Block */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#0D47A1] text-white font-bold text-xl flex items-center justify-center shrink-0">
              RT
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Md. Rezoun Tanvir
                </h3>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D47A1] dark:text-sky-400">
                  <BadgeCheck className="w-4 h-4" />
                  Verified Developer
                </span>
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 italic">
                Full-Stack Software &amp; Android Application Developer
              </p>
            </div>
          </div>

          {/* Bio */}
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Specializes in architecting modern full-stack web platforms, native Android applications, reactive real-time systems, cloud databases, and enterprise operational software built for industrial reliability and cross-platform data synchronization.
          </p>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <a
              href={`mailto:${DEVELOPER_EMAIL}?subject=Visitor%20Register%20Support%20-%20Maheen%20Accessories%20Ltd.`}
              className="py-2.5 px-4 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Mail className="w-4 h-4" />
              Email Me
            </a>
            <button
              type="button"
              onClick={handleCopyEmail}
              className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#2E7D32] dark:text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy Email
                </>
              )}
            </button>
          </div>

          {/* Support Note */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            For technical support, custom enterprise feature requests, or Android/Web sync inquiries, reach out via email at{' '}
            <span className="font-mono text-slate-700 dark:text-slate-300">{DEVELOPER_EMAIL}</span>.
            <p className="mt-2 font-medium text-slate-600 dark:text-slate-300">
              Visitor In/Out Register v1.4.3 • Powered by Tanvir.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
