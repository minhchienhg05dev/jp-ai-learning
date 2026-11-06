// Màn chơi luyện tập: câu hỏi lần lượt, phản hồi ngay, chuỗi đúng liên tiếp, kết thúc thì đóng dấu ga.
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, CornerDownLeft, Flame, Hourglass, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import BackBar, { BackButton, Crumb } from "../../components/BackButton";
import { Stamp } from "../../components/transit";
import { celebrate } from "../../lib/celebrate";
import { hasJaVoice, sound, speakJa } from "../../lib/sound";
import { loadItems } from "./data";
import { DOJO_MODES, DOJO_NAMES, MODES, checkTyped, expectedText, makeQuestion, nextItem, speechText, toKanaPreview } from "./engine";
import { getProgress, recordAnswer, recordSession } from "./progress";
import { SLUG_TO_DOJO } from "./SetupPage";
import { AchievementIcon, CountUp } from "./ui";

function detail(item) {
  if (item.type === "kana") return `${item.jp} đọc là ${item.romaji}`;
  if (item.type === "kanji") {
    const on = item.on.length ? `On: ${item.on.join(", ")}` : "";
    const kun = item.kun.length ? `Kun: ${item.kun.join(", ")}` : "";
    return [`${item.jp} ${item.hv}: ${item.vi}`, on, kun].filter(Boolean).join(". ");
  }
  return `${item.jp}${item.jp !== item.reading ? `（${item.reading}）` : ""}: ${item.vi}`;
}

function promptSize(q) {
  if (q.prompt.kind !== "jp") return "text-3xl sm:text-5xl font-bold";
  const len = [...q.prompt.text].length;
  if (len <= 1) return "text-[6.5rem] sm:text-[9rem] leading-none";
  if (len <= 3) return "text-6xl sm:text-8xl leading-none";
  if (len <= 6) return "text-5xl sm:text-7xl leading-tight";
  return "text-4xl sm:text-5xl leading-tight";
}

// Thanh ray tiến độ: mỗi câu là một ga nhỏ, chấm sáng là vị trí hiện tại
function Track({ total, done, results }) {
  if (!total) return null;
  const stations = Math.min(total, 50);
  return (
    <div className="relative flex h-6 flex-1 items-center" aria-label={`Câu ${Math.min(done + 1, total)} trên ${total}`}>
      <span className="absolute inset-x-0 h-1 rounded-full bg-line" />
      <motion.span
        className="absolute left-0 h-1 rounded-full bg-brand"
        animate={{ width: `${(done / total) * 100}%` }}
        transition={{ type: "spring", bounce: 0, duration: 0.35 }}
      />
      <span className="relative flex w-full justify-between">
        {Array.from({ length: stations }).map((_, i) => {
          const r = results[Math.floor((i * total) / stations)];
          const bg = r === undefined ? "var(--surface)" : r ? "var(--color-ok)" : "var(--color-err)";
          return <span key={i} className="h-2 w-2 rounded-full border border-line" style={{ background: bg }} />;
        })}
      </span>
      <motion.span
        className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-brand"
        style={{ boxShadow: "0 0 0 4px color-mix(in oklab, var(--brand) 30%, transparent), 0 0 16px var(--brand)" }}
        animate={{ left: `calc(${(Math.min(done, total) / total) * 100}% - 7px)` }}
        transition={{ type: "spring", bounce: 0, duration: 0.35 }}
      />
    </div>
  );
}

function OptionButton({ opt, index, state, onPick, disabled }) {
  const tone =
    state === "correct"
      ? "border-ok bg-ok/15 text-ink"
      : state === "wrong"
        ? "border-err bg-err/15 text-ink"
        : state === "dim"
          ? "border-line opacity-50"
          : "border-line bg-surface hover:border-brand hover:-translate-y-0.5";
  return (
    <motion.button
      layout
      onClick={() => onPick(opt)}
      disabled={disabled}
      className={`relative flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-[transform,background-color,border-color,box-shadow,color] duration-150 ${tone}`}
      whileTap={{ scale: 0.97 }}
      animate={state === "correct" ? { scale: [1, 1.04, 1] } : {}}
      transition={{ duration: 0.3 }}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-sm font-bold text-muted">
        {index + 1}
      </span>
      <span className="min-w-0">
        <span className={`block ${opt.label.jp ? "font-jp text-3xl" : "text-lg font-semibold"}`} lang={opt.label.jp ? "ja" : undefined}>
          {opt.label.main}
        </span>
        {opt.label.sub && <span className="block text-sm text-muted">{opt.label.sub}</span>}
      </span>
    </motion.button>
  );
}

function Results({ summary, wrongItems, unlocked, onRetry, setupUrl }) {
  const acc = summary.total ? summary.correct / summary.total : 0;
  const passed = acc >= 0.8 && summary.total > 0;
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-3xl">
      <div className="panel relative overflow-hidden p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="text-muted">{passed ? "Về ga đúng giờ" : "Chưa tới ga, chạy thêm một lượt nhé"}</p>
            <p className="mt-1 text-6xl font-extrabold tabular-nums">
              <CountUp value={Math.round(acc * 100)} suffix="%" />
            </p>
            <p className="text-muted">
              Đúng {summary.correct}/{summary.total} câu
            </p>
          </div>
          {passed && <Stamp animate size="lg" caption={`${Math.round(acc * 100)}%`} />}
        </div>
        <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5 text-center">
          <div>
            <dt className="text-sm text-muted">Chuỗi dài nhất</dt>
            <dd className="text-2xl font-bold">
              <CountUp value={summary.bestCombo} />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Giây mỗi câu</dt>
            <dd className="text-2xl font-bold">
              <CountUp value={summary.avgMs / 1000} decimals={1} />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Thời gian</dt>
            <dd className="text-2xl font-bold">
              <CountUp value={Math.round(summary.durationMs / 1000)} suffix=" giây" />
            </dd>
          </div>
        </dl>
      </div>

      {unlocked.length > 0 && (
        <div className="mt-6">
          <h2 className="font-bold">Thành tích mới</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {unlocked.map((a, i) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, scale: 0.8, rotate: -4 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ delay: 0.4 + i * 0.15, type: "spring", bounce: 0.25, duration: 0.45 }}
                className="flex items-center gap-3 rounded-2xl border-2 border-brand bg-brand-soft p-4"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand">
                  <AchievementIcon name={a.icon} />
                </span>
                <span>
                  <span className="block font-bold">{a.name}</span>
                  <span className="block text-sm text-muted">{a.desc}</span>
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {wrongItems.length > 0 && (
        <div className="mt-6">
          <h2 className="font-bold">Câu cần xem lại</h2>
          <ul className="panel mt-3 divide-y divide-line">
            {wrongItems.map((it) => (
              <li key={it.key} className="flex items-center gap-4 px-4 py-3">
                <span className="w-20 shrink-0 font-jp text-2xl" lang="ja">
                  {it.jp}
                </span>
                <span className="min-w-0 flex-1 text-sm">{detail(it)}</span>
                <button onClick={() => speakJa(speechText(it))} className="rounded-lg p-2 text-muted hover:text-brand" aria-label="Nghe">
                  <Volume2 size={18} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <button onClick={onRetry} className="btn btn-primary">
          Chạy lại lượt này
        </button>
        <Link to={setupUrl} className="btn btn-ghost">
          Đổi nhóm hoặc chế độ
        </Link>
        <Link to="/tien-do" className="btn btn-ghost">
          Xem tiến độ
        </Link>
      </div>
    </motion.div>
  );
}

function Game({ dojo, slug, mode, groups, length, timeLimit }) {
  const { user } = useAuth();
  const uid = user?.id;
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [run, setRun] = useState(0);
  const [q, setQ] = useState(null);
  const [answer, setAnswer] = useState(null); // { ok, key, typed }
  const [stats, setStats] = useState({ done: 0, correct: 0, combo: 0, best: 0, results: [], times: [], wrong: [] });
  const [typed, setTyped] = useState("");
  const [shake, setShake] = useState(0);
  const [flash, setFlash] = useState(null);
  const [finished, setFinished] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const startedAt = useRef(0);
  const shownAt = useRef(0);
  const advanceTimer = useRef();
  const inputRef = useRef(null);
  const [voiceReady, setVoiceReady] = useState(true);

  useEffect(() => {
    loadItems(dojo, groups)
      .then((d) => (d.items.length ? setData(d) : setError("Nhóm đã chọn không có mục nào.")))
      .catch((e) => setError(e.message));
    // groups là mảng mới mỗi lần render, so sánh bằng chuỗi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dojo, groups.join(",")]);

  useEffect(() => {
    if (mode !== "listen" || !("speechSynthesis" in window)) return;
    const check = () => setVoiceReady(hasJaVoice());
    check();
    window.speechSynthesis.addEventListener?.("voiceschanged", check);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", check);
  }, [mode]);

  const newQuestion = useCallback(
    (lastKey) => {
      const item = nextItem(data.items, getProgress(uid).items, lastKey);
      const nq = makeQuestion(item, mode, data.items, data.pool);
      setQ(nq);
      setAnswer(null);
      setTyped("");
      shownAt.current = Date.now();
      if (mode === "listen") setTimeout(() => speakJa(nq.prompt.say), 250);
      return nq;
    },
    [data, mode, uid],
  );

  // Bắt đầu hoặc chạy lại
  useEffect(() => {
    if (!data) return;
    clearTimeout(advanceTimer.current);
    setStats({ done: 0, correct: 0, combo: 0, best: 0, results: [], times: [], wrong: [] });
    setFinished(null);
    startedAt.current = Date.now();
    newQuestion(null);
  }, [data, run, newQuestion]);

  const finish = useCallback(
    (s) => {
      clearTimeout(advanceTimer.current);
      const avgMs = s.times.length ? s.times.reduce((a, b) => a + b, 0) / s.times.length : 0;
      const summary = {
        dojo,
        mode,
        total: s.done,
        correct: s.correct,
        bestCombo: s.best,
        avgMs,
        durationMs: Date.now() - startedAt.current,
        timed: Boolean(timeLimit),
        url: location.pathname + location.search,
      };
      const unlocked = s.done ? recordSession(uid, summary) : [];
      const acc = s.done ? s.correct / s.done : 0;
      if (acc >= 0.8 && s.done) sound.arrive();
      if (unlocked.length || (acc === 1 && s.done >= 10)) setTimeout(() => celebrate(unlocked.length ? 1.6 : 1), 350);
      const wrongItems = [...new Map(s.wrong.map((it) => [it.key, it])).values()];
      setFinished({ summary, unlocked, wrongItems });
    },
    [dojo, mode, timeLimit, uid, location.pathname, location.search],
  );

  // Đồng hồ cho thử thách 60 giây
  useEffect(() => {
    if (!timeLimit || finished || !data) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [timeLimit, finished, data]);
  const timeLeft = timeLimit ? Math.max(0, timeLimit - (now - startedAt.current) / 1000) : null;
  useEffect(() => {
    if (timeLimit && timeLeft === 0 && !finished && startedAt.current) finish(stats);
  }, [timeLeft, timeLimit, finished, finish, stats]);

  const goNext = useCallback(
    (s) => {
      clearTimeout(advanceTimer.current);
      if ((length && s.done >= length) || (timeLimit && (Date.now() - startedAt.current) / 1000 >= timeLimit)) finish(s);
      else newQuestion(q?.item.key);
    },
    [finish, length, newQuestion, q, timeLimit],
  );

  const submit = useCallback(
    (ok, payload) => {
      if (!q || answer || finished) return;
      recordAnswer(uid, q.item, ok, mode);
      const combo = ok ? stats.combo + 1 : 0;
      const s = {
        done: stats.done + 1,
        correct: stats.correct + (ok ? 1 : 0),
        combo,
        best: Math.max(stats.best, combo),
        results: [...stats.results, ok],
        times: [...stats.times, Date.now() - shownAt.current],
        wrong: ok ? stats.wrong : [...stats.wrong, q.item],
      };
      setStats(s);
      setAnswer({ ok, ...payload });
      if (ok) {
        if (combo > 0 && combo % 10 === 0) {
          sound.combo();
          setFlash(combo);
          celebrate(0.6);
          setTimeout(() => setFlash(null), 1100);
        } else sound.correct();
        advanceTimer.current = setTimeout(() => goNext(s), 650);
      } else {
        sound.wrong();
        setShake((x) => x + 1);
      }
    },
    [answer, finished, goNext, mode, q, stats, uid],
  );

  const pick = useCallback((opt) => submit(opt.correct, { key: opt.key }), [submit]);
  const submitTyped = (e) => {
    e.preventDefault();
    if (!typed.trim()) return;
    // Gõ ngược: nghĩa có thể trùng nhiều từ (buổi sáng: あさ, ごぜん), từ nào khớp nghĩa cũng chấp nhận
    const alts = mode === "reverse-input" ? data.pool.filter((x) => x.vi === q.item.vi && x.hv === q.item.hv) : [q.item];
    submit(alts.some((it) => checkTyped(it, mode, typed)), { typed });
  };

  // Phím tắt: 1-4 chọn, Enter đi tiếp, Space nghe lại
  useEffect(() => {
    const onKey = (e) => {
      if (!q || finished) return;
      const typing = e.target.tagName === "INPUT";
      if (answer && e.key === "Enter") {
        e.preventDefault();
        goNext(stats);
        return;
      }
      if (typing) return;
      if (!answer && q.options && /^[1-9]$/.test(e.key)) {
        const opt = q.options[Number(e.key) - 1];
        if (opt) pick(opt);
      }
      if (mode === "listen" && e.key === " ") {
        e.preventDefault();
        speakJa(q.prompt.say);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, answer, finished, goNext, pick, mode, stats]);

  useEffect(() => () => clearTimeout(advanceTimer.current), []);
  useEffect(() => {
    if (q && MODES[mode].typed && !answer) inputRef.current?.focus();
  }, [q, mode, answer]);

  const setupUrl = `/luyen-tap/${slug}`;
  const preview = useMemo(() => {
    if (!q || q.item.type === "kana" || !typed || !/[a-z]/i.test(typed)) return "";
    return toKanaPreview(typed.toLowerCase());
  }, [q, typed]);

  if (error)
    return (
      <div className="mx-auto max-w-xl px-4 py-8 text-center">
        <BackBar to={setupUrl} className="mb-10" />
        <p className="text-err">{error}</p>
        <Link to={setupUrl} className="btn btn-ghost mt-4">
          Chọn lại
        </Link>
      </div>
    );
  if (!data || !q) return <p className="px-4 py-16 text-center text-muted">Đang chuẩn bị đoàn tàu...</p>;

  if (finished)
    return (
      <div className="px-4 py-8">
        <BackBar to={setupUrl} className="mx-auto mb-6 max-w-3xl">
          <Crumb>
            <Link to="/luyen-tap" className="hover:text-brand">
              Luyện tập
            </Link>
          </Crumb>
          <Crumb>
            <Link to={setupUrl} className="hover:text-brand">
              {DOJO_NAMES[dojo]}
            </Link>
          </Crumb>
          <Crumb last>Kết quả</Crumb>
        </BackBar>
        <Results {...finished} setupUrl={setupUrl} onRetry={() => setRun((r) => r + 1)} />
      </div>
    );

  const acc = stats.done ? Math.round((stats.correct / stats.done) * 100) : 100;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-3xl flex-col px-4 py-6">
      {/* Thanh trên: thoát, tiến độ, chuỗi đúng */}
      <div className="flex items-center gap-4">
        <BackButton
          onClick={() => (stats.done ? finish(stats) : navigate(setupUrl))}
          title={stats.done ? "Dừng và xem kết quả" : "Về chọn nhóm"}
        />
        {timeLimit ? (
          <div className="flex flex-1 items-center gap-3">
            <Hourglass size={18} className="text-brand" />
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
              <span
                className="block h-full rounded-full transition-[width] duration-200"
                style={{ width: `${(timeLeft / timeLimit) * 100}%`, background: timeLeft < 10 ? "var(--color-err)" : "var(--brand)" }}
              />
            </span>
            <span className="w-10 text-right font-bold tabular-nums">{Math.ceil(timeLeft)}</span>
          </div>
        ) : (
          <Track total={length} done={stats.done} results={stats.results} />
        )}
        <motion.span
          key={stats.combo}
          initial={{ scale: stats.combo ? 1.5 : 1 }}
          animate={{ scale: 1 }}
          className={`inline-flex min-w-16 items-center justify-end gap-1 font-bold tabular-nums ${stats.combo >= 5 ? "text-n3" : "text-muted"}`}
          title="Chuỗi đúng liên tiếp"
        >
          <Flame size={18} /> {stats.combo}
        </motion.span>
      </div>
      <p className="mt-2 text-center text-sm text-muted">
        {DOJO_NAMES[dojo]}, {MODES[mode].name.toLowerCase()}. Đúng {stats.correct}/{stats.done} ({acc}%)
      </p>

      {/* Câu hỏi */}
      <div className="relative flex flex-1 flex-col items-center justify-center py-6">
        <AnimatePresence>
          {flash && (
            <motion.p
              initial={{ opacity: 0, scale: 0.6, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="pointer-events-none absolute top-0 z-10 rounded-full bg-n3 px-4 py-1 font-bold text-on-line"
            >
              Chuỗi {flash} câu đúng
            </motion.p>
          )}
        </AnimatePresence>
        <AnimatePresence mode="wait">
          <motion.div
            key={q.id}
            initial={{ opacity: 0, x: 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -48 }}
            transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
            className="w-full"
          >
            <div key={shake} className={`flex min-h-48 flex-col items-center justify-center text-center ${shake && answer && !answer.ok ? "shake" : ""}`}>
              {q.prompt.kind === "audio" ? (
                <button
                  onClick={() => speakJa(q.prompt.say)}
                  className="group flex h-36 w-36 items-center justify-center rounded-full border-2 border-brand bg-brand-soft text-brand transition-transform active:scale-95"
                  aria-label="Nghe lại"
                >
                  <Volume2 size={56} className="transition-transform group-hover:scale-110" />
                </button>
              ) : (
                <p className={`${q.prompt.kind === "jp" ? "font-jp" : ""} ${promptSize(q)}`} lang={q.prompt.kind === "jp" ? "ja" : undefined}>
                  {q.prompt.text}
                </p>
              )}
              {q.prompt.sub && <p className="mt-2 text-xl text-muted">{q.prompt.sub}</p>}
              {q.prompt.kind === "audio" && (
                <p className="mt-3 text-sm text-muted">
                  {voiceReady ? "Bấm hoặc nhấn phím cách để nghe lại" : "Trình duyệt chưa có giọng đọc tiếng Nhật. Hãy dùng Chrome hoặc Edge, hoặc chọn chế độ khác."}
                </p>
              )}
            </div>

            {/* Trả lời */}
            <div className="mx-auto mt-8 w-full max-w-2xl">
              {q.options ? (
                <div className={`grid gap-3 ${q.options.some((o) => (o.label.sub || o.label.main).length > 14) ? "sm:grid-cols-2" : "grid-cols-2"}`}>
                  {q.options.map((opt, i) => {
                    let state;
                    if (answer) state = opt.correct ? "correct" : opt.key === answer.key ? "wrong" : "dim";
                    return <OptionButton key={opt.key} opt={opt} index={i} state={state} onPick={pick} disabled={Boolean(answer)} />;
                  })}
                </div>
              ) : (
                <form onSubmit={submitTyped} className="mx-auto max-w-md">
                  <div className="relative">
                    <input
                      ref={inputRef}
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      disabled={Boolean(answer)}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck="false"
                      placeholder={q.item.type === "kanji" && mode === "input" ? "Gõ âm Hán Việt hoặc cách đọc" : "Gõ cách đọc bằng romaji"}
                      className={`field py-4 pr-14 text-center text-2xl ${answer ? (answer.ok ? "border-ok" : "border-err") : ""}`}
                      aria-label="Câu trả lời"
                    />
                    <button
                      type="submit"
                      disabled={Boolean(answer)}
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-2 text-muted hover:text-brand"
                      aria-label="Trả lời"
                    >
                      <CornerDownLeft size={22} />
                    </button>
                  </div>
                  <p className="mt-2 h-8 text-center font-jp text-xl text-muted" lang="ja">
                    {preview}
                  </p>
                </form>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Phản hồi */}
        <div className="mt-4 min-h-20 w-full max-w-2xl text-center">
          <AnimatePresence>
            {answer && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {answer.ok ? (
                  <p className="font-semibold text-ok">Đúng. {detail(q.item)}</p>
                ) : (
                  <div>
                    <p className="font-semibold text-err">
                      Đáp án đúng: <span className="font-jp">{expectedText(q.item, mode)}</span>
                    </p>
                    <p className="mt-1 text-sm text-muted">{detail(q.item)}</p>
                    <div className="mt-3 flex justify-center gap-2">
                      <button onClick={() => speakJa(speechText(q.item))} className="btn btn-ghost py-2" aria-label="Nghe phát âm">
                        <Volume2 size={18} /> Nghe
                      </button>
                      <button onClick={() => goNext(stats)} className="btn btn-primary py-2">
                        Tiếp tục <span className="hidden text-xs opacity-75 sm:inline">(Enter)</span>
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {q.options && !answer && <p className="hidden text-center text-xs text-muted sm:block">Mẹo: bấm phím 1 đến {q.options.length} để chọn nhanh</p>}
    </div>
  );
}

export default function GamePage() {
  const { dojo: slug } = useParams();
  const [sp] = useSearchParams();
  const dojo = SLUG_TO_DOJO[slug];
  if (!dojo) return <Navigate to="/luyen-tap" replace />;
  const modeParam = sp.get("mode");
  const mode = DOJO_MODES[dojo].includes(modeParam) ? modeParam : "pick";
  const groups = (sp.get("g") || "").split(",").filter(Boolean);
  if (!groups.length) return <Navigate to={`/luyen-tap/${slug}`} replace />;
  const length = Math.max(0, Math.min(200, Number(sp.get("n") ?? 20) || 0));
  const timeLimit = Number(sp.get("t") || 0) > 0 ? 60 : 0;
  return (
    <>
      <Link to={`/luyen-tap/${slug}`} className="sr-only">
        <ChevronLeft /> Quay lại chọn nhóm
      </Link>
      <Game key={sp.toString()} dojo={dojo} slug={slug} mode={mode} groups={groups} length={timeLimit ? 0 : length || 20} timeLimit={timeLimit} />
    </>
  );
}

