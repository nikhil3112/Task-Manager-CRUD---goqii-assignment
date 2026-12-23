import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import http, {
  EXPIRY_KEY,
  TOKEN_KEY,
  USER_KEY,
  isTokenExpired,
  setUnauthorizedHandler,
} from '../api/http';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    const expiresAt = localStorage.getItem(EXPIRY_KEY);

    if (!token || !rawUser || isTokenExpired(expiresAt)) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(EXPIRY_KEY);
      return null;
    }

    return JSON.parse(rawUser);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser());
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(EXPIRY_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
  }, [clearSession]);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      return;
    }

    let cancelled = false;

    http
      .get('/auth/me')
      .then((res) => {
        if (!cancelled && res.data?.user) {
          localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
          setUser(res.data.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingAuth(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const persistAuth = (payload) => {
    localStorage.setItem(TOKEN_KEY, payload.token);
    localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
    if (payload.expires_at) {
      localStorage.setItem(EXPIRY_KEY, payload.expires_at);
    }
    setUser(payload.user);
  };

  const login = async (credentials) => {
    const res = await http.post('/auth/login', credentials);
    persistAuth(res.data);
    return res.data.user;
  };

  const register = async (formData) => {
    const res = await http.post('/auth/register', formData);
    persistAuth(res.data);
    return res.data.user;
  };

  const logout = async () => {
    try {
      await http.post('/auth/logout');
    } catch {
      // Ignore API errors on logout if token already expired.
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        checkingAuth,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
