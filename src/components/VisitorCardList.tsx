import React from 'react';
import {
  LogOut,
  Clock,
  ChevronRight,
  Plus,
  Building2,
  MapPin,
  AlertTriangle,
  Calendar,
} from 'lucide-react';
import { VisitorRecord } from '../types/visitor';
import {
  computeStayMinutes,
  getTodayDDMMYYYY,
  isNotCheckedOut,
  isOverstayToday,
  isVisitorInside,
  parseTimeToMinutes,
} from '../lib/dateUtils';

interface VisitorCardListProps {
  visitors: VisitorRecord[];
  loading: boolean;
  hasActiveFilters: boolean;
  isGlobalSearch?: boolean;
  selectedDate: string;
  onSelectVisitor: (visitor: VisitorRecord) => void;
  onQuickCheckOut: (visitor: VisitorRecord) => void;
  onOpenAdd: () => void;
  onClearFilters: () => void;
}

function getVisitorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDurationLabel(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export const VisitorCardList: React.FC<VisitorCardListProps> = ({
  visitors,
  loading,
  hasActiveFilters,
  isGlobalSearch = false,
  selectedDate,
  onSelectVisitor,
  onQuickCheckOut,
  onOpenAdd,
  onClearFilters,
}) => {
  const todayStr = getTodayDDMMYYYY();
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div
            key={n}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 animate-pulse"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-48 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            </div>
            <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800/60 rounded mb-3" />
            <div className="h-8 w-full bg-slate-100 dark:bg-slate-800/50 rounded-xl" />
          </div>
        ))}
      </div>
    );
  }

  if (visitors.length === 0) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-16 px-6 text-center">
        <p className="text-base font-bold text-slate-900 dark:text-slate-100">
          {isGlobalSearch
            ? 'No matching records in database'
            : hasActiveFilters
              ? 'No matching visitor records'
              : `No visitors registered on ${selectedDate}`}
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
          {isGlobalSearch
            ? 'No visitor records across any date matched your search keywords.'
            : hasActiveFilters
              ? 'Try adjusting your search keywords, status tab, or department filter.'
              : 'Register a single gate pass or paste a batch list to start logging entries for this date.'}
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAdd}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Register First Visitor
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
      {visitors.map((visitor, idx) => {
        const inside = isVisitorInside(visitor.outTime);
        const notOut = isNotCheckedOut(visitor.outTime);
        const overstay = isOverstayToday(visitor.date, visitor.inTime, visitor.outTime);

        let durationText: string | null = null;
        if (!inside && !notOut) {
          const stay = computeStayMinutes(visitor.inTime, visitor.outTime);
          if (stay !== null) durationText = formatDurationLabel(stay);
        } else if (inside && visitor.date === todayStr) {
          const inMin = parseTimeToMinutes(visitor.inTime);
          if (inMin >= 0 && nowMinutes >= inMin) {
            durationText = `${formatDurationLabel(nowMinutes - inMin)} elapsed`;
          }
        }

        return (
          <div
            key={visitor.docId}
            onClick={() => onSelectVisitor(visitor)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectVisitor(visitor);
              }
            }}
            className={`group rounded-2xl bg-white dark:bg-slate-900 border transition-all duration-150 p-5 cursor-pointer flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D47A1] ${
              overstay
                ? 'border-amber-300 dark:border-amber-800/80 hover:border-amber-400 dark:hover:border-amber-700'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)] dark:hover:shadow-[0_6px_20px_rgba(0,0,0,0.3)]'
            }`}
          >
            <div>
              {/* Top Identity Row */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 ${
                      inside
                        ? 'bg-orange-50 dark:bg-orange-950/50 text-[#E65100] dark:text-orange-300'
                        : notOut
                          ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-300'
                          : 'bg-blue-50 dark:bg-blue-950/50 text-[#0D47A1] dark:text-sky-300'
                    }`}
                  >
                    {getVisitorInitials(visitor.name)}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[11px] font-mono font-semibold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                        {visitor.name}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{visitor.comeFrom || 'Individual / Walk-in'}</span>
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      inside
                        ? 'text-[#E65100] dark:text-orange-400'
                        : notOut
                          ? 'text-red-600 dark:text-red-400 font-bold'
                          : 'text-[#2E7D32] dark:text-emerald-400'
                    }`}
                  >
                    {inside ? 'Inside' : notOut ? 'Not Checked Out' : 'Checked Out'}
                  </span>
                  {durationText && (
                    <p
                      className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                        overstay
                          ? 'text-amber-700 dark:text-amber-400 font-semibold'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {durationText}
                    </p>
                  )}
                </div>
              </div>

              {/* Clean Typographic Metadata Line */}
              <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                {isGlobalSearch && (
                  <>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0D47A1] dark:text-sky-400">
                      <Calendar className="w-3 h-3" />
                      {visitor.date}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                  </>
                )}
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {visitor.purpose || 'Official'}
                </span>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  <span>{visitor.toDepartment || 'Main Gate'}</span>
                </span>
                {visitor.enteredBy && (
                  <>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                      By {visitor.enteredBy}
                    </span>
                  </>
                )}
              </div>

              {/* Overstay Warning Text */}
              {overstay && (
                <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Overstay alert — inside for more than 4 hours</span>
                </div>
              )}

              {/* Remarks */}
              {visitor.remarks && (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 italic">
                  “{visitor.remarks}”
                </p>
              )}
            </div>

            {/* Bottom Time Strip & Quick Check Out */}
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                  <Clock className="w-3.5 h-3.5 text-[#0D47A1] dark:text-sky-400" />
                  {visitor.inTime || '--:--'}
                </span>
                <span className="text-slate-300 dark:text-slate-700">→</span>
                <span
                  className={
                    notOut
                      ? 'font-bold text-red-600 dark:text-red-400'
                      : inside
                        ? 'text-[#E65100] dark:text-orange-400 font-medium'
                        : 'text-[#2E7D32] dark:text-emerald-400 font-medium'
                  }
                >
                  {inside ? 'Active' : visitor.outTime}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {inside && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickCheckOut(visitor);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2E7D32] hover:bg-[#1b5e20] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    Check Out
                  </button>
                )}
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-all" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
