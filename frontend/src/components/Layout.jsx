// Khung trang: dải 5 màu tuyến (bộ nhận diện), thanh đầu trang bằng kính mờ để nội dung trôi bên dưới,
// đường viền dưới chỉ hiện khi có nội dung cuộn vào dưới thanh; chuyển trang chỉ mờ dần rất nhanh; chân trang.
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { BookOpen, BookOpenText, ChevronDown, Ear, Gauge, LogIn, Map, MessagesSquare, Mic, NotebookPen, Palette, PenLine, Search, Timer } from "lucide-react";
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
import SettingsPanel from "./SettingsPanel";
import ServerWaking from "./ServerWaking";
import Toaster from "./Toaster";
import TourHost, { TourButton } from "./tour/TourHost";
import { EASE_OUT, SPRING_TAB } from "./fx";
import { LineStripe } from "./transit";

const navClass = ({ isActive }) =>
  `relative whitespace-nowrap px-1 py-3.5 text-[0.94rem] transition-colors duration-150 ${
    isActive ? "font-semibold text-ink" : "text-muted [@media(hover:hover)]:hover:text-ink"
  }`;

function NavItem({ to, tour, children }) {
  return (
    <NavLink to={to} className={navClass} data-tour={tour}>
      {({ isActive }) => (
        <>
          {children}
          {isActive && (
            <motion.span layoutId="nav-underline" className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-brand" transition={SPRING_TAB} />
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
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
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
  { to: "/doc", label: "Truyện đọc", icon: BookOpen },
  { to: "/tu-dien", label: "Từ điển, sổ từ", icon: Search },
  { to: "/nghe-chep", label: "Nghe chép chính tả", icon: Ear },
  { to: "/ai/kaiwa", label: "AI Kaiwa", icon: MessagesSquare },
  { to: "/ai/phat-am", label: "Luyện phát âm", icon: Mic },
  { to: "/ai/kanji", label: "Kanji viết tay, gợi nhớ", icon: PenLine },
  { to: "/ai/ngu-phap", label: "Ngữ pháp AI", icon: BookOpenText },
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
        data-tour="nav-them"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const left = Math.max(12, Math.min(r.left, window.innerWidth - 268));
          // menu mọc ra từ đúng chỗ nút bấm
          setPos({ top: r.bottom + 6, left, origin: `${r.left + r.width / 2 - left}px 0px` });
          setOpen((o) => !o);
        }}
        className={`flex items-center gap-1 whitespace-nowrap px-1 py-3.5 text-[0.94rem] transition-colors duration-150 ${open ? "text-ink" : "text-muted [@media(hover:hover)]:hover:text-ink"}`}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        Thêm <ChevronDown size={15} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.18, ease: EASE_OUT } }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12, ease: EASE_OUT } }}
            style={{ top: pos.top, left: pos.left, transformOrigin: pos.origin }}
            className="material-thick fixed z-40 grid w-64 gap-0.5 rounded-2xl p-1.5"
          >
            {links.map((l) => {
              const Icon = l.icon;
              return (
                <Link key={l.to} to={l.to} role="menuitem" className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors duration-100 hover:bg-[var(--hairline)] active:bg-[var(--hairline-strong)]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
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
      <LogoMark size={34} />
      <Wordmark className="hidden text-base sm:block" />
      <span className="text-lg font-extrabold tracking-tight sm:hidden">{BRAND.name}</span>
    </Link>
  );
}

// Đường viền dưới thanh đầu trang chỉ hiện khi đã có nội dung cuộn vào bên dưới (thay vì kẻ cứng)
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return scrolled;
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
      ["/doc", "Truyện đọc"],
      ["/tu-dien", "Từ điển"],
      ["/nghe-chep", "Nghe chép"],
      ["/ai/kaiwa", "AI Kaiwa"],
      ["/ai/phat-am", "Luyện phát âm"],
      ["/ai/kanji", "Kanji viết tay"],
      ["/ai/ngu-phap", "Ngữ pháp AI"],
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
    <footer className="relative mt-16 border-t border-[var(--hairline)] bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5" aria-label={`${BRAND.name}, về trang chủ`}>
            <LogoMark size={34} />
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
      <div className="border-t border-[var(--hairline)]">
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
  const scrolled = useScrolled();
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
      <div className="flex min-h-screen flex-col">
        <header
          className={`material sticky top-0 z-30 transition-[box-shadow] duration-200 ${scrolled ? "shadow-[0_1px_0_var(--hairline)]" : ""}`}
        >
          <LineStripe className="h-[3px]" />
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 px-4">
            <Logo />
            <nav
              className="order-last -mx-4 flex w-[calc(100%+2rem)] gap-5 overflow-x-auto border-t border-[var(--hairline)] px-4 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_88%,transparent)] md:order-none md:[mask-image:none] md:mx-0 md:w-auto md:min-w-0 md:flex-1 md:border-0 md:px-0"
              aria-label="Điều hướng chính"
            >
              {isLoggedIn ? (
                <>
                  <NavItem to="/hoc" tour="nav-lo-trinh">Lộ trình</NavItem>
                  <NavItem to="/on-tap" tour="nav-on-tap">
                    Ôn tập
                    <DueBadge />
                  </NavItem>
                  <NavItem to="/luyen-tap" tour="nav-luyen-tap">Luyện tập</NavItem>
                  <NavItem to="/thi-thu" tour="nav-thi-thu">Thi thử</NavItem>
                  <NavItem to="/tien-do" tour="nav-tien-do">Tiến độ</NavItem>
                </>
              ) : (
                <>
                  <NavItem to="/lo-trinh" tour="nav-lo-trinh">Các tuyến JLPT</NavItem>
                  <NavItem to="/luyen-tap" tour="nav-luyen-tap">Luyện tập</NavItem>
                  <NavItem to="/test-thu" tour="nav-test-thu">Test năng lực</NavItem>
                  <NavItem to="/tien-do" tour="nav-tien-do">Tiến độ</NavItem>
                </>
              )}
              {isAdmin && <NavItem to="/admin">Quản trị</NavItem>}
              <MoreMenu isLoggedIn={isLoggedIn} />
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2 text-sm">
              <TourButton />
              <button
                data-tour="giao-dien"
                onClick={() => setSettingsOpen(true)}
                className="rounded-full p-2 text-muted transition-[color,background-color,transform] duration-150 hover:bg-[var(--hairline)] hover:text-ink active:scale-95"
                aria-label="Tuỳ chỉnh giao diện"
                title="Giao diện"
              >
                <Palette size={20} />
              </button>
              {isLoggedIn ? (
                <>
                  <NavLink to="/ho-so" data-tour="tai-khoan" className="max-w-36 truncate px-1 font-medium transition-colors hover:text-brand">
                    {user?.display_name || user?.email}
                  </NavLink>
                  <button onClick={logout} className="px-1 text-muted transition-colors hover:text-ink">
                    Đăng xuất
                  </button>
                </>
              ) : (
                <>
                  <NavLink to="/dang-nhap" className="hidden items-center gap-1 px-1 font-medium hover:text-brand sm:inline-flex">
                    <LogIn size={16} /> Đăng nhập
                  </NavLink>
                  <Link to="/dang-ky" data-tour="tai-khoan" className="btn btn-primary rounded-full px-4 py-1.5 text-sm">
                    Đăng ký
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
          >
            <Suspense fallback={<p className="px-4 py-16 text-center text-muted">Đang tải...</p>}>{outlet}</Suspense>
          </motion.div>
        </main>

        <SiteFooter />
      </div>
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <Toaster />
      <ServerWaking />
      <TourHost />
    </MotionConfig>
  );
}
