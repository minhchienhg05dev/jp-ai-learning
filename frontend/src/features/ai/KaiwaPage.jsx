// AI Kaiwa - Luyện hội thoại theo tình huống (UC17, FR-25, BR16, BR17).
// Chọn tình huống -> nói (micro) hoặc gõ (romaji tự đổi sang kana) -> nhận nhận xét từng lượt -> tổng kết 5 tiêu chí.
// Khi AI tắt hoặc trả lời không an toàn, máy chủ tự chuyển sang kịch bản mẫu; câu do AI tạo luôn có nhãn.
import { AnimatePresence, motion } from "motion/react";
import {
  Bot, CheckCircle2, Eye, EyeOff, Film, Flag, Hand, Keyboard, Languages, Lightbulb, Map as MapIcon, Mic, MicOff,
  RotateCcw, Send, Sparkles, Store, Utensils, Volume2, VolumeX, XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toKana } from "wanakana";
import BackBar, { BackButton, Crumb } from "../../components/BackButton";
import { CountUp, Reveal, Stagger, staggerItem, TiltCard } from "../../components/fx";
import { api } from "../../lib/api";
import { refresh, useApi } from "../../lib/cache";
import { celebrate } from "../../lib/celebrate";
import { sound, speakJa } from "../../lib/sound";
import { toast } from "../../lib/toast";
import { useSpeech } from "../../lib/useSpeech";
import { PageState } from "../learning/LessonShell";

const ICONS = { hand: Hand, utensils: Utensils, map: MapIcon, store: Store, film: Film };
const TONES = ["var(--n5)", "var(--n4)", "var(--n3)", "var(--n2)", "var(--n1)"];
const SAVE_KEY = "ekigo_kaiwa";

function loadSaved() {
  try {
    return JSON.parse(sessionStorage.getItem(SAVE_KEY) || "null");
  } catch {
    return null;
  }
}
function persist(v) {
  try {
    if (v) sessionStorage.setItem(SAVE_KEY, JSON.stringify(v));
    else sessionStorage.removeItem(SAVE_KEY);
  } catch {
    /* bỏ qua */
  }
}

// ------------------------------------------------------------ chọn tình huống
function Picker({ data, onPick, busy }) {
  const left = data.sessions_left;
  return (
    <>
      <Reveal className="panel bg-dots relative mb-6 overflow-hidden p-6 sm:p-8">
        <motion.div
          aria-hidden
          className="absolute -right-6 -top-10 select-none text-[9rem] font-black leading-none text-brand/10"
          animate={{ rotate: [0, 4, 0, -4, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        >
          会話
        </motion.div>
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
              <Bot size={14} /> {data.ai_enabled ? "AI đóng vai nhân vật" : "Chế độ kịch bản mẫu (AI đang tắt)"}
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Kaiwa - nói chuyện như thật</h1>
            <p className="mt-2 text-muted">
              Chọn một tình huống, nói bằng micro hoặc gõ romaji. Sau mỗi câu bạn nhận được nhận xét, cuối phiên có bảng điểm 5 tiêu chí.
            </p>
          </div>
          <div className="sm:text-right">
            <div className="text-4xl font-black tabular-nums" style={{ color: left ? "var(--brand)" : "var(--err)" }}>
              <CountUp value={left} />
              <span className="text-lg text-muted">/3</span>
            </div>
            <div className="text-sm text-muted">phiên còn lại hôm nay</div>
          </div>
        </div>
      </Reveal>

      <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.scenarios.map((s, i) => {
          const Icon = ICONS[s.icon] || Sparkles;
          const tone = TONES[i % TONES.length];
          return (
            <motion.div key={s.key} variants={staggerItem}>
              <TiltCard className="panel group relative flex h-full flex-col overflow-hidden p-5">
                <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: tone }} />
                <motion.span
                  className="grid size-12 place-items-center rounded-2xl text-white shadow-lg"
                  style={{ background: tone }}
                  whileHover={{ rotate: -8, scale: 1.08 }}
                >
                  <Icon size={24} />
                </motion.span>
                <div className="mt-4 flex items-center gap-2 text-xs font-bold text-muted">
                  <span className="rounded-md bg-surface-2 px-2 py-0.5">{s.level}</span>
                  <span>{s.steps} bước</span>
                </div>
                <h2 className="mt-1 text-lg font-extrabold">{s.title}</h2>
                <p className="mt-1 text-sm text-muted">
                  <b className="text-ink">Vai đối diện:</b> {s.role}
                </p>
                <p className="mb-4 mt-1 text-sm text-muted">
                  <b className="text-ink">Nhiệm vụ:</b> {s.goal}
                </p>
                <button
                  className="btn btn-primary mt-auto w-full"
                  disabled={!left || busy}
                  onClick={() => onPick(s.key)}
                >
                  {left ? "Bắt đầu nói" : "Hết lượt hôm nay"}
                </button>
              </TiltCard>
            </motion.div>
          );
        })}
      </Stagger>
      <p className="mt-6 text-center text-xs text-muted">
        Nhận giọng nói dùng trình duyệt (Chrome, Edge); chỉ chữ được gửi đi, âm thanh không rời khỏi máy bạn.
      </p>
    </>
  );
}

// ------------------------------------------------------------ hội thoại
function AiBubble({ m, showKana, showVi, roleName }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -24, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="flex max-w-[85%] items-end gap-2"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-sm font-black text-on-brand shadow">
        {roleName.slice(0, 1)}
      </span>
      <div className="rounded-2xl rounded-bl-sm border border-line bg-surface px-4 py-3 shadow-sm">
        <div className="flex items-start gap-2">
          <p lang="ja" className="text-lg font-semibold leading-relaxed">{m.ja}</p>
          <button className="mt-1 shrink-0 text-muted hover:text-brand" onClick={() => speakJa(m.ja)} aria-label="Nghe lại">
            <Volume2 size={18} />
          </button>
        </div>
        <AnimatePresence initial={false}>
          {showKana && m.kana && m.kana !== m.ja && (
            <motion.p key="k" lang="ja" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="text-sm text-muted">
              {m.kana}
            </motion.p>
          )}
          {showVi && m.vi && (
            <motion.p key="v" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-1 text-sm italic text-muted">
              {m.vi}
            </motion.p>
          )}
        </AnimatePresence>
        {m.ai_generated && (
          <span className="mt-2 inline-flex items-center gap-1 rounded bg-brand/10 px-1.5 py-0.5 text-[0.65rem] font-bold text-brand">
            <Sparkles size={11} /> Do AI tạo, có thể chưa chính xác
          </span>
        )}
      </div>
    </motion.div>
  );
}

function UserBubble({ m }) {
  const fb = m.feedback;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 24, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="ml-auto flex max-w-[85%] flex-col items-end gap-1.5"
    >
      <div className="rounded-2xl rounded-br-sm bg-brand px-4 py-3 text-on-brand shadow">
        <p lang="ja" className="text-lg font-semibold">{m.text}</p>
      </div>
      {fb && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="flex max-w-full items-start gap-1.5 rounded-xl border px-3 py-2 text-sm"
          style={{
            borderColor: fb.ok ? "color-mix(in srgb, var(--ok) 40%, transparent)" : "color-mix(in srgb, var(--err) 40%, transparent)",
            background: fb.ok ? "color-mix(in srgb, var(--ok) 8%, transparent)" : "color-mix(in srgb, var(--err) 8%, transparent)",
          }}
        >
          {fb.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" /> : <XCircle size={16} className="mt-0.5 shrink-0 text-err" />}
          <span>
            {fb.comment}
            {fb.correction && (
              <span className="mt-1 block">
                Gợi ý: <b lang="ja">{fb.correction}</b>
              </span>
            )}
          </span>
        </motion.div>
      )}
    </motion.div>
  );
}

function Typing() {
  return (
    <div className="flex items-center gap-1 px-12 py-2" aria-label="Đang trả lời">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-2 rounded-full bg-brand"
          animate={{ y: [0, -6, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </div>
  );
}

function MicButton({ listening, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={listening ? "Dừng ghi" : "Nói bằng micro"}
      className="relative grid size-12 shrink-0 place-items-center rounded-full text-white shadow-lg disabled:opacity-40"
      style={{ background: listening ? "var(--err)" : "var(--brand)" }}
    >
      {listening &&
        [0, 1].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full"
            style={{ background: "var(--err)" }}
            initial={{ scale: 1, opacity: 0.5 }}
            animate={{ scale: 1.9, opacity: 0 }}
            transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.7 }}
          />
        ))}
      <span className="relative">{listening ? <MicOff size={22} /> : <Mic size={22} />}</span>
    </button>
  );
}

function Chat({ session, setSession, onFinish }) {
  const { scenario, msgs, suggestions, done, turn, turnLimit, mode } = session;
  const [text, setText] = useState("");
  const [romaji, setRomaji] = useState(true);
  const [showKana, setShowKana] = useState(true);
  const [showVi, setShowVi] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const lastAi = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    const last = msgs[msgs.length - 1];
    if (autoSpeak && last?.role === "ai" && lastAi.current !== msgs.length) {
      lastAi.current = msgs.length;
      speakJa(last.ja);
    }
  }, [msgs, autoSpeak, busy]);

  const send = useCallback(
    async (raw, fromSuggestion = false) => {
      const t = (raw || "").trim();
      if (!t || busy || done) return;
      const history = msgs.map((m) => ({ role: m.role, text: m.role === "ai" ? m.ja : m.text }));
      const userMsg = { role: "user", text: t };
      setSession((s) => ({ ...s, msgs: [...s.msgs, userMsg], usedSuggestions: s.usedSuggestions + (fromSuggestion ? 1 : 0) }));
      setText("");
      setBusy(true);
      sound.tap();
      try {
        const r = await api.post("/ai/kaiwa/turn", { scenario: scenario.key, history, text: t });
        (r.feedback.ok ? sound.correct : sound.wrong)?.();
        setSession((s) => {
          const list = [...s.msgs];
          list[list.length - 1] = { ...userMsg, feedback: r.feedback };
          return { ...s, msgs: [...list, { role: "ai", ...r.reply }], suggestions: r.suggestions, done: r.done, turn: r.turn, mode: r.mode };
        });
        if (r.done) celebrate(1);
      } catch (e) {
        setSession((s) => ({ ...s, msgs: s.msgs.slice(0, -1) }));
        setText(t);
        toast.error(e.message);
      } finally {
        setBusy(false);
      }
    },
    [busy, done, msgs, scenario.key, setSession],
  );

  const speech = useSpeech({ onResult: (alts) => send(alts[0]) });
  const limitReached = turn >= turnLimit;
  const stepsDone = msgs.filter((m) => m.role === "user" && m.feedback?.ok).length;

  return (
    <div className="panel flex h-[calc(100dvh-11rem)] min-h-[32rem] flex-col overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-extrabold">{scenario.title}</h2>
          <p className="truncate text-xs text-muted">
            <Flag size={11} className="mr-1 inline" />
            {scenario.goal}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${mode === "ai" ? "bg-brand/10 text-brand" : "bg-surface-2 text-muted"}`}>
          {mode === "ai" ? "AI" : "Kịch bản mẫu"}
        </span>
        <span className="text-xs tabular-nums text-muted">
          Lượt {turn}/{turnLimit}
        </span>
        <div className="flex gap-1">
          <Toggle on={showKana} onClick={() => setShowKana((v) => !v)} title="Hiện cách đọc">
            {showKana ? <Eye size={16} /> : <EyeOff size={16} />}
            <span lang="ja">かな</span>
          </Toggle>
          <Toggle on={showVi} onClick={() => setShowVi((v) => !v)} title="Hiện nghĩa tiếng Việt">
            <Languages size={16} /> Dịch
          </Toggle>
          <Toggle on={autoSpeak} onClick={() => setAutoSpeak((v) => !v)} title="Tự đọc câu của nhân vật">
            {autoSpeak ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </Toggle>
        </div>
      </div>
      <motion.div className="h-1 bg-brand" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (stepsDone / session.steps) * 100)}%` }} />

      <div className="flex-1 space-y-4 overflow-y-auto bg-dots px-4 py-5">
        {msgs.map((m, i) =>
          m.role === "ai" ? <AiBubble key={i} m={m} showKana={showKana} showVi={showVi} roleName={scenario.role} /> : <UserBubble key={i} m={m} />,
        )}
        {busy && <Typing />}
        {done && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto w-fit rounded-full bg-ok/15 px-4 py-2 text-sm font-bold text-ok">
            Hoàn thành tình huống! Xem bảng điểm nhé.
          </motion.div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-line bg-surface px-4 py-3">
        {!done && suggestions?.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Lightbulb size={15} className="text-n3" />
            {suggestions.map((s, i) => (
              <motion.button
                key={s.ja + i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                whileHover={{ y: -2 }}
                className="rounded-full border border-line bg-surface-2 px-3 py-1 text-sm hover:border-brand"
                title={s.vi}
                disabled={busy}
                onClick={() => send(s.ja, true)}
              >
                <span lang="ja">{s.ja}</span>
              </motion.button>
            ))}
          </div>
        )}
        {(speech.error || speech.interim) && (
          <p className={`mb-2 text-sm ${speech.error ? "text-err" : "text-muted"}`} lang={speech.interim ? "ja" : undefined}>
            {speech.error || `${speech.interim}…`}
          </p>
        )}
        {done || limitReached ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">{done ? "Tình huống đã xong." : `Đã đủ ${turnLimit} lượt của phiên.`}</p>
            <button className="btn btn-primary" onClick={onFinish}>
              <Sparkles size={16} /> Xem bảng điểm
            </button>
          </div>
        ) : (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <MicButton listening={speech.listening} disabled={busy || !speech.supported} onClick={speech.listening ? speech.stop : speech.start} />
            <div className="relative flex-1">
              <input
                lang="ja"
                value={text}
                onChange={(e) => setText(romaji ? toKana(e.target.value, { IMEMode: true }) : e.target.value)}
                placeholder={romaji ? "Gõ romaji, ví dụ: watashi wa minh desu" : "Nhập câu trả lời tiếng Nhật"}
                className="field w-full pr-16"
                disabled={busy}
              />
              <button
                type="button"
                onClick={() => setRomaji((v) => !v)}
                className={`absolute right-2 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-md px-2 py-1 text-xs font-bold ${romaji ? "bg-brand/10 text-brand" : "text-muted"}`}
                title="Tự đổi romaji sang kana"
              >
                <Keyboard size={13} /> {romaji ? "あ" : "A"}
              </button>
            </div>
            <button className="btn btn-primary size-12 !p-0" disabled={busy || !text.trim()} aria-label="Gửi">
              <Send size={18} />
            </button>
          </form>
        )}
        {!done && !limitReached && msgs.some((m) => m.role === "user") && (
          <button className="mt-2 text-xs text-muted underline-offset-2 hover:underline" onClick={onFinish}>
            Kết thúc sớm và xem bảng điểm
          </button>
        )}
      </div>
    </div>
  );
}

function Toggle({ on, onClick, title, children }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition ${on ? "bg-brand/10 text-brand" : "text-muted hover:bg-surface-2"}`}
    >
      {children}
    </button>
  );
}

// ------------------------------------------------------------ tổng kết
function Radar({ criteria }) {
  const size = 260;
  const c = size / 2;
  const r = c - 40;
  const pt = (i, v) => {
    const a = (Math.PI * 2 * i) / criteria.length - Math.PI / 2;
    return [c + Math.cos(a) * r * v, c + Math.sin(a) * r * v];
  };
  const poly = criteria.map((x, i) => pt(i, x.score / 5).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto w-full max-w-[18rem]" role="img" aria-label="Biểu đồ 5 tiêu chí">
      {[0.2, 0.4, 0.6, 0.8, 1].map((k) => (
        <polygon key={k} points={criteria.map((_, i) => pt(i, k).join(",")).join(" ")} fill="none" stroke="var(--line)" />
      ))}
      {criteria.map((_, i) => {
        const [x, y] = pt(i, 1);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--line)" />;
      })}
      <motion.polygon
        points={poly}
        fill="color-mix(in srgb, var(--brand) 25%, transparent)"
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.2 }}
        style={{ transformOrigin: `${c}px ${c}px` }}
      />
      {criteria.map((x, i) => {
        const [px, py] = pt(i, x.score / 5);
        const [lx, ly] = pt(i, 1.22);
        return (
          <g key={x.key}>
            <motion.circle cx={px} cy={py} r="4.5" fill="var(--brand)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.5 + i * 0.08 }} />
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight="700" fill="var(--muted)">
              {x.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Summary({ result, scenario, onAgain, onPick }) {
  useEffect(() => {
    if (result.average >= 4) celebrate(result.average >= 4.6 ? 2 : 1);
  }, [result.average]);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
      <Reveal className="panel bg-dots p-6 text-center">
        <p className="text-sm font-bold text-muted">{scenario.title}</p>
        <div className="mt-1 text-6xl font-black text-brand">
          <CountUp value={result.average} format={(n) => n.toFixed(1)} />
          <span className="text-2xl text-muted">/5</span>
        </div>
        <Radar criteria={result.criteria} />
      </Reveal>
      <Reveal delay={0.1} className="panel p-6">
        <h2 className="text-xl font-extrabold">Bảng điểm phiên Kaiwa</h2>
        <ul className="mt-4 space-y-3">
          {result.criteria.map((c, i) => (
            <li key={c.key}>
              <div className="flex justify-between text-sm font-bold">
                <span>{c.name}</span>
                <span className="tabular-nums">{c.score}/5</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
                <motion.div className="h-full rounded-full" style={{ background: TONES[i] }} initial={{ width: 0 }} animate={{ width: `${c.score * 20}%` }} transition={{ delay: 0.2 + i * 0.08, type: "spring", stiffness: 90 }} />
              </div>
            </li>
          ))}
        </ul>
        <ul className="mt-5 space-y-2 text-sm">
          {result.comments.map((c) => (
            <li key={c} className="flex gap-2">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" /> {c}
            </li>
          ))}
        </ul>
        {result.ai_note && (
          <div className="mt-4 rounded-xl border border-brand/30 bg-brand/5 p-3 text-sm">
            <span className="mb-1 inline-flex items-center gap-1 text-xs font-bold text-brand">
              <Sparkles size={12} /> Nhận xét do AI tạo, có thể chưa chính xác
            </span>
            <p>{result.ai_note}</p>
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={onAgain}>
            <RotateCcw size={16} /> Luyện lại tình huống này
          </button>
          <button className="btn btn-ghost" onClick={onPick}>
            Chọn tình huống khác
          </button>
          <Link to="/ai/phat-am" className="btn btn-ghost">
            <Mic size={16} /> Luyện phát âm
          </Link>
        </div>
      </Reveal>
    </div>
  );
}

// ------------------------------------------------------------ trang
export default function KaiwaPage() {
  const { data, error, loading } = useApi("/ai/kaiwa/scenarios");
  const [session, setSessionRaw] = useState(loadSaved);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const setSession = useCallback((upd) => {
    setSessionRaw((s) => {
      const next = typeof upd === "function" ? upd(s) : upd;
      persist(next);
      return next;
    });
  }, []);

  const steps = useMemo(() => Object.fromEntries((data?.scenarios || []).map((s) => [s.key, s.steps])), [data]);

  const pick = async (key) => {
    setBusy(true);
    try {
      const r = await api.post("/ai/kaiwa/start", { scenario: key });
      setResult(null);
      setSession({
        scenario: { key, ...r.scenario, title: r.scenario.title },
        msgs: [{ role: "ai", ...r.reply }],
        suggestions: r.suggestions,
        done: false,
        turn: 0,
        turnLimit: r.turn_limit,
        mode: r.mode,
        steps: steps[key] || 5,
        usedSuggestions: 0,
      });
      refresh("/ai/kaiwa/scenarios");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    try {
      const history = session.msgs.map((m) => ({ role: m.role, text: m.role === "ai" ? m.ja : m.text }));
      const r = await api.post("/ai/kaiwa/summary", { scenario: session.scenario.key, history, used_suggestions: session.usedSuggestions });
      setResult({ ...r, scenario: session.scenario });
      setSession(null);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-8">
      {session || result ? (
        <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <BackButton label="Chọn tình huống" onClick={() => (setSession(null), setResult(null))} />
          <nav className="flex min-w-0 flex-wrap items-center text-sm text-muted" aria-label="Vị trí">
            <Crumb>AI Kaiwa</Crumb>
            <Crumb last>{(session || result).scenario.title}</Crumb>
          </nav>
        </div>
      ) : (
        <BackBar to="/hoc" className="mb-5">
          <Crumb last>AI Kaiwa</Crumb>
        </BackBar>
      )}
      <AnimatePresence mode="wait">
        {result ? (
          <motion.div key="sum" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <Summary result={result} scenario={result.scenario} onAgain={() => pick(result.scenario.key)} onPick={() => setResult(null)} />
          </motion.div>
        ) : session ? (
          <motion.div key="chat" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <Chat session={session} setSession={setSession} onFinish={finish} />
          </motion.div>
        ) : !data ? (
          <PageState key="st" loading={loading} error={error} />
        ) : (
          <motion.div key="pick" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Picker data={data} onPick={pick} busy={busy} />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
