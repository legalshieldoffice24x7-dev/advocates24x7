'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ADMIN_OPERATIONS_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '@/lib/firebase';
import { FIELD_LIMITS, UserRole, sanitizeString } from '@/lib/validation';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  role: UserRole;
  isAdmin: boolean;
  isCoordinator: boolean;
  isAdvocate: boolean;
  linkedAdvocateId: string | null;
  authError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  refreshRoleClaims: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  role: 'client',
  isAdmin: false,
  isCoordinator: false,
  isAdvocate: false,
  linkedAdvocateId: null,
  authError: null,
  signInWithGoogle: async () => null,
  signOut: async () => {},
  getIdToken: async () => null,
  refreshRoleClaims: async () => {},
});

export function useFirebase() {
  return useContext(FirebaseContext);
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [role, setRole] = useState<UserRole>('client');
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCoordinator, setIsCoordinator] = useState(false);
  const [isAdvocate, setIsAdvocate] = useState(false);
  const [linkedAdvocateId, setLinkedAdvocateId] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncUserProfileAndRoles = async (currentUser: User) => {
    const isBootstrappedAdmin =
      currentUser.email?.toLowerCase() === ADMIN_OPERATIONS_EMAIL.toLowerCase();

    const userRef = doc(db, 'users', currentUser.uid);
    let resolvedRole: UserRole = isBootstrappedAdmin ? 'admin' : 'client';
    let resolvedAdvId: string | null = null;

    try {
      const existingSnap = await getDoc(userRef);
      if (!existingSnap.exists()) {
        await setDoc(userRef, {
          uid: currentUser.uid,
          displayName: sanitizeString(
            currentUser.displayName || 'Legal Shield Client',
            FIELD_LIMITS.NAME_MAX
          ),
          email: sanitizeString(currentUser.email || '', FIELD_LIMITS.EMAIL_MAX),
          preferredLanguage: 'English',
          role: 'client',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const uData = existingSnap.data();
        if (typeof uData.linkedAdvocateId === 'string' && uData.linkedAdvocateId) {
          resolvedAdvId = uData.linkedAdvocateId;
        }
      }

      const [adminSnap, coordSnap, advSnap] = await Promise.all([
        isBootstrappedAdmin ? Promise.resolve(null) : getDoc(doc(db, 'admins', currentUser.uid)),
        getDoc(doc(db, 'coordinators', currentUser.uid)),
        getDoc(doc(db, 'verifiedAdvocates', currentUser.uid)),
      ]);

      const adminActive = isBootstrappedAdmin || Boolean(adminSnap?.exists());
      const coordActive = adminActive || Boolean(coordSnap.exists());
      const advActive = Boolean(advSnap.exists());

      if (advSnap.exists()) {
        const advData = advSnap.data();
        if (typeof advData.advocateId === 'string' && advData.advocateId) {
          resolvedAdvId = advData.advocateId;
        }
      }

      if (adminActive) resolvedRole = 'admin';
      else if (coordActive) resolvedRole = 'coordinator';
      else if (advActive) resolvedRole = 'advocate';
      else resolvedRole = 'client';

      setIsAdmin(adminActive);
      setIsCoordinator(coordActive);
      setIsAdvocate(advActive);
      setLinkedAdvocateId(resolvedAdvId);
      setRole(resolvedRole);
    } catch (err) {
      console.warn('Profile & role sync notice:', err);
      setIsAdmin(isBootstrappedAdmin);
      setIsCoordinator(isBootstrappedAdmin);
      setIsAdvocate(false);
      setRole(isBootstrappedAdmin ? 'admin' : 'client');
    }
  };

  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser && currentUser.emailVerified) {
        await syncUserProfileAndRoles(currentUser);
      } else {
        setIsAdmin(false);
        setIsCoordinator(false);
        setIsAdvocate(false);
        setLinkedAdvocateId(null);
        setRole('client');
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async (): Promise<User | null> => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to complete sign-in.';
      setAuthError(msg);
      return null;
    }
  };

  const signOut = async () => {
    setAuthError(null);
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'auth/signOut');
    }
  };

  const getIdToken = async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  };

  const refreshRoleClaims = async () => {
    if (auth.currentUser && auth.currentUser.emailVerified) {
      await syncUserProfileAndRoles(auth.currentUser);
    }
  };

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        role,
        isAdmin,
        isCoordinator,
        isAdvocate,
        linkedAdvocateId,
        authError,
        signInWithGoogle,
        signOut,
        getIdToken,
        refreshRoleClaims,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}
