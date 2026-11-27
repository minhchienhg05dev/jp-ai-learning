// Nét viết chữ Kana: hoạt ảnh thứ tự nét và ô tập viết có chấm từng nét.
// Nét mẫu: KanjiVG (CC BY-SA 3.0), file public/data/kana-strokes.json. Chấm bằng features/kanji/handwriting.js,
// chạy hoàn toàn trên trình duyệt.
import { motion } from "motion/react";
import { Eye, EyeOff, Play, Trash2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { grade, loadKanaStrokes, strokesOf } from "../kanji/handwriting";

const STATUS = {
  ok: { label: "Đúng", color: "var(--ok)" },
  reversed: { label: "Ngược chiều", color: "var(--n3)" },
  order: { label: "Sai thứ tự", color: "var(--n3)" },
  shape: { label: "Lệch", color: "var(--err)" },
  extra: { label: "Thừa", color: "var(--err)" },
};

function useKanaStrokes() {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadKanaStrokes()
      .then(() => alive && setReady(true))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  return { ready, failed };
}

/** Hoạt ảnh thứ tự nét: từng nét hiện lần lượt, số thứ tự ở đầu nét. Bấm "Xem lại" để chạy lại. */
export function StrokeAnimation({ ch, size = "10rem" }) {
  const { ready } = useKanaStrokes();
  const [run, setRun] = useState(0);
  const entry = ready ? strokesOf(ch) : null;
  if (!entry) return <div style={{ width: size, height: size }} className="rounded-2xl bg-surface-2" aria-hidden="true" />;
  const starts = entry.s.map((d) => /M\s*([\d.]+)[ ,]([\d.]+)/.exec(d));
  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        key={`${ch}-${run}`}
        viewBox="0 0 109 109"
        style={{ width: size, height: size }}
        className="rounded-2xl bg-surface shadow-[0_0_0_1px_var(--hairline-strong)]"
        role="img"
        aria-label={`Thứ tự nét chữ ${ch}: ${entry.s.length} nét`}
      >
        <line x1="54.5" y1="0" x2="54.5" y2="109" stroke="var(--hairline)" strokeDasharray="2 2" />
        <line x1="0" y1="54.5" x2="109" y2="54.5" stroke="var(--hairline)" strokeDasharray="2 2" />
        {entry.s.map((d, i) => (
          <path key={`g${i}`} d={d} fill="none" stroke="var(--hairline-strong)" strokeWidth="5" strokeLinecap="round" />
        ))}
        {entry.s.map((d, i) => (
          <motion.path
            key={i}
            d={d}
            fill="none"
            stroke="var(--ink)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: 0.25 + i * 0.75, duration: 0.6, ease: "easeInOut" }}
          />
        ))}
        {starts.map(
          (m, i) =>
            m && (
              <motion.text
                key={`n${i}`}
                x={Number(m[1]) - 4}
                y={Number(m[2]) - 3}
                fontSize="9"
                fontWeight="700"
                fill="var(--brand)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 + i * 0.75 }}
              >
                {i + 1}
              </motion.text>
            ),
        )}
      </svg>
      <button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-brand" onClick={() => setRun((r) => r + 1)}>
        <Play size={14} /> Xem lại thứ tự nét
      </button>
    </div>
  );
}

// ------------------------------------------------------------ ô vẽ
function DrawPad({ strokes, setStrokes, ghost, size = 280 }) {
  const canvas = useRef(null);
  const drawing = useRef(null);

  const paint = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = size / 28;
    ctx.strokeStyle = getComputedStyle(c).color;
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
    <div className="relative mx-auto aspect-square w-full max-w-[18rem] overflow-hidden rounded-2xl bg-surface shadow-[0_0_0_1px_var(--hairline-strong)]">
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <line x1="50" y1="0" x2="50" y2="100" stroke="var(--hairline)" strokeDasharray="2 2" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="var(--hairline)" strokeDasharray="2 2" />
      </svg>
      {ghost && (
        <svg viewBox="0 0 109 109" className="pointer-events-none absolute inset-0 h-full w-full opacity-15" aria-hidden="true">
          {ghost.s.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          ))}
        </svg>
      )}
      <canvas
        ref={canvas}
        aria-label="Ô tập viết"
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

/**
 * Tập viết một chữ: vẽ theo mẫu mờ (có thể tắt), bấm Chấm để xem từng nét đúng hay sai.
 * onGraded(score) gọi mỗi lần chấm. Chữ không có nét mẫu thì chỉ hiện chữ để chép.
 */
export function WriteBoard({ ch, onGraded }) {
  const { ready, failed } = useKanaStrokes();
  const [strokes, setStrokes] = useState([]);
  const [ghost, setGhost] = useState(true);
  const [result, setResult] = useState(null);
  const entry = ready ? strokesOf(ch) : null;

  useEffect(() => {
    setStrokes([]);
    setResult(null);
    setGhost(true);
  }, [ch]);

  const check = () => {
    const r = grade(ch, strokes);
    setResult(r);
    if (r) onGraded?.(r.score);
  };

  if (failed) return <p className="text-sm text-muted">Không tải được nét mẫu, bạn chép theo chữ {ch} ở trên rồi bấm Tiếp.</p>;

  return (
    <div>
      <DrawPad strokes={strokes} setStrokes={setStrokes} ghost={ghost ? entry : null} />
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          className="btn btn-ghost rounded-full px-3.5 py-1.5 text-sm"
          disabled={!strokes.length}
          onClick={() => {
            setStrokes((s) => s.slice(0, -1));
            setResult(null);
          }}
        >
          <Undo2 size={16} /> Hoàn tác
        </button>
        <button
          type="button"
          className="btn btn-ghost rounded-full px-3.5 py-1.5 text-sm"
          disabled={!strokes.length}
          onClick={() => {
            setStrokes([]);
            setResult(null);
          }}
        >
          <Trash2 size={16} /> Xoá
        </button>
        <button type="button" className="btn btn-ghost rounded-full px-3.5 py-1.5 text-sm" onClick={() => setGhost((g) => !g)}>
          {ghost ? <EyeOff size={16} /> : <Eye size={16} />} {ghost ? "Ẩn mẫu" : "Hiện mẫu"}
        </button>
        <button type="button" className="btn btn-primary rounded-full px-4 py-1.5 text-sm" disabled={!strokes.length || !entry} onClick={check}>
          Chấm
        </button>
      </div>
      {result && (
        <div className="mt-4 rounded-xl bg-surface-2 p-3 text-sm" aria-live="polite">
          <p className="font-semibold">
            {result.score >= 60 ? "Viết đẹp đấy!" : "Thử lại nhé, xem kỹ thứ tự nét ở trên."} · {result.score} điểm
            <span className="font-normal text-muted">
              {" "}
              · {result.strokeCount.user}/{result.strokeCount.expected} nét
            </span>
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {result.strokes.map((s) => (
              <li
                key={s.index}
                className="rounded-md px-2 py-0.5 text-xs font-medium text-on-line"
                style={{ background: STATUS[s.status].color }}
                title={s.note}
              >
                Nét {s.index + 1}: {s.status === "order" ? s.note : STATUS[s.status].label}
              </li>
            ))}
          </ul>
          {result.strokeCount.user < result.strokeCount.expected && (
            <p className="mt-2 text-muted">Còn thiếu {result.strokeCount.expected - result.strokeCount.user} nét.</p>
          )}
        </div>
      )}
    </div>
  );
}
