'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Shield, Lock, UserPlus, LogIn, X, AlertCircle, Briefcase } from 'lucide-react';
import { LANGUAGES_SUPPORTED } from '@/lib/legal-data';
import { UserRole } from '@/lib/validation';

export const ADMIN_OPERATIONS_EMAIL = 'legalshieldoffice24x7@gmail.com';

export interface AuthUser {
  uid: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  linkedAdvocateId: string | null;
  barCouncilId: string | null;
  preferredLanguage?: string;
}

export interface AuthSessionResult {
  user: AuthUser;
  token: string;
}

export type AuthModalTab = 'login' | 'register' | 'advocate' | 'admin';

interface AuthModalOptions {
  preferAdmin?: boolean;
  preferAdvocate?: boolean;
  defaultTab?: AuthModalTab;
  promptMessage?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  role: UserRole;
  isAdmin: boolean;
  isCoordinator: boolean;
  isAdvocate: boolean;
  linkedAdvocateId: string | null;
  barCouncilId: string | null;
  authError: string | null;
  openSignInModal: (options?: AuthModalOptions) => Promise<AuthSessionResult | null>;
  setAuthenticatedSession: (nextUser: AuthUser, nextToken: string) => void;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  refreshRoleClaims: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authReady: false,
  role: 'client',
  isAdmin: false,
  isCoordinator: false,
  isAdvocate: false,
  linkedAdvocateId: null,
  barCouncilId: null,
  authError: null,
  openSignInModal: async () => null,
  setAuthenticatedSession: () => {},
  signOut: async () => {},
  getIdToken: async () => null,
  refreshRoleClaims: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminConfigured, setAdminConfigured] = useState(true);

  // Keep the signed Bearer JWT exclusively in React memory (never localStorage/sessionStorage)
  const tokenRef = useRef<string | null>(null);
  const pendingResolveRef = useRef<((res: AuthSessionResult | null) => void) | null>(null);

  // Modal UI state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<AuthModalTab>('login');
  const [modalPrompt, setModalPrompt] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [barCouncilIdInput, setBarCouncilIdInput] = useState('');
  const [password, setPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (typeof data.adminConfigured === 'boolean') {
          setAdminConfigured(data.adminConfigured);
        }
        setAuthReady(true);
      })
      .catch(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const role: UserRole = user?.role || 'client';
  const isAdmin = role === 'admin';
  const isCoordinator = role === 'admin' || role === 'coordinator';
  const isAdvocate = role === 'advocate';
  const linkedAdvocateId = user?.linkedAdvocateId || null;
  const barCouncilId = user?.barCouncilId || null;

  const setAuthenticatedSession = useCallback((nextUser: AuthUser, nextToken: string) => {
    tokenRef.current = nextToken;
    setUser(nextUser);
    setAuthError(null);
    setModalOpen(false);
    setFormError(null);
    setPassword('');
    setAdminPasscode('');
    if (pendingResolveRef.current) {
      pendingResolveRef.current({ user: nextUser, token: nextToken });
      pendingResolveRef.current = null;
    }
  }, []);

  const openSignInModal = useCallback(
    (options?: AuthModalOptions): Promise<AuthSessionResult | null> => {
      if (pendingResolveRef.current) {
        pendingResolveRef.current(null);
        pendingResolveRef.current = null;
      }

      const initialTab: AuthModalTab =
        options?.defaultTab ||
        (options?.preferAdmin ? 'admin' : options?.preferAdvocate ? 'advocate' : 'login');

      setFormError(null);
      setModalPrompt(options?.promptMessage || null);
      setModalTab(initialTab);
      setModalOpen(true);

      // Refresh adminConfigured status
      fetch('/api/auth', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (typeof d.adminConfigured === 'boolean') {
            setAdminConfigured(d.adminConfigured);
          }
        })
        .catch(() => {});

      return new Promise<AuthSessionResult | null>((resolve) => {
        pendingResolveRef.current = resolve;
      });
    },
    []
  );

  const closeModalCancelled = () => {
    setModalOpen(false);
    setFormError(null);
    if (pendingResolveRef.current) {
      pendingResolveRef.current(null);
      pendingResolveRef.current = null;
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      let payload: Record<string, string>;
      if (modalTab === 'register') {
        payload = {
          action: 'register',
          displayName: displayName.trim(),
          email: email.trim(),
          preferredLanguage,
          password,
        };
      } else if (modalTab === 'advocate') {
        payload = {
          action: 'advocate_login',
          email: email.trim(),
          barCouncilId: barCouncilIdInput.trim(),
          password,
        };
      } else if (modalTab === 'admin') {
        payload = {
          action: adminConfigured ? 'admin_login' : 'bootstrap_admin',
          passcode: adminPasscode,
        };
      } else {
        payload = {
          action: 'login',
          email: email.trim(),
          password,
        };
      }

      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.token || !data.user) {
        setFormError(data.error || 'Authentication failed.');
        setAuthError(data.error || 'Authentication failed.');
        setSubmitting(false);
        return;
      }

      if (modalTab === 'admin' && data.configured) {
        setAdminConfigured(true);
      }
      setAuthenticatedSession(data.user as AuthUser, String(data.token));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach authentication service.';
      setFormError(msg);
      setAuthError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const signOut = useCallback(async () => {
    tokenRef.current = null;
    setUser(null);
    setAuthError(null);
  }, []);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    return tokenRef.current;
  }, []);

  const refreshRoleClaims = useCallback(async () => {
    const token = tokenRef.current;
    if (!token) return;
    try {
      const res = await fetch('/api/auth', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.authenticated && data.user) {
        setUser(data.user as AuthUser);
      }
    } catch {
      // Ignore transient refresh errors
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        role,
        isAdmin,
        isCoordinator,
        isAdvocate,
        linkedAdvocateId,
        barCouncilId,
        authError,
        openSignInModal,
        setAuthenticatedSession,
        signOut,
        getIdToken,
        refreshRoleClaims,
      }}
    >
      {children}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ls-auth-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-950 text-white flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold text-slate-300">
                  LEGAL SHIELD Secure Access
                </p>
                <h2 id="ls-auth-title" className="text-base font-bold">
                  Portal &amp; Case Authentication
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModalCancelled}
                aria-label="Close authentication modal"
                className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {modalPrompt && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                  {modalPrompt}
                </p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-lg bg-slate-100 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setModalTab('login');
                    setFormError(null);
                  }}
                  className={`py-2 px-1.5 rounded-md transition-colors ${
                    modalTab === 'login'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Client Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalTab('register');
                    setFormError(null);
                  }}
                  className={`py-2 px-1.5 rounded-md transition-colors ${
                    modalTab === 'register'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalTab('advocate');
                    setFormError(null);
                  }}
                  className={`py-2 px-1.5 rounded-md transition-colors ${
                    modalTab === 'advocate'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Advocate Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalTab('admin');
                    setFormError(null);
                  }}
                  className={`py-2 px-1.5 rounded-md transition-colors ${
                    modalTab === 'admin'
                      ? 'bg-white text-red-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Ops Admin
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {modalTab === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-800">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g., Rohan Verma"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-800">
                        Preferred Language
                      </label>
                      <select
                        value={preferredLanguage}
                        onChange={(e) => setPreferredLanguage(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                      >
                        {LANGUAGES_SUPPORTED.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {modalTab === 'advocate' && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                    <p className="font-semibold flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-emerald-700" />
                      Bar Council Verified Advocate Workspace Sign In
                    </p>
                    <p className="text-emerald-900/90 leading-relaxed">
                      Sign in with your verified Advocate account credentials to manage duty status,
                      emergency callbacks, consultations, and assigned document drafts.
                    </p>
                  </div>
                )}

                {modalTab !== 'admin' ? (
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-800">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={
                          modalTab === 'advocate' ? 'advocate@example.com' : 'you@example.com'
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                    {modalTab === 'advocate' && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-800">
                          Bar Council Enrolment ID (Optional Verification)
                        </label>
                        <input
                          type="text"
                          value={barCouncilIdInput}
                          onChange={(e) => setBarCouncilIdInput(e.target.value)}
                          placeholder="e.g., D/2418/2014"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 font-mono"
                        />
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-800">
                        Password {modalTab === 'register' ? '(min 8 chars)' : ''} *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={modalTab === 'register' ? 8 : 1}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter secure password"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-red-700" />
                        {ADMIN_OPERATIONS_EMAIL}
                      </p>
                      <p className="text-slate-600 leading-relaxed">
                        {adminConfigured
                          ? 'Enter the Operations Administrator passcode to unlock the 24×7 Control Room.'
                          : 'First-run setup: create a secure Operations Administrator passcode (minimum 8 characters) to initialize Control Room access.'}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-800">
                        {adminConfigured
                          ? 'Operations Admin Passcode *'
                          : 'Set Operations Admin Passcode (min 8 chars) *'}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={adminPasscode}
                        onChange={(e) => setAdminPasscode(e.target.value)}
                        placeholder="Enter Operations passcode"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                  </div>
                )}

                {formError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg disabled:opacity-50"
                >
                  {modalTab === 'register' ? (
                    <UserPlus className="w-4 h-4" />
                  ) : modalTab === 'advocate' ? (
                    <Briefcase className="w-4 h-4" />
                  ) : modalTab === 'admin' ? (
                    <Lock className="w-4 h-4" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  {submitting
                    ? 'Verifying...'
                    : modalTab === 'register'
                    ? 'Create Client Account & Continue'
                    : modalTab === 'advocate'
                    ? 'Sign In to Advocate Workspace'
                    : modalTab === 'admin'
                    ? adminConfigured
                      ? 'Unlock Operations Control Room'
                      : 'Configure Passcode & Unlock'
                    : 'Sign In & Continue'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}
