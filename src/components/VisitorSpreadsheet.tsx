import React, { useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, LogOut } from 'lucide-react';
import { VisitorRecord } from '../types/visitor';
import { isNotCheckedOut, isVisitorInside } from '../lib/dateUtils';

interface VisitorSpreadsheetProps {
  visitors: VisitorRecord[];
  loading: boolean;
  isGlobalSearch?: boolean;
  selectedDate: string;
  onSelectVisitor: (visitor: VisitorRecord) => void;
  onQuickCheckOut: (visitor: VisitorRecord) => void;
}

const ZOOM_STEPS = [75, 90, 100, 115, 130];

export const VisitorSpreadsheet: React.FC<VisitorSpreadsheetProps> = ({
  visitors,
  loading,
  isGlobalSearch = false,
  selectedDate,
  onSelectVisitor,
  onQuickCheckOut,
}) => {
  const [zoomIndex, setZoomIndex] = useState(2); // 100%
  const zoomPercent = ZOOM_STEPS[zoomIndex];

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {/* Spreadsheet Toolbar with Zoom Controls */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            Official 9-Column Register Sheet
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{visitors.length} row(s)</span>
          <span className="hidden sm:inline" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
            Click any row to inspect or edit
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
            disabled={zoomIndex === 0}
            aria-label="Zoom out table"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums w-12 text-center">
            {zoomPercent}%
          </span>
          <button
            type="button"
            onClick={() => setZoomIndex((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
            disabled={zoomIndex === ZOOM_STEPS.length - 1}
            aria-label="Zoom in table"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          {zoomIndex !== 2 && (
            <button
              type="button"
              onClick={() => setZoomIndex(2)}
              aria-label="Reset zoom"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Scroll Container with Sticky Header */}
      <div className="overflow-x-auto max-h-[68vh]">
        <div style={{ fontSize: `${zoomPercent}%` }}>
          <table className="w-full min-w-[1000px] border-collapse text-left">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-[0.76em] font-bold">
                <th className="border-b border-r border-slate-300 dark:border-slate-700 px-3 py-3 text-center w-16 whitespace-nowrap">
                  SL NO
                </th>
                <th className="border-b border-r border-slate-300 dark:border-slate-700 px-3 py-3 text-center w-28 whitespace-nowrap">
                  Date
                </th>
                <th className="border-b border-r border-slate-300 dark:border-slate-700 px-3 py-3 whitespace-nowrap min-w-[185px]">
                  Visitor/Guest -Name
                </th>
                <th className="border-b border-r border-slate-300 dark:border-slate-700 px-3 py-3 whitespace-nowrap min-w-[170px]">
                  Come From
                </th>
                <th className="border-b border-r border-slate-300 dark:border-slate-700 px-3 py-3 whitespace-nowrap min-w-[125px]">
                  Purpose
                </th>
                <th className="border-b border-r border-slate-300 dark:border-slate-700 px-3 py-3 whitespace-nowrap min-w-[125px]">
                  To
                </th>
                <th className="border-b border-r border-slate-300 dark:border-slate-700 px-3 py-3 text-center w-28 whitespace-nowrap">
                  In Time
                </th>
                <th className="border-b border-r border-slate-300 dark:border-slate-700 px-3 py-3 text-center w-40 whitespace-nowrap">
                  Out Time
                </th>
                <th className="border-b border-slate-300 dark:border-slate-700 px-3 py-3 whitespace-nowrap min-w-[165px]">
                  Remarks
                </th>
              </tr>
            </thead>
            <tbody className="text-[0.84em] text-slate-800 dark:text-slate-200 divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                [1, 2, 3, 4, 5].map((n) => (
                  <tr key={n} className="animate-pulse">
                    {Array.from({ length: 9 }).map((_, c) => (
                      <td
                        key={c}
                        className="border-r last:border-r-0 border-slate-200 dark:border-slate-800 px-3 py-3"
                      >
                        <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : visitors.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    {isGlobalSearch
                      ? 'No matching visitor records found across the database.'
                      : `No visitor records found for ${selectedDate}.`}
                  </td>
                </tr>
              ) : (
                visitors.map((visitor, idx) => {
                  const notOut = isNotCheckedOut(visitor.outTime);
                  const inside = isVisitorInside(visitor.outTime);

                  return (
                    <tr
                      key={visitor.docId}
                      onClick={() => onSelectVisitor(visitor)}
                      className="group even:bg-slate-50/70 dark:even:bg-slate-800/30 hover:bg-blue-50/70 dark:hover:bg-blue-950/35 transition-colors cursor-pointer"
                    >
                      <td className="border-r border-slate-200 dark:border-slate-800 px-3 py-2.5 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="border-r border-slate-200 dark:border-slate-800 px-3 py-2.5 text-center font-mono tabular-nums whitespace-nowrap">
                        {visitor.date}
                      </td>
                      <td className="border-r border-slate-200 dark:border-slate-800 px-3 py-2.5 font-bold text-slate-900 dark:text-white">
                        {visitor.name}
                      </td>
                      <td className="border-r border-slate-200 dark:border-slate-800 px-3 py-2.5">
                        {visitor.comeFrom || '-'}
                      </td>
                      <td className="border-r border-slate-200 dark:border-slate-800 px-3 py-2.5">
                        {visitor.purpose || '-'}
                      </td>
                      <td className="border-r border-slate-200 dark:border-slate-800 px-3 py-2.5">
                        {visitor.toDepartment || '-'}
                      </td>
                      <td className="border-r border-slate-200 dark:border-slate-800 px-3 py-2.5 text-center font-mono tabular-nums whitespace-nowrap">
                        {visitor.inTime || '-'}
                      </td>
                      <td
                        className={`border-r border-slate-200 dark:border-slate-800 px-3 py-2.5 text-center font-mono tabular-nums whitespace-nowrap ${
                          notOut
                            ? 'font-bold text-red-600 dark:text-red-400'
                            : inside
                              ? 'text-[#E65100] dark:text-orange-400 font-sans'
                              : 'text-[#2E7D32] dark:text-emerald-400 font-medium'
                        }`}
                      >
                        {inside ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="font-semibold">Inside</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onQuickCheckOut(visitor);
                              }}
                              title="Quick Check Out"
                              className="opacity-85 group-hover:opacity-100 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2E7D32] hover:bg-[#1b5e20] text-white text-[11px] font-sans font-semibold transition-colors cursor-pointer"
                            >
                              <LogOut className="w-3 h-3" />
                              Out
                            </button>
                          </div>
                        ) : (
                          visitor.outTime
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                        {visitor.remarks || ''}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
