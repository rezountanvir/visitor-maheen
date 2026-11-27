import React, { useMemo, useState } from 'react';
import {
  X,
  BarChart3,
  Clock,
  Users,
  Building2,
  AlertTriangle,
  Award,
  Flame,
} from 'lucide-react';
import { VisitorRecord } from '../types/visitor';
import {
  computeStayMinutes,
  getPastNDays,
  isOverstayToday,
  isVisitorInside,
  parseTimeToMinutes,
} from '../lib/dateUtils';

interface AnalyticsModalProps {
  open: boolean;
  visitors: VisitorRecord[];
  onClose: () => void;
}

type AnalyticsTab = 'daily' | 'hours' | 'operators' | 'depts';

export const AnalyticsModal: React.FC<AnalyticsModalProps> = ({
  open,
  visitors,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('daily');
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(6); // Default today

  const analytics = useMemo(() => {
    const past7 = getPastNDays(7);
    const past7Set = new Set(past7.map((d) => d.dateStr));

    // 1. Daily 7-day breakdown
    const dailyStats = past7.map((day) => {
      const dayRecords = visitors.filter((v) => v.date === day.dateStr);
      const inside = dayRecords.filter((v) => isVisitorInside(v.outTime)).length;
      const checkedOut = dayRecords.length - inside;
      return {
        ...day,
        total: dayRecords.length,
        inside,
        checkedOut,
      };
    });

    const weeklyVisitors = visitors.filter((v) => past7Set.has(v.date));
    const totalWeekly = weeklyVisitors.length;
    const dailyAvg = (totalWeekly / 7).toFixed(1);

    let peakDay = dailyStats[0];
    for (const d of dailyStats) {
      if (d.total > peakDay.total) peakDay = d;
    }

    // All-time checkout rate
    const totalAll = visitors.length;
    const checkedOutAll = visitors.filter((v) => !isVisitorInside(v.outTime)).length;
    const checkoutRate = totalAll > 0 ? Math.round((checkedOutAll / totalAll) * 100) : 0;

    // Average stay duration (minutes) across records with valid inTime & outTime
    const durations: number[] = [];
    for (const v of visitors) {
      const mins = computeStayMinutes(v.inTime, v.outTime);
      if (mins !== null && mins >= 0 && mins <= 16 * 60) {
        durations.push(mins);
      }
    }
    const avgStayMinutes =
      durations.length > 0
        ? Math.round(durations.reduce((s, x) => s + x, 0) / durations.length)
        : 0;

    // Overstay alerts: visitors still inside > 4 hours today
    const overstayCount = visitors.filter((v) =>
      isOverstayToday(v.date, v.inTime, v.outTime)
    ).length;

    // 2. Peak Hours Heatmap (5 shift slots)
    const slots = [
      { id: 'early', label: 'Early Shift', range: 'Before 09:00 AM', count: 0 },
      { id: 'morning', label: 'Morning Peak', range: '09:00 AM – 12:00 PM', count: 0 },
      { id: 'midday', label: 'Midday Rush', range: '12:00 PM – 03:00 PM', count: 0 },
      { id: 'afternoon', label: 'Late Afternoon', range: '03:00 PM – 06:00 PM', count: 0 },
      { id: 'evening', label: 'Evening Shift', range: 'After 06:00 PM', count: 0 },
    ];

    for (const v of visitors) {
      const mins = parseTimeToMinutes(v.inTime);
      if (mins < 0) continue;
      if (mins < 9 * 60) slots[0].count++;
      else if (mins < 12 * 60) slots[1].count++;
      else if (mins < 15 * 60) slots[2].count++;
      else if (mins < 18 * 60) slots[3].count++;
      else slots[4].count++;
    }
    const maxSlotCount = Math.max(0, ...slots.map((s) => s.count));

    // 3. Operator Logs Leaderboard
    const opCounts = new Map<string, number>();
    for (const v of visitors) {
      const key = (v.enteredBy || 'Unassigned').trim();
      opCounts.set(key, (opCounts.get(key) || 0) + 1);
    }
    const operators = Array.from(opCounts.entries())
      .map(([operatorId, count]) => ({
        operatorId,
        count,
        share: totalAll > 0 ? Math.round((count / totalAll) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // 4. Top 5 Departments & Top 5 Purposes
    const deptMap = new Map<string, number>();
    const purposeMap = new Map<string, number>();
    for (const v of visitors) {
      const dept = (v.toDepartment || 'Main Gate').trim();
      const purp = (v.purpose || 'Official').trim();
      deptMap.set(dept, (deptMap.get(dept) || 0) + 1);
      purposeMap.set(purp, (purposeMap.get(purp) || 0) + 1);
    }

    const topDepts = Array.from(deptMap.entries())
      .map(([label, count]) => ({
        label,
        count,
        pct: totalAll > 0 ? Math.round((count / totalAll) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const topPurposes = Array.from(purposeMap.entries())
      .map(([label, count]) => ({
        label,
        count,
        pct: totalAll > 0 ? Math.round((count / totalAll) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      dailyStats,
      totalWeekly,
      dailyAvg,
      peakDay,
      checkoutRate,
      avgStayMinutes,
      overstayCount,
      slots,
      maxSlotCount,
      operators,
      topDepts,
      topPurposes,
      totalAll,
    };
  }, [visitors]);

  if (!open) return null;

  const maxDailyTotal = Math.max(1, ...analytics.dailyStats.map((d) => d.total));
  const focusedDay = analytics.dailyStats[selectedDayIdx] ?? analytics.dailyStats[6];

  const tabs: { id: AnalyticsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'daily', label: 'Daily Trends', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'hours', label: 'Peak Hours', icon: <Clock className="w-4 h-4" /> },
    { id: 'operators', label: 'Operator Logs', icon: <Users className="w-4 h-4" /> },
    { id: 'depts', label: 'Depts & Purpose', icon: <Building2 className="w-4 h-4" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="analytics-modal-title"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="analytics-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Visitor Analytics &amp; Trends
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time metrics computed from {analytics.totalAll} synced Firestore record(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close analytics"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-6 space-y-6 flex-1">
          {/* Top Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Weekly Visitors
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#0D47A1] dark:text-sky-400 mt-1">
                {analytics.totalWeekly}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Daily Average
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {analytics.dailyAvg}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Peak Day
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1.5 truncate">
                {analytics.peakDay.total > 0
                  ? `${analytics.peakDay.shortLabel} (${analytics.peakDay.total})`
                  : '—'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Checkout Rate
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#2E7D32] dark:text-emerald-400 mt-1">
                {analytics.checkoutRate}%
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Avg Stay
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {analytics.avgStayMinutes}m
              </p>
            </div>

            <div
              className={`rounded-xl border p-3 ${
                analytics.overstayCount > 0
                  ? 'border-red-300 dark:border-red-900 bg-red-50/80 dark:bg-red-950/40'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
              }`}
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                {analytics.overstayCount > 0 && (
                  <AlertTriangle className="w-3 h-3 text-red-600 dark:text-red-400" />
                )}
                Overstay (&gt;4h)
              </p>
              <p
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  analytics.overstayCount > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {analytics.overstayCount}
              </p>
            </div>
          </div>

          {/* 4-Tab Segmented Switcher */}
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-[130px] py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-900 text-[#0D47A1] dark:text-sky-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Daily Trends (7-Day Interactive Bar Chart) */}
          {activeTab === 'daily' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Last 7 Days Visitor Traffic
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Hover or click any day bar to inspect Inside vs. Checked Out counts
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#2E7D32]" />
                      Checked Out
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#E65100]" />
                      Inside
                    </span>
                  </div>
                </div>

                {/* Interactive Bar Chart */}
                <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-52 pt-6">
                  {analytics.dailyStats.map((day, idx) => {
                    const totalHeightPct = Math.max(
                      day.total > 0 ? 12 : 4,
                      Math.round((day.total / maxDailyTotal) * 100)
                    );
                    const checkedOutShare =
                      day.total > 0 ? (day.checkedOut / day.total) * 100 : 0;
                    const insideShare = day.total > 0 ? (day.inside / day.total) * 100 : 0;
                    const isSelected = idx === selectedDayIdx;

                    return (
                      <button
                        key={day.dateStr}
                        type="button"
                        onClick={() => setSelectedDayIdx(idx)}
                        onMouseEnter={() => setSelectedDayIdx(idx)}
                        className={`flex flex-col items-center h-full justify-end group cursor-pointer rounded-lg px-1 py-1 transition-colors ${
                          isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/35'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <span className="text-xs font-mono font-bold tabular-nums text-slate-800 dark:text-slate-200 mb-1.5">
                          {day.total}
                        </span>
                        <div className="w-full max-w-[44px] flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-lg overflow-hidden flex flex-col justify-end transition-all duration-300 ${
                              day.total === 0
                                ? 'bg-slate-200 dark:bg-slate-800'
                                : isSelected
                                  ? 'ring-2 ring-[#0D47A1] ring-offset-1 dark:ring-offset-slate-900'
                                  : ''
                            }`}
                            style={{ height: `${totalHeightPct}%` }}
                          >
                            {day.inside > 0 && (
                              <div
                                className="w-full bg-[#E65100]"
                                style={{ height: `${insideShare}%` }}
                              />
                            )}
                            {day.checkedOut > 0 && (
                              <div
                                className="w-full bg-[#2E7D32]"
                                style={{ height: `${checkedOutShare}%` }}
                              />
                            )}
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mt-2">
                          {day.weekday}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {day.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Day Exact Breakdown */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Selected Day Breakdown</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                    {focusedDay.weekday}, {focusedDay.dateStr}
                  </p>
                </div>
                <div className="flex items-center gap-5 text-sm font-mono tabular-nums">
                  <span>
                    Total: <strong className="text-[#0D47A1] dark:text-sky-400">{focusedDay.total}</strong>
                  </span>
                  <span>
                    Inside: <strong className="text-[#E65100] dark:text-orange-400">{focusedDay.inside}</strong>
                  </span>
                  <span>
                    Checked Out: <strong className="text-[#2E7D32] dark:text-emerald-400">{focusedDay.checkedOut}</strong>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Peak Hours Heatmap */}
          {activeTab === 'hours' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Shift Traffic Distribution
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Gate check-in volume grouped across 5 daily shift windows
                </p>
              </div>

              <div className="space-y-4">
                {analytics.slots.map((slot) => {
                  const pct =
                    analytics.totalAll > 0
                      ? Math.round((slot.count / analytics.totalAll) * 100)
                      : 0;
                  const barWidth =
                    analytics.maxSlotCount > 0
                      ? Math.round((slot.count / analytics.maxSlotCount) * 100)
                      : 0;
                  const isPeak = analytics.maxSlotCount > 0 && slot.count === analytics.maxSlotCount;

                  return (
                    <div key={slot.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {slot.label}
                          </span>
                          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                            ({slot.range})
                          </span>
                          {isPeak && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-950/70 text-[#E65100] dark:text-orange-300 text-[11px] font-bold">
                              <Flame className="w-3 h-3" />
                              Peak
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                          {slot.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isPeak ? 'bg-[#E65100]' : 'bg-[#0D47A1]'
                          }`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 3: Operator Logs Leaderboard */}
          {activeTab === 'operators' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Operator Entry Leaderboard
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Total visitor records logged per gate operator ID
                </p>
              </div>

              {analytics.operators.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                  No operator logs available yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {analytics.operators.map((op, idx) => (
                    <div
                      key={op.operatorId}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-mono font-bold text-sm text-slate-900 dark:text-white truncate">
                            {op.operatorId}
                          </span>
                          {idx === 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-[#2E7D32] dark:text-emerald-300 text-[11px] font-bold shrink-0">
                              <Award className="w-3 h-3" />
                              Top Operator
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                          {op.count} entries ({op.share}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            idx === 0 ? 'bg-[#2E7D32]' : 'bg-[#0D47A1]'
                          }`}
                          style={{ width: `${op.share}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 4: Depts & Purpose */}
          {activeTab === 'depts' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Top 5 Departments */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Top 5 Visited Departments / Gates
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Share of all recorded visits
                  </p>
                </div>

                {analytics.topDepts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No data yet.</p>
                ) : (
                  <div className="space-y-3.5">
                    {analytics.topDepts.map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-100 truncate pr-2">
                            {item.label}
                          </span>
                          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                            {item.count} ({item.pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#0D47A1]"
                            style={{ width: `${Math.max(4, item.pct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top 5 Purposes */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Top 5 Visitor Purposes
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Classification breakdown
                  </p>
                </div>

                {analytics.topPurposes.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No data yet.</p>
                ) : (
                  <div className="space-y-3.5">
                    {analytics.topPurposes.map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-100 truncate pr-2">
                            {item.label}
                          </span>
                          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                            {item.count} ({item.pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2E7D32]"
                            style={{ width: `${Math.max(4, item.pct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
