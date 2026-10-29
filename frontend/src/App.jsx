// Bảng route của toàn app. Phụ trách: Long.
// Route của từng chức năng nằm ở src/features/<module>/routes.jsx, người phụ trách module tự thêm ở đó.
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import RequireAccess from "./auth/RequireAccess";
import HomePage from "./components/HomePage";
import Layout from "./components/Layout";
import { featureRoutes } from "./features";

function NotFound() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-2xl font-bold">Không có ga này</h1>
      <p className="mt-2 text-muted">Đường dẫn không tồn tại hoặc đã đổi.</p>
      <Link to="/" className="mt-4 inline-block font-semibold text-brand underline">
        Về trang chủ
      </Link>
    </section>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            {featureRoutes.map((r) => (
              <Route
                key={r.path}
                path={r.path}
                element={<RequireAccess access={r.access}>{r.element}</RequireAccess>}
              />
            ))}
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
