// Trạng thái đăng nhập dùng chung. Phụ trách: Chiến (UC03, UC04).
// Đăng nhập xong gọi saveSession(access_token, user, refresh_token); mở trang thì tự gọi GET /api/auth/me.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, getToken, setRefreshToken, setToken } from "../lib/api";
import { clearCache } from "../lib/cache";

const AuthContext = createContext(null);

// Nhớ thông tin hiển thị của người dùng (tên, vai trò) để tải lại trang là hiện ngay, không chờ /auth/me.
// Quyền thật vẫn do backend kiểm tra ở mỗi request.
const USER_KEY = "jp_user";
function savedUser() {
  try {
    return getToken() ? JSON.parse(localStorage.getItem(USER_KEY) || "null") : null;
  } catch {
    return null;
  }
}
function rememberUser(user) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    /* bỏ qua */
  }
}

export const ADMIN_ROLES = ["editor", "moderator", "sysadmin", "superadmin"];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(savedUser); // { id, email, display_name, role }
  const [loading, setLoading] = useState(() => Boolean(getToken()) && !savedUser());

  const loadMe = useCallback(async () => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    try {
      const me = await api.get("/auth/me"); // { id, email, display_name, role, jlpt_goal, avatar_url }
      rememberUser(me);
      setUser(me);
    } catch {
      setToken(null);
      setRefreshToken(null);
      rememberUser(null);
      clearCache();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const saveSession = useCallback((accessToken, me, refreshToken) => {
    clearCache();
    setToken(accessToken);
    setRefreshToken(refreshToken);
    rememberUser(me);
    setUser(me);
  }, []);

  const logout = useCallback(() => {
    api.post("/auth/logout").catch(() => {});
    clearCache();
    setToken(null);
    setRefreshToken(null);
    rememberUser(null);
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
