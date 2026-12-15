import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, clearSession, restoreDemoToken, SESSION_EXPIRED_EVENT } from "../lib/api";
import type { User } from "../lib/types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  startDemo: () => Promise<void>;
  startQuickDemo: () => Promise<void>;
  verifyMfa: (code: string) => Promise<void>;
  register: (input: {
    username: string;
    email: string;
    password: string;
  }) => Promise<{ emailVerificationSent: boolean }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restore() {
      // Jeton démo conservé pour l'onglet : on vérifie la session auprès de l'API.
      if (restoreDemoToken()) {
        try {
          const current = await api.me();
          if (active) {
            setUser(current);
            setLoading(false);
          }
          return;
        } catch {
          clearSession();
        }
      }

      // Le refresh token vit dans un cookie HttpOnly : seul l'appel à l'API
      // peut dire si une session existe encore.
      const refreshed = await api.refresh();
      if (!refreshed) {
        if (active) setLoading(false);
        return;
      }
      try {
        const current = await api.me();
        if (active) setUser(current);
      } catch {
        clearSession();
      } finally {
        if (active) setLoading(false);
      }
    }

    void restore();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const mfaRequired = await api.login(email, password);
    if (!mfaRequired) setUser(await api.me());
    return mfaRequired;
  }, []);

  const startDemo = useCallback(async () => {
    setUser(await api.startDemo());
  }, []);

  const startQuickDemo = useCallback(async () => {
    setUser(await api.startQuickDemo());
  }, []);

  const verifyMfa = useCallback(async (code: string) => {
    setUser(await api.verifyMfa(code));
  }, []);

  const register = useCallback(
    async (input: { username: string; email: string; password: string }) => {
      const session = await api.register(input);
      setUser(session.user);
      return { emailVerificationSent: session.email_verification_sent };
    },
    [],
  );

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const current = await api.me();
    setUser(current);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      startDemo,
      startQuickDemo,
      verifyMfa,
      register,
      logout,
      refreshUser,
      setUser,
    }),
    [user, loading, login, startDemo, startQuickDemo, verifyMfa, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans AuthProvider.");
  return context;
}
