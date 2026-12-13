import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  getDbOrThrow,
  firebaseConfigError,
  firebaseConfigMeta,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  type AppUserRecord,
  type AppUserSession,
  type VisitorFormInput,
  type VisitorRecord,
  type WhatsAppConfig,
} from '../types/visitor';
import { getCurrentTime12h, getTodayDDMMYYYY } from './dateUtils';
import { sanitizeWhatsAppNumber } from './exportUtils';

const VISITORS_COLLECTION = 'visitors';
const APP_USERS_COLLECTION = 'app_users';
const APP_SETTINGS_COLLECTION = 'app_settings';
const WHATSAPP_SETTING_DOC = 'whatsapp';
const WHATSAPP_LOCAL_STORAGE_KEY = 'maheen_visitor_whatsapp_config_v1';

function safeString(value: unknown, maxLen: number): string {
  if (typeof value === 'string') return value.trim().slice(0, maxLen);
  if (typeof value === 'number') return String(value).slice(0, maxLen);
  return '';
}

function safeNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

/**
 * Normalize a cross-platform Firestore visitor document supporting both
 * human-readable paper-register keys and camelCase/snake_case keys.
 */
export function normalizeVisitorDoc(docId: string, data: DocumentData): VisitorRecord {
  const numericId = safeNumber(
    data.id ?? data['SL No'] ?? data.sl_no ?? docId,
    Date.now()
  );

  return {
    docId,
    id: numericId,
    date: safeString(data.date ?? data['Date'], 20) || getTodayDDMMYYYY(),
    name: safeString(data.name ?? data['Visitor Name'] ?? data.visitor_name, 150),
    comeFrom: safeString(
      data.comeFrom ?? data['Come From/Company Name'] ?? data.come_from,
      200
    ),
    purpose: safeString(data.purpose ?? data['Purpose'], 150),
    toDepartment: safeString(data.toDepartment ?? data['To'] ?? data.to, 150),
    inTime: safeString(data.inTime ?? data['In Time'] ?? data.in_time, 20),
    outTime: safeString(data.outTime ?? data['Out Time'] ?? data.out_time, 30),
    remarks: safeString(data.remarks ?? data['Remark'] ?? data.remark, 500),
    enteredBy: safeString(
      data.enteredBy ?? data['Entered By'] ?? data.userId,
      128
    ),
    updatedAt: safeNumber(data.updatedAt, Date.now()),
  };
}

/**
 * Build a cross-platform compatible payload containing all synchronized
 * human-readable, camelCase, and snake_case fields strictly bounded to schema limits.
 */
export function buildCrossPlatformVisitorPayload(
  id: number,
  input: VisitorFormInput,
  enteredBy: string,
  updatedAt: number = Date.now()
): Record<string, string | number> {
  const date = safeString(input.date, 20) || getTodayDDMMYYYY();
  const name = safeString(input.name, 150);
  const comeFrom = safeString(input.comeFrom, 200);
  const purpose = safeString(input.purpose, 150);
  const toDepartment = safeString(input.toDepartment, 150);
  const inTime = safeString(input.inTime, 20) || getCurrentTime12h();
  const outTime = safeString(input.outTime, 30);
  const remarks = safeString(input.remarks, 500);
  const operator = safeString(enteredBy, 128) || 'OPERATOR';

  return {
    id,
    'SL No': id,
    sl_no: id,
    date,
    Date: date,
    name,
    'Visitor Name': name,
    visitor_name: name,
    comeFrom,
    'Come From/Company Name': comeFrom,
    come_from: comeFrom,
    purpose,
    Purpose: purpose,
    toDepartment,
    To: toDepartment,
    to: toDepartment,
    inTime,
    'In Time': inTime,
    in_time: inTime,
    outTime,
    'Out Time': outTime,
    out_time: outTime,
    remarks,
    Remark: remarks,
    remark: remarks,
    enteredBy: operator,
    'Entered By': operator,
    userId: operator,
    updatedAt,
  };
}

function normalizeAppUserDoc(docId: string, data: DocumentData): AppUserRecord & { password?: string } {
  const rawStatus = typeof data.status === 'string' ? data.status : 'Active';
  const isActive = data.is_active !== false && rawStatus === 'Active';
  const status: 'Active' | 'Suspended' = rawStatus === 'Suspended' || data.is_active === false ? 'Suspended' : 'Active';

  return {
    docId,
    username: safeString(data.username, 120) || docId,
    userId: safeString(data.user_id ?? data.userId ?? data.username, 120) || docId,
    email: safeString(data.email, 180),
    password: typeof data.password === 'string' ? data.password : '',
    fullName: safeString(data.full_name ?? data.fullName ?? data.username, 150) || docId,
    role: safeString(data.role, 60) || 'Security Guard',
    branchOrGate: safeString(data.branch_or_gate ?? data.branchOrGate, 100) || 'Main Gate',
    isActive,
    status,
    createdAt: typeof data.created_at === 'number' ? data.created_at : undefined,
    updatedAt: typeof data.updated_at === 'number' ? data.updated_at : undefined,
  };
}

export interface AuthResult {
  success: boolean;
  session?: AppUserSession;
  errorTitle?: string;
  errorMessage?: string;
}

/**
 * STRICT ONLINE-ONLY AUTHENTICATION against Firestore `app_users` collection.
 * Always bypasses IndexedDB cache via getDocsFromServer / getDocFromServer.
 */
export async function authenticateOperatorOnline(
  identifierInput: string,
  passwordInput: string
): Promise<AuthResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      success: false,
      errorTitle: 'No Internet Connection',
      errorMessage: 'Login is not allowed without an active internet connection.',
    };
  }

  const identifier = identifierInput.trim();
  const password = passwordInput;

  if (!identifier || !password) {
    return {
      success: false,
      errorTitle: 'Missing Credentials',
      errorMessage: 'Please enter both your User ID / Email and Password.',
    };
  }

  if (!db) {
    return {
      success: false,
      errorTitle: 'Firebase Configuration Missing',
      errorMessage:
        firebaseConfigError ||
        'Firebase credentials are missing. Add VITE_FIREBASE_* secrets in your GitHub repository settings and redeploy.',
    };
  }

  const normalizedId = identifier.toLowerCase();

  try {
    // 1. Direct server query of app_users collection (strictly bypassing local cache)
    const snapshot = await getDocsFromServer(collection(db, APP_USERS_COLLECTION));

    let matchedDoc: { id: string; data: DocumentData } | null = null;

    for (const d of snapshot.docs) {
      const data = d.data();
      const candidates = [
        d.id,
        typeof data.id === 'string' ? data.id : '',
        typeof data.username === 'string' ? data.username : '',
        typeof data.user_id === 'string' ? data.user_id : '',
        typeof data.userId === 'string' ? data.userId : '',
        typeof data.full_name === 'string' ? data.full_name : '',
        typeof data.fullName === 'string' ? data.fullName : '',
        typeof data.email === 'string' ? data.email : '',
      ]
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);

      if (candidates.includes(normalizedId)) {
        matchedDoc = { id: d.id, data };
        break;
      }
    }

    // Fallback direct document ID server lookup if safe docId
    if (!matchedDoc && /^[a-zA-Z0-9_\-]+$/.test(identifier)) {
      try {
        const directSnap = await getDocFromServer(doc(db, APP_USERS_COLLECTION, identifier));
        if (directSnap.exists()) {
          matchedDoc = { id: directSnap.id, data: directSnap.data() };
        }
      } catch {
        // Ignore direct lookup error if not found
      }
    }

    if (!matchedDoc) {
      const projectLabel = firebaseConfigMeta.projectId || 'unknown';
      if (snapshot.empty) {
        return {
          success: false,
          errorTitle: 'No Operator Accounts Found',
          errorMessage: `Connected to Firebase project "${projectLabel}", which currently has 0 accounts in app_users. If you are on GitHub Pages, add your VITE_FIREBASE_* secrets in Repository Settings → Secrets and variables → Actions and redeploy.`,
        };
      }
      return {
        success: false,
        errorTitle: 'Invalid Credentials',
        errorMessage: `No registered operator account matched that Username / User ID in Firebase project "${projectLabel}".`,
      };
    }

    const storedPassword = typeof matchedDoc.data.password === 'string' ? matchedDoc.data.password : '';
    if (storedPassword !== password) {
      return {
        success: false,
        errorTitle: 'Invalid Credentials',
        errorMessage: 'The password you entered is incorrect. Please try again.',
      };
    }

    const status = typeof matchedDoc.data.status === 'string' ? matchedDoc.data.status : '';
    const isActiveFlag = matchedDoc.data.is_active;

    // Strictly allow login ONLY if status === "Active" and is_active !== false
    if (status !== 'Active' || isActiveFlag === false) {
      return {
        success: false,
        errorTitle: 'Account Suspended',
        errorMessage:
          'Your operator account is currently suspended or inactive. Contact Maheen Accessories Ltd. administration.',
      };
    }

    const normalized = normalizeAppUserDoc(matchedDoc.id, matchedDoc.data);
    const session: AppUserSession = {
      docId: normalized.docId,
      username: normalized.username,
      userId: normalized.userId,
      email: normalized.email || undefined,
      fullName: normalized.fullName,
      role: normalized.role,
      branchOrGate: normalized.branchOrGate,
      status: 'Active',
      isActive: true,
      loginTimestamp: Date.now(),
    };

    return { success: true, session };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Login Firestore error:', message);
    if (message.includes('offline') || message.includes('unavailable') || message.includes('network')) {
      return {
        success: false,
        errorTitle: 'Connection Required',
        errorMessage: 'Unable to reach Firebase server. Active internet connection is required for login.',
      };
    }
    if (message.includes('permission-denied') || message.includes('Missing or insufficient permissions')) {
      return {
        success: false,
        errorTitle: 'Firestore Permission Denied',
        errorMessage: 'Firestore rules denied read access to app_users. Check your Firebase project rules.',
      };
    }
    return {
      success: false,
      errorTitle: 'Authentication Error',
      errorMessage: `Could not verify credentials with Firebase Firestore (${message}).`,
    };
  }
}

/** Check directly against live Firestore server whether app_users is currently empty (first-run bootstrap) */
export async function checkAppUsersEmptyOnline(): Promise<boolean> {
  if (!db) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  try {
    const snap = await getDocsFromServer(collection(db, APP_USERS_COLLECTION));
    return snap.empty;
  } catch {
    return false;
  }
}

export interface CreateOperatorInput {
  username: string;
  userId: string;
  email?: string;
  password: string;
  fullName: string;
  role: string;
  branchOrGate: string;
}

/** Create a new operator document in Firestore app_users (requires online connection) */
export async function createOperatorAccountOnline(input: CreateOperatorInput): Promise<AppUserRecord> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Internet connection is required to create an operator account.');
  }

  const sanitizedDocId = input.userId
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 120) || `op_${Date.now()}`;

  const now = Date.now();
  const payload = {
    username: safeString(input.username, 120),
    user_id: safeString(input.userId, 120),
    userId: safeString(input.userId, 120),
    email: safeString(input.email ?? '', 180),
    password: input.password.slice(0, 128),
    full_name: safeString(input.fullName, 150),
    role: safeString(input.role, 60) || 'Security Guard',
    branch_or_gate: safeString(input.branchOrGate, 100) || 'Main Gate',
    is_active: true,
    status: 'Active' as const,
    created_at: now,
    updated_at: now,
  };

  const path = `${APP_USERS_COLLECTION}/${sanitizedDocId}`;
  try {
    await setDoc(doc(getDbOrThrow(), APP_USERS_COLLECTION, sanitizedDocId), payload);
    return normalizeAppUserDoc(sanitizedDocId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/** Toggle Active / Suspended status of an operator (triggers real-time revocation on active sessions) */
export async function updateOperatorStatusOnline(
  docId: string,
  nextStatus: 'Active' | 'Suspended'
): Promise<void> {
  const path = `${APP_USERS_COLLECTION}/${docId}`;
  try {
    await updateDoc(doc(getDbOrThrow(), APP_USERS_COLLECTION, docId), {
      is_active: nextStatus === 'Active',
      status: nextStatus,
      updated_at: Date.now(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Delete an operator document from app_users */
export async function deleteOperatorAccountOnline(docId: string): Promise<void> {
  const path = `${APP_USERS_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(getDbOrThrow(), APP_USERS_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Subscribe to all app_users records (for Admin Operator Management panel) */
export function subscribeAllOperators(
  onUpdate: (operators: AppUserRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) {
    onError?.(new Error(firebaseConfigError || 'Firebase Firestore is not configured.'));
    return () => {};
  }
  return onSnapshot(
    collection(db, APP_USERS_COLLECTION),
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const { password: _omitted, ...safeUser } = normalizeAppUserDoc(d.id, d.data());
        return safeUser;
      });
      list.sort((a, b) => a.fullName.localeCompare(b.fullName));
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, APP_USERS_COLLECTION);
    }
  );
}

/**
 * Real-time listener on the logged-in operator's `app_users` document.
 * Immediately detects suspension (`is_active === false` or `status !== "Active"`) or deletion.
 */
export function subscribeToOperatorRevocation(
  docId: string,
  callbacks: {
    onRevoked: (reason: string) => void;
    onProfileSync: (updated: Partial<AppUserSession>) => void;
  }
): Unsubscribe {
  if (!db) {
    return () => {};
  }
  const docRef = doc(db, APP_USERS_COLLECTION, docId);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callbacks.onRevoked('Your operator account has been removed by an administrator.');
        return;
      }
      const data = snapshot.data();
      const status = typeof data.status === 'string' ? data.status : '';
      const isActive = data.is_active;

      if (status !== 'Active' || isActive === false) {
        callbacks.onRevoked(
          'Your operator account was suspended by an administrator. You have been signed out immediately.'
        );
        return;
      }

      const normalized = normalizeAppUserDoc(snapshot.id, data);
      callbacks.onProfileSync({
        fullName: normalized.fullName,
        role: normalized.role,
        branchOrGate: normalized.branchOrGate,
        userId: normalized.userId,
        username: normalized.username,
      });
    },
    (error) => {
      console.error('Operator revocation listener error:', error);
    }
  );
}

/**
 * Real-time subscription to the `visitors` collection with metadata changes
 * so UI can reflect live cloud sync vs local offline cache.
 */
export function subscribeToVisitors(
  onUpdate: (visitors: VisitorRecord[], meta: { fromCache: boolean; hasPendingWrites: boolean }) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) {
    onError?.(new Error(firebaseConfigError || 'Firebase Firestore is not configured.'));
    return () => {};
  }
  return onSnapshot(
    collection(db, VISITORS_COLLECTION),
    { includeMetadataChanges: true },
    (snapshot) => {
      const records = snapshot.docs.map((d) => normalizeVisitorDoc(d.id, d.data()));
      onUpdate(records, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, VISITORS_COLLECTION);
    }
  );
}

/** Force a live server read of the visitors collection */
export async function forceRefreshVisitorsFromServer(): Promise<VisitorRecord[]> {
  try {
    const snapshot = await getDocsFromServer(collection(getDbOrThrow(), VISITORS_COLLECTION));
    return snapshot.docs.map((d) => normalizeVisitorDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, VISITORS_COLLECTION);
  }
}

/** Generate unique numeric ID for new visitor documents */
function generateNumericVisitorId(offset = 0): number {
  return Date.now() + offset;
}

/** Create a single visitor record */
export async function addSingleVisitor(
  input: VisitorFormInput,
  enteredBy: string
): Promise<VisitorRecord> {
  const numericId = generateNumericVisitorId();
  const docId = String(numericId);
  const updatedAt = Date.now();
  const payload = buildCrossPlatformVisitorPayload(numericId, input, enteredBy, updatedAt);
  const path = `${VISITORS_COLLECTION}/${docId}`;

  try {
    await setDoc(doc(getDbOrThrow(), VISITORS_COLLECTION, docId), payload);
    return normalizeVisitorDoc(docId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/** Batch-create multiple visitor records atomically */
export async function addBulkVisitors(
  items: VisitorFormInput[],
  enteredBy: string
): Promise<number> {
  if (items.length === 0) return 0;

  const baseId = Date.now();
  // Firestore writeBatch limit is 500 ops per batch
  const CHUNK_SIZE = 400;
  let totalSaved = 0;

  try {
    const firestore = getDbOrThrow();
    for (let start = 0; start < items.length; start += CHUNK_SIZE) {
      const chunk = items.slice(start, start + CHUNK_SIZE);
      const batch = writeBatch(firestore);
      chunk.forEach((item, idx) => {
        const numericId = baseId + start + idx;
        const docId = String(numericId);
        const payload = buildCrossPlatformVisitorPayload(
          numericId,
          item,
          enteredBy,
          baseId + start + idx
        );
        batch.set(doc(firestore, VISITORS_COLLECTION, docId), payload);
      });
      await batch.commit();
      totalSaved += chunk.length;
    }
    return totalSaved;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, VISITORS_COLLECTION);
  }
}

/** Update an existing visitor record keeping its numeric ID immutable */
export async function updateVisitorRecord(
  existing: VisitorRecord,
  input: VisitorFormInput,
  enteredByFallback: string
): Promise<void> {
  const path = `${VISITORS_COLLECTION}/${existing.docId}`;
  const updatedAt = Date.now();
  const payload = buildCrossPlatformVisitorPayload(
    existing.id,
    input,
    existing.enteredBy || enteredByFallback,
    updatedAt
  );

  try {
    await setDoc(doc(getDbOrThrow(), VISITORS_COLLECTION, existing.docId), payload, {
      merge: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Quick 1-click Check Out or Mark Not Checked Out */
export async function updateVisitorOutTime(
  docId: string,
  outTime: string
): Promise<void> {
  const path = `${VISITORS_COLLECTION}/${docId}`;
  const cleanOutTime = safeString(outTime, 30);
  try {
    await updateDoc(doc(getDbOrThrow(), VISITORS_COLLECTION, docId), {
      outTime: cleanOutTime,
      'Out Time': cleanOutTime,
      out_time: cleanOutTime,
      updatedAt: Date.now(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Delete a visitor record */
export async function deleteVisitorRecord(docId: string): Promise<void> {
  const path = `${VISITORS_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(getDbOrThrow(), VISITORS_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function readCachedWhatsAppConfig(): WhatsAppConfig {
  try {
    const raw = localStorage.getItem(WHATSAPP_LOCAL_STORAGE_KEY);
    if (!raw) return { phoneNumber: '' };
    const parsed = JSON.parse(raw) as Partial<WhatsAppConfig>;
    return {
      phoneNumber: sanitizeWhatsAppNumber(parsed.phoneNumber || ''),
      updatedBy: parsed.updatedBy,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return { phoneNumber: '' };
  }
}

function writeCachedWhatsAppConfig(cfg: WhatsAppConfig): void {
  try {
    localStorage.setItem(WHATSAPP_LOCAL_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Subscribe in real time to the Admin-configured WhatsApp recipient number.
 * Syncs from `/app_settings/whatsapp` and/or Admin `app_users` records so it works
 * seamlessly across both AI Studio rules and custom Firestore projects.
 */
export function subscribeWhatsAppConfig(
  onUpdate: (config: WhatsAppConfig) => void
): Unsubscribe {
  const cached = readCachedWhatsAppConfig();
  onUpdate(cached);

  if (!db) {
    return () => {};
  }

  let settingsSnapshotValue: WhatsAppConfig | null = null;
  let adminUserValue: WhatsAppConfig | null = null;

  const emitBest = () => {
    const chosen =
      settingsSnapshotValue && settingsSnapshotValue.phoneNumber
        ? settingsSnapshotValue
        : adminUserValue && adminUserValue.phoneNumber
          ? adminUserValue
          : settingsSnapshotValue ?? adminUserValue ?? readCachedWhatsAppConfig();

    writeCachedWhatsAppConfig(chosen);
    onUpdate(chosen);
  };

  const unsubSettings = onSnapshot(
    doc(db, APP_SETTINGS_COLLECTION, WHATSAPP_SETTING_DOC),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        settingsSnapshotValue = {
          phoneNumber: sanitizeWhatsAppNumber(typeof d.phoneNumber === 'string' ? d.phoneNumber : ''),
          updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
          updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : undefined,
        };
        emitBest();
      }
    },
    () => {
      // Ignore permission-denied on custom projects that restrict app_settings
    }
  );

  const unsubUsers = onSnapshot(
    collection(db, APP_USERS_COLLECTION),
    (snapshot) => {
      let bestConfig: WhatsAppConfig | null = null;
      for (const d of snapshot.docs) {
        const data = d.data();
        const role = safeString(data.role, 60);
        const username = safeString(data.username, 120);
        const fullName = safeString(data.full_name ?? data.fullName, 150);
        const isAdminDoc =
          /admin/i.test(role) || /admin/i.test(username) || /admin/i.test(fullName);
        if (!isAdminDoc) continue;

        const rawPhone =
          typeof data.whatsapp_number === 'string' && data.whatsapp_number.trim()
            ? data.whatsapp_number
            : typeof data.phone === 'string'
              ? data.phone
              : '';
        const normalizedPhone = sanitizeWhatsAppNumber(rawPhone);
        const updatedAt = typeof data.updated_at === 'number' ? data.updated_at : 0;

        if (!bestConfig || updatedAt >= (bestConfig.updatedAt ?? 0)) {
          bestConfig = {
            phoneNumber: normalizedPhone,
            updatedBy: username || fullName || d.id,
            updatedAt,
          };
        }
      }
      if (bestConfig) {
        adminUserValue = bestConfig;
        emitBest();
      }
    },
    () => {
      // Ignore listener errors
    }
  );

  return () => {
    unsubSettings();
    unsubUsers();
  };
}

/**
 * Save or update the recipient WhatsApp number (Admin only).
 * Persists to Firestore (`/app_settings/whatsapp` + Admin's `app_users` record) and localStorage.
 */
export async function saveWhatsAppConfigOnline(
  rawPhoneNumber: string,
  session: AppUserSession
): Promise<WhatsAppConfig> {
  const cleanDigits = sanitizeWhatsAppNumber(rawPhoneNumber);
  if (cleanDigits && cleanDigits.length < 7) {
    throw new Error('Please enter a valid WhatsApp phone number with country code (e.g. 8801XXXXXXXXX).');
  }

  const now = Date.now();
  const nextConfig: WhatsAppConfig = {
    phoneNumber: cleanDigits,
    updatedBy: session.userId || session.username,
    updatedAt: now,
  };

  writeCachedWhatsAppConfig(nextConfig);

  if (!db) {
    return nextConfig;
  }

  let savedToCloud = false;

  try {
    await setDoc(doc(db, APP_SETTINGS_COLLECTION, WHATSAPP_SETTING_DOC), {
      phoneNumber: cleanDigits,
      updatedBy: nextConfig.updatedBy || 'Admin',
      updatedAt: now,
    });
    savedToCloud = true;
  } catch {
    // Custom Firestore rules may restrict app_settings; continue to sync on Admin app_users doc
  }

  try {
    await updateDoc(doc(db, APP_USERS_COLLECTION, session.docId), {
      phone: cleanDigits,
      whatsapp_number: cleanDigits,
      updated_at: now,
    });
    savedToCloud = true;
  } catch {
    try {
      await updateDoc(doc(db, APP_USERS_COLLECTION, session.docId), {
        phone: cleanDigits,
      });
      savedToCloud = true;
    } catch {
      // Fallback already cached locally
    }
  }

  if (!savedToCloud && typeof navigator !== 'undefined' && navigator.onLine) {
    // Still return cached config if local persistence succeeded, but surface error only if nothing worked
  }

  return nextConfig;
}
