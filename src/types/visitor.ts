export interface VisitorRecord {
  docId: string;
  id: number;
  date: string; // dd.MM.yyyy
  name: string;
  comeFrom: string;
  purpose: string;
  toDepartment: string;
  inTime: string; // hh:mm a
  outTime: string; // hh:mm a | "" | "Not Checked Out"
  remarks: string;
  enteredBy: string;
  updatedAt: number;
}

export interface VisitorFormInput {
  date: string;
  name: string;
  comeFrom: string;
  purpose: string;
  toDepartment: string;
  inTime: string;
  outTime: string;
  remarks: string;
}

export interface AppUserSession {
  docId: string;
  username: string;
  userId: string;
  email?: string;
  fullName: string;
  role: string;
  branchOrGate: string;
  status: 'Active' | 'Suspended';
  isActive: boolean;
  loginTimestamp: number;
}

export interface AppUserRecord {
  docId: string;
  username: string;
  userId: string;
  email: string;
  fullName: string;
  role: string;
  branchOrGate: string;
  status: 'Active' | 'Suspended';
  isActive: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export type SyncStatus = 'connected' | 'syncing' | 'offline';

export type ViewMode = 'card' | 'spreadsheet';

export type KpiCategory = 'total' | 'inside' | 'checked_out';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

export const PURPOSE_PRESETS = [
  'Official',
  'Personal',
  'Delivery',
  'Interview',
  'Audit',
] as const;

export const DEPARTMENT_PRESETS = [
  'Admin',
  'HR',
  'IT',
  'Production',
  'Store',
  'Accounts',
  'Security',
] as const;

export interface WhatsAppConfig {
  phoneNumber: string; // Digits only with country code, e.g. 8801712345678
  updatedBy?: string;
  updatedAt?: number;
}

export function isOperatorAdmin(session: AppUserSession | null | undefined): boolean {
  if (!session) return false;
  return (
    /admin/i.test(session.role || '') ||
    /admin/i.test(session.username || '') ||
    /admin/i.test(session.fullName || '')
  );
}
