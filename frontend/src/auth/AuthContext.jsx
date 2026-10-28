// Trạng thái đăng nhập dùng chung. Phụ trách: Long (UC03, UC04).
// Việc của Long: gọi API /auth/login, /auth/register, /auth/me (backend module auth) trong các hàm dưới.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, getToken, setToken } from "../lib/api";

const AuthContext = createContext(null);

export const ADMIN_ROLES = ["editor", "moderator", "sysadmin", "superadmin"];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { id, email, display_name, role }
  const [loading, setLoading] = useState(Boolean(getToken()));

  const loadMe = useCallback(async () => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    try {
      // TODO (Long): backend trả { id, email, display_name, role }
      setUser(await api.get("/auth/me"));
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const saveSession = useCallback((accessToken, me) => {
    setToken(accessToken);
    setUser(me);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isLoggedIn: Boolean(user),
      isAdmin: Boolean(user && ADMIN_ROLES.includes(user.role)),
      saveSession,
      logout,
      reload: loadMe,
    }),
    [user, loading, saveSession, logout, loadMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải nằm trong <AuthProvider>");
  return ctx;
}
