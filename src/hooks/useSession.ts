import { useState, useEffect, useCallback } from 'react';
import { AppUserSession } from '../types/visitor';
import { subscribeToOperatorRevocation } from '../lib/visitorService';

const SESSION_STORAGE_KEY = 'maheen_visitor_register_session_v1';
const SIX_HOURS_MS = 6 * 60 * 60 * 1000; // 21,600,000 ms
const SESSION_CHECK_INTERVAL_MS = 15_000; // 15 seconds

function readStoredSession(): AppUserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppUserSession;
    if (!parsed || !parsed.docId || !parsed.loginTimestamp) return null;
    if (Date.now() - parsed.loginTimestamp >= SIX_HOURS_MS) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    return null;
  }
}

export function useSession() {
  const [session, setSession] = useState<AppUserSession | null>(() => readStoredSession());
  const [logoutNotice, setLogoutNotice] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppUserSession;
        if (parsed?.loginTimestamp && Date.now() - parsed.loginTimestamp >= SIX_HOURS_MS) {
          localStorage.removeItem(SESSION_STORAGE_KEY);
          return 'Your 6-hour operator session has expired. Please sign in again.';
        }
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Continuous browser connectivity monitor
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const login = useCallback((newSession: AppUserSession) => {
    setLogoutNotice(null);
    setSession(newSession);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
    } catch {
      // ignore storage quota
    }
  }, []);

  const logout = useCallback((notice?: string) => {
    setSession(null);
    setLogoutNotice(notice ?? null);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const clearNotice = useCallback(() => setLogoutNotice(null), []);

  // 15-second interval check for 6-hour session timeout
  useEffect(() => {
    if (!session) return;

    const checkTimeout = () => {
      const elapsed = Date.now() - session.loginTimestamp;
      if (elapsed >= SIX_HOURS_MS) {
        logout('Your 6-hour operator session has automatically expired. Please sign in again.');
      }
    };

    checkTimeout();
    const timer = window.setInterval(checkTimeout, SESSION_CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [session, logout]);

  // Real-time Firestore onSnapshot listener on the logged-in user's app_users doc
  useEffect(() => {
    if (!session) return;

    const unsubscribe = subscribeToOperatorRevocation(session.docId, {
      onRevoked: (reason) => {
        logout(reason);
      },
      onProfileSync: (updated) => {
        setSession((prev) => {
          if (!prev) return null;
          const next = { ...prev, ...updated };
          try {
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      },
    });

    return () => unsubscribe();
  }, [session?.docId, logout]);

  return {
    session,
    isOnline,
    logoutNotice,
    login,
    logout,
    clearNotice,
  };
}
