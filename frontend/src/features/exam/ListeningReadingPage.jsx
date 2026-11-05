// Luyện Nghe - Đọc hiểu (UC11, FR-15): câu ví dụ của các bài đã mở. Chế độ luyện tập (chấm ngay) và chế độ thi (chấm khi nộp);
// chỉnh tốc độ đọc; bấm vào từ để tra nghĩa; sau khi nộp có script và bản dịch.
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, CheckCircle2, Ear, Gauge, Play, RotateCcw, Volume2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import BackBar, { Crumb } from "../../components/BackButton";
import { CountUp } from "../../components/fx";
import { api } from "../../lib/api";
import { celebrate } from "../../lib/celebrate";
import { hasJaVoice, sound, speakJa } from "../../lib/sound";
import { toast } from "../../lib/toast";

const SPEEDS = [0.6, 0.8, 1, 1.2];

function Glossary({ text, glossary }) {
  const [open, setOpen] = useState(null);
  if (!glossary?.length) return <span lang="ja" className="font-jp">{text}</span>;
  // tách câu theo các từ có trong bảng từ để bấm tra nghĩa
  const words = [...glossary].sort((a, b) => b.word.length - a.word.length);
  const parts = [];
  let rest = text;
  while (rest) {
    let hit = null;
    for (const w of words) {
      const i = rest.indexOf(w.word);
      if (i >= 0 && (!hit || i < hit.i)) hit = { i, w };
    }
    if (!hit) {
      parts.push(rest);
      break;
    }
    if (hit.i) parts.push(rest.slice(0, hit.i));
    parts.push(hit.w);
    rest = rest.slice(hit.i + hit.w.word.length);
  }
  return (
    <span lang="ja" className="font-jp">
      {parts.map((p, i) =>
        typeof p === "string" ? (
          <span key={i}>{p}</span>
        ) : (
          <span key={i} className="relative inline-block">
            <button type="button" onClick={() => setOpen(open === i ? null : i)} className="border-b-2 border-dotted border-brand hover:bg-brand-soft">
              {p.word}
            </button>
            <AnimatePresence>
              {open === i && (
                <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute bottom-full left-1/2 z-10 mb-1 w-max max-w-[14rem] -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1.5 text-left font-sans text-xs text-surface shadow-lg">
                  <b className="font-jp">{p.furigana}</b> · {p.meaning}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        ),
      )}
    </span>
  );
}

export default function ListeningReadingPage() {
  const [mode, setMode] = useState("listening");
  const [examMode, setExamMode] = useState(false);
  const [speed, setSpeed] = useState(0.8);
  const [data, setData] = useState(null);
  const [chosen, setChosen] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const voice = hasJaVoice();

  const load = async () => {
    setBusy(true);
    setResult(null);
    setChosen({});
    try {
      setData(await api.get(`/exam/listening-reading?mode=${mode}&count=10`));
    } catch (e) {
      toast.error(e.message);
      setData(null);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    setData(null);
    setResult(null);
  }, [mode]);

  const check = async (ids) => {
    const r = await api.post("/exam/listening-reading/check", { answers: ids.map((id) => ({ id, chosen_text: chosen[id] ?? null })) });
    return r;
  };
  const pick = async (item, text) => {
    if (result || (chosen[item.id] && !examMode)) return;
    setChosen((c) => ({ ...c, [item.id]: text }));
    if (!examMode) {
      const r = await check([item.id]).catch(() => null);
      const one = r?.results?.[0];
      if (one) {
        one.chosen_text = text;
        one.is_correct = one.correct_text === text;
        one.is_correct ? sound.correct() : sound.wrong();
        setData((d) => ({ ...d, feedback: { ...(d.feedback || {}), [item.id]: one } }));
      }
    }
  };
  const submitAll = async () => {
    const r = await check(data.items.map((i) => i.id));
    setResult(r);
    if (r.correct / r.total >= 0.8) celebrate(0.8);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const fb = (id) => (result ? result.results.find((r) => r.id === id) : data?.feedback?.[id]);
  const practiceDone = !examMode && data && data.items.every((i) => data.feedback?.[i.id]);
  const score = practiceDone ? data.items.filter((i) => data.feedback[i.id].is_correct).length : null;

  return (
    <section className="mx-auto max-w-4xl px-4 py-8">
      <BackBar className="mb-5">
        <Crumb last>Luyện Nghe - Đọc</Crumb>
      </BackBar>
      <h1 className="text-3xl font-extrabold tracking-tight">Luyện Nghe - Đọc hiểu</h1>
      <p className="mt-1 text-muted">Câu luyện lấy từ ví dụ của những bài bạn đã mở. Nghe hoặc đọc câu tiếng Nhật, chọn nghĩa đúng.</p>

      <div className="panel mt-6 flex flex-wrap items-center gap-4 p-4">
        <div className="flex rounded-xl bg-surface-2 p-1">
          {[["listening", "Nghe", Ear], ["reading", "Đọc", BookOpen]].map(([k, l, icon]) => {
            const Icon = icon;
            return (
              <button key={k} onClick={() => setMode(k)} className={`relative flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium ${mode === k ? "text-on-brand" : "text-muted"}`}>
                {mode === k && <motion.span layoutId="lr-mode" className="absolute inset-0 rounded-lg bg-brand" />}
                <Icon size={16} className="relative" />
                <span className="relative">{l}</span>
              </button>
            );
          })}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-brand" checked={examMode} onChange={(e) => setExamMode(e.target.checked)} disabled={!!data} />
          Chế độ thi (chấm khi nộp)
        </label>
        {mode === "listening" && (
          <div className="flex items-center gap-1 text-sm">
            <Gauge size={16} className="text-muted" />
            {SPEEDS.map((s) => (
              <button key={s} onClick={() => setSpeed(s)} className={`rounded-md px-2 py-1 tabular-nums ${speed === s ? "bg-brand-soft font-bold text-brand" : "text-muted"}`}>
                {s}x
              </button>
            ))}
          </div>
        )}
        <button className="btn btn-primary ml-auto" disabled={busy} onClick={load}>
          {data ? <><RotateCcw size={15} /> Đề mới</> : <><Play size={15} /> Bắt đầu</>}
        </button>
      </div>
      {mode === "listening" && !voice && <p className="mt-2 text-sm text-err">Trình duyệt này chưa có giọng đọc tiếng Nhật. Dùng Chrome hoặc Edge để nghe được.</p>}

      {(result || practiceDone) && (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="panel mt-4 flex items-center gap-4 p-5">
          <p className="text-4xl font-extrabold tabular-nums"><CountUp value={result ? result.correct : score} /><span className="text-lg text-muted">/{data.items.length}</span></p>
          <p className="text-muted">{(result ? result.correct : score) / data.items.length >= 0.8 ? "Rất tốt! Thử tăng tốc độ đọc hoặc đổi sang chế độ thi." : "Xem lại script và bản dịch bên dưới rồi làm đề mới."}</p>
        </motion.div>
      )}

      <ol className="mt-4 space-y-3">
        {data?.items.map((item, n) => {
          const f = fb(item.id);
          const reveal = !!f;
          return (
            <motion.li key={item.id} className="panel p-5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.04 }}>
              <div className="flex items-start gap-3">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-sm font-bold">{n + 1}</span>
                <div className="min-w-0 flex-1">
                  {mode === "listening" ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <motion.button whileTap={{ scale: 0.9 }} onClick={() => speakJa(item.audio_text, speed)} className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-on-brand shadow" aria-label="Nghe câu">
                        <Volume2 size={22} />
                      </motion.button>
                      {reveal ? <span className="text-lg"><Glossary text={f.script} glossary={item.glossary} /></span> : <span className="text-sm text-muted">Bấm để nghe, nghe lại bao nhiêu lần cũng được.</span>}
                    </div>
                  ) : (
                    <p className="text-xl"><Glossary text={item.text} glossary={item.glossary} /></p>
                  )}
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {item.options.map((o) => {
                      const mine = chosen[item.id] === o.text;
                      const right = reveal && o.text === f.correct_text;
                      return (
                        <button
                          key={o.key}
                          onClick={() => pick(item, o.text)}
                          className={`rounded-xl border-2 px-3 py-2.5 text-left text-sm transition-colors ${right ? "border-ok bg-ok/10" : reveal && mine ? "border-err bg-err/10" : mine ? "border-brand bg-brand-soft" : "border-line hover:border-brand/60"}`}
                        >
                          {o.text}
                        </button>
                      );
                    })}
                  </div>
                  {reveal && (
                    <p className="mt-2 flex items-center gap-1.5 text-sm">
                      {f.is_correct ? <CheckCircle2 size={16} className="text-ok" /> : <XCircle size={16} className="text-err" />}
                      Từ chính: <b lang="ja" className="font-jp">{f.word}</b> ({f.furigana}) · {f.meaning}
                    </p>
                  )}
                </div>
              </div>
            </motion.li>
          );
        })}
      </ol>
      {examMode && data && !result && (
        <button className="btn btn-primary mt-4 w-full justify-center py-3" onClick={submitAll}>
          Nộp bài ({Object.keys(chosen).length}/{data.items.length})
        </button>
      )}
    </section>
  );
}
