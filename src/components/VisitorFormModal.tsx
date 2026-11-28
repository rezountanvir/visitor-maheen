import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  UserPlus,
  Layers,
  Clock,
  AlertOctagon,
  Eraser,
  FileText,
  Sparkles,
  Loader2,
  Calendar,
} from 'lucide-react';
import {
  DEPARTMENT_PRESETS,
  PURPOSE_PRESETS,
  VisitorFormInput,
  VisitorRecord,
} from '../types/visitor';
import {
  ddMMyyyyToIso,
  getCurrentTime12h,
  getTodayDDMMYYYY,
  getYesterdayDDMMYYYY,
  isoToDdMMyyyy,
  time12hTo24h,
  time24hTo12h,
} from '../lib/dateUtils';
import { BULK_ENTRY_TEMPLATE, parseBulkVisitorText } from '../lib/bulkParser';

interface VisitorFormModalProps {
  open: boolean;
  editingVisitor: VisitorRecord | null;
  defaultDate: string;
  allVisitors: VisitorRecord[];
  onClose: () => void;
  onSaveSingle: (input: VisitorFormInput, editing: VisitorRecord | null) => Promise<void>;
  onSaveBulk: (items: VisitorFormInput[]) => Promise<void>;
}

type EntryMode = 'single' | 'bulk';

export const VisitorFormModal: React.FC<VisitorFormModalProps> = ({
  open,
  editingVisitor,
  defaultDate,
  allVisitors,
  onClose,
  onSaveSingle,
  onSaveBulk,
}) => {
  const [mode, setMode] = useState<EntryMode>('single');
  const [saving, setSaving] = useState(false);

  // Single Entry State
  const [date, setDate] = useState(defaultDate);
  const [name, setName] = useState('');
  const [comeFrom, setComeFrom] = useState('');
  const [purpose, setPurpose] = useState('');
  const [toDepartment, setToDepartment] = useState('');
  const [inTime, setInTime] = useState(getCurrentTime12h());
  const [outTime, setOutTime] = useState('');
  const [remarks, setRemarks] = useState('');
  const [activeField, setActiveField] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Bulk Entry State
  const [bulkDate, setBulkDate] = useState(defaultDate);
  const [bulkText, setBulkText] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setActiveField(null);

    if (editingVisitor) {
      setMode('single');
      setDate(editingVisitor.date);
      setName(editingVisitor.name);
      setComeFrom(editingVisitor.comeFrom);
      setPurpose(editingVisitor.purpose);
      setToDepartment(editingVisitor.toDepartment);
      setInTime(editingVisitor.inTime || getCurrentTime12h());
      setOutTime(editingVisitor.outTime);
      setRemarks(editingVisitor.remarks);
    } else {
      setMode('single');
      setDate(defaultDate);
      setName('');
      setComeFrom('');
      setPurpose('');
      setToDepartment('');
      setInTime(getCurrentTime12h());
      setOutTime('');
      setRemarks('');
      setBulkDate(defaultDate);
      setBulkText('');
    }
  }, [open, editingVisitor, defaultDate]);

  // Dynamic Form Completion Progress (0% - 100% across 4 core fields)
  const completion = useMemo(() => {
    let filled = 0;
    if (name.trim().length > 0) filled++;
    if (comeFrom.trim().length > 0) filled++;
    if (purpose.trim().length > 0) filled++;
    if (toDepartment.trim().length > 0) filled++;
    const pct = filled * 25;

    const statusLabel =
      pct === 0
        ? 'Enter visitor details to begin'
        : pct === 25
          ? 'Name added — add company, purpose & department'
          : pct === 50
            ? 'Halfway complete'
            : pct === 75
              ? 'Almost ready to register'
              : 'All key fields complete — ready to save';

    return { pct, statusLabel };
  }, [name, comeFrom, purpose, toDepartment]);

  // Historical auto-suggestions sorted by most recent updatedAt
  const sortedHistory = useMemo(
    () => [...allVisitors].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    [allVisitors]
  );

  const nameSuggestions = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (q.length < 2) return [];
    const seen = new Set<string>();
    const results: VisitorRecord[] = [];
    for (const v of sortedHistory) {
      const key = v.name.toLowerCase();
      if (key.includes(q) && key !== q && !seen.has(key)) {
        seen.add(key);
        results.push(v);
        if (results.length >= 5) break;
      }
    }
    return results;
  }, [name, sortedHistory]);

  const fieldSuggestions = useMemo(() => {
    const getMatches = (
      query: string,
      selector: (v: VisitorRecord) => string
    ): string[] => {
      const q = query.trim().toLowerCase();
      if (q.length < 2) return [];
      const seen = new Set<string>();
      const out: string[] = [];
      for (const v of sortedHistory) {
        const val = selector(v).trim();
        const lower = val.toLowerCase();
        if (val && lower.includes(q) && lower !== q && !seen.has(lower)) {
          seen.add(lower);
          out.push(val);
          if (out.length >= 5) break;
        }
      }
      return out;
    };

    return {
      comeFrom: getMatches(comeFrom, (v) => v.comeFrom),
      purpose: getMatches(purpose, (v) => v.purpose),
      toDepartment: getMatches(toDepartment, (v) => v.toDepartment),
      remarks: getMatches(remarks, (v) => v.remarks),
    };
  }, [comeFrom, purpose, toDepartment, remarks, sortedHistory]);

  // Bulk parser live preview
  const parsedBulkVisitors = useMemo(
    () => parseBulkVisitorText(bulkText, bulkDate),
    [bulkText, bulkDate]
  );

  if (!open) return null;

  const handleSelectHistoricalVisitor = (v: VisitorRecord) => {
    setName(v.name);
    if (v.comeFrom) setComeFrom(v.comeFrom);
    if (v.purpose) setPurpose(v.purpose);
    if (v.toDepartment) setToDepartment(v.toDepartment);
    if (v.remarks) setRemarks(v.remarks);
    setActiveField(null);
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError('Visitor Name is required.');
      return;
    }

    setSaving(true);
    try {
      await onSaveSingle(
        {
          date: date || getTodayDDMMYYYY(),
          name: name.trim(),
          comeFrom: comeFrom.trim(),
          purpose: purpose.trim() || 'Official',
          toDepartment: toDepartment.trim() || 'Main Gate',
          inTime: inTime.trim() || getCurrentTime12h(),
          outTime: outTime.trim(),
          remarks: remarks.trim(),
        },
        editingVisitor
      );
      onClose();
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Failed to save visitor record.';
      try {
        const parsed = JSON.parse(msg);
        if (parsed?.error) msg = String(parsed.error);
      } catch {
        // plain string error
      }
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (parsedBulkVisitors.length === 0) {
      setFormError('Enter at least one visitor name or CSV row before saving.');
      return;
    }

    setSaving(true);
    try {
      const cleanItems: VisitorFormInput[] = parsedBulkVisitors.map(
        ({ previewLabel: _ignored, ...rest }) => rest
      );
      await onSaveBulk(cleanItems);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save bulk visitors.');
    } finally {
      setSaving(false);
    }
  };

  const todayStr = getTodayDDMMYYYY();
  const yesterdayStr = getYesterdayDDMMYYYY();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="visitor-form-title"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="visitor-form-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {editingVisitor ? 'Edit Visitor Record' : 'Register Visitor Entry'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Maheen Accessories Ltd. • Gate Entry Register
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher (Only when adding new) */}
        {!editingVisitor && (
          <div className="px-6 pt-4 pb-1">
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode('single');
                  setFormError(null);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  mode === 'single'
                    ? 'bg-white dark:bg-slate-900 text-[#0D47A1] dark:text-sky-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Single Entry
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('bulk');
                  setFormError(null);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  mode === 'bulk'
                    ? 'bg-white dark:bg-slate-900 text-[#0D47A1] dark:text-sky-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Layers className="w-4 h-4" />
                Bulk Entry
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-6 py-4 flex-1">
          {formError && (
            <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 px-4 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              {formError}
            </div>
          )}

          {mode === 'single' ? (
            <form id="single-visitor-form" onSubmit={handleSingleSubmit} className="space-y-4">
              {/* Dynamic Completion Progress Bar */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 p-3.5">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {completion.statusLabel}
                  </span>
                  <span className="font-mono font-bold text-[#0D47A1] dark:text-sky-400 tabular-nums">
                    {completion.pct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      completion.pct === 100
                        ? 'bg-[#2E7D32]'
                        : completion.pct >= 50
                          ? 'bg-[#0D47A1]'
                          : 'bg-[#E65100]'
                    }`}
                    style={{ width: `${completion.pct}%` }}
                  />
                </div>
              </div>

              {/* Date & In Time Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Date (dd.MM.yyyy)
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={ddMMyyyyToIso(date)}
                      onChange={(e) => setDate(isoToDdMMyyyy(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D47A1]"
                    />
                    <span className="mt-1 block text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Formatted: {date}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    In Time (hh:mm a)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={time12hTo24h(inTime)}
                      onChange={(e) => setInTime(time24hTo12h(e.target.value))}
                      className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D47A1]"
                    />
                    <button
                      type="button"
                      onClick={() => setInTime(getCurrentTime12h())}
                      className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                    >
                      Now
                    </button>
                  </div>
                  <span className="mt-1 block text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Recorded: {inTime || '—'}
                  </span>
                </div>
              </div>

              {/* Visitor Name + Smart Auto-Suggestions */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Visitor Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={name}
                  onFocus={() => setActiveField('name')}
                  onChange={(e) => {
                    setName(e.target.value);
                    setActiveField('name');
                  }}
                  placeholder="Enter visitor full name"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D47A1]"
                />
                {activeField === 'name' && nameSuggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D47A1] dark:text-sky-400 mr-1">
                      <Sparkles className="w-3 h-3" /> Auto-fill:
                    </span>
                    {nameSuggestions.map((item) => (
                      <button
                        key={item.docId}
                        type="button"
                        onClick={() => handleSelectHistoricalVisitor(item)}
                        className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-xs font-medium text-[#0D47A1] dark:text-sky-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
                      >
                        {item.name}
                        {item.comeFrom ? ` · ${item.comeFrom}` : ''}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Come From / Company */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Come From (Company / Address)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={comeFrom}
                  onFocus={() => setActiveField('comeFrom')}
                  onChange={(e) => {
                    setComeFrom(e.target.value);
                    setActiveField('comeFrom');
                  }}
                  placeholder="Company name, supplier, or origin address"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D47A1]"
                />
                {activeField === 'comeFrom' && fieldSuggestions.comeFrom.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {fieldSuggestions.comeFrom.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setComeFrom(s);
                          setActiveField(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Purpose + Presets */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Purpose
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={purpose}
                  onFocus={() => setActiveField('purpose')}
                  onChange={(e) => {
                    setPurpose(e.target.value);
                    setActiveField('purpose');
                  }}
                  placeholder="e.g. Official, Delivery, Audit..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D47A1]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PURPOSE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPurpose(preset)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        purpose.toLowerCase() === preset.toLowerCase()
                          ? 'bg-[#0D47A1] border-[#0D47A1] text-white'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                  {activeField === 'purpose' &&
                    fieldSuggestions.purpose
                      .filter(
                        (s) =>
                          !PURPOSE_PRESETS.some((p) => p.toLowerCase() === s.toLowerCase())
                      )
                      .map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setPurpose(s);
                            setActiveField(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs text-[#0D47A1] dark:text-sky-300 cursor-pointer"
                        >
                          {s}
                        </button>
                      ))}
                </div>
              </div>

              {/* To Department / Person + Presets */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  To (Department / Person)
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={toDepartment}
                  onFocus={() => setActiveField('toDepartment')}
                  onChange={(e) => {
                    setToDepartment(e.target.value);
                    setActiveField('toDepartment');
                  }}
                  placeholder="Department or person being visited"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D47A1]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {DEPARTMENT_PRESETS.map((dept) => (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => setToDepartment(dept)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        toDepartment.toLowerCase() === dept.toLowerCase()
                          ? 'bg-[#0D47A1] border-[#0D47A1] text-white'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {dept}
                    </button>
                  ))}
                  {activeField === 'toDepartment' &&
                    fieldSuggestions.toDepartment
                      .filter(
                        (s) =>
                          !DEPARTMENT_PRESETS.some((d) => d.toLowerCase() === s.toLowerCase())
                      )
                      .map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setToDepartment(s);
                            setActiveField(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs text-[#0D47A1] dark:text-sky-300 cursor-pointer"
                        >
                          {s}
                        </button>
                      ))}
                </div>
              </div>

              {/* Out Time with Clear, Not Checked Out, Set Now */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Out Time (Leave empty if currently inside)
                  </label>
                  {outTime && (
                    <span
                      className={`text-xs font-mono font-semibold ${
                        outTime.toLowerCase() === 'not checked out'
                          ? 'text-red-600 dark:text-red-400 font-bold'
                          : 'text-[#2E7D32] dark:text-emerald-400'
                      }`}
                    >
                      {outTime}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="time"
                    value={time12hTo24h(outTime)}
                    onChange={(e) => setOutTime(time24hTo12h(e.target.value))}
                    className="flex-1 min-w-[140px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D47A1]"
                  />
                  <button
                    type="button"
                    onClick={() => setOutTime(getCurrentTime12h())}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-[#2E7D32] hover:bg-[#1b5e20] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Set Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutTime('Not Checked Out')}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <AlertOctagon className="w-3.5 h-3.5" />
                    Not Checked Out
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutTime('')}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              </div>

              {/* Remarks + Historical Suggestions */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Remarks
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={remarks}
                  onFocus={() => setActiveField('remarks')}
                  onChange={(e) => {
                    setRemarks(e.target.value);
                    setActiveField('remarks');
                  }}
                  placeholder="Optional gate pass number, vehicle number, or notes..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D47A1] resize-none"
                />
                {activeField === 'remarks' && fieldSuggestions.remarks.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {fieldSuggestions.remarks.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setRemarks(s);
                          setActiveField(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </form>
          ) : (
            /* Bulk Entry Mode */
            <form id="bulk-visitor-form" onSubmit={handleBulkSubmit} className="space-y-4">
              {/* Target Date Selector Card */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#0D47A1] dark:text-sky-400" />
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Target Register Date
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        All bulk entries will be filed under {bulkDate}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkDate(todayStr)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        bulkDate === todayStr
                          ? 'bg-[#0D47A1] border-[#0D47A1] text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkDate(yesterdayStr)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        bulkDate === yesterdayStr
                          ? 'bg-[#0D47A1] border-[#0D47A1] text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      Yesterday
                    </button>
                    <input
                      type="date"
                      value={ddMMyyyyToIso(bulkDate)}
                      onChange={(e) => setBulkDate(isoToDdMMyyyy(e.target.value))}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Bulk Textarea + Template / Clear Helpers */}
              <div>
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Visitor Names or CSV Rows
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkText(BULK_ENTRY_TEMPLATE)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Template
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkText('')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      Clear
                    </button>
                  </div>
                </div>
                <textarea
                  rows={7}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`Paste visitor names (one per line or comma-separated):\nRahim Uddin\nKarim Mia\n\nOr full CSV / numbered rows:\nSL, Name, Come From, Purpose, To, In Time, Out Time, Remarks`}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-3 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D47A1]"
                />
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Names-only rows automatically default to Purpose: <strong>Official</strong> and To: <strong>Main Gate</strong>.
                </p>
              </div>

              {/* Live Parser Indicator & Preview */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-900/70">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Live Parse Preview
                  </span>
                  <span className="text-xs font-mono font-bold text-[#0D47A1] dark:text-sky-400 tabular-nums">
                    {parsedBulkVisitors.length} visitor{parsedBulkVisitors.length === 1 ? '' : 's'} detected
                  </span>
                </div>

                {parsedBulkVisitors.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Start typing or click <strong>Template</strong> to preview parsed entries.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                    {parsedBulkVisitors.map((item, idx) => (
                      <div
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
                      >
                        <span className="font-mono text-slate-400 mr-1.5">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold">{item.name}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {' '}
                          · {item.purpose} · {item.toDepartment}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form={mode === 'single' ? 'single-visitor-form' : 'bulk-visitor-form'}
            disabled={saving || (mode === 'bulk' && parsedBulkVisitors.length === 0)}
            className="px-5 py-2.5 rounded-xl bg-[#0D47A1] hover:bg-[#0a3880] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {editingVisitor
              ? 'Save Changes'
              : mode === 'single'
                ? 'Register Visitor'
                : `Save ${parsedBulkVisitors.length} Visitor${parsedBulkVisitors.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </div>
  );
};
