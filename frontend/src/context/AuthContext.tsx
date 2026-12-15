import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  fetchMe,
  loginUser,
  loginWithGoogle as loginWithGoogleApi,
  logoutUser,
  registerUser,
} from "../api/auth";
import { TOKEN_STORAGE_KEY } from "../api/client";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  loginWithGoogle: (credential: string) => Promise<User>;
  register: (email: string, password: string, fullName: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setLoading(false);
      return;
    }

    fetchMe()
      .then((me) => setUser(me))
      .catch(() => {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const { access_token } = await loginUser({ email, password });
    localStorage.setItem(TOKEN_STORAGE_KEY, access_token);
    const me = await fetchMe();
    setUser(me);
    return me;
  }, []);

  const loginWithGoogle = useCallback(async (credential: string): Promise<User> => {
    const { access_token } = await loginWithGoogleApi(credential);
    localStorage.setItem(TOKEN_STORAGE_KEY, access_token);
    const me = await fetchMe();
    setUser(me);
    return me;
  }, []);

  const register = useCallback(
    async (email: string, password: string, fullName: string): Promise<User> => {
      await registerUser({ email, password, full_name: fullName });
      return login(email, password);
    },
    [login]
  );

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Ignore network errors on logout; clear client state unconditionally
    } finally {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAdmin: user?.role === "admin",
      login,
      loginWithGoogle,
      register,
      logout,
    }),
    [user, loading, login, loginWithGoogle, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
