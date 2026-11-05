// Khung trang: thanh đầu trang kiểu biển chỉ dẫn nhà ga, dải 5 màu tuyến có "đoàn tàu" chạy qua mỗi lần
// chuyển trang, nội dung trang hiện dần, chân trang.
import { MotionConfig, motion } from "motion/react";
import { LogIn, Palette } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useOutlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { usePrefs } from "../lib/prefs";
import { preloadAdmin } from "../features/admin_content/routes";
import { preloadPractice } from "../features/practice/routes";
import { prefetch } from "../lib/cache";
import SettingsPanel from "./SettingsPanel";
import { LineStripe } from "./transit";

const navClass = ({ isActive }) =>
  `relative whitespace-nowrap px-1 py-4 text-[0.95rem] transition-colors ${
    isActive ? "font-semibold text-brand" : "text-ink/75 hover:text-ink"
  }`;

function NavItem({ to, children }) {
  return (
    <NavLink to={to} className={navClass}>
      {({ isActive }) => (
        <>
          {children}
          {isActive && (
            <motion.span
              layoutId="nav-underline"
              className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-brand"
              transition={{ type: "spring", stiffness: 500, damping: 40 }}
            />
          )}
        </>
      )}
    </NavLink>
  );
}

function Logo() {
  return (
    <Link to="/" className="group flex shrink-0 items-center gap-2.5 py-2 md:mr-2" aria-label="JP AI Learning, về trang chủ">
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-brand font-jp text-lg font-bold text-on-brand transition-transform group-hover:-rotate-6">
        語
      </span>
      <span className="leading-tight">
        <span className="block font-bold text-ink">JP AI Learning</span>
        <span className="hidden text-xs text-muted sm:block">Tự học tiếng Nhật</span>
      </span>
    </Link>
  );
}

// Dải màu tuyến; mỗi lần đổi trang có một vệt sáng chạy ngang như tàu qua ga
function RunningStripe({ runKey }) {
  return (
    <div className="relative h-1 overflow-hidden">
      <LineStripe className="h-1" />
      <span
        key={runKey}
        className="stripe-train absolute top-0 h-1 w-[12%] rounded-full bg-white/90 mix-blend-overlay"
        style={{ left: "100%" }}
        aria-hidden="true"
      />
    </div>
  );
}

export default function Layout() {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();
  const prefs = usePrefs();
  const location = useLocation();
  const outlet = useOutlet();
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Khi trình duyệt rảnh: tải sẵn code các trang luyện tập và danh sách tuyến JLPT
  useEffect(() => {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const id = idle(() => {
      preloadPractice();
      prefetch("/catalog/roadmaps");
      if (isLoggedIn) {
        prefetch("/learning/my-roadmap");
        prefetch("/quiz/mistakes");
      }
      if (isAdmin) preloadAdmin();
    });
    return () => cancel(id);
  }, [isLoggedIn, isAdmin]);

  return (
    <MotionConfig reducedMotion={prefs.motion === "reduce" ? "always" : "user"}>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b border-line/60 bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 px-4">
            <Logo />
            <nav
              className="order-last -mx-4 flex w-[calc(100%+2rem)] gap-5 overflow-x-auto border-t border-line px-4 md:order-none md:mx-0 md:w-auto md:min-w-0 md:flex-1 md:border-0 md:px-0"
              aria-label="Điều hướng chính"
            >
              <NavItem to="/lo-trinh">Các tuyến JLPT</NavItem>
              <NavItem to="/luyen-tap">Luyện tập</NavItem>
              {isLoggedIn && <NavItem to="/hoc">Lộ trình của tôi</NavItem>}
              {isLoggedIn && <NavItem to="/so-tay-loi-sai">Sổ tay lỗi sai</NavItem>}
              <NavItem to="/tien-do">Tiến độ</NavItem>
              {isAdmin && <NavItem to="/admin">Quản trị</NavItem>}
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2 text-sm">
              <button
                onClick={() => setSettingsOpen(true)}
                className="rounded-lg p-2 text-ink/80 transition-colors hover:bg-surface-2 hover:text-brand"
                aria-label="Tuỳ chỉnh giao diện"
                title="Giao diện"
              >
                <Palette size={20} />
              </button>
              {isLoggedIn ? (
                <>
                  <NavLink to="/ho-so" className="max-w-36 truncate px-1 font-medium hover:text-brand">
                    {user?.display_name || user?.email}
                  </NavLink>
                  <button onClick={logout} className="px-1 text-muted hover:text-ink">
                    Đăng xuất
                  </button>
                </>
              ) : (
                <>
                  <NavLink to="/dang-nhap" className="hidden items-center gap-1 px-1 font-medium hover:text-brand sm:inline-flex">
                    <LogIn size={16} /> Đăng nhập
                  </NavLink>
                  <Link to="/dang-ky" className="btn btn-primary px-3.5 py-2 text-sm">
                    Đăng ký
                  </Link>
                </>
              )}
            </div>
          </div>
          <RunningStripe runKey={location.pathname} />
        </header>

        <main className="flex-1">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <Suspense fallback={<p className="px-4 py-16 text-center text-muted">Đang tải...</p>}>{outlet}</Suspense>
          </motion.div>
        </main>

        <footer className="border-t border-line bg-surface">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted">
            <span>JP AI Learning, tự học tiếng Nhật theo lộ trình JLPT N5 - N1</span>
            <span className="flex flex-wrap gap-x-5 gap-y-1">
              <Link to="/nguon-du-lieu" className="hover:text-ink hover:underline">
                Nguồn dữ liệu
              </Link>
              <span>Nội dung do nhóm biên soạn và kiểm duyệt</span>
            </span>
          </div>
        </footer>
      </div>
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </MotionConfig>
  );
}
