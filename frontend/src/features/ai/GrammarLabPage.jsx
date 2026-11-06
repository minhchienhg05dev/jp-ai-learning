// Ngữ pháp với AI (UC19.1 phân tích câu phức, UC19.2 so sánh mẫu ngữ pháp dễ nhầm).
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeftRight, BookOpenCheck, CheckCircle2, Lightbulb, ScanText, Sparkles, XCircle } from "lucide-react";
import { useState } from "react";
import BackBar, { Crumb } from "../../components/BackButton";
import { EASE_OUT, SPRING_TAB } from "../../components/fx";
import { api } from "../../lib/api";
import { useApi } from "../../lib/cache";
import { sound, speakJa } from "../../lib/sound";
import { toast } from "../../lib/toast";

const SAMPLES = [
  "私は毎朝七時に起きます。",
  "日本へ行ったことがありますか。",
  "雨が降っているので、今日は家で勉強します。",
  "友だちにもらった本はとてもおもしろかったです。",
];

function roleColor(role = "") {
  const r = role.toLowerCase();
  if (r.includes("chủ đề")) return "var(--n4)";
  if (r.includes("chủ ngữ")) return "var(--n5)";
  if (r.includes("tân ngữ")) return "var(--n2)";
  if (r.includes("vị ngữ") || r.includes("động từ")) return "var(--n1)";
  if (r.includes("trợ từ") || r.includes("dấu câu")) return "var(--muted)";
  return "var(--n3)";
}

function SourceLabel({ ai, course = "Theo dữ liệu khoá học" }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
      {ai ? <Sparkles size={13} className="text-brand" /> : <BookOpenCheck size={13} />}
      {ai ? "Do AI phân tích, có thể chưa chính xác" : course}
    </span>
  );
}

// ------------------------------------------------------------ UC19.1
function Analyze() {
  const [text, setText] = useState("");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (sentence) => {
    const s = (sentence ?? text).trim();
    if (!s) return;
    setText(s);
    setBusy(true);
    try {
      setRes(await api.post("/ai/grammar/analyze", { sentence: s }));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <form
        className="panel p-4"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <label htmlFor="sentence" className="text-sm font-semibold">
          Câu tiếng Nhật cần phân tích
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input id="sentence" lang="ja" className="field font-jp text-lg" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder="例：雨が降っているので、今日は家で勉強します。" />
          <button className="btn btn-primary shrink-0 rounded-full px-5" disabled={busy || !text.trim()}>
            <ScanText size={17} /> {busy ? "Đang phân tích…" : "Phân tích"}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button key={s} type="button" lang="ja" onClick={() => run(s)} className="rounded-full bg-surface-2 px-3 py-1 font-jp text-sm transition-colors duration-150 hover:bg-[var(--hairline)]">
              {s}
            </button>
          ))}
        </div>
      </form>

      <AnimatePresence mode="wait">
        {res && (
          <motion.div key={res.sentence} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: EASE_OUT }} className="mt-5 space-y-4">
            <div className="panel p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SourceLabel ai={res.ai_generated} course="Tách cụm tự động theo từ vựng và trợ từ của khoá học" />
                <button className="text-xs font-medium text-brand hover:underline" onClick={() => speakJa(res.sentence)}>
                  Nghe câu
                </button>
              </div>
              <div className="mt-4 flex flex-wrap items-end gap-x-1.5 gap-y-4" lang="ja">
                {res.chunks.map((c, i) => (
                  <motion.span
                    key={i}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03, duration: 0.2 }}
                    className="group relative flex flex-col items-center"
                    title={c.note}
                  >
                    <span className="h-4 text-[0.7rem] text-muted">{c.reading}</span>
                    <span className="font-jp text-2xl leading-tight" style={{ borderBottom: `3px solid ${roleColor(c.role)}`, paddingBottom: 2 }}>
                      {c.text}
                    </span>
                    <span className="mt-1 text-[0.68rem] font-semibold" style={{ color: roleColor(c.role) }} lang="vi">
                      {c.role}
                    </span>
                  </motion.span>
                ))}
              </div>
              {res.translation && <p className="mt-5 text-lg">{res.translation}</p>}
              {res.structure && <p className="mt-2 text-sm text-muted">{res.structure}</p>}
              {res.note && <p className="mt-4 text-sm text-muted">{res.note}</p>}
            </div>
            {res.chunks.some((c) => c.note) && (
              <div className="panel divide-y divide-[var(--hairline)]">
                {res.chunks
                  .filter((c) => c.note)
                  .map((c, i) => (
                    <div key={i} className="grid grid-cols-[6rem_1fr] gap-3 px-5 py-2.5 text-sm sm:grid-cols-[9rem_7rem_1fr]">
                      <span lang="ja" className="font-jp text-base">{c.text}</span>
                      <span className="hidden font-medium sm:block" style={{ color: roleColor(c.role) }}>{c.role}</span>
                      <span className="text-muted">{c.note}</span>
                    </div>
                  ))}
              </div>
            )}
            {res.grammar.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {res.grammar.map((g) => (
                  <div key={g.pattern} className="panel p-4">
                    <p lang="ja" className="font-jp text-lg font-bold text-brand">{g.pattern}</p>
                    <p className="font-medium">{g.meaning}</p>
                    {g.explain && <p className="mt-1 text-sm text-muted">{g.explain}</p>}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ------------------------------------------------------------ UC19.2
function Quiz({ items }) {
  const [picked, setPicked] = useState({});
  if (!items?.length) return null;
  return (
    <div className="panel p-5">
      <h3 className="font-semibold">Thử nhanh</h3>
      <ol className="mt-3 space-y-4">
        {items.map((q, i) => {
          const chosen = picked[i];
          return (
            <li key={i}>
              <p lang="ja" className="font-jp text-lg">{q.question}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {q.options.map((o) => {
                  const state = chosen == null ? "" : o === q.answer ? "ok" : o === chosen ? "bad" : "";
                  return (
                    <button
                      key={o}
                      lang="ja"
                      disabled={chosen != null}
                      onClick={() => {
                        setPicked((p) => ({ ...p, [i]: o }));
                        (o === q.answer ? sound.correct : sound.wrong)?.();
                      }}
                      className="btn rounded-full px-4 py-1.5 font-jp shadow-[0_0_0_1px_var(--hairline-strong)] disabled:opacity-100"
                      style={state ? { background: `color-mix(in oklab, var(--${state === "ok" ? "ok" : "err"}) 14%, var(--surface))`, color: `var(--${state === "ok" ? "ok" : "err"})` } : undefined}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
              {chosen != null && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 flex items-start gap-1.5 text-sm">
                  {chosen === q.answer ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" /> : <XCircle size={16} className="mt-0.5 shrink-0 text-err" />}
                  {q.explain}
                </motion.p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Compare() {
  const { data } = useApi("/ai/grammar/pairs");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (body) => {
    setBusy(true);
    try {
      const r = await api.post("/ai/grammar/compare", body);
      setRes(r);
      setA(r.a);
      setB(r.b);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="panel p-4">
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
          onSubmit={(e) => {
            e.preventDefault();
            run({ a, b });
          }}
        >
          <input lang="ja" className="field font-jp" placeholder="Mẫu A, ví dụ は" value={a} onChange={(e) => setA(e.target.value)} maxLength={30} />
          <ArrowLeftRight size={18} className="mx-auto shrink-0 text-muted sm:mx-0" />
          <input lang="ja" className="field font-jp" placeholder="Mẫu B, ví dụ が" value={b} onChange={(e) => setB(e.target.value)} maxLength={30} />
          <button className="btn btn-primary shrink-0 rounded-full px-5" disabled={busy || !a.trim() || !b.trim()}>
            {busy ? "Đang so sánh…" : "So sánh"}
          </button>
        </form>
        <p className="mt-4 text-xs font-semibold text-muted">Các cặp hay nhầm</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(data?.pairs || []).map((p) => (
            <button
              key={p.key}
              onClick={() => run({ key: p.key })}
              title={p.summary}
              className={`rounded-full px-3 py-1 font-jp text-sm transition-colors duration-150 ${res?.key === p.key ? "bg-brand-soft text-brand" : "bg-surface-2 hover:bg-[var(--hairline)]"}`}
              lang="ja"
            >
              {p.a} <span className="text-muted">/</span> {p.b}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {res && (
          <motion.div key={`${res.a}-${res.b}-${res.source}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: EASE_OUT }} className="mt-5 space-y-4">
            <div className="panel p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SourceLabel ai={res.ai_generated} course={res.key ? "Do nhóm nội dung soạn sẵn" : "Theo dữ liệu khoá học"} />
                {!res.ai_generated && (
                  <button className="text-xs font-medium text-brand hover:underline disabled:opacity-40" disabled={busy} onClick={() => run({ a: res.a, b: res.b, ask_ai: true })}>
                    Hỏi AI phân tích thêm
                  </button>
                )}
              </div>
              <p className="mt-3 text-lg">{res.summary}</p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[30rem] text-sm">
                  <thead>
                    <tr className="text-left">
                      <th className="w-1/5 py-2 pr-3 font-semibold text-muted" />
                      <th lang="ja" className="py-2 pr-3 font-jp text-xl text-n4">{res.a}</th>
                      <th lang="ja" className="py-2 font-jp text-xl text-n2">{res.b}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.rows.map((r, i) => (
                      <tr key={i} className="border-t border-[var(--hairline)] align-top">
                        <td className="py-2.5 pr-3 font-medium text-muted">{r.aspect}</td>
                        <td className="py-2.5 pr-3">{r.a}</td>
                        <td className="py-2.5">{r.b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {["a", "b"].map((side) => (
                <div key={side} className="panel p-4">
                  <p lang="ja" className={`font-jp text-lg font-bold ${side === "a" ? "text-n4" : "text-n2"}`}>{res[side]}</p>
                  <ul className="mt-2 space-y-2.5">
                    {(res.examples?.[side] || []).map((e) => (
                      <li key={e.ja}>
                        <button lang="ja" className="text-left font-jp text-base hover:text-brand" onClick={() => speakJa(e.ja)} title="Nghe câu">
                          {e.ja}
                        </button>
                        <p className="text-sm text-muted">{e.vi}</p>
                      </li>
                    ))}
                    {!res.examples?.[side]?.length && <li className="text-sm text-muted">Chưa có ví dụ.</li>}
                  </ul>
                </div>
              ))}
            </div>
            {res.tip && (
              <p className="flex items-start gap-2 rounded-2xl bg-brand-soft px-4 py-3 text-sm">
                <Lightbulb size={17} className="mt-0.5 shrink-0 text-brand" /> {res.tip}
              </p>
            )}
            <Quiz key={`${res.a}${res.b}${res.source}`} items={res.quiz} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function GrammarLabPage() {
  const [tab, setTab] = useState("analyze");
  return (
    <section className="mx-auto max-w-5xl px-4 py-8">
      <BackBar to="/luyen-tap" className="mb-5">
        <Crumb>Luyện tập</Crumb>
        <Crumb last>Ngữ pháp AI</Crumb>
      </BackBar>
      <h1 className="text-3xl font-bold">Ngữ pháp với AI</h1>
      <p className="mt-1 max-w-2xl text-muted">Dán một câu để xem từng cụm đóng vai trò gì, hoặc so sánh hai mẫu ngữ pháp hay nhầm kèm ví dụ và câu hỏi thử.</p>
      <div className="mt-6 flex w-full max-w-sm gap-1 rounded-full bg-surface-2 p-1" role="tablist">
        {[
          ["analyze", "Phân tích câu"],
          ["compare", "So sánh mẫu"],
        ].map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`relative flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${tab === key ? "text-ink" : "text-muted hover:text-ink"}`}>
            {tab === key && <motion.span layoutId="grammar-tab" className="absolute inset-0 rounded-full bg-surface shadow-[var(--shadow-sm)]" transition={SPRING_TAB} />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>
      <div className="mt-5">{tab === "analyze" ? <Analyze /> : <Compare />}</div>
    </section>
  );
}
