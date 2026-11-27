import React from 'react';
import { X, ChevronRight, Clock } from 'lucide-react';
import { KpiCategory, VisitorRecord } from '../types/visitor';
import { isNotCheckedOut, isVisitorInside } from '../lib/dateUtils';

interface KpiFilterModalProps {
  category: KpiCategory | null;
  selectedDate: string;
  visitors: VisitorRecord[];
  onClose: () => void;
  onSelectVisitor: (visitor: VisitorRecord) => void;
}

export const KpiFilterModal: React.FC<KpiFilterModalProps> = ({
  category,
  selectedDate,
  visitors,
  onClose,
  onSelectVisitor,
}) => {
  if (!category) return null;

  const metaMap: Record<KpiCategory, { title: string; accent: string; emptyText: string }> = {
    total: {
      title: 'Total Visitors',
      accent: 'text-[#0D47A1] dark:text-sky-400',
      emptyText: `No visitors registered on ${selectedDate}.`,
    },
    inside: {
      title: 'Currently Inside',
      accent: 'text-[#E65100] dark:text-orange-400',
      emptyText: `No visitors are currently inside on ${selectedDate}.`,
    },
    checked_out: {
      title: 'Checked Out',
      accent: 'text-[#2E7D32] dark:text-emerald-400',
      emptyText: `No visitors have checked out yet on ${selectedDate}.`,
    },
  };

  const info = metaMap[category];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className={`text-lg font-bold ${info.accent}`}>
              {info.title} ({visitors.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
              Date: {selectedDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filtered list"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {visitors.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-slate-500 dark:text-slate-400">
              {info.emptyText}
            </div>
          ) : (
            visitors.map((visitor, idx) => {
              const inside = isVisitorInside(visitor.outTime);
              const notOut = isNotCheckedOut(visitor.outTime);

              return (
                <button
                  key={visitor.docId}
                  type="button"
                  onClick={() => onSelectVisitor(visitor)}
                  className="w-full px-6 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {visitor.name}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {visitor.comeFrom || 'Walk-in'} · {visitor.purpose || 'Official'} · To: {visitor.toDepartment || 'Main Gate'}
                    </p>
                    <div className="flex items-center gap-2 mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>In: {visitor.inTime}</span>
                      <span>/</span>
                      <span
                        className={
                          notOut
                            ? 'font-bold text-red-600 dark:text-red-400'
                            : inside
                              ? 'text-[#E65100] dark:text-orange-400'
                              : 'text-[#2E7D32] dark:text-emerald-400'
                        }
                      >
                        Out: {inside ? 'Inside' : visitor.outTime}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
