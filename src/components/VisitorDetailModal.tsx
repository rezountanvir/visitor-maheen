import React, { useState } from 'react';
import {
  X,
  LogOut,
  AlertOctagon,
  Pencil,
  Trash2,
  Calendar,
  Clock,
  Building2,
  Briefcase,
  MapPin,
  FileText,
  UserCheck,
  Loader2,
} from 'lucide-react';
import { VisitorRecord } from '../types/visitor';
import { isNotCheckedOut, isVisitorInside } from '../lib/dateUtils';

interface VisitorDetailModalProps {
  visitor: VisitorRecord | null;
  serialNumber: number;
  onClose: () => void;
  onQuickCheckOut: (visitor: VisitorRecord) => Promise<void>;
  onMarkNotCheckedOut: (visitor: VisitorRecord) => Promise<void>;
  onEdit: (visitor: VisitorRecord) => void;
  onDelete: (visitor: VisitorRecord) => Promise<void>;
}

export const VisitorDetailModal: React.FC<VisitorDetailModalProps> = ({
  visitor,
  serialNumber,
  onClose,
  onQuickCheckOut,
  onMarkNotCheckedOut,
  onEdit,
  onDelete,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  if (!visitor) return null;

  const inside = isVisitorInside(visitor.outTime);
  const notOut = isNotCheckedOut(visitor.outTime);

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  };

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
        aria-labelledby="visitor-detail-title"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <span>SL #{String(serialNumber).padStart(2, '0')}</span>
              <span>·</span>
              <span
                className={
                  inside
                    ? 'text-[#E65100] dark:text-orange-400 font-semibold font-sans'
                    : notOut
                      ? 'text-red-600 dark:text-red-400 font-bold font-sans'
                      : 'text-[#2E7D32] dark:text-emerald-400 font-semibold font-sans'
                }
              >
                {inside ? 'Currently Inside' : notOut ? 'Not Checked Out' : 'Checked Out'}
              </span>
            </div>
            <h2
              id="visitor-detail-title"
              className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 break-words"
            >
              {visitor.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close visitor details"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Details Grid */}
        <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Come From / Company</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {visitor.comeFrom || 'Not specified'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Briefcase className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Purpose</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {visitor.purpose || 'Not specified'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">To (Department / Person)</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {visitor.toDepartment || 'Not specified'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Register Date</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                  {visitor.date}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#0D47A1] dark:text-sky-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">In Time</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                  {visitor.inTime || '—'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <LogOut className="w-4 h-4 text-[#2E7D32] dark:text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Out Time</p>
                <p
                  className={`font-mono font-semibold mt-0.5 tabular-nums ${
                    notOut
                      ? 'text-red-600 dark:text-red-400 font-bold'
                      : inside
                        ? 'text-[#E65100] dark:text-orange-400'
                        : 'text-[#2E7D32] dark:text-emerald-400'
                  }`}
                >
                  {inside ? 'Still Inside' : visitor.outTime}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3 text-sm">
            <div className="flex items-start gap-2.5">
              <FileText className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Remarks</p>
                <p className="text-slate-800 dark:text-slate-200 mt-0.5">
                  {visitor.remarks || 'No remarks recorded.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <UserCheck className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Entered By (Operator ID)</p>
                <p className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                  {visitor.enteredBy || 'Unknown'}
                </p>
              </div>
            </div>
          </div>

          {/* Delete Confirmation Box */}
          {confirmDelete && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-4">
              <p className="text-sm font-bold text-red-900 dark:text-red-200">
                Permanently delete this visitor entry?
              </p>
              <p className="text-xs text-red-700 dark:text-red-300 mt-1">
                This action removes the record for <strong>{visitor.name}</strong> from Firestore and cannot be undone.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => runAction('delete', () => onDelete(visitor))}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busyAction === 'delete' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('checkout', () => onQuickCheckOut(visitor))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2E7D32] hover:bg-[#1b5e20] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'checkout' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              Quick Check Out
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('notout', () => onMarkNotCheckedOut(visitor))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'notout' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <AlertOctagon className="w-3.5 h-3.5" />
              )}
              Mark Not Checked Out
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onEdit(visitor)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => setConfirmDelete((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
