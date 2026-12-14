'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Shield, Lock, UserPlus, LogIn, X, AlertCircle } from 'lucide-react';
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
}

export interface AuthSessionResult {
  user: AuthUser;
  token: string;
}

interface AuthModalOptions {
  preferAdmin?: boolean;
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

  const tokenRef = useRef<string | null>(null);
  const pendingResolveRef = useRef<((res: AuthSessionResult | null) => void) | null>(null);

  // Modal UI state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'login' | 'register' | 'admin'>('login');
  const [modalPrompt, setModalPrompt] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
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

  const openSignInModal = useCallback(
    (options?: AuthModalOptions): Promise<AuthSessionResult | null> => {
      if (pendingResolveRef.current) {
        pendingResolveRef.current(null);
        pendingResolveRef.current = null;
      }

      setFormError(null);
      setModalPrompt(options?.promptMessage || null);
      setModalTab(options?.preferAdmin ? 'admin' : 'login');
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

  const completeAuthSuccess = (nextUser: AuthUser, nextToken: string) => {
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
      completeAuthSuccess(data.user as AuthUser, String(data.token));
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
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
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

              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-slate-100 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setModalTab('login');
                    setFormError(null);
                  }}
                  className={`py-2 rounded-md transition-colors ${
                    modalTab === 'login'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalTab('register');
                    setFormError(null);
                  }}
                  className={`py-2 rounded-md transition-colors ${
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
                    setModalTab('admin');
                    setFormError(null);
                  }}
                  className={`py-2 rounded-md transition-colors ${
                    modalTab === 'admin'
                      ? 'bg-white text-red-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Operations Admin
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {modalTab === 'register' && (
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
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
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
                  ) : modalTab === 'admin' ? (
                    <Lock className="w-4 h-4" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  {submitting
                    ? 'Verifying...'
                    : modalTab === 'register'
                    ? 'Create Account & Continue'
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
