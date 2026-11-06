// Luyện phát âm và cao độ (UC18, FR-27, BR17, BR18).
// Nghe mẫu (thường / chậm) -> nói vào micro -> máy chấm từng mora (đúng, sai, thiếu, thừa) và nhắc lỗi hay gặp.
// Đồ thị cao độ: mẫu giọng Tokyo (cao / thấp từng mora) và đường cao độ giọng bạn đo ngay trên trình duyệt.
// Âm thanh không gửi lên máy chủ; chỉ gửi chữ trình duyệt nhận được (BR18).
import { AnimatePresence, motion } from "motion/react";
import { AudioLines, Headphones, Lightbulb, Mic, MicOff, Repeat, Snail, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { CountUp, Reveal } from "../../components/fx";
import { api } from "../../lib/api";
import { useApi } from "../../lib/cache";
import { celebrate } from "../../lib/celebrate";
import { sound, speakJa } from "../../lib/sound";
import { toast } from "../../lib/toast";
import { useSpeech } from "../../lib/useSpeech";
import { PageState } from "../learning/LessonShell";

const STATUS = {
  ok: { color: "var(--ok)", label: "Đúng" },
  wrong: { color: "var(--err)", label: "Sai" },
  missing: { color: "var(--muted)", label: "Thiếu" },
  extra: { color: "var(--n3)", label: "Thừa" },
};

// ------------------------------------------------------------ đo cao độ giọng nói (tự tương quan)
function detectPitch(buf, rate) {
  let rms = 0;
  for (const v of buf) rms += v * v;
  if (Math.sqrt(rms / buf.length) < 0.015) return null;
  const minLag = Math.floor(rate / 450);
  const maxLag = Math.floor(rate / 75);
  let best = 0;
  let bestLag = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i + lag < buf.length; i++) sum += buf[i] * buf[i + lag];
    if (sum > best) {
      best = sum;
      bestLag = lag;
    }
  }
  return bestLag > 0 ? rate / bestLag : null;
}

function usePitch() {
  const [contour, setContour] = useState([]);
  const ctx = useRef(null);
  const raf = useRef(0);
  const stream = useRef(null);
  const data = useRef([]);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    ctx.current?.close().catch(() => {});
    ctx.current = stream.current = null;
    // bỏ phần lặng đầu cuối, đổi sang nửa cung so với trung vị, làm mượt
    const f = data.current;
    const first = f.findIndex((x) => x);
    const last = f.length - 1 - [...f].reverse().findIndex((x) => x);
    if (first < 0) return setContour([]);
    const seg = f.slice(first, last + 1);
    const voiced = seg.filter(Boolean).sort((a, b) => a - b);
    const med = voiced[Math.floor(voiced.length / 2)];
    const st = seg.map((x) => (x ? 12 * Math.log2(x / med) : null));
    const smooth = st.map((x, i) => {
      if (x == null) return null;
      const w = st.slice(Math.max(0, i - 2), i + 3).filter((y) => y != null);
      return w.reduce((a, b) => a + b, 0) / w.length;
    });
    setContour(smooth);
  }, []);

  const start = useCallback(async () => {
    data.current = [];
    setContour([]);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      ctx.current = new AudioContext();
      const src = ctx.current.createMediaStreamSource(stream.current);
      const an = ctx.current.createAnalyser();
      an.fftSize = 2048;
      src.connect(an);
      const buf = new Float32Array(an.fftSize);
      const tick = () => {
        an.getFloatTimeDomainData(buf);
        data.current.push(detectPitch(buf, ctx.current.sampleRate));
        if (data.current.length < 60 * 15) raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      /* không có micro hoặc bị chặn: vẫn chấm theo chữ, chỉ thiếu đồ thị */
    }
  }, []);

  const clear = useCallback(() => setContour([]), []);
  useEffect(() => stop, [stop]);
  return { contour, start, stop, clear };
}

// ------------------------------------------------------------ đồ thị cao độ
function PitchGraph({ morae, pitch, contour }) {
  const W = 320;
  const H = 120;
  const n = morae.length;
  const x = (i) => 24 + ((W - 48) * (i + 0.5)) / n;
  const yOf = (p) => (p === "H" ? 30 : 78);
  const model = pitch ? pitch.map((p, i) => `${i ? "L" : "M"}${x(i)},${yOf(p)}`).join(" ") : null;

  const user = useMemo(() => {
    const pts = contour.map((v, i) => [i, v]).filter(([, v]) => v != null);
    if (pts.length < 4) return null;
    const vals = pts.map(([, v]) => v);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals, lo + 2);
    const len = contour.length - 1 || 1;
    return pts.map(([i, v], k) => `${k ? "L" : "M"}${24 + ((W - 48) * i) / len},${92 - ((v - lo) / (hi - lo)) * 76}`).join(" ");
  }, [contour]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-ink" role="img" aria-label="Đồ thị cao độ">
      <line x1="16" x2={W - 16} y1="30" y2="30" stroke="var(--line)" strokeDasharray="3 4" />
      <line x1="16" x2={W - 16} y1="78" y2="78" stroke="var(--line)" strokeDasharray="3 4" />
      <text x="4" y="33" fontSize="9" fill="var(--muted)">cao</text>
      <text x="4" y="81" fontSize="9" fill="var(--muted)">thấp</text>
      {user && (
        <motion.path
          key={user}
          d={user}
          fill="none"
          stroke="var(--n4)"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9 }}
        />
      )}
      {model && (
        <motion.path
          key={model}
          d={model}
          fill="none"
          stroke="var(--brand)"
          strokeWidth="3"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7 }}
        />
      )}
      {morae.map((m, i) => (
        <g key={i}>
          {pitch && <motion.circle cx={x(i)} cy={yOf(pitch[i])} r="5" fill="var(--brand)" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1 + i * 0.07 }} />}
          <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor" lang="ja">
            {m}
          </text>
        </g>
      ))}
    </svg>
  );
}

// ------------------------------------------------------------ kết quả
function ScoreRing({ score }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const color = score >= 90 ? "var(--ok)" : score >= 70 ? "var(--n3)" : "var(--err)";
  return (
    <div className="relative size-28 shrink-0">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="9" />
        <motion.circle
          cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - score / 100) }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-3xl font-black tabular-nums" style={{ color }}>
        <CountUp value={score} />
      </div>
    </div>
  );
}

function Result({ r }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="panel scroll-mb-6 p-5">
      <div className="flex flex-wrap items-center gap-5">
        <ScoreRing score={r.score} />
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold">{r.level}</p>
          <p className="mt-1 text-sm text-muted">
            Máy nghe được: <b lang="ja" className="text-ink">{r.heard_text}</b>
            {r.heard_kana && r.heard_kana !== r.heard_text && <span lang="ja"> ({r.heard_kana})</span>}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {r.morae.map((m, i) => {
              const st = STATUS[m.status];
              return (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, y: 10, rotateX: 90 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0 }}
                  transition={{ delay: 0.3 + i * 0.05 }}
                  title={`${st.label}${m.heard && m.status !== "ok" ? `: nghe thành ${m.heard}` : ""}`}
                  className={`relative grid min-w-10 place-items-center rounded-lg border-2 px-2 py-1 text-lg font-bold ${m.status === "missing" ? "border-dashed" : ""}`}
                  style={{ borderColor: st.color, color: st.color, background: `color-mix(in srgb, ${st.color} 10%, transparent)` }}
                  lang="ja"
                >
                  {m.mora || m.heard}
                  {m.status === "wrong" && <span className="absolute -bottom-4 text-[0.65rem] font-semibold">{m.heard}</span>}
                </motion.span>
              );
            })}
          </div>
        </div>
      </div>
      {r.tips.length > 0 && (
        <ul className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
          {r.tips.map((t) => (
            <li key={t} className="flex gap-2">
              <Lightbulb size={16} className="mt-0.5 shrink-0 text-n3" /> {t}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted">
        {Object.entries(STATUS).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full" style={{ background: v.color }} /> {v.label}
          </span>
        ))}
      </div>
    </motion.div>
  );
}

// ------------------------------------------------------------ trang
export default function PronunciationPage() {
  const { data, error, loading } = useApi("/ai/pronunciation/items");
  const [groupKey, setGroupKey] = useState(null);
  const [itemId, setItemId] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState({});
  const { contour, start: pitchStart, stop: pitchStop, clear: pitchClear } = usePitch();

  const group = data?.groups.find((g) => g.key === groupKey) || data?.groups[0];
  const item = group?.items.find((i) => i.id === itemId) || group?.items[0];

  const grade = useCallback(
    async (alts) => {
      pitchStop();
      if (!item) return;
      setBusy(true);
      try {
        const r = await api.post("/ai/pronunciation/score", { item_id: item.id, alternatives: alts });
        setResult(r);
        setHistory((h) => ({ ...h, [item.id]: Math.max(h[item.id] || 0, r.score) }));
        if (r.score >= 90) {
          sound.correct();
          if (r.score === 100) celebrate(0.7);
        } else sound.wrong();
      } catch (e) {
        toast.error(e.message);
      } finally {
        setBusy(false);
      }
    },
    [item, pitchStop],
  );

  const speech = useSpeech({ onResult: grade });
  const { listening } = speech;
  useEffect(() => {
    if (!listening) pitchStop();
  }, [listening, pitchStop]);

  const record = () => {
    if (listening) return speech.stop();
    setResult(null);
    window.speechSynthesis?.cancel();
    pitchStart();
    speech.start();
  };
  const shadow = () => {
    setResult(null);
    speakJa(item.ja, 0.8, () => setTimeout(() => (pitchStart(), speech.start()), 150));
  };

  const choose = (g, i) => {
    if (listening) speech.stop();
    setGroupKey(g);
    setItemId(i);
    setResult(null);
    pitchClear();
  };

  if (!data) return <section className="mx-auto max-w-5xl px-4 py-8"><PageState loading={loading} error={error} /></section>;

  return (
    <section className="mx-auto max-w-5xl px-4 py-8">
      <BackBar to="/hoc" className="mb-5">
        <Crumb last>Luyện phát âm</Crumb>
      </BackBar>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Luyện phát âm và cao độ</h1>
          <p className="mt-1 text-muted">Nghe mẫu, nói theo, xem từng âm tiết đúng sai và so đường cao độ với giọng chuẩn.</p>
        </div>
        <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold text-muted">Tối đa {data.daily_limit} lượt chấm mỗi ngày</span>
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {data.groups.map((g) => (
          <button
            key={g.key}
            onClick={() => choose(g.key, null)}
            className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${g.key === group.key ? "text-on-brand" : "bg-surface-2 text-muted hover:text-ink"}`}
          >
            {g.key === group.key && <motion.span layoutId="pron-tab" className="absolute inset-0 rounded-full bg-brand" transition={{ type: "spring", bounce: 0, duration: 0.35 }} />}
            <span className="relative">{g.title}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <Reveal className="panel h-fit p-3">
          <p className="px-2 pb-2 text-xs text-muted">{group.note}</p>
          <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
            {group.items.map((it) => (
              <li key={it.id}>
                <button
                  onClick={() => choose(group.key, it.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${it.id === item.id ? "bg-brand/10 text-brand" : "hover:bg-surface-2"}`}
                >
                  <span className="min-w-0">
                    <span lang="ja" className="block truncate font-bold">{it.ja}</span>
                    <span className="block truncate text-xs text-muted">{it.vi}</span>
                  </span>
                  {history[it.id] != null && (
                    <span className="shrink-0 text-xs font-black tabular-nums" style={{ color: history[it.id] >= 90 ? "var(--ok)" : "var(--n3)" }}>
                      {history[it.id]}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </Reveal>

        <div className="space-y-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ type: "spring", bounce: 0, duration: 0.35 }}
              className="panel relative overflow-hidden p-6"
            >
              <div className="text-center">
                <p lang="ja" className="text-5xl font-black tracking-wide sm:text-6xl">{item.ja}</p>
                {item.kana !== item.ja && <p lang="ja" className="mt-2 text-xl text-muted">{item.kana}</p>}
                <p className="mt-1 text-muted">{item.vi}</p>
              </div>
              <div className="mx-auto mt-4 max-w-md">
                <PitchGraph morae={item.morae} pitch={item.pitch} contour={contour} />
                <div className="flex flex-wrap justify-center gap-4 text-xs text-muted">
                  {item.pitch && (
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1 w-4 rounded bg-brand" /> Cao độ mẫu (giọng Tokyo)
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1 w-4 rounded bg-n4" /> Giọng của bạn
                  </span>
                  {!item.pitch && <span>Câu dài: tập trung vào nhịp đều từng mora</span>}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button className="btn btn-ghost" onClick={() => speakJa(item.ja, 0.85)} disabled={listening}>
                  <Volume2 size={18} /> Nghe mẫu
                </button>
                <button className="btn btn-ghost" onClick={() => speakJa(item.ja, 0.55)} disabled={listening}>
                  <Snail size={18} /> Nghe chậm
                </button>
                <button
                  onClick={record}
                  disabled={busy || !speech.supported}
                  className="relative grid size-20 place-items-center rounded-full text-white shadow-xl disabled:opacity-40"
                  style={{ background: listening ? "var(--err)" : "var(--brand)" }}
                  aria-label={listening ? "Dừng" : "Bấm và nói"}
                >
                  {listening &&
                    [0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="absolute inset-0 rounded-full"
                        style={{ border: "3px solid var(--err)" }}
                        initial={{ scale: 1, opacity: 0.7 }}
                        animate={{ scale: 2, opacity: 0 }}
                        transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.5 }}
                      />
                    ))}
                  <span className="relative">{listening ? <MicOff size={30} /> : <Mic size={30} />}</span>
                </button>
                <button className="btn btn-ghost" onClick={shadow} disabled={listening || busy || !speech.supported} title="Nghe mẫu rồi tự ghi âm để nói đuổi theo">
                  <Repeat size={18} /> Shadowing
                </button>
              </div>
              <p className="mt-3 h-5 text-center text-sm text-muted" lang={speech.interim ? "ja" : undefined}>
                {speech.error ? (
                  <span className="text-err">{speech.error}</span>
                ) : listening ? (
                  <span className="inline-flex items-center gap-1">
                    <AudioLines size={15} className="animate-pulse text-err" /> {speech.interim || "Đang nghe… hãy nói"}
                  </span>
                ) : busy ? (
                  "Đang chấm…"
                ) : !speech.supported ? (
                  "Trình duyệt chưa hỗ trợ nhận giọng nói, hãy dùng Chrome hoặc Edge."
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Headphones size={15} /> Bấm micro và đọc to, rõ
                  </span>
                )}
              </p>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence mode="wait">{result && <Result key={result.heard_text + result.score} r={result} />}</AnimatePresence>

          <p className="text-center text-xs text-muted">
            Âm thanh chỉ xử lý trên trình duyệt của bạn, máy chủ chỉ nhận chữ. Muốn luyện nói trong tình huống?{" "}
            <Link to="/ai/kaiwa" className="font-semibold text-brand hover:underline">
              Thử AI Kaiwa
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
