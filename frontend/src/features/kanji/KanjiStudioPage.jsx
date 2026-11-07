// Kanji: viết tay và gợi nhớ (UC20, UC21).
// - Học một chữ: thứ tự nét (hoạt ảnh), tập viết có chấm từng nét (số nét, thứ tự, chiều), câu chuyện gợi nhớ.
// - Tra chữ: vẽ chữ để tìm chữ gần nhất (chạy trên trình duyệt), hoặc chụp ảnh để AI đọc.
// - Bộ thủ: duyệt chữ theo bộ phận cấu tạo (lấy từ KanjiVG), xem những chữ cùng bộ.
import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, Eye, Shapes, EyeOff, Lightbulb, PenLine, Play, Save, Search, Sparkles, Trash2, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { EASE_OUT, SPRING_TAB } from "../../components/fx";
import { api } from "../../lib/api";
import { sound } from "../../lib/sound";
import { toast } from "../../lib/toast";
import { PageState } from "../learning/LessonShell";
import { grade, loadStrokes, recognize, strokesOf } from "./handwriting";
import { RADICALS, partName } from "./radicals";

const LEVELS = ["N5", "N4", "N3"];
const STATUS = {
  ok: { label: "Đúng", color: "var(--ok)" },
  reversed: { label: "Ngược chiều", color: "var(--n3)" },
  order: { label: "Sai thứ tự", color: "var(--n3)" },
  shape: { label: "Lệch", color: "var(--err)" },
  extra: { label: "Thừa", color: "var(--err)" },
};

function useKanjiData() {
  const [state, setState] = useState({ list: null, error: null });
  useEffect(() => {
    let alive = true;
    Promise.all([...LEVELS.map((l) => fetch(`/data/kanji-${l.toLowerCase()}.json`).then((r) => r.json())), loadStrokes()])
      .then(([n5, n4, n3]) => {
        if (!alive) return;
        const list = [...n5.map((k) => ({ ...k, level: "N5" })), ...n4.map((k) => ({ ...k, level: "N4" })), ...n3.map((k) => ({ ...k, level: "N3" }))];
        setState({ list, error: null });
      })
      .catch(() => alive && setState({ list: null, error: "Không tải được dữ liệu Kanji" }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

// ------------------------------------------------------------ bảng vẽ
function DrawPad({ strokes, setStrokes, ghost, size = 300, label = "Ô vẽ chữ" }) {
  const canvas = useRef(null);
  const drawing = useRef(null);

  const paint = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const ink = getComputedStyle(c).color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = size / 30;
    ctx.strokeStyle = ink;
    const all = drawing.current ? [...strokes, drawing.current] : strokes;
    for (const s of all) {
      ctx.beginPath();
      s.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (s.length === 1) ctx.lineTo(s[0][0] + 0.1, s[0][1]);
      ctx.stroke();
    }
  }, [strokes, size]);

  useEffect(() => {
    const c = canvas.current;
    const dpr = window.devicePixelRatio || 1;
    c.width = size * dpr;
    c.height = size * dpr;
    paint();
  }, [size, paint]);

  const pos = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * size, ((e.clientY - r.top) / r.height) * size];
  };

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[22rem] overflow-hidden rounded-2xl bg-surface shadow-[0_0_0_1px_var(--hairline-strong)]">
      {/* đường kẻ ô chữ điền */}
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <line x1="50" y1="0" x2="50" y2="100" stroke="var(--hairline)" strokeDasharray="2 2" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="var(--hairline)" strokeDasharray="2 2" />
      </svg>
      {ghost && (
        <svg viewBox="0 0 109 109" className="pointer-events-none absolute inset-0 h-full w-full opacity-15" aria-hidden="true">
          {ghost.s.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          ))}
        </svg>
      )}
      <canvas
        ref={canvas}
        aria-label={label}
        className="relative h-full w-full touch-none text-ink"
        style={{ width: "100%", height: "100%" }}
        onPointerDown={(e) => {
          if (drawing.current) return; // bỏ qua ngón tay thứ hai
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = [pos(e)];
          paint();
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          drawing.current.push(pos(e));
          paint();
        }}
        onPointerUp={() => {
          if (!drawing.current) return;
          const s = drawing.current;
          drawing.current = null;
          setStrokes((prev) => [...prev, s]);
        }}
        onPointerCancel={() => {
          drawing.current = null;
          paint();
        }}
      />
    </div>
  );
}

function PadTools({ strokes, setStrokes, children }) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
      <button className="btn btn-ghost rounded-full px-4 py-2 text-sm" disabled={!strokes.length} onClick={() => setStrokes((s) => s.slice(0, -1))}>
        <Undo2 size={16} /> Hoàn tác nét
      </button>
      <button className="btn btn-ghost rounded-full px-4 py-2 text-sm" disabled={!strokes.length} onClick={() => setStrokes([])}>
        <Trash2 size={16} /> Xoá
      </button>
      {children}
    </div>
  );
}

// ------------------------------------------------------------ thứ tự nét
function StrokeOrder({ ch }) {
  const data = strokesOf(ch);
  const [run, setRun] = useState(0);
  if (!data) return <p className="text-sm text-muted">Chưa có dữ liệu nét cho chữ này.</p>;
  const starts = data.s.map((d) => (/M\s*([\d.]+)[ ,]([\d.]+)/.exec(d) || []).slice(1).map(Number));
  return (
    <div>
      <div className="relative mx-auto aspect-square w-full max-w-[22rem] rounded-2xl bg-surface shadow-[0_0_0_1px_var(--hairline-strong)]">
        <svg key={run} viewBox="0 0 109 109" className="h-full w-full text-ink" role="img" aria-label={`Thứ tự ${data.s.length} nét của chữ ${ch}`}>
          {data.s.map((d, i) => (
            <path key={`g${i}`} d={d} fill="none" stroke="var(--hairline)" strokeWidth="3.5" strokeLinecap="round" />
          ))}
          {data.s.map((d, i) => (
            <motion.path
              key={i}
              d={d}
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.15 + i * 0.5, duration: 0.42, ease: "easeInOut" }}
            />
          ))}
          {starts.map(([x, y], i) =>
            x ? (
              <motion.text
                key={`n${i}`}
                x={x - 4}
                y={y - 2}
                fontSize="7"
                fontWeight="700"
                fill="var(--brand)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15 + i * 0.5 }}
              >
                {i + 1}
              </motion.text>
            ) : null,
          )}
        </svg>
      </div>
      <div className="mt-3 flex justify-center">
        <button className="btn btn-ghost rounded-full px-4 py-2 text-sm" onClick={() => setRun((r) => r + 1)}>
          <Play size={16} /> Xem lại · {data.s.length} nét
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ tập viết (UC20.1)
function Practice({ ch }) {
  const [strokes, setStrokes] = useState([]);
  const [ghost, setGhost] = useState(true);
  const [result, setResult] = useState(null);
  useEffect(() => {
    setStrokes([]);
    setResult(null);
  }, [ch]);
  useEffect(() => setResult(null), [strokes]);

  const check = () => {
    const r = grade(ch, strokes);
    setResult(r);
    if (r) (r.score >= 80 ? sound.correct : sound.wrong)?.();
  };

  return (
    <div>
      <DrawPad strokes={strokes} setStrokes={setStrokes} ghost={ghost ? strokesOf(ch) : null} label={`Ô tập viết chữ ${ch}`} />
      <PadTools strokes={strokes} setStrokes={setStrokes}>
        <button className="btn btn-ghost rounded-full px-4 py-2 text-sm" onClick={() => setGhost((g) => !g)} aria-pressed={ghost}>
          {ghost ? <EyeOff size={16} /> : <Eye size={16} />} {ghost ? "Ẩn chữ mờ" : "Hiện chữ mờ"}
        </button>
        <button className="btn btn-primary rounded-full px-5 py-2 text-sm" disabled={!strokes.length} onClick={check}>
          <Check size={16} /> Chấm
        </button>
      </PadTools>
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="mt-4 rounded-2xl bg-surface-2 p-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-2xl font-bold tabular-nums" style={{ color: result.score >= 80 ? "var(--ok)" : result.score >= 50 ? "var(--n3)" : "var(--err)" }}>
                {result.score} điểm
              </p>
              <p className="text-sm text-muted tabular-nums">
                {result.strokeCount.user}/{result.strokeCount.expected} nét
                {result.strokeCount.user !== result.strokeCount.expected && " · số nét chưa đúng"}
              </p>
            </div>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {result.strokes.map((s) => (
                <li
                  key={s.index}
                  title={s.note}
                  className="rounded-lg px-2 py-1 text-xs font-medium"
                  style={{ color: STATUS[s.status].color, background: `color-mix(in oklab, ${STATUS[s.status].color} 12%, transparent)` }}
                >
                  Nét {s.index + 1}: {s.status === "ok" ? "đúng" : s.note.toLowerCase()}
                </li>
              ))}
            </ul>
            {result.score < 100 && <p className="mt-3 text-sm text-muted">Mẹo: xem lại thứ tự nét ở thẻ bên cạnh, viết chậm và đúng chiều (trên xuống, trái sang phải).</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ------------------------------------------------------------ câu chuyện gợi nhớ (UC21)
function Mnemonic({ k, byChar }) {
  const parts = useMemo(() => (strokesOf(k.c)?.p || []).map((c) => ({ c, name: partName(c, byChar) })), [k.c, byChar]);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");

  const load = useCallback(
    async (first = false) => {
      setBusy(true);
      try {
        const r = await api.post("/ai/kanji/mnemonic", { kanji: k.c, han_viet: k.hv, meaning: k.vi, parts, use_ai: true });
        setData(r);
        if (first) setDraft(r.saved || ""); // “gợi ý khác” không xoá bản người học đang viết
      } catch (e) {
        toast.error(e.message);
      } finally {
        setBusy(false);
      }
    },
    [k.c, k.hv, k.vi, parts],
  );
  useEffect(() => {
    setData(null);
    setDraft("");
    load(true);
  }, [load]);

  const save = async () => {
    setBusy(true);
    try {
      await api.put(`/ai/kanji/mnemonics/${encodeURIComponent(k.c)}`, { story: draft });
      setData((d) => ({ ...d, saved: draft }));
      toast("Đã lưu câu chuyện của bạn");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    await api.delete(`/ai/kanji/mnemonics/${encodeURIComponent(k.c)}`).catch(() => {});
    setDraft("");
    setData((d) => ({ ...d, saved: null }));
  };

  if (!data) return <PageState loading={busy} />;
  return (
    <div className="space-y-4">
      {parts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Bộ phận:</span>
          {parts.map((p) => (
            <span key={p.c} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 shadow-[0_0_0_1px_var(--hairline)]">
              <span lang="ja" className="font-jp text-base">{p.c}</span>
              {p.name && <span className="text-muted">{p.name}</span>}
            </span>
          ))}
        </div>
      )}
      {data.course && (
        <div className="rounded-2xl bg-surface-2 p-4">
          <p className="text-xs font-semibold text-muted">Câu chuyện đã được biên tập viên duyệt</p>
          <p className="mt-1">{data.course}</p>
        </div>
      )}
      <div className="rounded-2xl p-4 shadow-[0_0_0_1px_var(--hairline-strong)]">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
            {data.ai_generated ? <Sparkles size={13} className="text-brand" /> : <Lightbulb size={13} />}
            {data.ai_generated ? "Gợi ý do AI viết, có thể chưa chính xác" : "Gợi ý tự động từ bộ phận của chữ"}
          </p>
          <button className="text-xs font-medium text-brand hover:underline disabled:opacity-40" disabled={busy} onClick={() => load(false)}>
            Gợi ý khác
          </button>
        </div>
        <p className="mt-2 leading-relaxed">{data.story}</p>
        {data.tip && <p className="mt-2 text-sm text-muted">{data.tip}</p>}
        <button className="mt-3 text-sm font-medium text-brand hover:underline" onClick={() => setDraft(data.story)}>
          Dùng gợi ý này làm câu chuyện của tôi
        </button>
      </div>
      <div>
        <label className="text-sm font-semibold" htmlFor="my-story">
          Câu chuyện của bạn
        </label>
        <textarea
          id="my-story"
          className="field mt-1.5 min-h-24"
          maxLength={600}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Tự viết bằng hình ảnh của riêng bạn sẽ nhớ lâu nhất."
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button className="btn btn-primary rounded-full px-5 py-2 text-sm" disabled={busy || draft.trim().length < 3 || draft === data.saved} onClick={save}>
            <Save size={16} /> Lưu
          </button>
          {data.saved && (
            <button className="btn btn-ghost rounded-full px-4 py-2 text-sm" onClick={remove}>
              <Trash2 size={16} /> Xoá bản đã lưu
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ tra chữ (UC20.2)
async function shrink(file, max = 1280) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

function Lookup({ list, byChar, onPick }) {
  const [tab, setTab] = useState("draw");
  const [strokes, setStrokes] = useState([]);
  const [photo, setPhoto] = useState({ busy: false, result: null, preview: null });
  const chars = useMemo(() => list.map((k) => k.c), [list]);
  const found = useMemo(() => (strokes.length ? recognize(strokes, chars) : []), [strokes, chars]);
  const fileRef = useRef(null);

  const readPhoto = async (file) => {
    if (!file) return;
    setPhoto({ busy: true, result: null, preview: URL.createObjectURL(file) });
    try {
      const image = await shrink(file);
      const r = await api.post("/ai/kanji/photo", { image });
      setPhoto((p) => ({ ...p, busy: false, result: r }));
    } catch (e) {
      setPhoto((p) => ({ ...p, busy: false }));
      toast.error(e.message);
    }
  };

  return (
    <div className="panel p-5">
      <Tabs value={tab} onChange={setTab} items={[["draw", "Vẽ chữ", PenLine], ["photo", "Ảnh chụp", Camera]]} id="lookup" />
      {tab === "draw" ? (
        <div className="mt-5 grid gap-6 md:grid-cols-[1fr_1fr]">
          <div>
            <DrawPad strokes={strokes} setStrokes={setStrokes} label="Vẽ chữ cần tra" />
            <PadTools strokes={strokes} setStrokes={setStrokes} />
          </div>
          <div>
            <p className="text-sm text-muted">{strokes.length ? `Chữ gần nhất với ${strokes.length} nét bạn vẽ:` : "Vẽ chữ vào ô, viết đúng thứ tự nét sẽ cho kết quả chính xác hơn."}</p>
            <ul className="mt-3 grid grid-cols-4 gap-2">
              {found.map((f, i) => (
                <motion.li key={f.ch} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.15, delay: i * 0.03 }}>
                  <button
                    onClick={() => onPick(f.ch)}
                    className="panel lift flex aspect-square w-full flex-col items-center justify-center"
                    title={byChar[f.ch]?.vi}
                  >
                    <span lang="ja" className="font-jp text-3xl">{f.ch}</span>
                    <span className="max-w-full truncate px-1 text-[0.65rem] text-muted">{byChar[f.ch]?.hv}</span>
                  </button>
                </motion.li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="mt-5">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => readPhoto(e.target.files?.[0])} />
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-primary rounded-full px-5 py-2.5" disabled={photo.busy} onClick={() => fileRef.current?.click()}>
              <Camera size={18} /> {photo.busy ? "AI đang đọc ảnh…" : "Chụp hoặc chọn ảnh"}
            </button>
            <p className="text-sm text-muted">Chụp rõ, đủ sáng, chữ nằm giữa khung. Ảnh được thu nhỏ trước khi gửi và không được lưu lại.</p>
          </div>
          {photo.preview && (
            <div className="mt-5 grid gap-5 md:grid-cols-[16rem_1fr]">
              <img src={photo.preview} alt="Ảnh vừa chọn" className="max-h-64 w-full rounded-2xl object-contain shadow-[0_0_0_1px_var(--hairline)]" />
              <div>
                {photo.result && (
                  <>
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                      <Sparkles size={13} className="text-brand" /> AI đọc được, có thể chưa chính xác
                    </p>
                    {photo.result.text && <p lang="ja" className="mt-1 font-jp text-lg">{photo.result.text}</p>}
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {photo.result.kanji.map((c) => (
                        <li key={c}>
                          <button
                            onClick={() => byChar[c] && onPick(c)}
                            disabled={!byChar[c]}
                            className="panel lift flex h-16 w-16 flex-col items-center justify-center disabled:opacity-50"
                            title={byChar[c] ? byChar[c].vi : "Chưa có trong dữ liệu N5 - N3"}
                          >
                            <span lang="ja" className="font-jp text-2xl">{c}</span>
                            <span className="text-[0.6rem] text-muted">{byChar[c]?.level || "ngoài N3"}</span>
                          </button>
                        </li>
                      ))}
                      {!photo.result.kanji.length && <li className="text-sm text-muted">Không thấy chữ Kanji nào trong ảnh.</li>}
                    </ul>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Tabs({ value, onChange, items, id }) {
  return (
    <div className="flex gap-1 rounded-full bg-surface-2 p-1" role="tablist">
      {items.map(([key, label, Icon]) => (
        <button
          key={key}
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={`relative flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${value === key ? "text-ink" : "text-muted hover:text-ink"}`}
        >
          {value === key && <motion.span layoutId={`tab-${id}`} className="absolute inset-0 rounded-full bg-surface shadow-[var(--shadow-sm)]" transition={SPRING_TAB} />}
          <span className="relative inline-flex items-center gap-1.5">
            {Icon && <Icon size={15} />} {label}
          </span>
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------------ duyệt theo bộ thủ
function Radicals({ list, byChar, part, onPart, onPick }) {
  const groups = useMemo(() => {
    const m = new Map();
    for (const k of list)
      for (const c of new Set(strokesOf(k.c)?.p || [])) {
        if (c === k.c) continue;
        if (!m.has(c)) m.set(c, []);
        m.get(c).push(k);
      }
    return [...m.entries()]
      .map(([c, items]) => ({ c, items, name: partName(c, byChar), known: !!RADICALS[c] }))
      .filter((g) => g.items.length >= 2)
      .sort((a, b) => b.items.length - a.items.length || a.c.localeCompare(b.c));
  }, [list, byChar]);
  const [showAll, setShowAll] = useState(false);
  const cur = groups.find((g) => g.c === part);
  const visible = showAll ? groups : groups.filter((g) => g.known || g.c === part);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
      <div className="panel p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">
            <span className="tabular-nums">{visible.length}</span> bộ, xếp theo số chữ chứa bộ đó
          </p>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="accent-[var(--color-brand)]" />
            Gồm cả bộ phận chưa có tên
          </label>
        </div>
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1.5">
          {visible.map((g) => (
            <li key={g.c}>
              <button
                onClick={() => onPart(g.c)}
                className={`flex w-full flex-col items-center rounded-xl px-1 py-2 transition-[background-color,color,transform] duration-100 active:scale-95 ${g.c === part ? "bg-brand text-on-brand" : "hover:bg-surface-2"}`}
              >
                <span lang="ja" className="font-jp text-2xl leading-tight">{g.c}</span>
                <span className={`w-full truncate text-center text-xs ${g.c === part ? "" : "text-muted"}`}>{g.name || "\u00a0"}</span>
                <span className={`text-[0.7rem] tabular-nums ${g.c === part ? "" : "text-muted"}`}>{g.items.length} chữ</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <aside className="panel h-fit p-5 lg:sticky lg:top-24">
        {!cur ? (
          <p className="text-muted">Chọn một bộ để xem các chữ Kanji có chứa bộ đó.</p>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <span lang="ja" className="font-jp text-6xl leading-none font-bold">{cur.c}</span>
              <div>
                <p className="text-lg font-bold">{cur.name || "Bộ phận"}</p>
                <p className="text-sm text-muted tabular-nums">Có trong {cur.items.length} chữ N5 - N3</p>
              </div>
            </div>
            <ul className="mt-4 space-y-1">
              {cur.items.map((k) => (
                <li key={k.c}>
                  <button onClick={() => onPick(k.c)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface-2">
                    <span lang="ja" className="font-jp text-2xl">{k.c}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{k.hv}</span>
                      <span className="block truncate text-xs text-muted">{k.vi}</span>
                    </span>
                    <span className="text-xs text-muted">{k.level}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  );
}

// ------------------------------------------------------------ trang
export default function KanjiStudioPage() {
  const { list, error } = useKanjiData();
  const [params, setParams] = useSearchParams();
  const [mode, setMode] = useState(params.get("tra") ? "lookup" : params.get("mode") === "bo-thu" ? "radical" : "learn");
  const part = params.get("b") || "";
  const openPart = (b) => {
    setParams({ mode: "bo-thu", b }, { replace: true });
    setMode("radical");
  };
  const [level, setLevel] = useState("N5");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("order");

  const byChar = useMemo(() => Object.fromEntries((list || []).map((k) => [k.c, k])), [list]);
  const ch = params.get("c") || "日";
  const k = byChar[ch] || (list || [])[0];
  const shown = useMemo(() => {
    const key = q.trim().toLowerCase();
    return (list || []).filter((x) => (key ? x.c === key || x.hv.toLowerCase().includes(key) || x.vi.toLowerCase().includes(key) : x.level === level));
  }, [list, level, q]);

  const pick = (c) => {
    setParams({ c }, { replace: true });
    setMode("learn");
    setTab("order");
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <BackBar to="/luyen-tap" className="mb-5">
        <Crumb>Luyện tập</Crumb>
        <Crumb last>Kanji viết tay</Crumb>
      </BackBar>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Kanji: viết tay và gợi nhớ</h1>
          <p className="mt-1 max-w-2xl text-muted">Xem thứ tự nét, tập viết có chấm từng nét, đặt câu chuyện gợi nhớ, hoặc tra chữ bằng nét vẽ và ảnh chụp.</p>
        </div>
        <div className="w-full sm:w-96" data-tour="kj-che-do">
          <Tabs value={mode} onChange={setMode} items={[["learn", "Học một chữ"], ["radical", "Bộ thủ", Shapes], ["lookup", "Tra chữ", Search]]} id="mode" />
        </div>
      </div>

      {!list ? (
        <PageState loading={!error} error={error} />
      ) : mode === "lookup" ? (
        <Lookup list={list} byChar={byChar} onPick={pick} />
      ) : mode === "radical" ? (
        <Radicals list={list} byChar={byChar} part={part} onPart={openPart} onPick={pick} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
          <aside className="panel h-fit p-3" data-tour="kj-danh-sach">
            <div className="relative">
              <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input className="field pl-9" placeholder="Tìm chữ, Hán Việt, nghĩa" value={q} onChange={(e) => setQ(e.target.value)} />
              {q && (
                <button className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-muted hover:text-ink" onClick={() => setQ("")} aria-label="Xoá tìm kiếm">
                  <X size={15} />
                </button>
              )}
            </div>
            {!q && (
              <div className="mt-3 flex gap-1">
                {LEVELS.map((l) => (
                  <button
                    key={l}
                    onClick={() => setLevel(l)}
                    className={`flex-1 rounded-lg py-1.5 text-sm font-semibold transition-colors duration-150 ${level === l ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface-2"}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            )}
            <ul className="mt-3 grid max-h-[26rem] grid-cols-6 gap-1 overflow-y-auto pr-1 lg:max-h-[34rem] lg:grid-cols-5">
              {shown.map((x) => (
                <li key={x.id}>
                  <button
                    onClick={() => pick(x.c)}
                    title={`${x.hv} · ${x.vi}`}
                    className={`flex aspect-square w-full items-center justify-center rounded-lg font-jp text-xl transition-colors duration-100 active:scale-95 ${x.c === k?.c ? "bg-brand text-on-brand" : "hover:bg-surface-2"}`}
                    lang="ja"
                  >
                    {x.c}
                  </button>
                </li>
              ))}
              {!shown.length && <li className="col-span-full py-6 text-center text-sm text-muted">Không tìm thấy chữ phù hợp.</li>}
            </ul>
          </aside>

          {k && (
            <div className="panel p-5 sm:p-6">
              <div className="flex flex-wrap items-start gap-5">
                <span lang="ja" className="font-jp text-7xl leading-none font-bold">{k.c}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-muted">
                    {k.level} · {strokesOf(k.c)?.s.length || "?"} nét
                  </p>
                  <p className="mt-0.5 text-xl font-bold tracking-wide">{k.hv}</p>
                  <p className="text-muted">{k.vi}</p>
                  <p lang="ja" className="mt-1 text-sm">
                    {k.on?.length > 0 && <span className="mr-3">音 {k.on.join("、")}</span>}
                    {k.kun?.length > 0 && <span>訓 {k.kun.join("、")}</span>}
                  </p>
                  {(strokesOf(k.c)?.p || []).filter((c) => c !== k.c).length > 0 && (
                    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
                      <span className="text-muted">Bộ:</span>
                      {[...new Set(strokesOf(k.c).p)]
                        .filter((c) => c !== k.c)
                        .map((c) => (
                          <button
                            key={c}
                            onClick={() => openPart(c)}
                            title="Xem các chữ cùng bộ"
                            className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-0.5 shadow-[0_0_0_1px_var(--hairline)] transition-[background-color,transform] hover:bg-brand-soft active:scale-95"
                          >
                            <span lang="ja" className="font-jp">{c}</span>
                            {partName(c, byChar) && <span className="text-xs text-muted">{partName(c, byChar)}</span>}
                          </button>
                        ))}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-5" data-tour="kj-the">
                <Tabs value={tab} onChange={setTab} items={[["order", "Thứ tự nét", Play], ["write", "Tập viết", PenLine], ["story", "Gợi nhớ", Lightbulb]]} id="kanji" />
              </div>
              <div className="mt-5">
                {tab === "order" && <StrokeOrder ch={k.c} />}
                {tab === "write" && <Practice ch={k.c} />}
                {tab === "story" && <Mnemonic k={k} byChar={byChar} />}
              </div>
              <p className="mt-6 text-xs text-muted">
                Dữ liệu nét chữ: KanjiVG (Ulrich Apel), giấy phép CC BY-SA 3.0.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
