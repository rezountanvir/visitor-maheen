import React, { useState } from 'react';
import {
  X,
  Cloud,
  Database,
  RefreshCw,
  Activity,
  HardDrive,
  Share2,
  Loader2,
  CheckCircle2,
  WifiOff,
} from 'lucide-react';
import { SyncStatus } from '../types/visitor';
import {
  firebaseConfigMeta,
  isOfflinePersistenceEnabled,
  measureFirestorePing,
} from '../lib/firebase';
import { formatGeneratedTimestamp } from '../lib/dateUtils';

interface CloudStatusModalProps {
  open: boolean;
  syncStatus: SyncStatus;
  totalRecords: number;
  lastSyncedAt: Date | null;
  showShareButton: boolean;
  onToggleShareButton: (enabled: boolean) => void;
  onForceSync: () => Promise<void>;
  onClose: () => void;
}

export const CloudStatusModal: React.FC<CloudStatusModalProps> = ({
  open,
  syncStatus,
  totalRecords,
  lastSyncedAt,
  showShareButton,
  onToggleShareButton,
  onForceSync,
  onClose,
}) => {
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [pingError, setPingError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);

  if (!open) return null;

  const handleTestConnection = async () => {
    setTesting(true);
    setPingError(null);
    try {
      const res = await measureFirestorePing();
      if (res.ok) {
        setPingMs(res.latencyMs);
      } else {
        setPingMs(null);
        setPingError(res.error || 'Connection test failed');
      }
    } finally {
      setTesting(false);
    }
  };

  const handleRealtimeSync = async () => {
    setSyncingNow(true);
    try {
      await onForceSync();
    } finally {
      setSyncingNow(false);
    }
  };

  const persistenceOn = isOfflinePersistenceEnabled();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cloud-status-title"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-[#0D47A1] dark:text-sky-400" />
            <h2
              id="cloud-status-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Firebase Cloud Status
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cloud status"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Status Summary Row */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {syncStatus === 'offline' ? (
                <WifiOff className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#2E7D32] dark:text-emerald-400" />
              )}
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Live Connection Status</p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {syncStatus === 'connected'
                    ? 'Cloud Database Connected'
                    : syncStatus === 'syncing'
                      ? 'Synchronizing with Server...'
                      : 'Offline Mode — Cached Locally'}
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              {pingMs !== null ? `${pingMs} ms` : '— ms'}
            </span>
          </div>

          {pingError && (
            <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-lg px-3 py-2">
              {pingError}
            </p>
          )}

          {/* Diagnostics Grid */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Database className="w-4 h-4" /> Database Engine
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Firebase Firestore
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Active Collections</span>
              <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                visitors, app_users
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <HardDrive className="w-4 h-4" /> Offline Persistence
              </span>
              <span
                className={`text-xs font-semibold ${
                  persistenceOn
                    ? 'text-[#2E7D32] dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {persistenceOn ? 'IndexedDB Enabled' : 'Memory Cache'}
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Total Synced Records</span>
              <span className="font-mono font-bold tabular-nums text-[#0D47A1] dark:text-sky-400">
                {totalRecords}
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Last Synced</span>
              <span className="font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                {lastSyncedAt ? formatGeneratedTimestamp(lastSyncedAt) : 'Pending'}
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Project ID</span>
              <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                {firebaseConfigMeta.projectId}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Activity className="w-4 h-4 text-[#0D47A1] dark:text-sky-400" />
              )}
              Test Connection
            </button>

            <button
              type="button"
              onClick={handleRealtimeSync}
              disabled={syncingNow}
              className="py-2.5 px-4 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${syncingNow ? 'animate-spin' : ''}`} />
              Realtime Sync
            </button>
          </div>

          {/* Local Feature Toggle Card: Share Button (JPG Export) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Share2 className="w-4 h-4 text-[#0D47A1] dark:text-sky-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Share Button (JPG Export)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Show or hide the high-resolution JPG Share button in the top navigation bar.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={showShareButton}
              aria-label="Toggle Share Button visibility"
              onClick={() => onToggleShareButton(!showShareButton)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                showShareButton ? 'bg-[#0D47A1]' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  showShareButton ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
