// Ôn tập hôm nay (UC22): thẻ đến hạn xếp theo xác suất còn nhớ, xen câu trong sổ tay lỗi sai.
// Thẻ lật 3D, tự đánh giá 4 mức (phím 1 - 4), câu trắc nghiệm có giải thích. Tạm dừng được, tiếp tục trong ngày.
import { AnimatePresence, motion } from "motion/react";
import { BookOpenCheck, CalendarClock, Check, Flame, Loader2, NotebookPen, PauseCircle, Plus, RotateCcw, Sparkles, Target, Volume2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { CountUp, Reveal } from "../../components/fx";
import { api } from "../../lib/api";
import { refresh } from "../../lib/cache";
import { celebrate } from "../../lib/celebrate";
import { sound, speakJa } from "../../lib/sound";
import { toast } from "../../lib/toast";
import ReportIssueButton from "../feedback/ReportIssueButton";
import { PageState } from "../learning/LessonShell";

const RATINGS = [
  { key: "again", label: "Quên", hint: "ôn lại sau 10 phút", color: "var(--err)" },
  { key: "hard", label: "Khó", hint: "nhớ lờ mờ", color: "var(--n3)" },
  { key: "good", label: "Tốt", hint: "nhớ ra", color: "var(--ok)" },
  { key: "easy", label: "Dễ", hint: "nhớ ngay", color: "var(--n4)" },
];
const TYPE_NAME = { vocabulary: "Từ vựng", kanji: "Kanji", grammar: "Ngữ pháp", question: "Sổ tay lỗi sai", note: "Sổ từ", sentence: "Nghe câu" };
const SAVE_KEY = "ekigo_review_session";

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (Math.random() * 16) >> (c / 4)).toString(16)));
const todayKey = () => new Date().toLocaleDateString("sv-SE");

function loadSaved() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_KEY) || "null");
    return s && s.day === todayKey() && s.index < s.cards.length ? s : null;
  } catch {
    return null;
  }
}
function save(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, day: todayKey() }));
  } catch {
    /* bỏ qua */
  }
}
// Phiên dở lưu từ bản cũ: câu sổ tay chưa kèm đáp án thì lấy đáp án (và số lần sai, chuỗi đúng mới nhất) từ dữ liệu ôn
// vừa tải của cùng câu, để vẫn chấm ngay. Câu không có trong dữ liệu mới thì giữ nguyên (chờ server chấm).
function withAnswers(saved, data) {
  const fresh = new Map((data?.cards || []).filter((c) => c.item_type === "question" && c.answer).map((c) => [c.item_id, c]));
  if (!fresh.size) return saved;
  const fill = (c) => {
    const f = c.item_type === "question" && !c.answer ? fresh.get(c.item_id) : null;
    return f ? { ...c, answer: f.answer, wrong_count: f.wrong_count, correct_streak: f.correct_streak } : c;
  };
  return { ...saved, cards: saved.cards.map(fill) };
}
function clearSaved() {
  try {
    localStorage.removeItem(SAVE_KEY);
    sessionStorage.removeItem(SAVE_KEY);
  } catch {
    /* bỏ qua */
  }
}

// ------------------------------------------------------------ màn bắt đầu
function Forecast({ days }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <div className="flex h-28 items-end gap-2">
      {days.map((d, i) => (
        <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-xs tabular-nums text-muted">{d.count}</span>
          <motion.span
            className="w-full rounded-t-md"
            style={{ background: i === 0 ? "var(--brand)" : "color-mix(in srgb, var(--brand) 35%, transparent)" }}
            initial={{ height: 0 }}
            animate={{ height: `${(d.count / max) * 70 + 4}px` }}
            transition={{ delay: i * 0.05, type: "spring", bounce: 0, duration: 0.35 }}
          />
          <span className="text-[0.7rem] text-muted">{i === 0 ? "Hôm nay" : new Date(d.day).toLocaleDateString("vi-VN", { weekday: "short" })}</span>
        </div>
      ))}
    </div>
  );
}

function Start({ data, onStart, saved, onResume, lessonId }) {
  const s = data.summary;
  const empty = s.in_session === 0;
  return (
    <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
      <Reveal className="panel relative overflow-hidden p-6 sm:p-8">
        <p className="font-jp text-sm font-bold text-brand">{lessonId ? "復習 · ôn theo bài" : "今日の復習"}</p>
        <h2 className="mt-1 text-2xl font-extrabold">{empty ? "Hôm nay đã ôn xong" : `${s.in_session} mục cần ôn`}</h2>
        {empty ? (
          <p className="mt-2 text-muted">
            {s.total_items === 0 ? "Chưa có thẻ nào trong lịch ôn. Học xong phần Từ vựng, Kanji, Ngữ pháp của một bài, các mục sẽ vào lịch từ hôm sau." : "Không còn thẻ đến hạn. Bạn có thể ôn thêm 10 mục sắp đến hạn."}
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              [s.in_session - s.mistakes, "thẻ đến hạn", CalendarClock],
              [
                s.mistakes,
                s.mistakes_total > s.mistakes ? `câu lỗi sai (sổ tay có ${s.mistakes_total}, phiên sau ôn tiếp)` : "câu trong sổ tay lỗi sai",
                NotebookPen,
              ],
              [s.minutes, "phút, ước lượng", Sparkles],
            ].map(([n, label, icon]) => (
              <div key={label} className="rounded-xl bg-surface-2 p-3">
                {(() => {
                  const Icon = icon;
                  return <Icon size={18} className="mx-auto text-brand" />;
                })()}
                <p className="mt-1 text-2xl font-extrabold"><CountUp value={n} /></p>
                <p className="text-xs text-muted">{label}</p>
              </div>
            ))}
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          {saved && (
            <button className="btn btn-primary" onClick={onResume}>
              Tiếp tục phiên dở ({saved.index}/{saved.cards.length})
            </button>
          )}
          {!empty && (
            <button className={saved ? "btn btn-ghost" : "btn btn-primary px-6 py-3"} onClick={() => onStart(false)}>
              {saved ? "Bắt đầu lại" : "Bắt đầu ôn"}
            </button>
          )}
          {s.total_items > 0 && (
            <button className="btn btn-ghost" onClick={() => onStart(true)}>
              <Plus size={16} /> Ôn thêm 10 mục
            </button>
          )}
          <Link to="/on-tap/luyen-them" className={empty ? "btn btn-primary px-6 py-3" : "btn btn-ghost"}>
            <Target size={16} /> Luyện thêm từ điểm yếu
          </Link>
          <Link to="/so-tay-loi-sai" className="btn btn-ghost">
            <NotebookPen size={16} /> Sổ tay lỗi sai
          </Link>
        </div>
        <p className="mt-4 text-xs text-muted">Phím tắt: Cách để lật thẻ · 1 Quên · 2 Khó · 3 Tốt · 4 Dễ</p>
      </Reveal>
      <Reveal delay={0.1} className="panel p-6">
        <p className="font-semibold">7 ngày tới</p>
        <p className="mb-4 text-sm text-muted">Số thẻ đến hạn mỗi ngày nếu bạn ôn đều.</p>
        <Forecast days={data.forecast} />
        <p className="mt-4 text-sm text-muted">Tổng cộng {s.total_items} mục trong lịch ôn.</p>
      </Reveal>
    </div>
  );
}

// ------------------------------------------------------------ thẻ
function FlashCard({ card, flipped, onFlip }) {
  if (card.mode === "listen") return <ListenCard card={card} flipped={flipped} onFlip={onFlip} />;
  const reverse = card.mode === "recall";
  const front = reverse ? (
    <span className="text-3xl font-bold">{card.back.meaning}</span>
  ) : (
    <span lang="ja" className="font-jp text-6xl font-bold sm:text-7xl">
      {card.front.furigana && card.front.furigana !== card.front.jp ? (
        <ruby>
          {card.front.jp}
          <rt className="text-lg">{flipped ? card.front.furigana : ""}</rt>
        </ruby>
      ) : (
        card.front.jp
      )}
    </span>
  );
  return (
    <button type="button" onClick={onFlip} className="flip-scene block w-full" aria-label={flipped ? "Mặt sau" : "Lật thẻ"}>
      <span className={`flip-card block h-80 w-full ${flipped ? "flipped" : ""}`}>
        <span className="flip-face flex flex-col items-center justify-center rounded-3xl border-2 border-line bg-surface p-6 text-center">
          <span className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted">
            {TYPE_NAME[card.item_type]} · {reverse ? "nhớ ra chữ Nhật" : "nhớ ra nghĩa"}
          </span>
          {front}
          <span className="mt-8 text-sm text-muted">Nghĩ ra câu trả lời rồi bấm để lật</span>
        </span>
        <span className="flip-face flip-back flex flex-col items-center justify-center gap-1 overflow-y-auto rounded-3xl border-2 border-brand bg-brand-soft p-6 text-center">
          <span lang="ja" className="font-jp text-4xl font-bold">{card.front.jp}</span>
          {card.front.furigana && card.front.furigana !== card.front.jp && <span className="font-jp text-lg text-muted">{card.front.furigana}</span>}
          {card.back.han_viet && <span className="text-sm tracking-wide text-muted">{card.back.han_viet}</span>}
          <span className="mt-1 text-2xl font-bold text-brand">{card.back.meaning}</span>
          {(card.back.on || card.back.kun) && (
            <span className="font-jp text-sm text-muted">
              {card.back.on && `音 ${card.back.on}`} {card.back.kun && `· 訓 ${card.back.kun}`}
            </span>
          )}
          {card.back.example_ja && (
            <span className="mt-3 text-sm">
              <span lang="ja" className="block font-jp">{card.back.example_ja}</span>
              <span className="text-muted">{card.back.example_vi}</span>
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

// Thẻ "nghe câu" (câu nghe chép từng sai): nghe, hiểu nghĩa trong đầu, lật xem chữ và nghĩa
function ListenCard({ card, flipped, onFlip }) {
  useEffect(() => {
    const t = setTimeout(() => speakJa(card.front.audio, 0.85), 250);
    return () => clearTimeout(t);
  }, [card.item_id, card.front.audio]);
  return (
    <div className="flip-scene block w-full">
      <span className={`flip-card block h-80 w-full ${flipped ? "flipped" : ""}`}>
        <span className="flip-face flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-line bg-surface p-6 text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">{TYPE_NAME.sentence} · nghe và hiểu nghĩa</span>
          <span className="flex gap-2">
            <button type="button" onClick={() => speakJa(card.front.audio, 0.85)} className="btn btn-primary rounded-full px-5">
              <Volume2 size={18} /> Nghe lại
            </button>
            <button type="button" onClick={() => speakJa(card.front.audio, 0.55)} className="btn btn-ghost rounded-full px-4">
              Chậm
            </button>
          </span>
          <button type="button" onClick={onFlip} className="mt-4 text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
            Hiểu rồi thì bấm để xem câu
          </button>
        </span>
        <button type="button" onClick={onFlip} className="flip-face flip-back flex flex-col items-center justify-center gap-2 overflow-y-auto rounded-3xl border-2 border-brand bg-brand-soft p-6 text-center">
          <span lang="ja" className="font-jp text-2xl font-bold sm:text-3xl">{card.front.jp}</span>
          <span className="text-lg text-brand">{card.back.meaning}</span>
        </button>
      </span>
    </div>
  );
}

function QuestionCard({ card, result, onChoose, waitKey }) {
  return (
    <div className="panel p-6">
      <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-err">
        <NotebookPen size={14} /> Sổ tay lỗi sai · đã sai {card.wrong_count} lần · đúng liên tiếp {result?.correct_streak ?? card.correct_streak}/2
      </p>
      <p lang="ja" className="font-jp text-2xl">{card.front.question}</p>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {card.front.options.map((o) => {
          const isRight = result && o.key === result.correct_key;
          const isChosen = result && o.key === result.chosen;
          const explain = result?.options.find((x) => x.key === o.key)?.explain;
          return (
            <motion.button
              key={o.key}
              disabled={!!result || !!waitKey}
              onClick={() => onChoose(o.key)}
              animate={isChosen && !isRight ? { x: [0, -6, 6, -4, 4, 0] } : {}}
              className={`rounded-xl border-2 p-3 text-left transition-[colors,opacity] ${
                isRight
                  ? "border-ok bg-ok/10"
                  : isChosen
                    ? "border-err bg-err/10"
                    : result
                      ? "border-line opacity-70"
                      : waitKey === o.key
                        ? "border-brand bg-brand-soft"
                        : waitKey
                          ? "border-line opacity-50"
                          : "border-line hover:border-brand"
              }`}
            >
              <span lang="ja" className="font-jp text-lg">{o.text}</span>
              {waitKey === o.key && !result && <Loader2 size={16} className="ml-2 inline animate-spin text-brand" aria-hidden />}
              {result && explain && <span className="mt-1 block text-xs text-muted">{explain}</span>}
            </motion.button>
          );
        })}
      </div>
      {result && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-xl bg-surface-2 p-4 text-sm">
          <p className={`font-semibold ${result.is_correct ? "text-ok" : "text-err"}`}>
            {result.resolved ? "Đúng 2 phiên liên tiếp, đã gỡ khỏi sổ tay lỗi sai!" : result.is_correct ? "Đúng rồi." : "Chưa đúng."}
          </p>
          <p className="mt-1">{result.explanation}</p>
          <div className="mt-2">
            <ReportIssueButton entityType="question" entityId={card.item_id} />
          </div>
        </motion.div>
      )}
    </div>
  );
}

// ------------------------------------------------------------ tổng kết
function Summary({ stats, streak, onExtra, onRestart }) {
  useEffect(() => {
    sound.arrive();
    celebrate(1);
  }, []);
  const total = stats.again + stats.hard + stats.good + stats.easy + stats.right + stats.wrong;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="panel mx-auto max-w-xl p-8 text-center">
      <motion.div
        className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-n3/15 text-n3"
        initial={{ scale: 0.6, opacity: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", bounce: 0.25, duration: 0.45, delay: 0.2 }}
      >
        <Flame size={52} className="animate-pulse" />
      </motion.div>
      <p className="mt-4 text-5xl font-extrabold">
        {streak === undefined ? "…" : <CountUp value={streak?.streak || 0} />}
        <span className="ml-2 text-xl font-bold text-muted">ngày liên tiếp</span>
      </p>
      <p className="mt-1 text-sm text-muted">Dài nhất: {streak === undefined ? "…" : streak?.longest_streak || 0} ngày</p>
      <h2 className="mt-6 text-2xl font-bold">Xong phiên ôn: {total} mục</h2>
      <div className="mt-4 grid grid-cols-4 gap-2 text-sm">
        {RATINGS.map((r) => (
          <div key={r.key} className="rounded-xl bg-surface-2 p-2">
            <p className="text-xl font-bold" style={{ color: r.color }}>{stats[r.key]}</p>
            <p className="text-muted">{r.label}</p>
          </div>
        ))}
      </div>
      {stats.right + stats.wrong > 0 && (
        <p className="mt-3 text-sm">
          Sổ tay lỗi sai: <b className="text-ok">{stats.right} đúng</b> · <b className="text-err">{stats.wrong} sai</b>
          {stats.resolved > 0 && <> · đã gỡ <b>{stats.resolved}</b> câu</>}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button className="btn btn-primary" onClick={onExtra}>
          <Plus size={16} /> Ôn thêm 10 mục
        </button>
        <button className="btn btn-ghost" onClick={onRestart}>
          <RotateCcw size={16} /> Về trang ôn tập
        </button>
        <Link to="/tien-do" className="btn btn-ghost">
          Xem tiến độ
        </Link>
      </div>
    </motion.div>
  );
}

// ------------------------------------------------------------ phiên ôn
const EMPTY_STATS = { again: 0, hard: 0, good: 0, easy: 0, right: 0, wrong: 0, resolved: 0 };

export default function SmartReviewPage() {
  const [params] = useSearchParams();
  const lessonId = params.get("lesson");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [session, setSession] = useState(null); // {id, cards, index, stats}
  const [flipped, setFlipped] = useState(false);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [waitKey, setWaitKey] = useState(null); // câu sổ tay đang chờ server chấm (thẻ chưa kèm đáp án)
  const [done, setDone] = useState(null);
  // Lưu kết quả ôn lần lượt ở phía sau: thẻ sau chờ thẻ trước lưu xong (tránh hai lượt ghi đè số liệu ngày học),
  // còn người học sang thẻ mới ngay, không phải đợi mạng.
  const saving = useRef(Promise.resolve());
  const rated = useRef(null); // thẻ vừa chấm (mã phiên:vị trí), chặn bấm đúp hoặc gõ phím nhanh chấm 2 lần
  const ended = useRef(null); // phiên đã kết thúc, chặn kết thúc 2 lần khi đang chờ lưu nốt
  const saved = useMemo(() => (lessonId ? null : loadSaved()), [lessonId, session, done]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(() => {
    setData(null);
    api.get(`/srs/today${lessonId ? `?lesson_id=${lessonId}` : ""}`).then(setData).catch((e) => setError(e.message));
  }, [lessonId]);
  useEffect(load, [load]);

  const card = session?.cards[session.index];

  const start = async (extra) => {
    let cards = data.cards;
    let preview = data.streak_preview;
    if (extra) {
      await saving.current; // đợi lưu xong phiên trước, tránh lấy lại thẻ vừa chấm
      const more = await api.get("/srs/today?extra=true").catch((e) => toast.error(e.message));
      if (!more?.cards.length) return toast.info("Không còn mục nào để ôn thêm");
      cards = more.cards;
      preview = more.streak_preview;
    }
    setDone(null);
    // preview: chuỗi ngày dự đoán (server tính sẵn theo đúng quy tắc) để màn kết quả hiện ngay, không chờ lưu
    setSession({ id: uuid(), cards, index: 0, stats: { ...EMPTY_STATS }, preview });
    setFlipped(false);
    setResult(null);
  };

  const send = useCallback((body) => {
    const p = saving.current.then(() => api.post("/srs/review", body));
    saving.current = p.catch(() => {});
    return p;
  }, []);

  const next = useCallback(
    async (s) => {
      setFlipped(false);
      setResult(null);
      if (s.index + 1 >= s.cards.length) {
        if (ended.current === s.id) return;
        ended.current = s.id;
        clearSaved();
        const reviewed = s.index + 1;
        // Hiện màn kết quả ngay (số liệu phiên đã có sẵn). Chuỗi ngày học chờ server: lưu nốt các thẻ trong hàng
        // rồi mới kết thúc phiên, có kết quả thì điền vào (trong lúc chờ màn hình hiện "…").
        setDone({ id: s.id, stats: s.stats, streak: s.preview }); // chưa có (phiên khôi phục) thì hiện "…"
        setSession(null);
        saving.current = saving.current
          .then(async () => {
            const streak = await api.post("/srs/finish", { reviewed }).catch(() => null);
            refresh("/progress/");
            // số thật của server thay số dự đoán (thường trùng); server lỗi thì giữ số dự đoán
            setDone((d) => (d && d.id === s.id ? { ...d, streak: streak ?? d.streak } : d));
          })
          .catch(() => {});
        return;
      }
      const ns = { ...s, index: s.index + 1 };
      setSession(ns);
      if (!lessonId) save(ns);
    },
    [lessonId],
  );

  const rate = useCallback(
    (rating) => {
      if (!card || busy || card.item_type === "question" || !flipped) return;
      const mark = `${session.id}:${session.index}`;
      if (rated.current === mark) return;
      rated.current = mark;
      // Không chờ mạng: gửi vào hàng lưu rồi sang thẻ tiếp ngay. Lưu lỗi thì báo, thẻ sẽ gặp lại ở phiên sau.
      send({ item_type: card.item_type, item_id: card.item_id, session_id: session.id, rating }).catch((e) =>
        toast.error(`Chưa lưu được một thẻ vừa chấm: ${e.message}`),
      );
      rating === "again" ? sound.wrong() : sound.correct();
      const s = { ...session, stats: { ...session.stats, [rating]: session.stats[rating] + 1 } };
      // Quên thì đưa thẻ về cuối phiên để gặp lại (học lại trong phiên)
      if (rating === "again" && session.cards.filter((c) => c.item_id === card.item_id).length < 3) s.cards = [...s.cards, { ...card }];
      next(s);
    },
    [card, busy, flipped, session, next, send],
  );

  // Cộng/trừ số đúng, sai, đã gỡ của phiên (cả khi phiên đã sang màn kết quả)
  const bumpStats = useCallback((sid, d) => {
    const add = (st) => ({ ...st, right: st.right + d.right, wrong: st.wrong + d.wrong, resolved: st.resolved + d.resolved });
    setSession((s) => (s && s.id === sid ? { ...s, stats: add(s.stats) } : s));
    setDone((x) => (x && x.id === sid ? { ...x, stats: add(x.stats) } : x));
  }, []);
  const tally = (r) => ({ right: r.is_correct ? 1 : 0, wrong: r.is_correct ? 0 : 1, resolved: r.resolved ? 1 : 0 });

  const choose = async (key) => {
    if (!card || result || busy) return;
    const mark = `${session.id}:${session.index}`;
    if (rated.current === mark) return;
    rated.current = mark;
    const body = { item_type: "question", item_id: card.item_id, session_id: session.id, chosen_key: key };
    const a = card.answer;
    if (!a) {
      // Thẻ chưa kèm đáp án (phiên lưu từ bản cũ, không bổ sung được): chờ server chấm, có hiệu ứng chờ
      setBusy(true);
      setWaitKey(key);
      try {
        const r = await send(body);
        r.is_correct ? sound.correct() : sound.wrong();
        setResult({ ...r, chosen: key });
        bumpStats(session.id, tally(r));
      } catch (e) {
        rated.current = null;
        toast.error(e.message);
      } finally {
        setBusy(false);
        setWaitKey(null);
      }
      return;
    }
    // Chấm ngay tại chỗ theo đúng quy tắc server (BR19): đúng thì chuỗi + 1, đủ 2 thì gỡ khỏi sổ; sai thì chuỗi về 0.
    // Server vẫn chấm và ghi sổ (gửi theo hàng lưu); kết quả server khác dự đoán (hiếm) thì sửa lại theo server.
    const ok = key === a.correct_key;
    const streak = ok ? (card.correct_streak || 0) + 1 : 0;
    const local = {
      item_id: card.item_id,
      is_correct: ok,
      correct_key: a.correct_key,
      explanation: a.explanation,
      options: a.options,
      correct_streak: streak,
      resolved: ok && streak >= 2,
      chosen: key,
      mark,
    };
    ok ? sound.correct() : sound.wrong();
    setResult(local);
    bumpStats(session.id, tally(local));
    const sid = session.id;
    send(body)
      .then((r) => {
        if (r.is_correct === local.is_correct && r.correct_streak === local.correct_streak && r.resolved === local.resolved) return;
        setResult((cur) => (cur && cur.mark === mark ? { ...r, chosen: key, mark } : cur));
        const was = tally(local);
        const now = tally(r);
        bumpStats(sid, { right: now.right - was.right, wrong: now.wrong - was.wrong, resolved: now.resolved - was.resolved });
      })
      .catch((e) => toast.error(`Chưa lưu được câu sổ tay vừa trả lời (lần ôn sau sẽ gặp lại): ${e.message}`));
  };

  useEffect(() => {
    if (!card) return;
    const onKey = (e) => {
      if (e.target.closest("input, textarea, select")) return;
      if (card.item_type === "question") {
        if (result && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          next(session);
        }
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) rate(RATINGS[+e.key - 1].key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, flipped, rate, result, next, session]);

  if (error || !data) return <PageState loading={!error} error={error} />;

  return (
    <section className="mx-auto max-w-4xl px-4 py-8">
      <BackBar to={lessonId ? `/hoc/bai/${lessonId}` : undefined} className="mb-5">
        <Crumb last>Ôn tập{lessonId ? " theo bài" : " hôm nay"}</Crumb>
      </BackBar>
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
          <BookOpenCheck size={22} />
        </span>
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Ôn tập {lessonId ? "theo bài" : "hôm nay"}</h1>
          <p className="text-sm text-muted">Ôn đúng lúc sắp quên: thẻ nhớ chắc thì giãn lịch, thẻ hay quên thì gặp lại sớm.</p>
        </div>
      </div>

      {done ? (
        <Summary stats={done.stats} streak={done.streak} onExtra={() => start(true)} onRestart={() => { setDone(null); setData(null); saving.current.then(load); }} />
      ) : !session ? (
        <Start data={data} onStart={start} saved={saved} onResume={() => setSession(withAnswers(saved, data))} lessonId={lessonId} />
      ) : (
        <div className="mx-auto max-w-2xl">
          <div className="mb-3 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
              <motion.div className="h-full rounded-full bg-brand" animate={{ width: `${(session.index / session.cards.length) * 100}%` }} />
            </div>
            <span className="text-sm tabular-nums text-muted">
              {session.index + 1}/{session.cards.length}
            </span>
            <button className="text-muted hover:text-ink" title="Tạm dừng, tiếp tục sau trong ngày" onClick={() => { if (!lessonId) save(session); setSession(null); load(); }}>
              <PauseCircle size={20} />
            </button>
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${session.index}-${card.item_id}`}
              initial={{ opacity: 0, x: 50, rotate: 1.5 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              exit={{ opacity: 0, x: -50, rotate: -1.5 }}
              transition={{ duration: 0.28 }}
            >
              {card.item_type === "question" ? (
                <QuestionCard card={card} result={result} onChoose={choose} waitKey={waitKey} />
              ) : (
                <FlashCard card={card} flipped={flipped} onFlip={() => { setFlipped((f) => !f); if (!flipped && card.item_type !== "grammar" && card.mode !== "listen") speakJa(card.front.furigana || card.front.jp); }} />
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 min-h-24">
            {card.item_type === "question" ? (
              result && (
                <button className="btn btn-primary w-full justify-center" onClick={() => next(session)}>
                  Tiếp tục
                </button>
              )
            ) : flipped ? (
              <motion.div className="grid grid-cols-4 gap-2" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                {RATINGS.map((r, i) => (
                  <motion.button
                    key={r.key}
                    whileTap={{ scale: 0.95 }}
                    disabled={busy}
                    onClick={() => rate(r.key)}
                    className="rounded-xl border-2 bg-surface p-3 text-center"
                    style={{ borderColor: r.color }}
                  >
                    <span className="block font-bold" style={{ color: r.color }}>
                      {r.key === "again" ? <X size={14} className="mr-1 inline" /> : r.key === "easy" ? <Check size={14} className="mr-1 inline" /> : null}
                      {r.label}
                    </span>
                    <span className="block text-xs text-muted">{r.hint}</span>
                    <kbd className="mt-1 hidden text-[0.65rem] text-muted sm:block">{i + 1}</kbd>
                  </motion.button>
                ))}
              </motion.div>
            ) : (
              <button className="btn btn-ghost w-full justify-center" onClick={() => setFlipped(true)}>
                Lật thẻ (phím cách)
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
