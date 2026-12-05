import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import {
  getExistingSession,
  requestPhoneOtp,
  saveUserProfile,
  signOut as signOutUser,
  verifyPhoneOtp,
} from '../services/authService';

export const AuthContext = createContext(null);

const SESSION_RESTORE_TIMEOUT_MS = 18000;

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [sessionRestored, setSessionRestored] = useState(false);
  const [profile, setProfile] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [authError, setAuthError] = useState(null);

  const minimumSplashDuration = 900;

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      const startedAt = Date.now();
      let timeoutId;
      try {
        const existingSession = await Promise.race([
          getExistingSession(),
          new Promise((_, reject) => {
            timeoutId = setTimeout(
              () => reject(new Error('Session restore timed out. Please sign in again.')),
              SESSION_RESTORE_TIMEOUT_MS,
            );
          }),
        ]);
        if (!isMounted) {
          return;
        }
        setSession(existingSession);
        setSessionRestored(Boolean(existingSession?.user));

        if (existingSession?.user) {
          setProfile(existingSession.user);
        }
      } catch (error) {
        if (isMounted) {
          console.error('Unable to restore the previous session.', error);
          setAuthError(error);
        }
      } finally {
        clearTimeout(timeoutId);
        const remainingSplashTime = minimumSplashDuration - (Date.now() - startedAt);
        if (remainingSplashTime > 0) {
          await new Promise((resolve) => setTimeout(resolve, remainingSplashTime));
        }
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    }

    restoreSession();
    return () => {
      isMounted = false;
    };
  }, []);

  const verifyOtp = useCallback(async (phoneNumber, code, requestId) => {
    const authenticated = await verifyPhoneOtp(phoneNumber, code, requestId);
    setSession(authenticated.session);
    setSessionRestored(false);
    setAuthError(null);
    setProfile(authenticated.user);
    return authenticated;
  }, []);

  const completeProfile = useCallback(async (profileDetails) => {
    if (!session?.user) {
      throw new Error('Cannot save profile before an authenticated session exists.');
    }

    const savedProfile = await saveUserProfile(profileDetails);
    setProfile(savedProfile);
    setAuthError(null);
  }, [session]);

  const retrySessionRestore = useCallback(async () => {
    try {
      const existingSession = await getExistingSession();
      setSession(existingSession);
      setSessionRestored(Boolean(existingSession?.user));
      if (!existingSession?.user) {
        setProfile(null);
        setAuthError(null);
        return;
      }
      setProfile(existingSession.user);
    } catch (error) {
      setAuthError(error);
      throw error;
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
    setSession(null);
    setSessionRestored(false);
    setProfile(null);
    setAuthError(null);
  }, []);

  const value = useMemo(() => ({
    session,
    sessionRestored,
    user: session?.user || null,
    profile,
    isInitializing,
    authError,
    requestOtp: requestPhoneOtp,
    verifyOtp,
    completeProfile,
    retrySessionRestore,
    signOut,
  }), [
    session,
    sessionRestored,
    profile,
    isInitializing,
    authError,
    verifyOtp,
    completeProfile,
    retrySessionRestore,
    signOut,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
