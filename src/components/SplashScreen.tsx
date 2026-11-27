import React, { useEffect } from 'react';
import { Fingerprint, User, ShieldCheck } from 'lucide-react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between py-10 px-6 bg-[#070B14] text-white select-none overflow-hidden"
      role="status"
      aria-label="Loading Visitor In/Out Register"
    >
      {/* Subtle architectural radial spotlight & micro grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 44%, rgba(13, 71, 161, 0.42), transparent 58%), linear-gradient(to right, rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.06) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 36px 36px, 36px 36px',
        }}
        aria-hidden="true"
      />

      {/* Top Skip Control */}
      <div className="relative z-10 w-full max-w-lg flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400 tracking-wide">
          Maheen Accessories Ltd.
        </span>
        <button
          type="button"
          onClick={onComplete}
          className="text-xs font-medium text-slate-400 hover:text-white transition-colors px-3 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
        >
          Skip Intro
        </button>
      </div>

      {/* Center Animated VISITOR PASS Card */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto">
        <div className="relative w-[288px] sm:w-[312px] rounded-[24px] bg-white text-slate-900 shadow-[0_32px_90px_rgba(0,0,0,0.65)] ring-1 ring-white/20 overflow-hidden animate-pass-entrance">
          {/* Header with Lanyard Punch */}
          <div className="bg-gradient-to-br from-[#0D47A1] via-[#0B3D8F] to-[#082A66] pt-3.5 pb-4 px-5 flex flex-col items-center relative">
            <div className="w-12 h-2 rounded-full bg-slate-950/40 mb-3 ring-1 ring-white/15" />
            <div className="flex items-center gap-1.5 text-white tracking-[0.22em] font-bold text-xs uppercase">
              <ShieldCheck className="w-4 h-4 text-sky-200" />
              <span>VISITOR PASS</span>
            </div>
            <p className="text-[11px] text-sky-100/80 mt-1 font-medium">
              Maheen Accessories Ltd.
            </p>
          </div>

          {/* Subtle Security Foil Strip */}
          <div
            className="h-1 w-full bg-gradient-to-r from-sky-400 via-blue-600 to-emerald-400"
            aria-hidden="true"
          />

          {/* Pass Body */}
          <div className="p-5 relative">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <User className="w-8 h-8 text-slate-400" />
              </div>
              <div className="flex-1 space-y-2.5">
                <div className="h-3 w-4/5 rounded bg-slate-800" />
                <div className="h-2.5 w-3/5 rounded bg-slate-300" />
                <div className="h-2 w-11/12 rounded bg-slate-200" />
                <div className="h-2 w-2/3 rounded bg-slate-200" />
              </div>
            </div>

            <div className="my-4 border-t border-dashed border-slate-200" />

            {/* Decorative Barcode & Fingerprint */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-end gap-[2.5px] h-10 flex-1" aria-hidden="true">
                {[3, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 2].map((w, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-800/85 rounded-[1px]"
                    style={{
                      width: `${w * 2}px`,
                      height: idx % 4 === 0 ? '100%' : idx % 2 === 0 ? '80%' : '92%',
                    }}
                  />
                ))}
              </div>
              <div className="w-11 h-11 rounded-xl bg-blue-50/80 border border-blue-100 flex items-center justify-center shrink-0">
                <Fingerprint className="w-6 h-6 text-[#0D47A1]" />
              </div>
            </div>

            <div className="mt-3.5 flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
              <span>GATE ACCESS · 2026</span>
              <span>MAL-SEC</span>
            </div>
          </div>

          {/* Animated Horizontal Laser Scan Line */}
          <div
            className="pointer-events-none absolute left-0 right-0 top-0 h-1.5 opacity-0 animate-laser-sweep"
            aria-hidden="true"
          >
            <div className="w-full h-[3px] bg-emerald-400 shadow-[0_0_18px_5px_rgba(52,211,153,0.9)]" />
            <div className="w-full h-12 bg-gradient-to-b from-emerald-400/30 to-transparent" />
          </div>

          {/* Animated Green Angled Rubber-Stamp Overlay */}
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            aria-hidden="true"
          >
            <div className="opacity-0 animate-stamp-slam border-[3px] border-emerald-600 rounded-lg px-4 py-1.5 bg-emerald-50/95 shadow-md">
              <div className="border border-emerald-600/45 rounded px-2.5 py-0.5 text-center">
                <p className="font-mono font-extrabold text-sm tracking-[0.16em] text-emerald-700 leading-tight">
                  APPROVED
                </p>
                <p className="font-mono font-bold text-[10px] tracking-[0.22em] text-emerald-700/90 leading-tight">
                  REGISTERED
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Branding */}
      <div className="relative z-10 text-center animate-fade-slide-up">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
          Visitor In/Out Register
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
          Powered by Tanvir.
        </p>
      </div>
    </div>
  );
};
