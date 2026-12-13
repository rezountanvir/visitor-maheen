import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  Menu,
  Share2,
  Sun,
  Moon,
  RefreshCw,
  Cloud,
  WifiOff,
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Search,
  X,
  LayoutGrid,
  Table2,
  Plus,
  Users,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  AlertTriangle,
  SlidersHorizontal,
  ShieldCheck,
} from 'lucide-react';
import {
  AppUserSession,
  KpiCategory,
  SyncStatus,
  ViewMode,
  VisitorFormInput,
  VisitorRecord,
  WhatsAppConfig,
} from '../types/visitor';
import {
  ddMMyyyyToIso,
  getCurrentTime12h,
  getTodayDDMMYYYY,
  isoToDdMMyyyy,
  isNotCheckedOut,
  isOverstayToday,
  isVisitorInside,
  parseTimeToMinutes,
  shiftDateDDMMYYYY,
} from '../lib/dateUtils';
import {
  addBulkVisitors,
  addSingleVisitor,
  deleteVisitorRecord,
  forceRefreshVisitorsFromServer,
  subscribeToVisitors,
  subscribeWhatsAppConfig,
  updateVisitorOutTime,
  updateVisitorRecord,
} from '../lib/visitorService';
import { exportVisitorsToCsv } from '../lib/exportUtils';
import { SidebarDrawer } from './SidebarDrawer';
import { VisitorCardList } from './VisitorCardList';
import { VisitorSpreadsheet } from './VisitorSpreadsheet';
import { VisitorFormModal } from './VisitorFormModal';
import { VisitorDetailModal } from './VisitorDetailModal';
import { KpiFilterModal } from './KpiFilterModal';
import { AnalyticsModal } from './AnalyticsModal';
import { CloudStatusModal } from './CloudStatusModal';
import { AboutDeveloperModal } from './AboutDeveloperModal';
import { OperatorsModal } from './OperatorsModal';
import { LogoutConfirmModal } from './LogoutConfirmModal';
import { ShareImageModal } from './ShareImageModal';
import { WhatsAppSettingsModal } from './WhatsAppSettingsModal';

const SHARE_TOGGLE_KEY = 'maheen_visitor_show_share_btn';

const SEARCH_HINTS = [
  'Search all database records...',
  'Search visitor name, company, date...',
  'Search purpose or department...',
  'Search remarks or entered by...',
];

type StatusFilter = 'all' | 'inside' | 'checked_out' | 'not_checked_out';

function formatLiveClock(date: Date): string {
  let h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${m}:${s} ${suffix}`;
}

interface DashboardProps {
  session: AppUserSession;
  isOnline: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onLogout: () => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  session,
  isOnline,
  isDark,
  onToggleTheme,
  onLogout,
  onNotify,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Core Data & Sync State
  const [allVisitors, setAllVisitors] = useState<VisitorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(isOnline ? 'syncing' : 'offline');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Live Gate Clock
  const [liveClock, setLiveClock] = useState<string>(() => formatLiveClock(new Date()));

  // Filter & View State
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDDMMYYYY());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [hintIndex, setHintIndex] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('card');

  // Share button visibility toggle (persisted in localStorage)
  const [showShareButton, setShowShareButton] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SHARE_TOGGLE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [shareModalOpen, setShareModalOpen] = useState(false);

  // Sidebar & Modals State
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingVisitor, setEditingVisitor] = useState<VisitorRecord | null>(null);
  const [selectedVisitorId, setSelectedVisitorId] = useState<string | null>(null);
  const [kpiModalCategory, setKpiModalCategory] = useState<KpiCategory | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [cloudStatusOpen, setCloudStatusOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [operatorsOpen, setOperatorsOpen] = useState(false);
  const [whatsAppSettingsOpen, setWhatsAppSettingsOpen] = useState(false);
  const [whatsAppConfig, setWhatsAppConfig] = useState<WhatsAppConfig>({ phoneNumber: '' });
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  // Live ticking gate clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveClock(formatLiveClock(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Rotate search placeholder smoothly every 3 seconds
  useEffect(() => {
    const interval = window.setInterval(() => {
      setHintIndex((prev) => (prev + 1) % SEARCH_HINTS.length);
    }, 3000);
    return () => window.clearInterval(interval);
  }, []);

  // Keyboard shortcuts ("/" focuses search, Alt+N opens new visitor form)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === '/' && !inEditable) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingVisitor(null);
        setFormModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Update sync banner if browser goes offline/online
  useEffect(() => {
    if (!isOnline) {
      setSyncStatus('offline');
    } else {
      setSyncStatus((prev) => (prev === 'offline' ? 'syncing' : prev));
    }
  }, [isOnline]);

  // Real-time Firestore subscription
  useEffect(() => {
    const unsubscribe = subscribeToVisitors(
      (records, meta) => {
        setAllVisitors(records);
        setLoading(false);
        if (!navigator.onLine) {
          setSyncStatus('offline');
        } else if (meta.hasPendingWrites) {
          setSyncStatus('syncing');
        } else {
          setSyncStatus('connected');
          setLastSyncedAt(new Date());
        }
      },
      (err) => {
        setLoading(false);
        setSyncStatus(navigator.onLine ? 'connected' : 'offline');
        onNotify(`Sync error: ${err.message}`, 'error');
      }
    );

    return () => unsubscribe();
  }, [onNotify]);

  // Real-time subscription to Admin-configured WhatsApp recipient number
  useEffect(() => {
    const unsub = subscribeWhatsAppConfig((cfg) => {
      setWhatsAppConfig(cfg);
    });
    return () => unsub();
  }, []);

  const handleToggleShareButton = useCallback((enabled: boolean) => {
    setShowShareButton(enabled);
    try {
      localStorage.setItem(SHARE_TOGGLE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }, []);

  const handleManualRefresh = useCallback(async () => {
    if (!isOnline) {
      onNotify('Offline Mode — Changes are cached locally and will sync when online.', 'warning');
      return;
    }
    setRefreshing(true);
    setSyncStatus('syncing');
    try {
      const fresh = await forceRefreshVisitorsFromServer();
      setAllVisitors(fresh);
      setLastSyncedAt(new Date());
      setSyncStatus('connected');
      onNotify(`Synced ${fresh.length} record(s) from Firebase Cloud.`, 'success');
    } catch (err) {
      setSyncStatus(navigator.onLine ? 'connected' : 'offline');
      onNotify(
        err instanceof Error ? err.message : 'Unable to reach Firebase server.',
        'error'
      );
    } finally {
      setRefreshing(false);
    }
  }, [isOnline, onNotify]);

  // Visitors for selected date sorted chronologically by inTime
  const dateVisitors = useMemo(() => {
    return allVisitors
      .filter((v) => v.date === selectedDate)
      .sort((a, b) => {
        const diff = parseTimeToMinutes(a.inTime) - parseTimeToMinutes(b.inTime);
        if (diff !== 0) return diff;
        return a.id - b.id;
      });
  }, [allVisitors, selectedDate]);

  const isGlobalSearch = searchQuery.trim().length > 0;

  // Unique departments present for active scope (selected date normally, all records during search)
  const availableDepartments = useMemo(() => {
    const source = isGlobalSearch ? allVisitors : dateVisitors;
    const set = new Set<string>();
    for (const v of source) {
      if (v.toDepartment) set.add(v.toDepartment);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allVisitors, dateVisitors, isGlobalSearch]);

  // Reset department filter if scope changes and department no longer exists
  useEffect(() => {
    if (departmentFilter !== 'all' && !availableDepartments.includes(departmentFilter)) {
      setDepartmentFilter('all');
    }
  }, [availableDepartments, departmentFilter]);

  // KPI metrics for selected date
  const kpiStats = useMemo(() => {
    const insideList = dateVisitors.filter((v) => isVisitorInside(v.outTime));
    const checkedOutList = dateVisitors.filter((v) => !isVisitorInside(v.outTime));
    const overstayCount = dateVisitors.filter((v) =>
      isOverstayToday(v.date, v.inTime, v.outTime)
    ).length;
    const checkoutRate =
      dateVisitors.length > 0
        ? Math.round((checkedOutList.length / dateVisitors.length) * 100)
        : 0;

    return {
      total: dateVisitors.length,
      inside: insideList.length,
      checkedOut: checkedOutList.length,
      overstayCount,
      checkoutRate,
      insideList,
      checkedOutList,
    };
  }, [dateVisitors]);

  // Filtered visitors: when searching, query across ALL database records; otherwise filter selectedDate
  const filteredVisitors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseList = q ? allVisitors : dateVisitors;

    const matches = baseList.filter((v) => {
      if (statusFilter === 'inside' && !isVisitorInside(v.outTime)) return false;
      if (
        statusFilter === 'checked_out' &&
        (isVisitorInside(v.outTime) || isNotCheckedOut(v.outTime))
      ) {
        return false;
      }
      if (statusFilter === 'not_checked_out' && !isNotCheckedOut(v.outTime)) return false;
      if (departmentFilter !== 'all' && v.toDepartment !== departmentFilter) return false;

      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.comeFrom.toLowerCase().includes(q) ||
        v.purpose.toLowerCase().includes(q) ||
        v.toDepartment.toLowerCase().includes(q) ||
        v.remarks.toLowerCase().includes(q) ||
        v.date.toLowerCase().includes(q) ||
        v.inTime.toLowerCase().includes(q) ||
        v.outTime.toLowerCase().includes(q) ||
        v.enteredBy.toLowerCase().includes(q) ||
        String(v.id).includes(q)
      );
    });

    if (!q) return matches;

    // Sort global search results with most recent date & latest entry first
    return [...matches].sort((a, b) => {
      if (a.date !== b.date) {
        const ka = a.date.split('.').reverse().join('');
        const kb = b.date.split('.').reverse().join('');
        return kb.localeCompare(ka);
      }
      const diff = parseTimeToMinutes(b.inTime) - parseTimeToMinutes(a.inTime);
      if (diff !== 0) return diff;
      return b.id - a.id;
    });
  }, [allVisitors, dateVisitors, searchQuery, statusFilter, departmentFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'all' || departmentFilter !== 'all';

  const clearAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setDepartmentFilter('all');
  };

  // Selected visitor for Detail Modal
  const selectedVisitor = useMemo(
    () => allVisitors.find((v) => v.docId === selectedVisitorId) ?? null,
    [allVisitors, selectedVisitorId]
  );

  const selectedVisitorSerial = useMemo(() => {
    if (!selectedVisitor) return 1;
    const idx = dateVisitors.findIndex((v) => v.docId === selectedVisitor.docId);
    return idx >= 0 ? idx + 1 : 1;
  }, [selectedVisitor, dateVisitors]);

  const kpiModalList = useMemo(() => {
    if (kpiModalCategory === 'total') return dateVisitors;
    if (kpiModalCategory === 'inside') return kpiStats.insideList;
    if (kpiModalCategory === 'checked_out') return kpiStats.checkedOutList;
    return [];
  }, [kpiModalCategory, dateVisitors, kpiStats]);

  // CRUD Handlers
  const handleSaveSingle = async (
    input: VisitorFormInput,
    editing: VisitorRecord | null
  ) => {
    if (editing) {
      await updateVisitorRecord(editing, input, session.userId);
      onNotify(`Updated visitor record for ${input.name}.`, 'success');
    } else {
      await addSingleVisitor(input, session.userId);
      if (input.date !== selectedDate) {
        setSelectedDate(input.date);
      }
      onNotify(`Registered ${input.name} at ${input.inTime}.`, 'success');
    }
  };

  const handleSaveBulk = async (items: VisitorFormInput[]) => {
    const count = await addBulkVisitors(items, session.userId);
    if (items[0]?.date && items[0].date !== selectedDate) {
      setSelectedDate(items[0].date);
    }
    onNotify(`Successfully registered ${count} visitor(s) in batch.`, 'success');
  };

  const handleQuickCheckOut = async (visitor: VisitorRecord) => {
    const nowTime = getCurrentTime12h();
    await updateVisitorOutTime(visitor.docId, nowTime);
    onNotify(`${visitor.name} checked out at ${nowTime}.`, 'success');
  };

  const handleMarkNotCheckedOut = async (visitor: VisitorRecord) => {
    await updateVisitorOutTime(visitor.docId, 'Not Checked Out');
    onNotify(`${visitor.name} marked as Not Checked Out.`, 'warning');
  };

  const handleDeleteVisitor = async (visitor: VisitorRecord) => {
    await deleteVisitorRecord(visitor.docId);
    setSelectedVisitorId(null);
    onNotify(`Deleted visitor entry for ${visitor.name}.`, 'info');
  };

  // Export Handlers
  const handleDownloadDateCsv = () => {
    exportVisitorsToCsv(dateVisitors, { mode: 'date', selectedDate });
    onNotify(`Downloaded Excel CSV for ${selectedDate} (${dateVisitors.length} rows).`, 'success');
  };

  const handleDownloadAllCsv = () => {
    exportVisitorsToCsv(allVisitors, { mode: 'all' });
    onNotify(`Downloaded All-Time Excel CSV (${allVisitors.length} rows).`, 'success');
  };

  const handleMenuToggle = () => {
    if (window.innerWidth >= 1024) {
      setDesktopSidebarCollapsed((prev) => !prev);
    } else {
      setMobileDrawerOpen(true);
    }
  };

  const isToday = selectedDate === getTodayDDMMYYYY();

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Persistent Desktop Sidebar + Mobile Slide-Over Drawer */}
      <SidebarDrawer
        open={mobileDrawerOpen}
        desktopCollapsed={desktopSidebarCollapsed}
        onClose={() => setMobileDrawerOpen(false)}
        session={session}
        selectedDate={selectedDate}
        dateCount={dateVisitors.length}
        allCount={allVisitors.length}
        onQuickAdd={() => {
          setEditingVisitor(null);
          setFormModalOpen(true);
        }}
        onOpenAnalytics={() => setAnalyticsOpen(true)}
        onDownloadDateCsv={handleDownloadDateCsv}
        onDownloadAllCsv={handleDownloadAllCsv}
        onOpenCloudStatus={() => setCloudStatusOpen(true)}
        onOpenOperators={() => setOperatorsOpen(true)}
        onOpenWhatsAppSettings={() => setWhatsAppSettingsOpen(true)}
        whatsAppNumber={whatsAppConfig.phoneNumber}
        onOpenAboutDeveloper={() => setAboutOpen(true)}
        onRequestLogout={() => setLogoutModalOpen(true)}
      />

      {/* Right Main Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
          <div className="px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
            {/* Left: Sidebar Toggle + App Title */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={handleMenuToggle}
                aria-label="Toggle navigation sidebar"
                className="p-2 -ml-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <span className="font-display font-bold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
                Visitor Register
              </span>
            </div>

            {/* Right: Share (JPG) + Theme Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              {showShareButton && (
                <button
                  type="button"
                  onClick={() => setShareModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Live Sync Status Ribbon */}
        <div
          className={`border-b text-xs ${
            syncStatus === 'connected'
              ? 'bg-emerald-50/85 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200'
              : syncStatus === 'syncing'
                ? 'bg-blue-50/85 dark:bg-blue-950/30 border-blue-200/80 dark:border-blue-900/50 text-blue-900 dark:text-sky-200'
                : 'bg-amber-50/95 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 font-medium">
              {syncStatus === 'offline' ? (
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Cloud className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {syncStatus === 'connected'
                  ? 'Cloud Database Connected'
                  : syncStatus === 'syncing'
                    ? 'Synchronizing...'
                    : 'Offline Mode — Changes Saved Locally'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/75 dark:bg-slate-900/60 border border-current/15 font-semibold hover:bg-white dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Main Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
          {/* Executive Corporate Register Masthead */}
          <section
            aria-label="Corporate Register Header"
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 sm:px-7 py-5 sm:py-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              {/* Left: Corporate Crest & Official Title */}
              <div className="flex items-start sm:items-center gap-4">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#0D47A1] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-tight">
                    Maheen Accessories Ltd.
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Dashergaon, Bandar, Narayanganj
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-[#0D47A1] dark:text-sky-400 mt-1">
                    Visitor / Guest In-Out Register - 2026
                  </p>
                </div>
              </div>

              {/* Right: Live Gate Clock + Primary Register CTA */}
              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
                <div className="text-left lg:text-right">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {session.branchOrGate} · Live Gate Time
                  </p>
                  <p className="text-lg sm:text-xl font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {liveClock}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingVisitor(null);
                    setFormModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Register Visitor
                </button>
              </div>
            </div>
          </section>

          {/* Interactive KPI Command Strip */}
          <section
            aria-label="Daily Visitor Summary Metrics"
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            {/* KPI 1: Total Visitors (#0D47A1) */}
            <button
              type="button"
              onClick={() => setKpiModalCategory('total')}
              className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0D47A1] dark:hover:border-sky-500 p-5 text-left transition-all cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0D47A1] text-white flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#0D47A1] dark:group-hover:text-sky-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Total Visitors
                </p>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <p className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-[#0D47A1] dark:text-sky-400">
                    {kpiStats.total}
                  </p>
                  <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                    {selectedDate}
                  </span>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0D47A1] transition-all duration-300"
                  style={{ width: kpiStats.total > 0 ? '100%' : '0%' }}
                />
              </div>
            </button>

            {/* KPI 2: Currently Inside (#E65100) */}
            <button
              type="button"
              onClick={() => setKpiModalCategory('inside')}
              className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#E65100] dark:hover:border-orange-500 p-5 text-left transition-all cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E65100] text-white flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-2">
                  {kpiStats.overstayCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {kpiStats.overstayCount} overstay
                    </span>
                  )}
                  <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#E65100] dark:group-hover:text-orange-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Currently Inside
                </p>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <p className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-[#E65100] dark:text-orange-400">
                    {kpiStats.inside}
                  </p>
                  <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                    {kpiStats.total > 0
                      ? `${Math.round((kpiStats.inside / kpiStats.total) * 100)}% active`
                      : '0% active'}
                  </span>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#E65100] transition-all duration-300"
                  style={{
                    width:
                      kpiStats.total > 0
                        ? `${Math.round((kpiStats.inside / kpiStats.total) * 100)}%`
                        : '0%',
                  }}
                />
              </div>
            </button>

            {/* KPI 3: Checked Out (#2E7D32) */}
            <button
              type="button"
              onClick={() => setKpiModalCategory('checked_out')}
              className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#2E7D32] dark:hover:border-emerald-500 p-5 text-left transition-all cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#2E7D32] text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#2E7D32] dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Checked Out
                </p>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <p className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-[#2E7D32] dark:text-emerald-400">
                    {kpiStats.checkedOut}
                  </p>
                  <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                    {kpiStats.checkoutRate}% completed
                  </span>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2E7D32] transition-all duration-300"
                  style={{ width: `${kpiStats.checkoutRate}%` }}
                />
              </div>
            </button>
          </section>

          {/* Unified Control & Filter Bar */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3.5">
            {/* Row 1: Date Picker + View Trends + View Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftDateDDMMYYYY(d, -1))}
                    aria-label="Previous day"
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <label className="relative inline-flex items-center gap-2 px-3 py-1 cursor-pointer hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors">
                    <Calendar className="w-4 h-4 text-[#0D47A1] dark:text-sky-400 shrink-0" />
                    <span className="font-mono font-bold text-sm text-slate-900 dark:text-white tabular-nums">
                      {selectedDate}
                    </span>
                    <input
                      type="date"
                      aria-label="Select register date"
                      value={ddMMyyyyToIso(selectedDate)}
                      onChange={(e) => {
                        if (e.target.value) setSelectedDate(isoToDdMMyyyy(e.target.value));
                      }}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftDateDDMMYYYY(d, 1))}
                    aria-label="Next day"
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {!isToday && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(getTodayDDMMYYYY())}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0D47A1] dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setAnalyticsOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0D47A1] dark:hover:border-sky-500 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <TrendingUp className="w-4 h-4 text-[#0D47A1] dark:text-sky-400" />
                  View Trends
                </button>
              </div>

              {/* Segmented Card / Spreadsheet Switcher */}
              <div
                className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shrink-0"
                role="tablist"
                aria-label="Register view mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'card'}
                  onClick={() => setViewMode('card')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    viewMode === 'card'
                      ? 'bg-white dark:bg-slate-900 text-[#0D47A1] dark:text-sky-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Card View
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'spreadsheet'}
                  onClick={() => setViewMode('spreadsheet')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    viewMode === 'spreadsheet'
                      ? 'bg-white dark:bg-slate-900 text-[#0D47A1] dark:text-sky-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  Spreadsheet View
                </button>
              </div>
            </div>

            {/* Row 2: Search Input + Status Filter Tabs + Department Select */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
              {/* Animated Search Bar */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={SEARCH_HINTS[hintIndex]}
                  aria-label="Search visitors"
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 pl-10 pr-10 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D47A1] transition-all"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 border border-slate-200 dark:border-slate-700 rounded">
                    /
                  </kbd>
                )}
              </div>

              {/* Quick Status Filter Segmented Controls */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 gap-0.5 overflow-x-auto max-w-full">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'inside', label: 'Inside' },
                      { id: 'checked_out', label: 'Checked Out' },
                      { id: 'not_checked_out', label: 'Not Out' },
                    ] as { id: StatusFilter; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        statusFilter === tab.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Department Filter Dropdown */}
                {availableDepartments.length > 0 && (
                  <div className="relative inline-flex items-center">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                    <select
                      aria-label="Filter by department"
                      value={departmentFilter}
                      onChange={(e) => setDepartmentFilter(e.target.value)}
                      className="pl-8 pr-7 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0D47A1] cursor-pointer"
                    >
                      <option value="all">All Departments</option>
                      {availableDepartments.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {isGlobalSearch && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  Searching all{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {allVisitors.length}
                  </span>{' '}
                  database records across all dates —{' '}
                  <span className="font-mono font-bold text-[#0D47A1] dark:text-sky-400">
                    {filteredVisitors.length}
                  </span>{' '}
                  match(es) found
                </span>
              </div>
            )}
          </section>

          {/* Visitor Records Viewport */}
          <section aria-label="Visitor Entries">
            {viewMode === 'card' ? (
              <VisitorCardList
                visitors={filteredVisitors}
                loading={loading}
                hasActiveFilters={hasActiveFilters}
                isGlobalSearch={isGlobalSearch}
                selectedDate={selectedDate}
                onSelectVisitor={(v) => setSelectedVisitorId(v.docId)}
                onQuickCheckOut={handleQuickCheckOut}
                onOpenAdd={() => {
                  setEditingVisitor(null);
                  setFormModalOpen(true);
                }}
                onClearFilters={clearAllFilters}
              />
            ) : (
              <VisitorSpreadsheet
                visitors={filteredVisitors}
                loading={loading}
                isGlobalSearch={isGlobalSearch}
                selectedDate={selectedDate}
                onSelectVisitor={(v) => setSelectedVisitorId(v.docId)}
                onQuickCheckOut={handleQuickCheckOut}
              />
            )}
          </section>
        </main>

        {/* Quiet Corporate Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-4 px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Maheen Accessories Ltd. · Dashergaon, Bandar, Narayanganj</span>
          <span>Powered by Tanvir. · v1.4.3</span>
        </footer>
      </div>

      {/* Fixed Bottom-Right Floating Action Button (+) */}
      <button
        type="button"
        onClick={() => {
          setEditingVisitor(null);
          setFormModalOpen(true);
        }}
        aria-label="Add new visitor"
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-2xl bg-[#0D47A1] hover:bg-[#0a3880] active:scale-95 text-white shadow-[0_12px_30px_rgba(13,71,161,0.4)] flex items-center justify-center transition-all cursor-pointer"
      >
        <Plus className="w-7 h-7" />
      </button>

      {/* Add / Edit Visitor Modal (Single & Bulk Entry) */}
      <VisitorFormModal
        open={formModalOpen}
        editingVisitor={editingVisitor}
        defaultDate={selectedDate}
        allVisitors={allVisitors}
        onClose={() => {
          setFormModalOpen(false);
          setEditingVisitor(null);
        }}
        onSaveSingle={handleSaveSingle}
        onSaveBulk={handleSaveBulk}
      />

      {/* Visitor Details Modal */}
      <VisitorDetailModal
        visitor={selectedVisitor}
        serialNumber={selectedVisitorSerial}
        onClose={() => setSelectedVisitorId(null)}
        onQuickCheckOut={handleQuickCheckOut}
        onMarkNotCheckedOut={handleMarkNotCheckedOut}
        onEdit={(v) => {
          setSelectedVisitorId(null);
          setEditingVisitor(v);
          setFormModalOpen(true);
        }}
        onDelete={handleDeleteVisitor}
      />

      {/* KPI Filtered Category Modal */}
      <KpiFilterModal
        category={kpiModalCategory}
        selectedDate={selectedDate}
        visitors={kpiModalList}
        onClose={() => setKpiModalCategory(null)}
        onSelectVisitor={(v) => {
          setKpiModalCategory(null);
          setSelectedVisitorId(v.docId);
        }}
      />

      {/* 4-Tab Visitor Analytics Modal */}
      <AnalyticsModal
        open={analyticsOpen}
        visitors={allVisitors}
        onClose={() => setAnalyticsOpen(false)}
      />

      {/* Firebase Cloud Status & Settings Modal */}
      <CloudStatusModal
        open={cloudStatusOpen}
        syncStatus={syncStatus}
        totalRecords={allVisitors.length}
        lastSyncedAt={lastSyncedAt}
        showShareButton={showShareButton}
        onToggleShareButton={handleToggleShareButton}
        onForceSync={handleManualRefresh}
        onClose={() => setCloudStatusOpen(false)}
      />

      {/* Operator Accounts Modal (Admins) */}
      <OperatorsModal
        open={operatorsOpen}
        currentSession={session}
        isOnline={isOnline}
        onClose={() => setOperatorsOpen(false)}
        onNotify={onNotify}
      />

      {/* About Developer Modal */}
      <AboutDeveloperModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        onNotify={(msg) => onNotify(msg, 'success')}
      />

      {/* Share Register Image Popup (Download / Copy / WhatsApp) */}
      <ShareImageModal
        open={shareModalOpen}
        visitors={dateVisitors}
        selectedDate={selectedDate}
        session={session}
        whatsAppConfig={whatsAppConfig}
        onUpdateWhatsAppConfig={setWhatsAppConfig}
        onOpenWhatsAppSettings={() => {
          setShareModalOpen(false);
          setWhatsAppSettingsOpen(true);
        }}
        onClose={() => setShareModalOpen(false)}
        onNotify={onNotify}
      />

      {/* Admin WhatsApp Recipient Settings Modal */}
      <WhatsAppSettingsModal
        open={whatsAppSettingsOpen}
        session={session}
        config={whatsAppConfig}
        onSaved={setWhatsAppConfig}
        onClose={() => setWhatsAppSettingsOpen(false)}
        onNotify={onNotify}
      />

      {/* Logout Confirmation Modal */}
      <LogoutConfirmModal
        open={logoutModalOpen}
        operatorName={session.fullName}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={() => {
          setLogoutModalOpen(false);
          onLogout();
        }}
      />
    </div>
  );
};
