// Khung trang và thanh điều hướng. Phụ trách: Long.
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const learnerLinks = [
  { to: "/hoc", label: "Lộ trình của tôi" },
  { to: "/on-tap", label: "Ôn tập" },
  { to: "/so-tay-loi-sai", label: "Sổ tay lỗi sai" },
  { to: "/thi-thu", label: "Thi thử JLPT" },
  { to: "/tien-do", label: "Tiến độ" },
];

const navClass = ({ isActive }) =>
  `px-2 py-1 rounded ${isActive ? "text-brand font-medium" : "text-ink hover:text-brand"}`;

export default function Layout() {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
          <Link to="/" className="mr-4 font-semibold text-brand">
            JP AI Learning
          </Link>
          <NavLink to="/lo-trinh" className={navClass}>
            Khóa học
          </NavLink>
          {isLoggedIn && learnerLinks.map((l) => (
            <NavLink key={l.to} to={l.to} className={navClass}>
              {l.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to="/admin" className={navClass}>
              Quản trị
            </NavLink>
          )}
          <span className="ml-auto" />
          {isLoggedIn ? (
            <>
              <NavLink to="/ho-so" className={navClass}>
                {user?.display_name || user?.email}
              </NavLink>
              <button onClick={logout} className="px-2 py-1 text-muted hover:text-ink">
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <NavLink to="/dang-nhap" className={navClass}>
                Đăng nhập
              </NavLink>
              <Link to="/dang-ky" className="rounded bg-brand px-3 py-1 text-white">
                Đăng ký
              </Link>
            </>
          )}
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
