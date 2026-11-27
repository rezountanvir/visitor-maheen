import React, { useEffect, useState } from 'react';
import { X, UserPlus, ShieldCheck, ShieldOff, Trash2, Loader2 } from 'lucide-react';
import { AppUserRecord, AppUserSession } from '../types/visitor';
import {
  createOperatorAccountOnline,
  deleteOperatorAccountOnline,
  subscribeAllOperators,
  updateOperatorStatusOnline,
} from '../lib/visitorService';

interface OperatorsModalProps {
  open: boolean;
  currentSession: AppUserSession;
  isOnline: boolean;
  onClose: () => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const OperatorsModal: React.FC<OperatorsModalProps> = ({
  open,
  currentSession,
  isOnline,
  onClose,
  onNotify,
}) => {
  const [operators, setOperators] = useState<AppUserRecord[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [userId, setUserId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Security Guard');
  const [branchOrGate, setBranchOrGate] = useState('Main Gate');

  useEffect(() => {
    if (!open) return;
    const unsub = subscribeAllOperators(
      (list) => setOperators(list),
      (err) => onNotify(`Failed to load operators: ${err.message}`, 'error')
    );
    return () => unsub();
  }, [open, onNotify]);

  if (!open) return null;

  const handleAddOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      onNotify('Internet connection required to add an operator.', 'warning');
      return;
    }
    if (!fullName.trim() || userId.trim().length < 2 || password.length < 4) {
      onNotify('Full Name, User ID (2+ chars), and Password (4+ chars) are required.', 'warning');
      return;
    }

    setSaving(true);
    try {
      await createOperatorAccountOnline({
        fullName: fullName.trim(),
        userId: userId.trim(),
        username: (username.trim() || userId.trim()).toLowerCase(),
        password,
        role,
        branchOrGate: branchOrGate.trim() || 'Main Gate',
      });
      onNotify(`Operator ${fullName.trim()} added successfully.`, 'success');
      setFullName('');
      setUserId('');
      setUsername('');
      setPassword('');
      setRole('Security Guard');
      setBranchOrGate('Main Gate');
      setShowAdd(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create operator.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (op: AppUserRecord) => {
    if (!isOnline) {
      onNotify('Internet connection required to update operator status.', 'warning');
      return;
    }
    const nextStatus = op.status === 'Active' ? 'Suspended' : 'Active';
    try {
      await updateOperatorStatusOnline(op.docId, nextStatus);
      onNotify(`${op.fullName} marked as ${nextStatus}.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  const handleDelete = async (op: AppUserRecord) => {
    if (op.docId === currentSession.docId) {
      onNotify('You cannot delete your own active admin account.', 'warning');
      return;
    }
    try {
      await deleteOperatorAccountOnline(op.docId);
      onNotify(`Operator ${op.fullName} deleted.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete operator.', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Operator Accounts (<span className="font-mono">{operators.length}</span>)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Suspending an account revokes their active session in real time
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdd((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D47A1] hover:bg-[#0a3880] text-white text-xs font-semibold cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {showAdd ? 'Hide Form' : 'Add Operator'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close operator accounts"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6 space-y-5 flex-1">
          {showAdd && (
            <form
              onSubmit={handleAddOperator}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-3"
            >
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                New Gate Operator
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name *"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  required
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="User ID (e.g. GUARD-02) *"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username (optional)"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 4 chars) *"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Security Guard">Security Guard</option>
                  <option value="Gate Supervisor">Gate Supervisor</option>
                  <option value="Admin">Admin</option>
                </select>
                <input
                  type="text"
                  value={branchOrGate}
                  onChange={(e) => setBranchOrGate(e.target.value)}
                  placeholder="Gate / Branch (e.g. Main Gate)"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2E7D32] hover:bg-[#1b5e20] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Operator
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {operators.map((op) => {
              const isSelf = op.docId === currentSession.docId;
              const active = op.status === 'Active' && op.isActive;
              return (
                <div
                  key={op.docId}
                  className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {op.fullName}
                      </p>
                      <span
                        className={`text-xs font-semibold ${
                          active
                            ? 'text-[#2E7D32] dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {active ? 'Active' : 'Suspended'}
                      </span>
                      {isSelf && (
                        <span className="text-[11px] font-mono text-slate-400">(You)</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                      ID: {op.userId} · {op.role} · {op.branchOrGate}
                    </p>
                  </div>

                  {!isSelf && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(op)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                            : 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                        }`}
                      >
                        {active ? (
                          <>
                            <ShieldOff className="w-3.5 h-3.5" />
                            Suspend
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Activate
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(op)}
                        aria-label={`Delete ${op.fullName}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
