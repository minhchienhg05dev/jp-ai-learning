// Khung trang: thanh đầu trang kiểu biển chỉ dẫn nhà ga, dải 5 màu tuyến có "đoàn tàu" chạy qua mỗi lần
// chuyển trang, nội dung trang hiện dần, chân trang.
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring, useTransform } from "motion/react";
import { ChevronDown, Gauge, LogIn, Map, MessagesSquare, Mic, NotebookPen, Palette, Timer, TrainFront } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useOutlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { usePrefs } from "../lib/prefs";
import { preloadAdmin } from "../features/admin_content/routes";
import { preloadPractice } from "../features/practice/routes";
import { prefetch, useApi } from "../lib/cache";
import { useStudyTimer } from "../lib/useStudyTimer";
import { BRAND } from "../brand";
import { LogoMark, Wordmark } from "./brand/Logo";
import Splash from "./brand/Splash";
import SettingsPanel from "./SettingsPanel";
import Toaster from "./Toaster";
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

// Huy hiệu số mục cần ôn hôm nay trên menu
function DueBadge() {
  const { data } = useApi("/srs/due");
  const n = (data?.due || 0) + (data?.mistakes || 0);
  if (!n) return null;
  return (
    <motion.span
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-stamp px-1.5 text-[0.7rem] font-bold leading-5 text-white"
    >
      {n > 99 ? "99+" : n}
    </motion.span>
  );
}

const MORE_LINKS = [
  { to: "/lo-trinh", label: "Các tuyến JLPT", icon: Map, login: true },
  { to: "/so-tay-loi-sai", label: "Sổ tay lỗi sai", icon: NotebookPen, login: true },
  { to: "/test-thu", label: "Test năng lực", icon: Gauge, login: true },
  { to: "/thi-thu", label: "Thi thử JLPT", icon: Timer, guest: true },
  { to: "/ai/kaiwa", label: "AI Kaiwa", icon: MessagesSquare },
  { to: "/ai/phat-am", label: "Luyện phát âm", icon: Mic },
];

function MoreMenu({ isLoggedIn }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const ref = useRef(null);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const links = MORE_LINKS.filter((l) => (isLoggedIn ? !l.guest : !l.login));
  return (
    <div ref={ref}>
      <button
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos({ top: r.bottom + 4, left: Math.max(12, Math.min(r.left, window.innerWidth - 268)) });
          setOpen((o) => !o);
        }}
        className={`flex items-center gap-1 whitespace-nowrap px-1 py-4 text-[0.95rem] ${open ? "text-brand" : "text-ink/75 hover:text-ink"}`}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        Thêm <ChevronDown size={15} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            style={{ top: pos.top, left: pos.left }}
            className="panel fixed z-40 grid w-64 gap-1 p-2 shadow-xl"
          >
            {links.map((l) => {
              const Icon = l.icon;
              return (
                <Link key={l.to} to={l.to} role="menuitem" className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-surface-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand transition-transform group-hover:scale-110">
                    <Icon size={16} />
                  </span>
                  {l.label}
                </Link>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Logo() {
  return (
    <Link
      to="/"
      className="group flex shrink-0 items-center gap-2.5 py-2 md:mr-2"
      aria-label={`${BRAND.name}, về trang chủ`}
    >
      <span className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105">
        <LogoMark size={38} />
      </span>
      <Wordmark className="hidden text-base sm:block" />
      <span className="text-lg font-extrabold tracking-tight sm:hidden">{BRAND.name}</span>
    </Link>
  );
}

// Dải màu tuyến; mỗi lần đổi trang có một vệt sáng chạy ngang như tàu qua ga
function RunningStripe({ runKey }) {
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.3 });
  const left = useTransform(progress, (v) => `calc(${v * 100}% - ${v * 1.25}rem)`);
  const opacity = useTransform(progress, [0, 0.02], [0, 1]);
  return (
    <div className="relative h-1">
      {/* đoàn tàu nhỏ chạy dọc dải màu theo phần trang đã cuộn */}
      <motion.span
        className="pointer-events-none absolute -top-[7px] z-10 flex h-[18px] w-5 items-center justify-center rounded-md bg-ink text-surface shadow"
        style={{ left, opacity }}
        aria-hidden="true"
      >
        <TrainFront size={12} />
      </motion.span>
      <div className="relative h-1 overflow-hidden">
      <LineStripe className="h-1" />
      <span
        key={runKey}
        className="stripe-train absolute top-0 h-1 w-[12%] rounded-full bg-white/90 mix-blend-overlay"
        style={{ left: "100%" }}
        aria-hidden="true"
      />
      </div>
    </div>
  );
}

const FOOTER_LINKS = [
  {
    title: "Học",
    links: [
      ["/lo-trinh", "Các tuyến JLPT"],
      ["/hoc", "Lộ trình của tôi"],
      ["/on-tap", "Ôn tập hôm nay"],
      ["/thi-thu", "Thi thử JLPT"],
    ],
  },
  {
    title: "Luyện tập",
    links: [
      ["/luyen-tap", "Kana, Kanji, từ vựng"],
      ["/test-thu", "Test năng lực miễn phí"],
      ["/ai/kaiwa", "AI Kaiwa"],
      ["/ai/phat-am", "Luyện phát âm"],
    ],
  },
  {
    title: BRAND.name,
    links: [
      ["/thuong-hieu", "Bộ nhận diện"],
      ["/nguon-du-lieu", "Nguồn dữ liệu"],
    ],
  },
];

function SiteFooter() {
  return (
    <footer className="relative mt-10 border-t border-line bg-surface">
      <LineStripe className="h-1" />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5" aria-label={`${BRAND.name}, về trang chủ`}>
            <LogoMark size={40} />
            <Wordmark className="text-lg" />
          </Link>
          <p className="mt-3 max-w-xs text-sm text-muted">{BRAND.tagline}. Lộ trình JLPT N5 - N1, nội dung được kiểm duyệt, AI hỗ trợ khi cần.</p>
        </div>
        {FOOTER_LINKS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="text-sm font-semibold">{col.title}</p>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {col.links.map(([to, label]) => (
                <li key={to}>
                  <Link to={to} className="transition-colors hover:text-brand">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-4 text-xs text-muted">
          <span>
            © {new Date().getFullYear()} {BRAND.name} {BRAND.jp}. Nội dung do nhóm biên soạn và kiểm duyệt.
          </span>
          <span className="font-jp">次は、あなたの駅です。</span>
        </p>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();
  const prefs = usePrefs();
  const location = useLocation();
  const outlet = useOutlet();
  const [settingsOpen, setSettingsOpen] = useState(false);
  useStudyTimer(isLoggedIn);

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
      <Splash />
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b border-line/60 bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 px-4">
            <Logo />
            <nav
              className="order-last -mx-4 flex w-[calc(100%+2rem)] gap-5 overflow-x-auto border-t border-line px-4 md:order-none md:mx-0 md:w-auto md:min-w-0 md:flex-1 md:border-0 md:px-0"
              aria-label="Điều hướng chính"
            >
              {isLoggedIn ? (
                <>
                  <NavItem to="/hoc">Lộ trình</NavItem>
                  <NavItem to="/on-tap">
                    Ôn tập
                    <DueBadge />
                  </NavItem>
                  <NavItem to="/luyen-tap">Luyện tập</NavItem>
                  <NavItem to="/thi-thu">Thi thử</NavItem>
                  <NavItem to="/tien-do">Tiến độ</NavItem>
                </>
              ) : (
                <>
                  <NavItem to="/lo-trinh">Các tuyến JLPT</NavItem>
                  <NavItem to="/luyen-tap">Luyện tập</NavItem>
                  <NavItem to="/test-thu">Test năng lực</NavItem>
                  <NavItem to="/tien-do">Tiến độ</NavItem>
                </>
              )}
              {isAdmin && <NavItem to="/admin">Quản trị</NavItem>}
              <MoreMenu isLoggedIn={isLoggedIn} />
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

        <SiteFooter />
      </div>
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <Toaster />
    </MotionConfig>
  );
}
