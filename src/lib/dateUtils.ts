/**
 * Date & Time utilities formatted strictly for Maheen Accessories Ltd. Visitor Register.
 * - Date format: dd.MM.yyyy (e.g. "26.11.2026")
 * - Time format: hh:mm a lowercase am/pm (e.g. "08:56 am")
 */

export function formatDateDDMMYYYY(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function getTodayDDMMYYYY(): string {
  return formatDateDDMMYYYY(new Date());
}

export function getYesterdayDDMMYYYY(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatDateDDMMYYYY(d);
}

/** Convert dd.MM.yyyy to YYYY-MM-DD for <input type="date"> */
export function ddMMyyyyToIso(dateStr: string): string {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(dateStr.trim());
  if (!match) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/** Convert YYYY-MM-DD from <input type="date"> to dd.MM.yyyy */
export function isoToDdMMyyyy(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return getTodayDDMMYYYY();
  return `${match[3]}.${match[2]}.${match[1]}`;
}

/** Parse dd.MM.yyyy into a local Date object (midnight) */
export function parseDDMMYYYY(dateStr: string): Date | null {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(dateStr.trim());
  if (!match) return null;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const year = parseInt(match[3], 10);
  const d = new Date(year, month, day);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

/** Shift a dd.MM.yyyy date string by deltaDays */
export function shiftDateDDMMYYYY(dateStr: string, deltaDays: number): string {
  const parsed = parseDDMMYYYY(dateStr) ?? new Date();
  parsed.setDate(parsed.getDate() + deltaDays);
  return formatDateDDMMYYYY(parsed);
}

/** Format a Date into 12-hour hh:mm a (e.g., "08:56 am") */
export function formatTime12h(date: Date): string {
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${suffix}`;
}

export function getCurrentTime12h(): string {
  return formatTime12h(new Date());
}

/** Convert 12-hour "hh:mm am/pm" to 24-hour "HH:mm" for <input type="time"> */
export function time12hTo24h(timeStr: string): string {
  if (!timeStr) return '';
  const trimmed = timeStr.trim();
  if (trimmed.toLowerCase() === 'not checked out') return '';

  const match12 = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(trimmed);
  if (match12) {
    let h = parseInt(match12[1], 10);
    const m = match12[2];
    const period = match12[3].toLowerCase();
    if (period === 'pm' && h < 12) h += 12;
    if (period === 'am' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m}`;
  }

  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24) {
    const h = Math.min(23, Math.max(0, parseInt(match24[1], 10)));
    const m = Math.min(59, Math.max(0, parseInt(match24[2], 10)));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  return '';
}

/** Convert 24-hour "HH:mm" from <input type="time"> to "hh:mm am/pm" */
export function time24hTo12h(time24: string): string {
  if (!time24) return '';
  const match = /^(\d{1,2}):(\d{2})$/.exec(time24.trim());
  if (!match) return time24;
  let h = parseInt(match[1], 10);
  const m = match[2];
  const suffix = h >= 12 ? 'pm' : 'am';
  h = h % 12;
  if (h === 0) h = 12;
  return `${String(h).padStart(2, '0')}:${m} ${suffix}`;
}

/** Parse "hh:mm a" or "HH:mm" into minutes since midnight (0..1439), or -1 if invalid */
export function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr) return -1;
  const trimmed = timeStr.trim();
  if (!trimmed || trimmed.toLowerCase() === 'not checked out') return -1;

  const match12 = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(trimmed);
  if (match12) {
    let h = parseInt(match12[1], 10);
    const m = parseInt(match12[2], 10);
    const period = match12[3].toLowerCase();
    if (h < 1 || h > 12 || m < 0 || m > 59) return -1;
    if (period === 'pm' && h < 12) h += 12;
    if (period === 'am' && h === 12) h = 0;
    return h * 60 + m;
  }

  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24) {
    const h = parseInt(match24[1], 10);
    const m = parseInt(match24[2], 10);
    if (h < 0 || h > 23 || m < 0 || m > 59) return -1;
    return h * 60 + m;
  }

  return -1;
}

/** Compute stay duration in minutes if both inTime and outTime are valid times */
export function computeStayMinutes(inTime: string, outTime: string): number | null {
  const start = parseTimeToMinutes(inTime);
  const end = parseTimeToMinutes(outTime);
  if (start < 0 || end < 0) return null;
  let diff = end - start;
  if (diff < 0) {
    // Handles crossing midnight
    diff += 24 * 60;
  }
  return diff;
}

/** Check if a visitor currently inside today has stayed longer than 4 hours (240 minutes) */
export function isOverstayToday(date: string, inTime: string, outTime: string): boolean {
  if (outTime && outTime.trim() !== '') return false;
  if (date !== getTodayDDMMYYYY()) return false;
  const inMin = parseTimeToMinutes(inTime);
  if (inMin < 0) return false;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return nowMin - inMin > 240;
}

/** Get an array of the past N days ending today, oldest first */
export function getPastNDays(n: number): { dateStr: string; shortLabel: string; weekday: string }[] {
  const result: { dateStr: string; shortLabel: string; weekday: string }[] = [];
  const today = new Date();
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    result.push({
      dateStr: formatDateDDMMYYYY(d),
      shortLabel: `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]}`,
      weekday: weekdays[d.getDay()],
    });
  }
  return result;
}

/** Format human-readable timestamp for export footers and sync labels */
export function formatGeneratedTimestamp(date: Date = new Date()): string {
  return `${formatDateDDMMYYYY(date)} at ${formatTime12h(date)}`;
}

/** Determine whether a visitor is currently inside (outTime empty) */
export function isVisitorInside(outTime: string): boolean {
  return !outTime || outTime.trim() === '';
}

/** Determine whether outTime explicitly represents "Not Checked Out" */
export function isNotCheckedOut(outTime: string): boolean {
  return outTime.trim().toLowerCase() === 'not checked out';
}
