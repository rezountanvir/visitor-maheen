import { VisitorFormInput } from '../types/visitor';
import { getCurrentTime12h, time24hTo12h } from './dateUtils';

export interface ParsedBulkVisitor extends VisitorFormInput {
  previewLabel: string;
}

function normalizeTimeValue(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.toLowerCase() === 'not checked out') return 'Not Checked Out';
  if (/^\d{1,2}:\d{2}\s*(am|pm)$/i.test(trimmed)) {
    const match = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(trimmed)!;
    return `${String(parseInt(match[1], 10)).padStart(2, '0')}:${match[2]} ${match[3].toLowerCase()}`;
  }
  if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
    return time24hTo12h(trimmed);
  }
  return trimmed.slice(0, 20);
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function looksLikeHeaderRow(parts: string[]): boolean {
  const joined = parts.join(' ').toLowerCase();
  return (
    (joined.includes('visitor') && joined.includes('purpose')) ||
    (joined.includes('name') && joined.includes('come from')) ||
    (joined.includes('sl') && joined.includes('in time'))
  );
}

function looksLikeTimeCell(val: string): boolean {
  const t = val.trim().toLowerCase();
  return (
    /^\d{1,2}:\d{2}\s*(am|pm)?$/i.test(t) ||
    t === 'not checked out'
  );
}

/**
 * Parses bulk visitor text supporting:
 * 1. Names only (newline or comma separated) -> Purpose = "Official", To = "Main Gate"
 * 2. Full CSV rows: Name, Come From, Purpose, To, In Time, Out Time, Remarks
 * 3. Numbered CSV rows: SL, Name, Come From, Purpose, To, In Time, Out Time, Remarks
 */
export function parseBulkVisitorText(rawText: string, targetDate: string): ParsedBulkVisitor[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const defaultTime = getCurrentTime12h();
  const parsed: ParsedBulkVisitor[] = [];

  for (const line of lines) {
    const parts = splitCsvLine(line);
    if (looksLikeHeaderRow(parts)) continue;

    // Single line with no comma -> simple single visitor name
    if (parts.length === 1) {
      const cleanedName = parts[0].replace(/^\d+[.)]\s*/, '').trim();
      if (!cleanedName) continue;
      parsed.push({
        date: targetDate,
        name: cleanedName.slice(0, 150),
        comeFrom: '',
        purpose: 'Official',
        toDepartment: 'Main Gate',
        inTime: defaultTime,
        outTime: '',
        remarks: '',
        previewLabel: cleanedName,
      });
      continue;
    }

    // Check if the line is a comma-separated list of names only (no structured columns)
    // Heuristic: if there are 2+ parts, none is a number prefix, none looks like a time,
    // and lines.length === 1 (e.g. "Rahim Uddin, Karim Mia, Hasan Ali") or every part has no purpose keyword
    const firstIsSerial = /^\d+$/.test(parts[0]);
    const effectiveParts = firstIsSerial ? parts.slice(1) : parts;
    if (effectiveParts.length === 0 || !effectiveParts[0]) continue;

    const knownPurposes = ['official', 'personal', 'delivery', 'interview', 'audit', 'meeting', 'visit', 'supplier', 'buyer', 'inspection'];
    const knownDepts = ['admin', 'hr', 'it', 'production', 'store', 'accounts', 'security', 'main gate', 'md', 'gm', 'commercial', 'merchandising', 'qc', 'qa'];

    const hasStructuredHint =
      firstIsSerial ||
      effectiveParts.length >= 4 && effectiveParts.some((p) => looksLikeTimeCell(p)) ||
      (effectiveParts.length >= 3 &&
        (knownPurposes.includes(effectiveParts[2].toLowerCase()) ||
          (effectiveParts[3] && knownDepts.includes(effectiveParts[3].toLowerCase()))));

    // If user pasted comma-separated names on one line (e.g. "Tanvir Ahmed, Rahim Mia, Karim")
    if (!hasStructuredHint && effectiveParts.length >= 2 && !looksLikeTimeCell(effectiveParts[effectiveParts.length - 1])) {
      // Distinguish "Name, Company" vs "Name 1, Name 2, Name 3"
      // If all parts look like plain names without company suffixes or there are 2+ names without purpose/dept:
      const companyPattern = /\b(ltd|limited|corp|inc|tex|garments|accessories|courier|express|enterprise|traders|group|industries|bank|logistics)\b/i;
      const looksLikeNameCompanyPair = effectiveParts.length === 2 && companyPattern.test(effectiveParts[1]);

      if (!looksLikeNameCompanyPair && effectiveParts.every((p) => !companyPattern.test(p)) && lines.length === 1) {
        for (const nameItem of effectiveParts) {
          const clean = nameItem.replace(/^\d+[.)]\s*/, '').trim();
          if (!clean) continue;
          parsed.push({
            date: targetDate,
            name: clean.slice(0, 150),
            comeFrom: '',
            purpose: 'Official',
            toDepartment: 'Main Gate',
            inTime: defaultTime,
            outTime: '',
            remarks: '',
            previewLabel: clean,
          });
        }
        continue;
      }
    }

    // Structured row: Name, Come From, Purpose, To, In Time, Out Time, Remarks
    const name = effectiveParts[0].replace(/^\d+[.)]\s*/, '').trim().slice(0, 150);
    if (!name) continue;
    const comeFrom = (effectiveParts[1] || '').trim().slice(0, 200);
    const purpose = (effectiveParts[2] || 'Official').trim().slice(0, 150) || 'Official';
    const toDepartment = (effectiveParts[3] || 'Main Gate').trim().slice(0, 150) || 'Main Gate';
    const inTime = normalizeTimeValue(effectiveParts[4] || '', defaultTime);
    const outTime = effectiveParts[5] ? normalizeTimeValue(effectiveParts[5], '') : '';
    const remarks = effectiveParts.slice(6).join(', ').trim().slice(0, 500);

    parsed.push({
      date: targetDate,
      name,
      comeFrom,
      purpose,
      toDepartment,
      inTime,
      outTime,
      remarks,
      previewLabel: comeFrom ? `${name} (${comeFrom})` : name,
    });
  }

  return parsed;
}

export const BULK_ENTRY_TEMPLATE = `1, Md. Kamal Hossain, Apex Logistics Ltd., Delivery, Store, 09:15 am, 10:30 am, Carton sample delivery
2, Farhana Rahman, Intertek Bangladesh, Audit, Production, 10:00 am, , Quality compliance inspection
3, Tariqul Islam, Prime Bank PLC, Official, Accounts, 11:20 am, 12:15 pm, LC documentation`;
