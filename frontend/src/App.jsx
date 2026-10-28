// Bảng route của toàn app. Phụ trách: Long.
// Route của từng chức năng nằm ở src/features/<module>/routes.jsx, người phụ trách module tự thêm ở đó.
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import RequireAccess from "./auth/RequireAccess";
import Layout from "./components/Layout";
import { featureRoutes } from "./features";

function HomePage() {
  return (
    <section className="mx-auto max-w-3xl p-6">
      <h1 className="text-3xl font-semibold">Website Tự Học Tiếng Nhật Tích Hợp AI</h1>
      <p className="mt-3 text-muted">Lộ trình JLPT N5 - N1, học từ vựng, ngữ pháp, Kanji và luyện với AI.</p>
      <div className="mt-6 flex gap-3">
        <Link to="/lo-trinh" className="rounded bg-brand px-4 py-2 text-white">
          Xem lộ trình
        </Link>
        <Link to="/test-thu" className="rounded border border-line px-4 py-2">
          Test năng lực miễn phí
        </Link>
      </div>
    </section>
  );
}

function NotFound() {
  return <p className="p-6">Không tìm thấy trang.</p>;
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
