// Trang chủ: bảng giờ tàu các tuyến JLPT, ba phòng luyện tập, sơ đồ năm tuyến, thứ tự đi qua một ga.
import { motion } from "motion/react";
import {
  ArrowUpRight,
  CalendarCheck,
  Gauge,
  Headphones,
  Keyboard,
  MessagesSquare,
  Mic,
  MousePointerClick,
  NotebookPen,
  Repeat,
  Timer,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useApi } from "../lib/cache";
import { BRAND } from "../brand";
import { LogoMark } from "./brand/Logo";
import DepartureBoard from "./DepartureBoard";
import { CountUp, Reveal, Stagger, TiltCard, staggerItem } from "./fx";
import { LINES, LineMark, lineColor } from "./transit";

export function RouteMap({ roadmaps }) {
  return (
    <ul className="panel divide-y divide-line overflow-hidden">
      {Object.entries(LINES).map(([level, line], li) => {
        const r = roadmaps?.find((x) => x.level === level);
        const count = r?.lesson_count || 0;
        const stops = Math.max(count, 6);
        const body = (
          <div className="grid items-center gap-x-5 gap-y-3 px-5 py-4 sm:grid-cols-[14rem_1fr_8rem]">
            <div className="flex items-center gap-3">
              <LineMark level={level} />
              <div>
                <p className="font-semibold">
                  {line.name} <span className="font-jp text-sm font-normal text-muted">{line.kind}</span>
                </p>
                <p className="text-sm text-muted">{line.sub}</p>
              </div>
            </div>
            <div className="relative flex items-center" aria-hidden="true">
              {Array.from({ length: stops }).map((_, i) => (
                <span key={i} className="flex flex-1 items-center last:flex-none">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border-[3px] bg-surface"
                    style={{ borderColor: i < count ? line.color : "var(--color-line)" }}
                  />
                  {i < stops - 1 && (
                    <span
                      className="h-1 flex-1"
                      style={{
                        background: i < count - 1 ? line.color : "transparent",
                        borderTop: i < count - 1 ? "none" : "4px dotted var(--color-line)",
                      }}
                    />
                  )}
                </span>
              ))}
              {count > 1 && (
                <motion.span
                  className="absolute top-1/2 h-2.5 w-6 -translate-y-1/2 rounded-full"
                  style={{ background: line.color, boxShadow: `0 0 14px 3px ${line.color}` }}
                  initial={{ left: "0%", opacity: 0 }}
                  whileInView={{ left: `${((count - 1) / (stops - 1)) * 100 - 3}%`, opacity: 1 }}
                  viewport={{ once: true, amount: 0.8 }}
                  transition={{ duration: 1.6, delay: 0.2 + li * 0.15, ease: [0.4, 0, 0.2, 1] }}
                />
              )}
            </div>
            <p className="text-sm sm:text-right">
              {count > 0 ? <span className="font-medium">{count} ga đang chạy</span> : <span className="text-muted">Đang xây dựng</span>}
            </p>
          </div>
        );
        return (
          <li key={level}>
            {r ? (
              <Link to={`/lo-trinh/${r.code}`} className="block transition-colors hover:bg-surface-2">
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}

const DOJOS = [
  {
    id: "kana",
    title: "Kana",
    glyphs: ["あ", "カ", "さ", "ツ", "の", "ヘ", "み", "ル", "ゆ", "ン"],
    count: "208 chữ",
    text: "Hiragana và Katakana, cả biến âm và âm ghép. Chọn từng hàng để luyện.",
    span: "md:col-span-3",
  },
  {
    id: "kanji",
    title: "Kanji",
    glyphs: ["日", "語", "学", "電", "気", "週", "駅", "愛", "夢", "旅"],
    count: "617 chữ, N5 đến N3",
    text: "Mỗi chữ có âm Hán Việt, nghĩa tiếng Việt, âm On và âm Kun.",
    span: "md:col-span-2",
  },
  {
    id: "tu-vung",
    title: "Từ vựng",
    glyphs: ["会う", "電車", "勉強", "友達", "夢中", "旅行", "約束", "季節"],
    count: "3.053 từ, N5 đến N3",
    text: "Nghĩa tiếng Việt, luyện cả nghe và gõ cách đọc.",
    span: "md:col-span-2",
  },
];

const HERO_WORDS = [
  { t: "Lên" },
  { t: "tàu" },
  { t: "học" },
  { t: "tiếng", hl: true },
  { t: "Nhật,", hl: true },
  { t: "từng" },
  { t: "ga" },
  { t: "một" },
];

const STATS = [
  { glyph: "駅", value: 25, suffix: " ga", label: "bài học tuyến N5" },
  { glyph: "字", value: 617, suffix: "", label: "Kanji N5 - N3 có Hán Việt" },
  { glyph: "語", value: 3053, suffix: "", label: "từ vựng nghĩa tiếng Việt" },
  { glyph: "あ", value: 208, suffix: "", label: "chữ Hiragana, Katakana" },
];

const TOOLS = [
  { to: "/on-tap", icon: CalendarCheck, title: "Ôn tập hôm nay", text: "Lịch ôn ngắt quãng: thẻ nào sắp quên thì ôn trước." },
  { to: "/thi-thu", icon: Timer, title: "Thi thử JLPT", text: "Đề theo cấu trúc chuẩn, đồng hồ đếm ngược, tự lưu bài." },
  { to: "/test-thu", icon: Gauge, title: "Test năng lực", text: "15 câu xác định nên bắt đầu từ ga nào.", ai: false },
  { to: "/ai/kaiwa", icon: MessagesSquare, title: "AI Kaiwa", text: "Nói chuyện theo tình huống: gọi món, hỏi đường, tự giới thiệu.", ai: true },
  { to: "/ai/phat-am", icon: Mic, title: "Luyện phát âm", text: "Đọc theo câu mẫu, máy nghe và chấm từng âm.", ai: true },
  { to: "/so-tay-loi-sai", icon: NotebookPen, title: "Sổ tay lỗi sai", text: "Câu sai tự vào sổ, đúng 2 lần ở 2 phiên thì gỡ ra." },
];

const MARQUEE = "あいうえお かきくけこ さしすせそ 日本語 駅 電車 学校 先生 友達 ";

const MODE_CHIPS = [
  { icon: MousePointerClick, label: "Chọn đáp án" },
  { icon: Repeat, label: "Chọn ngược" },
  { icon: Keyboard, label: "Gõ cách đọc" },
  { icon: Headphones, label: "Nghe và chọn" },
];

function DojoPanel({ dojo }) {
  const [i, setI] = useState(0);
  const timer = useRef();
  const start = () => {
    clearInterval(timer.current);
    timer.current = setInterval(() => setI((x) => (x + 1) % dojo.glyphs.length), 650);
  };
  const stop = () => clearInterval(timer.current);
  useEffect(() => () => clearInterval(timer.current), []);
  return (
    <motion.div variants={staggerItem} className={dojo.span}>
    <TiltCard className="h-full rounded-2xl" max={4}>
    <Link
      to={`/luyen-tap/${dojo.id}`}
      onMouseEnter={start}
      onMouseLeave={stop}
      onFocus={start}
      onBlur={stop}
      className="group panel relative flex h-full min-h-64 flex-col justify-between overflow-hidden p-6 transition-colors hover:border-brand"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-bold">{dojo.title}</h3>
          <p className="text-sm text-muted">{dojo.count}</p>
        </div>
        <ArrowUpRight className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand" />
      </div>
      <div className="my-4 flex h-28 items-center" aria-hidden="true">
        <motion.span
          key={i}
          initial={{ y: 18, opacity: 0, filter: "blur(4px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.28 }}
          className="font-jp text-7xl leading-none font-bold sm:text-8xl"
          lang="ja"
        >
          {dojo.glyphs[i]}
        </motion.span>
      </div>
      <p className="max-w-sm text-ink/80">{dojo.text}</p>
    </Link>
    </TiltCard>
    </motion.div>
  );
}

const LESSON_STOPS = [
  { title: "Từ vựng", text: "Thẻ lật có furigana, Hán Việt và phát âm." },
  { title: "Kanji", text: "Âm On, âm Kun, bộ thủ, số nét và từ ghép." },
  { title: "Ngữ pháp", text: "Mỗi mẫu câu có ít nhất ba ví dụ song ngữ." },
  { title: "Kiểm tra", text: "Sai câu nào có giải thích từng phương án, hỏi thêm AI." },
  { title: "Ga tiếp theo", text: "Đúng từ 80% thì bài sau mở khoá." },
];

function LessonRoute() {
  return (
    <ol className="grid gap-6 sm:grid-cols-5 sm:gap-0">
      {LESSON_STOPS.map((s, i) => (
        <motion.li
          key={s.title}
          className="relative flex gap-3 sm:block sm:pr-4"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ delay: i * 0.12 }}
        >
          <div className="flex items-center sm:mb-3" aria-hidden="true">
            <span
              className="relative z-10 h-5 w-5 shrink-0 rounded-full border-[4px]"
              style={{ borderColor: lineColor("N5"), background: i === LESSON_STOPS.length - 1 ? lineColor("N5") : "var(--surface)" }}
            />
            {i < LESSON_STOPS.length - 1 && <span className="hidden h-1.5 flex-1 sm:block" style={{ background: lineColor("N5") }} />}
          </div>
          <div>
            <p className="font-semibold">{s.title}</p>
            <p className="mt-1 text-sm text-muted">{s.text}</p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}

export default function HomePage() {
  const { isLoggedIn } = useAuth();
  const { data: roadmapsData, error: roadmapsError } = useApi("/catalog/roadmaps");
  const roadmaps = roadmapsError ? [] : roadmapsData;
  const [words, setWords] = useState([]);

  useEffect(() => {
    fetch("/data/vocab-n5.json")
      .then((r) => r.json())
      .then((all) => {
        const withKanji = all.filter((w) => w.w !== w.r);
        setWords([...withKanji].sort(() => Math.random() - 0.5).slice(0, 14));
      })
      .catch(() => {});
  }, []);

  const n5 = roadmaps?.find((r) => r.level === "N5");
  const n5Link = n5 ? `/lo-trinh/${n5.code}` : "/lo-trinh";

  return (
    <>
      <section className="bg-dots border-b border-line">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 md:grid-cols-[1.1fr_1fr] md:py-16">
          <div className="animate-float min-w-0">
            <DepartureBoard roadmaps={roadmaps} words={words} />
          </div>
          <div>
            <motion.p
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 text-sm"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <LogoMark size={22} />
              <b>{BRAND.name}</b>
              <span className="font-jp text-brand">{BRAND.jp}</span>
              <span className="text-muted">· {BRAND.tagline}</span>
            </motion.p>
            <h1 className="text-4xl leading-[1.12] font-extrabold tracking-tight sm:text-5xl">
              {HERO_WORDS.map((w, i) => (
                <motion.span
                  key={i}
                  className={`mr-[0.25em] inline-block ${w.hl ? "text-brand" : ""}`}
                  initial={{ opacity: 0, y: 18, filter: "blur(6px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ delay: 0.15 + i * 0.07, duration: 0.45 }}
                >
                  {w.t}
                </motion.span>
              ))}
            </h1>
            <p className="mt-5 max-w-prose text-lg text-ink/80">
              Lộ trình JLPT từ N5 đến N1 chia thành từng bài ngắn. Luyện Kana, Kanji và từ vựng như chơi game. Làm sai câu nào có giải
              thích từng phương án, và bạn có thể hỏi thêm AI.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={isLoggedIn ? "/hoc" : "/dang-ky"} className="btn btn-primary px-6 py-3.5 text-base">
                {isLoggedIn ? "Học tiếp lộ trình" : "Bắt đầu tuyến N5"}
              </Link>
              <Link to="/luyen-tap/kana" className="btn btn-ghost px-6 py-3.5 text-base">
                Luyện Kana ngay
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted">
              Miễn phí. Luyện tập không cần tài khoản.{" "}
              <Link to={n5Link} className="underline hover:text-ink">
                Học thử bài 1
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-surface">
        <Stagger className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 md:grid-cols-4">
          {STATS.map((st) => (
            <motion.div key={st.label} variants={staggerItem} className="flex items-center gap-3">
              <span className="font-jp text-4xl font-bold text-brand" aria-hidden="true">
                {st.glyph}
              </span>
              <span>
                <span className="block text-3xl font-extrabold tracking-tight">
                  <CountUp value={st.value} />
                  {st.suffix}
                </span>
                <span className="text-sm text-muted">{st.label}</span>
              </span>
            </motion.div>
          ))}
        </Stagger>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Ba phòng luyện tập</h2>
            <p className="mt-1 text-muted">Chọn chữ cần luyện, chọn cách chơi, rồi chạy. Tiến độ được lưu lại cho từng chữ.</p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {MODE_CHIPS.map((chip) => {
              const Icon = chip.icon;
              return (
                <li key={chip.label} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm">
                  <Icon size={15} className="text-brand" /> {chip.label}
                </li>
              );
            })}
          </ul>
        </div>
        <Stagger className="mt-8 grid gap-4 md:grid-cols-7">
          {DOJOS.map((d) => (
            <DojoPanel key={d.id} dojo={d} />
          ))}
        </Stagger>
      </section>

      <section className="border-y border-line bg-surface-2/60">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-3xl font-bold tracking-tight">Năm tuyến theo cấp độ JLPT</h2>
          <p className="mt-1 text-muted">Mỗi chấm là một bài. Tuyến đang xây dựng sẽ mở dần trong các đợt cập nhật.</p>
          <div className="mt-6">
            <RouteMap roadmaps={roadmaps} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-3xl font-bold tracking-tight">Đi qua một ga</h2>
        <p className="mt-1 text-muted">Thứ tự học trong mỗi bài của lộ trình.</p>
        <div className="mt-8">
          <LessonRoute />
        </div>
      </section>

      <section className="border-t border-line bg-surface-2/60">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <Reveal>
            <h2 className="text-3xl font-bold tracking-tight">Trợ lý trên từng chặng</h2>
            <p className="mt-1 text-muted">Ôn đúng lúc sắp quên, thi thử như thật, nói chuyện và luyện phát âm với AI.</p>
          </Reveal>
          <Stagger className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map((t) => {
              const Icon = t.icon;
              return (
                <motion.div key={t.to} variants={staggerItem}>
                  <TiltCard className="h-full rounded-2xl" max={5}>
                    <Link to={t.to} className="group panel flex h-full flex-col p-6 transition-colors hover:border-brand">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand transition-transform group-hover:-rotate-6 group-hover:scale-110">
                        <Icon size={22} />
                      </span>
                      <p className="mt-4 flex items-center gap-2 text-lg font-bold">
                        {t.title}
                        {t.ai && <span className="rounded-md bg-ink px-1.5 py-0.5 text-[0.65rem] font-bold text-surface">AI</span>}
                      </p>
                      <p className="mt-1 text-sm text-muted">{t.text}</p>
                    </Link>
                  </TiltCard>
                </motion.div>
              );
            })}
          </Stagger>
        </div>
      </section>

      <section className="relative overflow-hidden bg-board py-16 text-center">
        <div className="marquee pointer-events-none absolute inset-x-0 top-6 font-jp text-5xl font-bold text-led/10" aria-hidden="true">
          <span>{MARQUEE}</span>
          <span>{MARQUEE}</span>
        </div>
        <div className="relative mx-auto max-w-2xl px-4 pt-10">
          <p className="font-led text-led">{"次は\u3000あなたの駅"}</p>
          <h2 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">Tàu sắp chạy. Lên tàu thôi.</h2>
          <p className="mt-2 text-white/70">Bắt đầu từ ga N5 số 01, mỗi ngày 15 phút.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={isLoggedIn ? "/hoc" : "/dang-ky"} className="btn btn-primary px-6 py-3.5 text-base">
              {isLoggedIn ? "Học tiếp lộ trình" : "Tạo tài khoản miễn phí"}
            </Link>
            <Link to="/test-thu" className="btn border border-white/25 px-6 py-3.5 text-base text-white hover:border-white/60">
              Làm test năng lực
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
