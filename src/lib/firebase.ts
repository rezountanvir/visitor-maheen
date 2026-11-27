import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';
import { getAuth, type Auth } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentSingleTabManager,
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  query,
  type Firestore,
} from 'firebase/firestore';

interface AppletConfigShape {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
  firestoreDatabaseId?: string;
}

// Optional build-safe load of firebase-applet-config.json so builds on GitHub Actions
// succeed even when firebase-applet-config.json is omitted from the repository.
const optionalAppletConfigModules = import.meta.glob<{ default?: AppletConfigShape }>(
  '../../firebase-applet-config.json',
  { eager: true }
);
const appletConfig: AppletConfigShape =
  Object.values(optionalAppletConfigModules)[0]?.default ?? {};

interface ResolvedFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
  firestoreDatabaseId?: string;
  source: 'env' | 'applet-config' | 'missing';
}

function cleanEnv(val: string | undefined): string {
  if (!val) return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

function resolveFirebaseConfig(): ResolvedFirebaseConfig {
  const envApiKey = cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY);
  const envProjectId = cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID);
  const envAppId = cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID);

  if (envApiKey && envProjectId && envAppId) {
    const rawDbId = cleanEnv(import.meta.env.VITE_FIREBASE_DATABASE_ID);
    const normalizedDbId =
      rawDbId &&
      rawDbId !== '(default)' &&
      rawDbId !== 'default' &&
      rawDbId !== envProjectId
        ? rawDbId
        : undefined;

    return {
      apiKey: envApiKey,
      authDomain:
        cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) ||
        `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      storageBucket:
        cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) ||
        `${envProjectId}.firebasestorage.app`,
      messagingSenderId: cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
      appId: envAppId,
      measurementId: cleanEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) || undefined,
      firestoreDatabaseId: normalizedDbId,
      source: 'env',
    };
  }

  const fallbackApiKey = cleanEnv(appletConfig.apiKey);
  const fallbackProjectId = cleanEnv(appletConfig.projectId);
  const fallbackAppId = cleanEnv(appletConfig.appId);

  if (fallbackApiKey && fallbackProjectId && fallbackAppId) {
    return {
      apiKey: fallbackApiKey,
      authDomain:
        cleanEnv(appletConfig.authDomain) || `${fallbackProjectId}.firebaseapp.com`,
      projectId: fallbackProjectId,
      storageBucket:
        cleanEnv(appletConfig.storageBucket) || `${fallbackProjectId}.firebasestorage.app`,
      messagingSenderId: cleanEnv(appletConfig.messagingSenderId),
      appId: fallbackAppId,
      measurementId: cleanEnv(appletConfig.measurementId) || undefined,
      firestoreDatabaseId: cleanEnv(appletConfig.firestoreDatabaseId) || undefined,
      source: 'applet-config',
    };
  }

  return {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
    source: 'missing',
  };
}

export const firebaseConfigMeta = resolveFirebaseConfig();

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let persistenceEnabled = false;
let initError: string | null = null;

function createFirestoreInstance(app: FirebaseApp): Firestore {
  const dbId = firebaseConfigMeta.firestoreDatabaseId;
  const baseSettings = {
    experimentalAutoDetectLongPolling: true,
  };

  try {
    const settingsWithCache = {
      ...baseSettings,
      localCache: persistentLocalCache({
        tabManager: persistentSingleTabManager({ forceOwnership: true }),
      }),
    };
    const instance = dbId
      ? initializeFirestore(app, settingsWithCache, dbId)
      : initializeFirestore(app, settingsWithCache);
    persistenceEnabled = true;
    return instance;
  } catch {
    // Fallback if already initialized or IndexedDB unavailable in restricted iframe/private mode
    persistenceEnabled = false;
    try {
      return dbId
        ? initializeFirestore(app, baseSettings, dbId)
        : initializeFirestore(app, baseSettings);
    } catch {
      return dbId ? getFirestore(app, dbId) : getFirestore(app);
    }
  }
}

if (firebaseConfigMeta.source === 'missing') {
  initError =
    'Firebase configuration is missing. Add VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID to your repository secrets or .env file.';
} else {
  try {
    appInstance = getApps().length
      ? getApps()[0]
      : initializeApp({
          apiKey: firebaseConfigMeta.apiKey,
          authDomain: firebaseConfigMeta.authDomain,
          projectId: firebaseConfigMeta.projectId,
          storageBucket: firebaseConfigMeta.storageBucket,
          messagingSenderId: firebaseConfigMeta.messagingSenderId,
          appId: firebaseConfigMeta.appId,
          ...(firebaseConfigMeta.measurementId
            ? { measurementId: firebaseConfigMeta.measurementId }
            : {}),
        });

    dbInstance = createFirestoreInstance(appInstance);

    try {
      authInstance = getAuth(appInstance);
    } catch (authErr) {
      console.warn('Firebase Auth initialization skipped:', authErr);
      authInstance = null;
    }

    // Initialize Firebase Analytics safely when supported in the browser
    if (typeof window !== 'undefined' && firebaseConfigMeta.measurementId) {
      const analyticsApp = appInstance;
      isAnalyticsSupported()
        .then((supported) => {
          if (supported) getAnalytics(analyticsApp);
        })
        .catch(() => {
          // Ignore analytics initialization errors in restricted environments
        });
    }
  } catch (err) {
    initError =
      err instanceof Error
        ? `Firebase initialization failed: ${err.message}`
        : 'Firebase initialization failed.';
    console.error(initError, err);
  }
}

export const db: Firestore | null = dbInstance;
export const auth: Auth | null = authInstance;
export const isFirebaseConfigured: boolean = Boolean(dbInstance && !initError);
export const firebaseConfigError: string | null = initError;
export const isOfflinePersistenceEnabled = () => persistenceEnabled;

export function getDbOrThrow(): Firestore {
  if (!dbInstance) {
    throw new Error(
      initError || 'Firebase Firestore is not configured for this deployment.'
    );
  }
  return dbInstance;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = authInstance?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/** Measure live Firestore server ping latency in milliseconds */
export async function measureFirestorePing(): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  if (!dbInstance) {
    return {
      ok: false,
      latencyMs: 0,
      error: initError || 'Firebase Firestore is not configured.',
    };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, latencyMs: 0, error: 'Browser is offline' };
  }

  // Probe visitors collection (limit 1) directly from server for reliable latency across any project
  const start = performance.now();
  try {
    await getDocsFromServer(query(collection(dbInstance, 'visitors'), limit(1)));
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    return { ok: true, latencyMs };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('the client is offline') || message.includes('unavailable')) {
      return { ok: false, latencyMs: 0, error: 'Firestore server unreachable (offline)' };
    }
    // Fallback to /test/connection probe
    try {
      const retryStart = performance.now();
      await getDocFromServer(doc(dbInstance, 'test', 'connection'));
      const latencyMs = Math.max(1, Math.round(performance.now() - retryStart));
      return { ok: true, latencyMs };
    } catch (fallbackErr) {
      const fallbackMsg =
        fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
      return { ok: false, latencyMs: 0, error: fallbackMsg };
    }
  }
}

/** Startup connection verification check */
async function testConnection() {
  if (!dbInstance) {
    return;
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocsFromServer(query(collection(dbInstance, 'visitors'), limit(1)));
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
      // Server responded cleanly — connection is valid
      return;
    }
    try {
      await getDocFromServer(doc(dbInstance, 'test', 'connection'));
    } catch (fallbackError) {
      const fbMsg = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
      if (
        fbMsg.includes('the client is offline') &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        console.warn('Firestore startup check could not reach server:', fbMsg);
      }
    }
  }
}
void testConnection();
