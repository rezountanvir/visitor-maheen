import { useState, useEffect, useCallback } from 'react';
import { SplashScreen } from './components/SplashScreen';
import { LoginScreen } from './components/LoginScreen';
import { Dashboard } from './components/Dashboard';
import { ToastContainer } from './components/ToastContainer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useSession } from './hooks/useSession';
import { ToastItem } from './types/visitor';

const THEME_STORAGE_KEY = 'visitor_register_theme';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const { session, isOnline, logoutNotice, login, logout, clearNotice } = useSession();

  // Sync Tailwind v4 dark mode class with documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const handleCompleteSplash = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <ErrorBoundary>
      {showSplash && <SplashScreen onComplete={handleCompleteSplash} />}

      {!session ? (
        <LoginScreen
          isOnline={isOnline}
          logoutNotice={logoutNotice}
          onClearNotice={clearNotice}
          onLoginSuccess={(newSession) => {
            login(newSession);
            notify(`Welcome back, ${newSession.fullName}.`, 'success');
          }}
        />
      ) : (
        <Dashboard
          session={session}
          isOnline={isOnline}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onLogout={() => {
            logout();
            notify('You have been signed out.', 'info');
          }}
          onNotify={notify}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ErrorBoundary>
  );
}
