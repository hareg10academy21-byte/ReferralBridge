import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUserDto, LoginData } from '@referralbridge/shared';
import {
  fetchCurrentUser,
  loginWithCredentials,
  logoutSession,
} from '../features/auth/api';

interface AuthContextValue {
  user: AuthUserDto | null;
  loading: boolean;
  isAuthenticated: boolean;
  canCreateReferral: boolean;
  login: (credentials: LoginData) => Promise<AuthUserDto>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUserDto | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (signal?: AbortSignal) => {
    try {
      const current = await fetchCurrentUser(signal);
      setUser(current);
      return current;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return null;
      }
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refreshUser(controller.signal);
    return () => controller.abort();
  }, [refreshUser]);

  const login = useCallback(async (credentials: LoginData) => {
    const authenticated = await loginWithCredentials(credentials);
    setUser(authenticated);
    setLoading(false);
    return authenticated;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutSession();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: user !== null,
      canCreateReferral: user?.role === 'SENDER_CLINICIAN',
      login,
      logout,
      refreshUser: () => refreshUser(),
    }),
    [user, loading, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
