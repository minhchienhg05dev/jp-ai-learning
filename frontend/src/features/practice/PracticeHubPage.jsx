// Trang chính khu luyện tập: ba phòng luyện, số liệu hôm nay, chạy lại lượt gần nhất.
import { motion } from "motion/react";
import { BookOpen, ChevronRight, Ear, Flame, PenLine, RotateCcw, Search, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { LineMark, lineColor } from "../../components/transit";
import { ACHIEVEMENTS } from "./achievements";
import { DOJO_NAMES, MODES } from "./engine";
import { ALL_KANA } from "./kana";
import { countLearned, dayKey, dayStreak, useProgress } from "./progress";
import BackBar, { Crumb } from "../../components/BackButton";

const STUDY = [
  { to: "/doc", icon: BookOpen, title: "Truyện đọc theo cấp", text: "Truyện ngắn N5 - N4, chạm từ để tra, nghe từng câu, câu hỏi đọc hiểu." },
  { to: "/tu-dien", icon: Search, title: "Từ điển và sổ từ", text: "Tra Nhật - Việt theo romaji, nghĩa, Hán Việt; lưu từ và ôn bằng thẻ lật." },
  { to: "/nghe-chep", icon: Ear, title: "Nghe chép chính tả", text: "Nghe câu, gõ lại bằng kana, chấm theo từng âm tiết." },
  { to: "/ai/kanji?mode=bo-thu", icon: PenLine, title: "Kanji theo bộ thủ", text: "Duyệt chữ Kanji theo bộ, xem chữ nào cùng bộ." },
];

const StudyIcon = ({ icon }) => {
  const Icon = icon;
  return <Icon size={19} />;
};

const TOTALS = { kanji: { N5: 80, N4: 167, N3: 370 }, vocab: { N5: 683, N4: 640, N3: 1730 } };

function Bar({ value, total, color }) {
  const pct = total ? Math.min(100, (value / total) * 100) : 0;
  return (
    <span className="block h-2 overflow-hidden rounded-full bg-line/70">
      <motion.span
        className="block h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
      />
    </span>
  );
}

function DojoRow({ to, glyph, title, text, children }) {
  return (
    <Link to={to} className="group panel grid items-center gap-5 p-5 transition-colors hover:border-brand sm:grid-cols-[6rem_1fr_auto] sm:p-6">
      <span
        className="flex h-24 w-24 items-center justify-center rounded-2xl bg-surface-2 font-jp text-5xl font-bold transition-transform group-hover:-rotate-3 group-hover:scale-105"
        lang="ja"
        aria-hidden="true"
      >
        {glyph}
      </span>
      <div className="min-w-0">
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="text-muted">{text}</p>
        <div className="mt-4 grid gap-2.5">{children}</div>
      </div>
      <span className="btn btn-primary justify-self-start sm:justify-self-end">
        Vào luyện <ChevronRight size={18} />
      </span>
    </Link>
  );
}

function LevelProgress({ level, learned, total }) {
  return (
    <div className="grid grid-cols-[2.5rem_1fr_6.5rem] items-center gap-3 text-sm">
      <LineMark level={level} className="h-6 min-w-6 text-[0.65rem]" />
      <Bar value={learned} total={total} color={lineColor(level)} />
      <span className="text-right tabular-nums text-muted">
        {learned}/{total}
      </span>
    </div>
  );
}

export default function PracticeHubPage() {
  const { user } = useAuth();
  const p = useProgress(user?.id);
  const today = p.days[dayKey()] || 0;
  const streak = dayStreak(p);
  const last = p.sessions[0];
  const learnedKana = countLearned(p, "kana:");
  const unlocked = Object.keys(p.achievements).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <BackBar className="mb-5">
        <Crumb last>Luyện tập</Crumb>
      </BackBar>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight">Luyện tập</h1>
          <p className="mt-2 max-w-xl text-lg text-ink/80">
            Luyện nhanh từng nhóm chữ. Câu hay sai sẽ quay lại nhiều hơn, câu đã thuộc ít gặp lại.
          </p>
        </div>
        <dl className="flex gap-3">
          <div className="panel px-4 py-3">
            <dt className="text-xs text-muted">Hôm nay</dt>
            <dd className="text-2xl font-bold tabular-nums">{today} câu</dd>
          </div>
          <div className="panel px-4 py-3">
            <dt className="flex items-center gap-1 text-xs text-muted">
              <Flame size={13} className="text-n3" /> Chuỗi ngày
            </dt>
            <dd className="text-2xl font-bold tabular-nums">{streak} ngày</dd>
          </div>
          <Link to="/tien-do" className="panel px-4 py-3 transition-colors hover:border-brand">
            <dt className="flex items-center gap-1 text-xs text-muted">
              <Trophy size={13} className="text-brand" /> Thành tích
            </dt>
            <dd className="text-2xl font-bold tabular-nums">
              {unlocked}/{ACHIEVEMENTS.length}
            </dd>
          </Link>
        </dl>
      </div>

      {last && (
        <Link
          to={last.url}
          className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-brand/60 bg-brand-soft px-5 py-4 transition-colors hover:border-brand"
        >
          <span>
            <span className="block text-sm text-muted">Lượt gần nhất</span>
            <span className="font-semibold">
              {DOJO_NAMES[last.dojo]}, {MODES[last.mode]?.name.toLowerCase()}: đúng {last.correct}/{last.total}
            </span>
          </span>
          <span className="inline-flex items-center gap-2 font-semibold text-brand">
            <RotateCcw size={18} /> Chạy lại lượt này
          </span>
        </Link>
      )}

      <div className="mt-8 grid gap-4" data-tour="lt-phong">
        <DojoRow to="/luyen-tap/kana" glyph="あ" title="Kana" text="Hiragana và Katakana: 46 chữ cơ bản, biến âm và âm ghép.">
          <div className="grid grid-cols-[1fr_8.5rem] items-center gap-3 text-sm">
            <Bar value={learnedKana} total={ALL_KANA.length} color="var(--color-brand)" />
            <span className="text-right tabular-nums text-muted">
              {learnedKana}/{ALL_KANA.length} đã thuộc
            </span>
          </div>
        </DojoRow>
        <DojoRow to="/luyen-tap/kanji" glyph="漢" title="Kanji" text="Chữ Hán N5 đến N3, có âm Hán Việt và nghĩa tiếng Việt.">
          {Object.entries(TOTALS.kanji).map(([lv, total]) => (
            <LevelProgress key={lv} level={lv} learned={countLearned(p, `kanji:${lv}-`)} total={total} />
          ))}
        </DojoRow>
        <DojoRow to="/luyen-tap/tu-vung" glyph="語" title="Từ vựng" text="Từ vựng N5 đến N3 có nghĩa tiếng Việt, luyện cả nghe và gõ.">
          {Object.entries(TOTALS.vocab).map(([lv, total]) => (
            <LevelProgress key={lv} level={lv} learned={countLearned(p, `vocab:${lv}-`)} total={total} />
          ))}
        </DojoRow>
      </div>

      <h2 className="mt-10 text-xl font-bold">Học tập</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2" data-tour="lt-hoc-tap">
        {STUDY.map(({ to, icon, title, text }) => (
          <Link key={to} to={to} className="panel lift flex items-start gap-3 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
              <StudyIcon icon={icon} />
            </span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-muted">{text}</span>
            </span>
          </Link>
        ))}
      </div>

      <p className="mt-6 text-sm text-muted">
        {user ? "Tiến độ lưu trên trình duyệt này, theo tài khoản của bạn." : "Bạn đang luyện với tư cách khách. Tiến độ lưu trên trình duyệt này."}{" "}
        N2 và N1 sẽ mở trong đợt cập nhật sau.
      </p>
    </div>
  );
}
