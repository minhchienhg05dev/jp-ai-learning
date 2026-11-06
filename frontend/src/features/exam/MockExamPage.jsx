// Phòng thi thử (UC13, FR-18, FR-19): đồng hồ theo máy chủ, bảng ô câu hỏi, lưu đáp án lên máy chủ và bộ nhớ trình duyệt
// mỗi lần chọn, mất mạng thì gửi lại khi có mạng, hết giờ tự nộp. Kết quả: điểm 0 - 180, điểm từng phần, điểm sàn, xem lại.
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, CloudOff, Flag, Loader2, Send, Timer, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { CountUp } from "../../components/fx";
import { api } from "../../lib/api";
import { refresh } from "../../lib/cache";
import { celebrate } from "../../lib/celebrate";
import { sound } from "../../lib/sound";
import { toast } from "../../lib/toast";
import ReportIssueButton from "../feedback/ReportIssueButton";
import { fmtClock, useCountdown } from "../guest_test/useCountdown";
import { PageState } from "../learning/LessonShell";

const backupKey = (id) => `ekigo_exam_${id}`;

// ------------------------------------------------------------ kết quả
function ScoreDial({ score, max, pass }) {
  const r = 70;
  const c = Math.PI * r; // nửa vòng
  return (
    <svg viewBox="0 0 180 110" className="mx-auto w-64">
      <path d="M20 95 A70 70 0 0 1 160 95" fill="none" stroke="var(--color-line)" strokeWidth="14" strokeLinecap="round" />
      <motion.path
        d="M20 95 A70 70 0 0 1 160 95"
        fill="none"
        stroke={score >= pass ? "var(--ok)" : "var(--err)"}
        strokeWidth="14"
        strokeLinecap="round"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - score / max) }}
        transition={{ duration: 1.4, ease: "easeOut" }}
      />
      {/* vạch điểm đỗ */}
      {(() => {
        const a = Math.PI * (1 - pass / max);
        return <line x1={90 + Math.cos(a) * 58} y1={95 - Math.sin(a) * 58} x2={90 + Math.cos(a) * 82} y2={95 - Math.sin(a) * 82} stroke="var(--ink)" strokeWidth="2.5" />;
      })()}
    </svg>
  );
}

function Results({ view }) {
  const s = view.score;
  useEffect(() => {
    if (s.passed) {
      sound.arrive();
      celebrate(1.2);
    }
  }, [s.passed]);
  const [filter, setFilter] = useState("wrong");
  return (
    <div className="space-y-5">
      <div className="panel p-6 text-center sm:p-8">
        <ScoreDial score={s.total} max={s.max} pass={s.pass_score} />
        <p className="-mt-6 text-5xl font-extrabold tabular-nums">
          <CountUp value={s.total} duration={1.4} />
          <span className="text-xl text-muted">/{s.max}</span>
        </p>
        <motion.p
          className={`mt-2 inline-block rounded-full px-4 py-1 text-lg font-bold ${s.passed ? "bg-ok/15 text-ok" : "bg-err/15 text-err"}`}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 1.3, type: "spring" }}
        >
          {s.passed ? "合格 · Đỗ" : "不合格 · Chưa đỗ"}
        </motion.p>
        <p className="mt-2 text-sm text-muted">
          Điểm đỗ {s.pass_score}/180 và mỗi phần phải đạt điểm sàn · Thời gian làm {Math.floor(s.time_used_sec / 60)} phút {s.time_used_sec % 60} giây
        </p>
        {s.note && <p className="mt-1 text-xs text-muted">{s.note}</p>}
        <div className="mx-auto mt-6 grid max-w-xl gap-3 text-left">
          {s.parts.map((p) => (
            <div key={p.key}>
              <div className="flex justify-between text-sm">
                <span className="font-medium">{p.title}</span>
                <span className="tabular-nums">
                  <b>{p.score}</b>/{p.max} <span className="text-muted">(sàn {p.floor})</span>
                </span>
              </div>
              <div className="relative mt-1 h-3 overflow-hidden rounded-full bg-line">
                <motion.div className={`h-full rounded-full ${p.score >= p.floor ? "bg-ok" : "bg-err"}`} initial={{ width: 0 }} animate={{ width: `${(p.score / p.max) * 100}%` }} transition={{ duration: 1 }} />
                <span className="absolute top-0 h-full w-0.5 bg-ink" style={{ left: `${(p.floor / p.max) * 100}%` }} title="Điểm sàn" />
              </div>
            </div>
          ))}
          <div className="mt-2 grid grid-cols-3 gap-2">
            {s.sections.map((sec) => (
              <div key={sec.key} className="rounded-xl bg-surface-2 p-3 text-center">
                <p className="text-2xl font-bold tabular-nums">{sec.correct}<span className="text-sm text-muted">/{sec.total}</span></p>
                <p className="text-xs text-muted">{sec.title}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/thi-thu" className="btn btn-primary">Về danh sách đề</Link>
          <Link to="/so-tay-loi-sai" className="btn btn-ghost">Câu sai đã vào sổ tay</Link>
        </div>
      </div>

      <div className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Xem lại bài làm</h2>
          <div className="flex gap-1">
            {[["wrong", "Câu sai"], ["all", "Tất cả"]].map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-full border px-3 py-1 text-sm ${filter === k ? "border-brand bg-brand-soft text-brand" : "border-line"}`}>{l}</button>
            ))}
          </div>
        </div>
        {view.sections.map((sec) => {
          const qs = sec.questions.filter((q) => filter === "all" || !q.is_correct);
          if (!qs.length) return null;
          return (
            <div key={sec.key} className="mt-4">
              <p className="text-sm font-semibold text-muted">{sec.title}</p>
              <ol className="mt-2 space-y-3">
                {qs.map((q) => (
                  <li key={q.id} className="rounded-xl border border-line p-4">
                    <p className="flex gap-2">
                      {q.is_correct ? <CheckCircle2 size={18} className="shrink-0 text-ok" /> : <XCircle size={18} className="shrink-0 text-err" />}
                      <span lang="ja" className="font-jp">{q.question_text}</span>
                    </p>
                    <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                      {q.options.map((o) => (
                        <div key={o.key} className={`rounded-lg px-3 py-2 text-sm ${o.key === q.correct_key ? "bg-ok/10 ring-1 ring-ok/40" : o.key === q.chosen_key ? "bg-err/10 ring-1 ring-err/40" : "bg-surface-2"}`}>
                          <span lang="ja" className="font-jp">{o.text}</span>
                          {o.explain && <span className="block text-xs text-muted">{o.explain}</span>}
                        </div>
                      ))}
                    </div>
                    {q.explanation && <p className="mt-2 text-sm">{q.explanation}</p>}
                    <div className="mt-2"><ReportIssueButton entityType="question" entityId={q.id} /></div>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ phòng thi
export default function MockExamPage() {
  const { attemptId } = useParams();
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState({});
  const [flags, setFlags] = useState([]);
  const [current, setCurrent] = useState(0);
  const [saving, setSaving] = useState("saved"); // saved | saving | offline
  const [confirm, setConfirm] = useState(false);
  const pending = useRef({}); // đáp án chưa gửi được (mất mạng)

  const load = useCallback(() => {
    api
      .get(`/exam/attempts/${attemptId}`)
      .then((v) => {
        let local = {};
        try {
          local = JSON.parse(localStorage.getItem(backupKey(attemptId)) || "{}");
        } catch {
          /* bỏ qua */
        }
        if (!v.finished && Object.keys(local).length) {
          // FR-19: gộp đáp án chỉ lưu được trên máy (mất mạng) rồi gửi lại
          Object.entries(local).forEach(([qid, key]) => {
            if (v.answers[qid] !== key) pending.current[qid] = key;
          });
        }
        setView(v);
        setAnswers({ ...v.answers, ...pending.current });
        setFlags(v.flags);
      })
      .catch((e) => setError(e.message));
  }, [attemptId]);
  useEffect(load, [load]);

  const flush = useCallback(async () => {
    const entries = Object.entries(pending.current);
    if (!entries.length) return setSaving("saved");
    setSaving("saving");
    for (const [qid, key] of entries) {
      try {
        await api.put(`/exam/attempts/${attemptId}/answer`, { question_id: qid, chosen_key: key });
        delete pending.current[qid];
      } catch (e) {
        if (e.status === 409) {
          toast.info(e.message);
          return load();
        }
        return setSaving("offline");
      }
    }
    setSaving("saved");
  }, [attemptId, load]);

  useEffect(() => {
    if (!view || view.finished) return;
    const id = setInterval(() => Object.keys(pending.current).length && flush(), 5000);
    window.addEventListener("online", flush);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", flush);
    };
  }, [view, flush]);

  const submit = useCallback(async () => {
    setConfirm(false);
    await flush();
    try {
      const v = await api.post(`/exam/attempts/${attemptId}/submit`);
      try {
        localStorage.removeItem(backupKey(attemptId));
      } catch {
        /* bỏ qua */
      }
      refresh("/exam/");
      refresh("/progress/");
      setView(v);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast.error(e.message);
    }
  }, [attemptId, flush]);

  const left = useCountdown(view && !view.finished ? view.deadline_at : null, view?.server_now, () => {
    toast.info("Hết giờ, bài thi được nộp tự động");
    submit();
  });

  if (error || !view) return <PageState loading={!error} error={error} />;

  const crumbs = (
    <BackBar to="/thi-thu" className="mb-5">
      <Crumb>
        <Link to="/thi-thu" className="hover:text-brand">Thi thử JLPT</Link>
      </Crumb>
      <Crumb last>{view.exam.title}</Crumb>
    </BackBar>
  );
  if (view.finished)
    return (
      <section className="mx-auto max-w-4xl px-4 py-8">
        {crumbs}
        <Results view={view} />
      </section>
    );

  const all = view.sections.flatMap((s, si) => s.questions.map((q) => ({ ...q, section: si, sectionTitle: s.title })));
  const q = all[current];
  const choose = (key) => {
    const next = { ...answers, [q.id]: key };
    setAnswers(next);
    pending.current[q.id] = key;
    try {
      localStorage.setItem(backupKey(attemptId), JSON.stringify(next));
    } catch {
      /* bỏ qua */
    }
    flush();
    setTimeout(() => setCurrent((c) => Math.min(c + 1, all.length - 1)), 250);
  };
  const toggleFlag = () => {
    const on = !flags.includes(q.id);
    setFlags((f) => (on ? [...f, q.id] : f.filter((x) => x !== q.id)));
    api.put(`/exam/attempts/${attemptId}/answer`, { question_id: q.id, chosen_key: answers[q.id] ?? null, flagged: on }).catch(() => {});
  };
  const answered = Object.keys(answers).length;
  const warn = left != null && left < 5 * 60_000;

  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      {crumbs}
      {/* thanh trạng thái dính trên cùng */}
      <div className="panel sticky top-20 z-20 mb-4 flex flex-wrap items-center gap-3 px-4 py-3">
        <p className="font-semibold">{view.exam.title}</p>
        <span className="text-sm text-muted">{answered}/{all.length} câu đã làm</span>
        <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted">
          {saving === "saving" ? <><Loader2 size={13} className="animate-spin" /> Đang lưu</> : saving === "offline" ? <><CloudOff size={13} className="text-err" /> Mất mạng, đã lưu trên máy</> : <><CheckCircle2 size={13} className="text-ok" /> Đã lưu</>}
        </span>
        <span className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-lg font-bold tabular-nums ${warn ? "animate-pulse bg-err text-white" : "bg-board text-led"}`}>
          <Timer size={16} /> {fmtClock(left)}
        </span>
        <button className="btn btn-primary px-4 py-2" onClick={() => setConfirm(true)}>
          <Send size={15} /> Nộp bài
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_17rem]">
        <div>
          <AnimatePresence mode="wait">
            <motion.div key={q.id} className="panel p-6" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-brand">{q.sectionTitle} · Câu {current + 1}</span>
                <button onClick={toggleFlag} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 ${flags.includes(q.id) ? "bg-n3/15 text-n3" : "text-muted hover:text-ink"}`}>
                  <Flag size={14} /> {flags.includes(q.id) ? "Đã đánh dấu" : "Đánh dấu xem lại"}
                </button>
              </div>
              <p lang="ja" className="mt-4 font-jp text-2xl leading-relaxed">{q.question_text}</p>
              <div className="mt-6 grid gap-2">
                {q.options.map((o, i) => (
                  <button
                    key={o.key}
                    onClick={() => choose(o.key)}
                    className={`flex items-center gap-3 rounded-xl border-2 p-3.5 text-left transition-colors ${answers[q.id] === o.key ? "border-brand bg-brand-soft" : "border-line hover:border-brand/60"}`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${answers[q.id] === o.key ? "border-brand bg-brand text-on-brand" : "border-line text-muted"}`}>{i + 1}</span>
                    <span lang="ja" className="font-jp text-lg">{o.text}</span>
                  </button>
                ))}
              </div>
              <div className="mt-6 flex justify-between">
                <button className="btn btn-ghost" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}>Câu trước</button>
                <button className="btn btn-ghost" disabled={current === all.length - 1} onClick={() => setCurrent((c) => c + 1)}>Câu sau</button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <aside className="panel h-fit p-4 lg:sticky lg:top-40">
          {view.sections.map((s, si) => (
            <div key={s.key} className="mb-4 last:mb-0">
              <p className="mb-2 text-sm font-semibold">{s.title}</p>
              <div className="grid grid-cols-6 gap-1.5">
                {all.map((x, i) =>
                  x.section !== si ? null : (
                    <button
                      key={x.id}
                      onClick={() => setCurrent(i)}
                      className={`relative h-8 rounded-md text-xs font-semibold tabular-nums transition-transform hover:scale-110 ${
                        i === current ? "ring-2 ring-brand" : ""
                      } ${answers[x.id] ? "bg-brand text-on-brand" : "bg-surface-2 text-muted"}`}
                    >
                      {i + 1}
                      {flags.includes(x.id) && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-n3" />}
                    </button>
                  ),
                )}
              </div>
            </div>
          ))}
          <p className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-brand" /> Đã làm</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-n3" /> Đánh dấu</span>
          </p>
        </aside>
      </div>

      <AnimatePresence>
        {confirm && (
          <motion.div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setConfirm(false)}>
            <motion.div className="panel w-full max-w-sm p-6 text-center" initial={{ scale: 0.95 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
              <p className="text-lg font-bold">Nộp bài?</p>
              <p className="mt-1 text-sm text-muted">
                Bạn đã làm {answered}/{all.length} câu{all.length - answered > 0 ? `, còn ${all.length - answered} câu bỏ trống` : ""}
                {flags.length ? `, ${flags.length} câu đánh dấu xem lại` : ""}. Nộp rồi không sửa được.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <button className="btn btn-ghost" onClick={() => setConfirm(false)}>Làm tiếp</button>
                <button className="btn btn-primary" onClick={submit}>Nộp bài</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
