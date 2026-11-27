// Trang chủ: lời mời lên tàu + bảng giờ tàu các tuyến JLPT, con số, ba phòng luyện tập, sơ đồ năm tuyến,
// thứ tự đi qua một ga, công cụ hỗ trợ. Nội dung hiện ngay (không ẩn chờ cuộn); chuyển động chỉ ở chỗ có lý do.
import { motion } from "motion/react";
import {
  ArrowRight,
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
import DepartureBoard from "./DepartureBoard";
import { CountUp, EASE_OUT } from "./fx";
import { LINES, LineMark, lineColor } from "./transit";
import Photo from "./Photo";
import { LIFE_PHOTOS, LINE_PHOTOS, SCENE_PHOTOS } from "../lib/photos";

export function RouteMap({ roadmaps, withPhotos = false }) {
  return (
    <ul className="panel divide-y divide-[var(--hairline)] overflow-hidden">
      {Object.entries(LINES).map(([level, line]) => {
        const r = roadmaps?.find((x) => x.level === level);
        const count = r?.lesson_count || 0;
        const stops = Math.max(count, 6);
        const body = (
          <div className={`grid items-center gap-x-6 gap-y-3 px-5 py-4 ${withPhotos ? "sm:grid-cols-[19rem_1fr_8rem]" : "sm:grid-cols-[13rem_1fr_8rem]"}`}>
            <div className="flex items-center gap-3">
              {withPhotos && LINE_PHOTOS[level] && (
                <Photo id={LINE_PHOTOS[level].id} alt="" position={LINE_PHOTOS[level].pos} sizes="96px" className="h-14 w-20 shrink-0 rounded-lg shadow-[0_0_0_1px_var(--hairline)]" />
              )}
              <LineMark level={level} />
              <div>
                <p className="font-semibold">
                  {line.name} <span className="font-jp text-sm font-normal text-muted">{line.kind}</span>
                </p>
                <p className="text-sm text-muted">{line.sub}</p>
              </div>
            </div>
            <div className="flex items-center" aria-hidden="true">
              {Array.from({ length: stops }).map((_, i) => (
                <span key={i} className="flex flex-1 items-center last:flex-none">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border-[2.5px] bg-surface"
                    style={{ borderColor: i < count ? line.color : "var(--hairline-strong)" }}
                  />
                  {i < stops - 1 && (
                    <span
                      className="h-[3px] flex-1"
                      style={{ background: i < count - 1 ? line.color : "transparent", borderTop: i < count - 1 ? "none" : "2px dotted var(--hairline-strong)" }}
                    />
                  )}
                </span>
              ))}
            </div>
            <p className="text-sm sm:text-right">
              {count > 0 ? <span className="font-medium tabular-nums">{count} bài học</span> : <span className="text-muted">Đang xây dựng</span>}
            </p>
          </div>
        );
        return (
          <li key={level}>
            {r ? (
              <Link to={`/lo-trinh/${r.code}`} className="block transition-colors duration-150 hover:bg-surface-2 active:bg-surface-2">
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
  { id: "kana", title: "Kana", glyphs: ["あ", "カ", "さ", "ツ", "の", "ヘ", "み", "ル", "ゆ", "ン"], count: "208 chữ", text: "Hiragana và Katakana, cả biến âm và âm ghép. Chọn từng hàng để luyện.", span: "md:col-span-3" },
  { id: "kanji", title: "Kanji", glyphs: ["日", "語", "学", "電", "気", "週", "駅", "愛", "夢", "旅"], count: "617 chữ, N5 đến N3", text: "Mỗi chữ có âm Hán Việt, nghĩa tiếng Việt, âm On và âm Kun.", span: "md:col-span-2" },
  { id: "tu-vung", title: "Từ vựng", glyphs: ["会う", "電車", "勉強", "友達", "夢中", "旅行", "約束", "季節"], count: "3.053 từ, N5 đến N3", text: "Nghĩa tiếng Việt, luyện cả nghe và gõ cách đọc.", span: "md:col-span-2" },
];

const STATS = [
  { value: 35, suffix: " ga", label: "bài học tuyến N5 (gồm 10 bài chữ cái)" },
  { value: 617, suffix: "", label: "Kanji có âm Hán Việt" },
  { value: 3053, suffix: "", label: "từ vựng nghĩa tiếng Việt" },
  { value: 208, suffix: "", label: "chữ Hiragana, Katakana" },
];

const TOOLS = [
  { to: "/on-tap", icon: CalendarCheck, title: "Ôn tập hôm nay", text: "Thẻ nào sắp quên thì ôn trước, theo lịch ôn ngắt quãng." },
  { to: "/thi-thu", icon: Timer, title: "Thi thử JLPT", text: "Đề theo cấu trúc chuẩn, đồng hồ đếm ngược, tự lưu bài." },
  { to: "/test-thu", icon: Gauge, title: "Test năng lực", text: "15 câu cho biết nên bắt đầu từ ga nào." },
  { to: "/ai/kaiwa", icon: MessagesSquare, title: "AI Kaiwa", text: "Nói chuyện theo tình huống: gọi món, hỏi đường, tự giới thiệu.", ai: true },
  { to: "/ai/phat-am", icon: Mic, title: "Luyện phát âm", text: "Đọc theo câu mẫu, máy nghe và chấm từng âm tiết.", ai: true },
  { to: "/so-tay-loi-sai", icon: NotebookPen, title: "Sổ tay lỗi sai", text: "Câu sai tự vào sổ, đúng 2 lần ở 2 phiên khác nhau thì gỡ ra." },
];

const MODE_CHIPS = [
  { icon: MousePointerClick, label: "Chọn đáp án" },
  { icon: Repeat, label: "Chọn ngược" },
  { icon: Keyboard, label: "Gõ cách đọc" },
  { icon: Headphones, label: "Nghe và chọn" },
];

const LESSON_STOPS = [
  { title: "Từ vựng", text: "Thẻ lật có furigana, Hán Việt và phát âm." },
  { title: "Kanji", text: "Âm On, âm Kun, bộ thủ, số nét và từ ghép." },
  { title: "Ngữ pháp", text: "Mỗi mẫu câu có ít nhất ba ví dụ song ngữ." },
  { title: "Kiểm tra", text: "Sai câu nào có giải thích từng phương án, hỏi thêm AI." },
  { title: "Ga tiếp theo", text: "Đúng từ 80% thì bài sau mở khoá." },
];

// Thẻ phòng luyện tập: rê chuột thì chữ mẫu đổi lần lượt (chuyển mờ ngắn, không bay, không nhoè)
function DojoCard({ dojo }) {
  const [i, setI] = useState(0);
  const timer = useRef();
  const start = () => {
    clearInterval(timer.current);
    timer.current = setInterval(() => setI((x) => (x + 1) % dojo.glyphs.length), 700);
  };
  const stop = () => clearInterval(timer.current);
  useEffect(() => () => clearInterval(timer.current), []);
  return (
    <Link
      to={`/luyen-tap/${dojo.id}`}
      onMouseEnter={start}
      onMouseLeave={stop}
      onFocus={start}
      onBlur={stop}
      className={`panel lift group relative flex min-h-60 flex-col justify-between overflow-hidden p-6 ${dojo.span}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold">{dojo.title}</h3>
          <p className="text-sm text-muted tabular-nums">{dojo.count}</p>
        </div>
        <ArrowUpRight size={20} className="text-muted transition-colors duration-150 group-hover:text-brand" />
      </div>
      <div className="relative my-3 h-24" aria-hidden="true">
        <motion.span
          key={i}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15, ease: EASE_OUT }}
          className="absolute inset-y-0 left-0 flex items-center font-jp text-7xl leading-none font-bold"
          lang="ja"
        >
          {dojo.glyphs[i]}
        </motion.span>
      </div>
      <p className="max-w-sm text-sm text-muted">{dojo.text}</p>
    </Link>
  );
}

function SectionHead({ title, text, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
        {text && <p className="mt-2 text-muted">{text}</p>}
      </div>
      {children}
    </div>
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
  const mainCta = isLoggedIn ? { to: "/hoc", label: "Học tiếp lộ trình" } : { to: "/dang-ky", label: "Bắt đầu tuyến N5" };

  return (
    <>
      {/* Mở đầu */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-14 md:grid-cols-[1fr_1.05fr] md:gap-14 md:pt-20 md:pb-20">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
          <p className="inline-flex items-center gap-2 text-sm font-medium text-muted">
            <span className="font-jp text-brand">{BRAND.jp}</span>
            <span aria-hidden="true">·</span>
            Lộ trình JLPT N5 đến N1
          </p>
          <h1 className="mt-4 text-4xl font-extrabold sm:text-5xl lg:text-[3.5rem]">
            Học tiếng Nhật,
            <br />
            <span className="text-brand">từng ga một.</span>
          </h1>
          <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-muted">
            Mỗi bài là một ga ngắn: từ vựng, Kanji, ngữ pháp rồi bài kiểm tra. Sai câu nào có giải thích từng phương án, và bạn có thể
            hỏi thêm AI.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={mainCta.to} className="btn btn-primary rounded-full px-6 py-3 text-base">
              {mainCta.label} <ArrowRight size={18} />
            </Link>
            <Link to="/luyen-tap/kana" className="btn btn-ghost rounded-full px-6 py-3 text-base">
              Luyện Kana ngay
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted">
            Miễn phí, luyện tập không cần tài khoản.{" "}
            <Link to={n5Link} className="font-medium text-ink underline decoration-[var(--hairline-strong)] underline-offset-4 hover:decoration-current">
              Học thử bài 1
            </Link>
          </p>
        </motion.div>
        <div className="min-w-0">
          <DepartureBoard roadmaps={roadmaps} words={words} />
        </div>
      </section>

      {/* Con số */}
      <section className="border-y border-[var(--hairline)] bg-surface">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 px-4 md:grid-cols-4">
          {STATS.map((st, i) => (
            <div key={st.label} className={`py-7 ${i % 2 ? "pl-5" : "pr-5"} md:px-6 md:first:pl-0 ${i ? "md:border-l md:border-[var(--hairline)]" : ""}`}>
              <dt className="text-sm text-muted">{st.label}</dt>
              <dd className="mt-1 text-3xl font-bold tracking-tight">
                <CountUp value={st.value} />
                {st.suffix}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Ảnh đời sống: mỗi ảnh là một từ trong bộ từ vựng */}
      <section className="mx-auto max-w-6xl px-4 pt-16">
        <SectionHead title="Tiếng Nhật ngoài trang sách" text="Mỗi ảnh là một từ có trong bộ từ vựng của Ekigo. Đi hết tuyến N5 và N4 là bạn đọc được cả bốn." />
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {LIFE_PHOTOS.map((p) => (
            <li key={p.w}>
              <figure className="panel overflow-hidden">
                <Photo id={p.id} alt={p.alt} sizes="(min-width: 1152px) 270px, (min-width: 768px) 23vw, 48vw" className="aspect-[4/5]" />
                <figcaption className="flex items-end justify-between gap-2 px-4 pt-3 pb-4">
                  <div className="min-w-0">
                    <p lang="ja" className="font-jp text-2xl leading-tight font-bold">
                      {p.w}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      <span lang="ja" className="font-jp">
                        {p.r}
                      </span>{" "}
                      · {p.vi}
                    </p>
                  </div>
                  <LineMark level={p.level} className="shrink-0" />
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>

      {/* Ba phòng luyện tập */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <SectionHead title="Ba phòng luyện tập" text="Chọn chữ cần luyện, chọn cách chơi rồi bắt đầu. Tiến độ được lưu cho từng chữ.">
          <ul className="flex flex-wrap gap-2">
            {MODE_CHIPS.map((chip) => {
              const Icon = chip.icon;
              return (
                <li key={chip.label} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-sm shadow-[0_0_0_1px_var(--hairline)]">
                  <Icon size={14} className="text-muted" /> {chip.label}
                </li>
              );
            })}
          </ul>
        </SectionHead>
        <div className="mt-8 grid gap-4 md:grid-cols-7">
          {DOJOS.map((d) => (
            <DojoCard key={d.id} dojo={d} />
          ))}
        </div>
      </section>

      {/* Năm tuyến */}
      <section className="border-y border-[var(--hairline)] bg-surface-2/60">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <SectionHead title="Năm tuyến theo cấp độ JLPT" text="Mỗi chấm là một bài. Tuyến đang xây dựng sẽ mở dần trong các đợt cập nhật." />
          <div className="mt-8">
            <RouteMap roadmaps={roadmaps} />
          </div>
        </div>
      </section>

      {/* Đi qua một ga */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <SectionHead title="Đi qua một ga" text="Thứ tự học trong mỗi bài của lộ trình." />
        <ol className="mt-10 grid gap-6 sm:grid-cols-5 sm:gap-0">
          {LESSON_STOPS.map((s, i) => (
            <li key={s.title} className="relative flex gap-4 sm:block sm:pr-5">
              <div className="flex items-center pt-1 sm:mb-4 sm:pt-0" aria-hidden="true">
                <span
                  className="relative z-10 h-4 w-4 shrink-0 rounded-full border-[3px]"
                  style={{ borderColor: lineColor("N5"), background: i === LESSON_STOPS.length - 1 ? lineColor("N5") : "var(--surface)" }}
                />
                {i < LESSON_STOPS.length - 1 && <span className="hidden h-[3px] flex-1 sm:block" style={{ background: lineColor("N5") }} />}
              </div>
              <div>
                <p className="text-xs font-semibold text-muted tabular-nums">0{i + 1}</p>
                <p className="font-semibold">{s.title}</p>
                <p className="mt-1 text-sm text-muted">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Công cụ */}
      <section className="border-t border-[var(--hairline)] bg-surface-2/60">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <SectionHead title="Trợ lý trên từng chặng" text="Ôn đúng lúc sắp quên, thi thử như thật, nói chuyện và luyện phát âm với AI." />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map((t) => {
              const Icon = t.icon;
              return (
                <Link key={t.to} to={t.to} className="panel lift group flex flex-col p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Icon size={20} />
                  </span>
                  <p className="mt-4 flex items-center gap-2 font-semibold">
                    {t.title}
                    {t.ai && <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[0.65rem] font-bold text-muted shadow-[0_0_0_1px_var(--hairline)]">AI</span>}
                  </p>
                  <p className="mt-1 text-sm text-muted">{t.text}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Kêu gọi cuối trang: tấm biển ga đen, đứng yên */}
      <section className="mx-auto max-w-6xl px-4 pt-16">
        <div className="relative overflow-hidden rounded-[1.5rem] bg-board px-6 py-14 text-center shadow-[var(--shadow-lg)] sm:px-12">
          <Photo id={SCENE_PHOTOS.departure.id} sizes="(min-width: 1152px) 1120px, 100vw" placeholder={false} className="absolute inset-0" />
          <div className="absolute inset-0 bg-board/80" aria-hidden="true" />
          <div className="relative">
            <p className="font-led text-led">{"次は　あなたの駅"}</p>
            <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">Tàu sắp chạy. Lên tàu thôi.</h2>
            <p className="mx-auto mt-3 max-w-md text-white/65">Bắt đầu từ ga N5 số 01, mỗi ngày 15 phút.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to={isLoggedIn ? "/hoc" : "/dang-ky"} className="btn rounded-full bg-led px-6 py-3 text-base text-board hover:bg-[#ffc56e]">
                {isLoggedIn ? "Học tiếp lộ trình" : "Tạo tài khoản miễn phí"}
              </Link>
              <Link to="/test-thu" className="btn rounded-full px-6 py-3 text-base text-white shadow-[0_0_0_1px_rgb(255_255_255/0.25)] hover:bg-white/10">
                Làm test năng lực
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
