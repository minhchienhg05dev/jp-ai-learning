// Gọi API backend. Frontend KHÔNG gọi thẳng Supabase. Phụ trách: Long.
// Dùng: const data = await api.get("/learning/roadmap"); await api.post("/quiz/submit", body);

const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
const TOKEN_KEY = "jp_access_token";
const REFRESH_KEY = "jp_refresh_token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* trình duyệt chặn localStorage: bỏ qua */
  }
}

export function getRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setRefreshToken(token) {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  } catch {
    /* trình duyệt chặn localStorage: bỏ qua */
  }
}

export class ApiError extends Error {
  constructor(status, message, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

// Token Supabase sống 1 giờ. Gặp 401 thì đổi token mới bằng refresh token một lần rồi gửi lại request.
let refreshing = null;

async function refreshSession() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  refreshing ??= fetch(`${BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  })
    .then(async (res) => {
      if (!res.ok) return false;
      const data = await res.json();
      setToken(data.access_token);
      setRefreshToken(data.refresh_token);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function send(method, path, body) {
  // Gửi file (FormData) thì để trình duyệt tự đặt Content-Type kèm boundary
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = isForm ? {} : { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
}

async function request(method, path, body) {
  let res = await send(method, path, body);
  if (res.status === 401 && getToken() && !path.startsWith("/auth/") && (await refreshSession())) {
    res = await send(method, path, body);
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message = (data && (data.detail || data.message)) || `Lỗi ${res.status}`;
    throw new ApiError(res.status, typeof message === "string" ? message : "Dữ liệu không hợp lệ", data);
  }
  return data;
}

// Tải file về máy (xuất dữ liệu...): gửi kèm token, nhận blob rồi bấm link ẩn
async function download(path, filename) {
  let res = await send("GET", path);
  if (res.status === 401 && getToken() && (await refreshSession())) res = await send("GET", path);
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data?.detail || `Lỗi ${res.status}`, data);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Tải file lên (nhập bài từ Excel...): gửi dạng multipart, trường "file"
function upload(path, file) {
  const form = new FormData();
  form.append("file", file);
  return request("POST", path, form);
}

export const api = {
  download,
  upload,
  get: (path) => request("GET", path),
  post: (path, body) => request("POST", path, body ?? {}),
  put: (path, body) => request("PUT", path, body ?? {}),
  patch: (path, body) => request("PATCH", path, body ?? {}),
  delete: (path) => request("DELETE", path),
};
