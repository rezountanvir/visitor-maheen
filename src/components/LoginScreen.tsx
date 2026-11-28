import React, { useState, useEffect } from 'react';
import {
  Eye,
  EyeOff,
  WifiOff,
  AlertCircle,
  ShieldAlert,
  Loader2,
  UserPlus,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import {
  authenticateOperatorOnline,
  checkAppUsersEmptyOnline,
  createOperatorAccountOnline,
} from '../lib/visitorService';
import { isFirebaseConfigured, firebaseConfigError } from '../lib/firebase';
import { AppUserSession } from '../types/visitor';

const REMEMBER_ID_KEY = 'maheen_visitor_remember_user_id';

interface LoginScreenProps {
  isOnline: boolean;
  logoutNotice: string | null;
  onClearNotice: () => void;
  onLoginSuccess: (session: AppUserSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  isOnline,
  logoutNotice,
  onClearNotice,
  onLoginSuccess,
}) => {
  const [identifier, setIdentifier] = useState<string>(() => {
    try {
      return localStorage.getItem(REMEMBER_ID_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_ID_KEY));
    } catch {
      return false;
    }
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorTitle, setErrorTitle] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isDatabaseEmpty, setIsDatabaseEmpty] = useState(false);
  const [showSetupForm, setShowSetupForm] = useState(false);
  const [setupFullName, setSetupFullName] = useState('');
  const [setupUserId, setSetupUserId] = useState('');
  const [setupUsername, setSetupUsername] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupGate, setSetupGate] = useState('Main Gate');
  const [setupRole, setSetupRole] = useState('Admin');
  const [setupSuccessMsg, setSetupSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOnline) return;
    let active = true;
    checkAppUsersEmptyOnline().then((empty) => {
      if (active) setIsDatabaseEmpty(empty);
    });
    return () => {
      active = false;
    };
  }, [isOnline]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearNotice();
    setErrorTitle(null);
    setErrorMessage(null);
    setSetupSuccessMsg(null);

    if (!isOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setErrorTitle('No Internet Connection');
      setErrorMessage('Login is not allowed without an active internet connection.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await authenticateOperatorOnline(identifier, password);
      if (!result.success || !result.session) {
        setErrorTitle(result.errorTitle || 'Login Failed');
        setErrorMessage(result.errorMessage || 'Invalid credentials.');
        return;
      }

      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_ID_KEY, identifier.trim());
        } else {
          localStorage.removeItem(REMEMBER_ID_KEY);
        }
      } catch {
        // ignore storage errors
      }

      onLoginSuccess(result.session);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFirstOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorTitle(null);
    setErrorMessage(null);

    if (!isOnline) {
      setErrorTitle('No Internet Connection');
      setErrorMessage('An active internet connection is required to register an operator.');
      return;
    }

    if (setupFullName.trim().length < 2 || setupUserId.trim().length < 2 || setupPassword.length < 4) {
      setErrorTitle('Validation Error');
      setErrorMessage('Full Name, User ID (2+ chars), and Password (4+ chars) are required.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createOperatorAccountOnline({
        fullName: setupFullName.trim(),
        userId: setupUserId.trim(),
        username: (setupUsername.trim() || setupUserId.trim()).toLowerCase(),
        password: setupPassword,
        role: setupRole,
        branchOrGate: setupGate.trim() || 'Main Gate',
      });
      setIsDatabaseEmpty(false);
      setShowSetupForm(false);
      setIdentifier(created.userId);
      setPassword('');
      setSetupSuccessMsg(`Operator "${created.fullName}" (${created.userId}) created in Firebase. Please sign in now.`);
    } catch (err) {
      setErrorTitle('Setup Failed');
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save operator account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center px-4 py-10 relative"
      style={{
        background:
          'linear-gradient(180deg, #F9DDD4 0%, #F5E4E2 34%, #ECE4F1 68%, #DFD8EC 100%)',
      }}
    >
      {/* Firebase Configuration Missing Notice */}
      {!isFirebaseConfigured && (
        <div
          role="alert"
          className="w-full max-w-[432px] mb-4 rounded-2xl bg-amber-50/95 border border-amber-300 px-4 py-3.5 flex items-start gap-3 shadow-sm text-amber-950"
        >
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm leading-snug">
            <p className="font-bold text-amber-900">Firebase Setup Required</p>
            <p className="text-amber-800 mt-0.5">
              {firebaseConfigError ||
                'Add VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID in GitHub Repository Secrets and re-run the deploy workflow.'}
            </p>
          </div>
        </div>
      )}

      {/* Strict Offline Warning Banner */}
      {!isOnline && (
        <div
          role="alert"
          className="w-full max-w-[432px] mb-4 rounded-2xl bg-amber-50/95 border border-amber-300 px-4 py-3.5 flex items-start gap-3 shadow-sm text-amber-950"
        >
          <WifiOff className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm leading-snug">
            <p className="font-bold text-amber-900">No Internet Connection</p>
            <p className="text-amber-800 mt-0.5">
              Login is not allowed without an active internet connection
            </p>
          </div>
        </div>
      )}

      {/* Session Expired or Live Revocation Notice */}
      {logoutNotice && (
        <div
          role="alert"
          className="w-full max-w-[432px] mb-4 rounded-2xl bg-red-50/95 border border-red-200 px-4 py-3.5 flex items-start gap-3 shadow-sm text-red-900"
        >
          <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm leading-snug flex-1">
            <p className="font-bold text-red-900">Session Ended</p>
            <p className="text-red-800 mt-0.5">{logoutNotice}</p>
          </div>
        </div>
      )}

      {/* Centered White Rounded Card (26px radius) */}
      <div className="w-full max-w-[432px] bg-white rounded-[26px] shadow-[0_24px_64px_rgba(45,32,64,0.13)] ring-1 ring-white/80 px-8 sm:px-10 py-10 text-slate-900">
        {!showSetupForm ? (
          <>
            {/* Crest & Title */}
            <div className="text-center mb-8">
              <div className="w-12 h-12 rounded-2xl bg-[#383838] text-white flex items-center justify-center mx-auto mb-4 shadow-sm">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h1 className="text-[26px] font-bold tracking-tight text-[#222222]">
                User Login
              </h1>
              <p className="text-sm font-medium text-slate-500 mt-1">
                Maheen Accessories Ltd.
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Dashergaon, Bandar, Narayanganj
              </p>
            </div>

            {setupSuccessMsg && (
              <div className="mb-6 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 flex items-start gap-2.5 text-emerald-900 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{setupSuccessMsg}</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mb-6 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 flex items-start gap-2.5 text-red-900 text-xs"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  {errorTitle && <p className="font-bold">{errorTitle}</p>}
                  <p className="text-red-700 mt-0.5">{errorMessage}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {/* Username / User ID / Email Underline Input */}
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-semibold text-slate-500 mb-1"
                >
                  Username / User ID / Email
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your Username or User ID"
                  disabled={submitting}
                  className="w-full bg-transparent border-0 border-b-2 border-slate-200 focus:border-[#383838] focus:outline-none py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 transition-colors"
                />
              </div>

              {/* Password Underline Input */}
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-500 mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    disabled={submitting}
                    className="w-full bg-transparent border-0 border-b-2 border-slate-200 focus:border-[#383838] focus:outline-none py-2.5 pr-10 text-[15px] text-slate-900 placeholder:text-slate-400 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember me + Live Connectivity Indicator */}
              <div className="flex items-center justify-between pt-1 gap-2">
                <label className="inline-flex items-center gap-2.5 text-sm text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 accent-[#383838] cursor-pointer"
                  />
                  <span>Remember me</span>
                </label>

                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    isOnline ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                  {isOnline ? 'Online' : 'Offline'}
                </span>
              </div>

              {/* LOGIN / NO INTERNET Button */}
              <button
                type="submit"
                disabled={!isOnline || submitting}
                className={`w-full py-3.5 rounded-xl font-bold text-sm tracking-[0.12em] uppercase transition-all flex items-center justify-center gap-2 ${
                  !isOnline
                    ? 'bg-amber-600 text-white opacity-90 cursor-not-allowed'
                    : 'bg-[#383838] hover:bg-[#1f1f1f] active:scale-[0.99] text-white shadow-[0_10px_24px_rgba(56,56,56,0.22)] cursor-pointer disabled:opacity-60'
                }`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    VERIFYING...
                  </>
                ) : !isOnline ? (
                  <>
                    <WifiOff className="w-4 h-4" />
                    NO INTERNET
                  </>
                ) : (
                  'LOGIN'
                )}
              </button>
            </form>

            {isOnline && isDatabaseEmpty && (
              <div className="mt-7 pt-5 border-t border-slate-100 text-center">
                <p className="text-xs text-slate-500 mb-2.5">
                  No operator accounts found in Firestore <code className="font-mono text-slate-700">app_users</code> yet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setShowSetupForm(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D47A1] hover:underline cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Create First Operator Account
                </button>
              </div>
            )}
          </>
        ) : (
          <div>
            <button
              type="button"
              onClick={() => {
                setShowSetupForm(false);
                setErrorMessage(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-4 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Login
            </button>

            <h2 className="text-xl font-bold text-[#222222]">Initial Operator Setup</h2>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Registers the first active operator in Firestore <code className="font-mono">app_users</code>.
            </p>

            {errorMessage && (
              <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-800">
                <p className="font-bold">{errorTitle}</p>
                <p>{errorMessage}</p>
              </div>
            )}

            <form onSubmit={handleCreateFirstOperator} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={setupFullName}
                  onChange={(e) => setSetupFullName(e.target.value)}
                  placeholder="e.g. Md. Rezoun Tanvir"
                  className="w-full border-0 border-b-2 border-slate-200 focus:border-[#383838] focus:outline-none py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    User ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={setupUserId}
                    onChange={(e) => setSetupUserId(e.target.value)}
                    placeholder="e.g. MAL-001"
                    className="w-full border-0 border-b-2 border-slate-200 focus:border-[#383838] focus:outline-none py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    value={setupUsername}
                    onChange={(e) => setSetupUsername(e.target.value)}
                    placeholder="e.g. admin"
                    className="w-full border-0 border-b-2 border-slate-200 focus:border-[#383838] focus:outline-none py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Password (min 4 chars) *
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  placeholder="Create password"
                  className="w-full border-0 border-b-2 border-slate-200 focus:border-[#383838] focus:outline-none py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Role
                  </label>
                  <select
                    value={setupRole}
                    onChange={(e) => setSetupRole(e.target.value)}
                    className="w-full border-0 border-b-2 border-slate-200 focus:border-[#383838] focus:outline-none py-2 text-sm text-slate-900 bg-transparent"
                  >
                    <option value="Admin">Admin</option>
                    <option value="Security Guard">Security Guard</option>
                    <option value="Gate Supervisor">Gate Supervisor</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Branch / Gate
                  </label>
                  <input
                    type="text"
                    value={setupGate}
                    onChange={(e) => setSetupGate(e.target.value)}
                    placeholder="Main Gate"
                    className="w-full border-0 border-b-2 border-slate-200 focus:border-[#383838] focus:outline-none py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!isOnline || submitting}
                className="w-full mt-2 py-3 rounded-xl bg-[#383838] hover:bg-[#1f1f1f] text-white font-bold text-xs tracking-[0.12em] uppercase transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'REGISTER OPERATOR'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Footer Branding */}
      <p className="mt-7 text-xs font-medium text-slate-600/80">
        Visitor In/Out Register v1.4.3 • Powered by Tanvir.
      </p>
    </div>
  );
};
