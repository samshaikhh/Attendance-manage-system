import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { checkIsMentor, ensureStudentAccount } from '../services/attendanceService';
import { getReadableErrorMessage } from '../lib/errors';
import { normalizeEmail, sanitizeName } from '../lib/validation';
import type { UserSession } from '../types';

interface AuthContextValue {
  session: UserSession | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const resolveUserSession = useCallback(async (firebaseUser: User) => {
    const email = firebaseUser.email ? normalizeEmail(firebaseUser.email) : '';
    if (!email) {
      throw new Error('Google sign-in did not return an email address.');
    }

    if (!firebaseUser.emailVerified) {
      throw new Error('Please use a verified Google (Gmail) account to continue.');
    }

    // Role is determined strictly on the backend allowlist (mentors/{email}).
    // Users can never choose or change their own role.
    const isMentor = await checkIsMentor(email);

    if (isMentor) {
      setSession({
        role: 'mentor',
        uid: firebaseUser.uid,
        name: sanitizeName(firebaseUser.displayName, email),
        email,
        photoURL: firebaseUser.photoURL,
      });
      return;
    }

    // First-time non-mentor Gmail logins are automatically registered as students
    // with a unique, transaction-generated Student ID (STU001, STU002, ...).
    // Repeat logins return the existing record without creating duplicates.
    const studentProfile = await ensureStudentAccount(firebaseUser);
    setSession({
      role: 'student',
      uid: firebaseUser.uid,
      name: studentProfile.name,
      email: studentProfile.email,
      photoURL: firebaseUser.photoURL,
      profile: studentProfile,
    });
  }, []);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        if (active) {
          setSession(null);
          setAuthReady(true);
        }
        return;
      }

      if (active) {
        setAuthReady(false);
        setAuthError(null);
      }

      try {
        await resolveUserSession(firebaseUser);
      } catch (error) {
        if (active) {
          setSession(null);
          setAuthError(getReadableErrorMessage(error));
        }
        try {
          await signOut(auth);
        } catch {
          // Ignore sign-out errors during error recovery.
        }
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [resolveUserSession]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      // Session resolution happens in the onAuthStateChanged listener above.
    } catch (error) {
      setAuthError(getReadableErrorMessage(error));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logOut = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    setSession(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        authReady,
        signingIn,
        authError,
        clearAuthError,
        signInWithGoogle,
        logOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
