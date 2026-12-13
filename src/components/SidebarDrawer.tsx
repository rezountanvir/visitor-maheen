import React from 'react';
import {
  X,
  FileSpreadsheet,
  Download,
  Cloud,
  Code2,
  LogOut,
  Users,
  MapPin,
  Building2,
  TrendingUp,
  ClipboardList,
  Plus,
  MessageCircle,
} from 'lucide-react';
import { AppUserSession, isOperatorAdmin } from '../types/visitor';

interface SidebarDrawerProps {
  open: boolean;
  desktopCollapsed: boolean;
  onClose: () => void;
  session: AppUserSession;
  selectedDate: string;
  dateCount: number;
  allCount: number;
  onQuickAdd: () => void;
  onOpenAnalytics: () => void;
  onDownloadDateCsv: () => void;
  onDownloadAllCsv: () => void;
  onOpenCloudStatus: () => void;
  onOpenOperators: () => void;
  onOpenWhatsAppSettings: () => void;
  whatsAppNumber?: string;
  onOpenAboutDeveloper: () => void;
  onRequestLogout: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  open,
  desktopCollapsed,
  onClose,
  session,
  selectedDate,
  dateCount,
  allCount,
  onQuickAdd,
  onOpenAnalytics,
  onDownloadDateCsv,
  onDownloadAllCsv,
  onOpenCloudStatus,
  onOpenOperators,
  onOpenWhatsAppSettings,
  whatsAppNumber,
  onOpenAboutDeveloper,
  onRequestLogout,
}) => {
  const isAdmin = isOperatorAdmin(session);

  const sidebarContent = (isMobileOverlay: boolean) => (
    <div className="h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Operator Profile Card */}
      <div className="p-5 bg-slate-900 dark:bg-slate-950 text-white relative">
        {isMobileOverlay && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className={`flex items-center gap-3.5 ${isMobileOverlay ? 'pr-8' : ''}`}>
          <div className="w-11 h-11 rounded-full bg-[#0D47A1] text-white font-bold text-sm flex items-center justify-center shrink-0 ring-2 ring-white/20">
            {getInitials(session.fullName)}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm text-white truncate">{session.fullName}</p>
            <p className="text-[11px] text-slate-300 truncate mt-0.5 font-mono">
              ID: {session.userId} • {session.role}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/10 space-y-1.5 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">Maheen Accessories Ltd.</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">Gate: {session.branchOrGate}</span>
          </div>
        </div>
      </div>

      {/* Primary Quick Action */}
      <div className="p-4 pb-2">
        <button
          type="button"
          onClick={() => {
            onQuickAdd();
            if (isMobileOverlay) onClose();
          }}
          className="w-full py-2.5 px-4 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Visitor Entry
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {/* Workspace */}
        <div>
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            Workspace
          </p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                if (isMobileOverlay) onClose();
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-sm font-semibold bg-blue-50/80 dark:bg-blue-950/40 text-[#0D47A1] dark:text-sky-400 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 truncate">
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span className="truncate">Daily Register</span>
              </span>
              <span className="font-mono text-xs tabular-nums">{dateCount}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenAnalytics();
                if (isMobileOverlay) onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <TrendingUp className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Analytics &amp; Trends</span>
            </button>
          </div>
        </div>

        {/* Reports & Downloads */}
        <div>
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            Reports &amp; Downloads
          </p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onDownloadDateCsv();
                if (isMobileOverlay) onClose();
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <FileSpreadsheet className="w-4 h-4 text-[#2E7D32] dark:text-emerald-400 shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate">Date-Wise Excel (CSV)</span>
                  <span className="block text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {selectedDate}
                  </span>
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onDownloadAllCsv();
                if (isMobileOverlay) onClose();
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Download className="w-4 h-4 text-[#0D47A1] dark:text-sky-400 shrink-0" />
                <span className="truncate">Download All-Time (CSV)</span>
              </span>
              <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                {allCount}
              </span>
            </button>
          </div>
        </div>

        {/* App & Account */}
        <div>
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            App &amp; Account
          </p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onOpenCloudStatus();
                if (isMobileOverlay) onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <Cloud className="w-4 h-4 text-[#0D47A1] dark:text-sky-400 shrink-0" />
              <span>Firebase Cloud Status</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onOpenOperators();
                    if (isMobileOverlay) onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>Operator Accounts</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenWhatsAppSettings();
                    if (isMobileOverlay) onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <MessageCircle className="w-4 h-4 text-[#128C7E] dark:text-emerald-400 shrink-0" />
                    <span className="truncate">WhatsApp QR &amp; Number</span>
                  </span>
                  {whatsAppNumber && (
                    <span className="text-[10px] font-mono text-[#128C7E] dark:text-emerald-400 shrink-0">
                      Set
                    </span>
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                onOpenAboutDeveloper();
                if (isMobileOverlay) onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <Code2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>About Developer</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onRequestLogout();
                if (isMobileOverlay) onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Drawer Footer */}
      <div className="px-4 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-medium truncate">v1.4.3 • Maheen Accessories Ltd.</span>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Collapsible Rail */}
      {!desktopCollapsed && (
        <aside
          className="hidden lg:block w-[272px] shrink-0 sticky top-0 h-screen z-20"
          aria-label="Desktop Navigation Sidebar"
        >
          {sidebarContent(false)}
        </aside>
      )}

      {/* Mobile & Tablet Slide-Over Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px] transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside
            className="relative z-10 w-[296px] max-w-[85vw] h-full shadow-2xl"
            aria-label="Mobile Navigation Drawer"
          >
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
