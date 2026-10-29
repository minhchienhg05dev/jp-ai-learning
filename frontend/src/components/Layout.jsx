// Khung trang và thanh điều hướng. Phụ trách: Long.
// Thanh trên cùng giống biển chỉ dẫn nhà ga: nền trắng, chữ xanh đen, dải 5 màu tuyến N5 - N1 ở dưới.
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { LineStripe } from "./transit";

const learnerLinks = [
  { to: "/hoc", label: "Lộ trình của tôi" },
  { to: "/on-tap", label: "Ôn tập" },
  { to: "/so-tay-loi-sai", label: "Sổ tay lỗi sai" },
  { to: "/thi-thu", label: "Thi thử" },
  { to: "/tien-do", label: "Tiến độ" },
];

const navClass = ({ isActive }) =>
  `whitespace-nowrap border-b-[3px] px-1 py-4 text-[0.95rem] ${
    isActive ? "border-brand font-semibold text-brand" : "border-transparent text-ink/80 hover:text-brand"
  }`;

function Logo() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5 py-2 md:mr-2" aria-label="JP AI Learning, về trang chủ">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand font-jp text-lg font-bold text-white">語</span>
      <span className="leading-tight">
        <span className="block font-bold text-brand">JP AI Learning</span>
        <span className="hidden text-xs text-muted sm:block">Tự học tiếng Nhật</span>
      </span>
    </Link>
  );
}

export default function Layout() {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 px-4">
          <Logo />
          <nav
            className="order-last -mx-4 flex w-[calc(100%+2rem)] gap-5 overflow-x-auto border-t border-line px-4 md:order-none md:mx-0 md:w-auto md:min-w-0 md:flex-1 md:border-0 md:px-0"
            aria-label="Điều hướng chính"
          >
            <NavLink to="/lo-trinh" className={navClass}>
              Các tuyến JLPT
            </NavLink>
            {isLoggedIn &&
              learnerLinks.map((l) => (
                <NavLink key={l.to} to={l.to} className={navClass}>
                  {l.label}
                </NavLink>
              ))}
            {isAdmin && (
              <NavLink to="/admin" className={navClass}>
                Quản trị
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-3 text-sm">
            {isLoggedIn ? (
              <>
                <NavLink to="/ho-so" className="max-w-40 truncate font-medium hover:text-brand">
                  {user?.display_name || user?.email}
                </NavLink>
                <button onClick={logout} className="text-muted hover:text-ink">
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <NavLink to="/dang-nhap" className="font-medium hover:text-brand">
                  Đăng nhập
                </NavLink>
                <Link to="/dang-ky" className="rounded-lg bg-brand px-3.5 py-2 font-semibold text-white hover:bg-brand/90">
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
        <LineStripe className="h-1" />
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm text-muted">
          <span>JP AI Learning, tự học tiếng Nhật theo lộ trình JLPT N5 - N1</span>
          <span>Nội dung do nhóm biên soạn và kiểm duyệt</span>
        </div>
      </footer>
    </div>
  );
}
