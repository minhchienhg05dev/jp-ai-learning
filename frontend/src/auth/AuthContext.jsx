// Trạng thái đăng nhập dùng chung. Phụ trách: Chiến (UC03, UC04).
// Đăng nhập xong gọi saveSession(access_token, user, refresh_token); mở trang thì tự gọi GET /api/auth/me.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, getToken, setRefreshToken, setToken } from "../lib/api";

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
      setUser(await api.get("/auth/me")); // { id, email, display_name, role, jlpt_goal, avatar_url }
    } catch {
      setToken(null);
      setRefreshToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const saveSession = useCallback((accessToken, me, refreshToken) => {
    setToken(accessToken);
    setRefreshToken(refreshToken);
    setUser(me);
  }, []);

  const logout = useCallback(() => {
    api.post("/auth/logout").catch(() => {});
    setToken(null);
    setRefreshToken(null);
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
