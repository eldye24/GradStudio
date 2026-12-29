import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { apiFetch, AUTH_STORAGE_KEY, readStoredAuth } from '../api/apiFetch.js';
import { shouldClearRejectedSession } from './authRecovery.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined);
  const authAttempt = useRef(0);
  const activeToken = useRef(null);

  const clearSession = useCallback(() => {
    authAttempt.current += 1;
    activeToken.current = null;
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } finally {
      setSession(null);
    }
  }, []);

  function logout() {
    const token = readStoredAuth()?.token;
    clearSession();

    if (token) {
      void apiFetch('/api/auth/logout', { method: 'POST', token }).catch(() => {
        // Local sign-out is already complete if the mock is unavailable.
      });
    }
  }

  useEffect(() => {
    function onUnauthorized(_error, requestToken) {
      if (
        shouldClearRejectedSession(
          requestToken,
          activeToken.current,
          readStoredAuth()?.token,
        )
      )
        clearSession();
    }

    apiFetch.onUnauthorized = onUnauthorized;
    const restored = readStoredAuth();
    activeToken.current = restored?.token ?? null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore the session from browser storage on mount.
    setSession(restored);

    return () => {
      if (apiFetch.onUnauthorized === onUnauthorized)
        delete apiFetch.onUnauthorized;
    };
  }, [clearSession]);

  async function login(email, password) {
    const attempt = ++authAttempt.current;
    const { token, user: profile } = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    const user = { id: profile.id, name: profile.fullName, role: profile.role };

    if (attempt === authAttempt.current) {
      const nextSession = { token, user };
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
      activeToken.current = token;
      setSession(nextSession);
    }
    return user;
  }

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        token: session?.token ?? null,
        loading: session === undefined,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- Keep the public hook alongside its provider.
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used within an AuthProvider');
  return auth;
}
