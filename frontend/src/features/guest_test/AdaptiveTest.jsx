// Bài test thích ứng dùng chung: khách (UC02, 20 câu, 15 phút) và test đầu vào của học viên (UC16, 20 - 30 câu, 30 phút).
// Mỗi lần một câu; trả lời xong máy chủ chọn câu tiếp theo khó hay dễ hơn. Kết quả: ga đã vững, lý do, kỹ năng, xem lại.
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, ChevronDown, Gauge, Loader2, Timer, TrainFront, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CountUp, Reveal } from "../../components/fx";
import { LINES, lineColor } from "../../components/transit";
import { api } from "../../lib/api";
import { invalidate, refresh, useApi } from "../../lib/cache";
import { celebrate } from "../../lib/celebrate";
import { deviceId } from "../../lib/device";
import { toast } from "../../lib/toast";
import { fmtClock, useCountdown } from "./useCountdown";

const KEY = (kind) => `ekigo_test_${kind}`;
const SKILL_COLOR = { vocabulary: "var(--n5)", kanji: "var(--n4)", grammar: "var(--n2)", reading: "var(--n3)", listening: "var(--n1)" };

function useApiBase(kind) {
  const guest = kind === "guest";
  const dev = guest ? deviceId() : null;
  return {
    start: () => api.post(guest ? "/guest-test/start" : "/placement/start", guest ? { device_id: dev } : {}),
    get: (id) => api.get(guest ? `/guest-test/${id}?device_id=${dev}` : `/placement/${id}`),
    answer: (id, question_id, chosen_key) =>
      api.post(guest ? `/guest-test/${id}/answer` : `/placement/${id}/answer`, { question_id, chosen_key, ...(guest ? { device_id: dev } : {}) }),
    apply: (id) => api.post(`/placement/${id}/apply`),
  };
}

// Đoàn tàu chạy tới ga đã vững trên tuyến N5
function TrainResult({ mastered, total }) {
  const pct = total ? mastered / total : 0;
  return (
    <div className="relative mt-8 px-2 pb-6 pt-8">
      <div className="absolute left-2 right-2 top-[2.75rem] h-2 rounded-full bg-line" />
      <motion.div
        className="absolute left-2 top-[2.75rem] h-2 rounded-full"
        style={{ background: lineColor("N5") }}
        initial={{ width: 0 }}
        animate={{ width: `calc(${pct * 100}% - ${pct}rem)` }}
        transition={{ duration: 1.6, ease: [0.2, 0.7, 0.2, 1], delay: 0.3 }}
      />
      <motion.div
        className="absolute top-3 -translate-x-1/2"
        initial={{ left: "0.5rem" }}
        animate={{ left: `calc(${pct * 100}% + ${0.5 - pct}rem)` }}
        transition={{ duration: 1.6, ease: [0.2, 0.7, 0.2, 1], delay: 0.3 }}
      >
        <span className="flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-surface shadow">
          <TrainFront size={13} /> Ga {mastered}
        </span>
      </motion.div>
      <div className="relative flex justify-between">
        {Array.from({ length: total }, (_, i) => (
          <motion.span
            key={i}
            className="mt-[1.6rem] h-3.5 w-3.5 rounded-full border-[3px]"
            style={{ borderColor: lineColor("N5"), background: i < mastered ? lineColor("N5") : "var(--surface)" }}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.3 + (i / total) * 1.6 }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted">
        <span>Ga 1</span>
        <span>Ga {total}</span>
      </div>
    </div>
  );
}

function Result({ kind, data, onApply, onRetry, applying, nextLine }) {
  const r = data.result;
  // Vững hết N5 và đã có tuyến N4: cho áp dụng rồi lên tàu luôn (áp dụng xong là đủ điều kiện 80%)
  const goNext = kind !== "guest" && nextLine && r.mastered_lessons >= r.total_lessons;
  const nextName = nextLine ? LINES[nextLine.level]?.name || nextLine.title : "";
  useEffect(() => {
    if (r.mastered_lessons > 0) celebrate(0.8);
  }, [r.mastered_lessons]);
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-4">
      <Reveal className="panel p-6 sm:p-8">
        <p className="text-sm font-semibold text-brand">Kết quả ước lượng</p>
        <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-1">
          <h2 className="text-4xl font-extrabold tracking-tight">{r.band}</h2>
          <p className="pb-1 text-muted">
            Đúng <b className="text-ink"><CountUp value={r.correct} /></b>/{r.total} câu · vững <b className="text-ink">{r.mastered_lessons}</b>/{r.total_lessons} ga tuyến N5
          </p>
        </div>
        <p className="mt-2">{r.band_text}</p>
        <TrainResult mastered={r.mastered_lessons} total={r.total_lessons} />
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="font-semibold">Vì sao có đề xuất này</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {r.reasons.map((x) => (
                <li key={x} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" /> {x}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold">Theo kỹ năng</p>
            <div className="mt-2 space-y-2">
              {r.skills.map((s) => (
                <div key={s.skill}>
                  <div className="flex justify-between text-sm">
                    <span>{s.name}</span>
                    <span className="tabular-nums text-muted">
                      {s.correct}/{s.total}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                    <motion.div className="h-full rounded-full" style={{ background: SKILL_COLOR[s.skill] }} initial={{ width: 0 }} animate={{ width: `${s.ratio * 100}%` }} transition={{ duration: 0.9, delay: 0.5 }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {kind === "guest" ? (
            <>
              <Link to="/dang-ky" className="btn btn-primary">
                Tạo tài khoản và bắt đầu từ {r.start_lesson ? `ga ${r.start_lesson.idx}` : "ga 1"}
              </Link>
              <button className="btn btn-ghost" onClick={onRetry}>
                Làm lại
              </button>
            </>
          ) : r.applied ? (
            <>
              {goNext && (
                <button className="btn btn-primary" disabled={applying} onClick={() => onApply(nextLine)}>
                  Lên tàu {nextName}
                </button>
              )}
              <Link to="/hoc" className={`btn ${goNext ? "btn-ghost" : "btn-primary"}`}>
                Đã áp dụng, mở lộ trình
              </Link>
            </>
          ) : r.mastered_lessons > 0 ? (
            <>
              {goNext && (
                <button className="btn btn-primary" disabled={applying} onClick={() => onApply(nextLine)}>
                  Áp dụng và lên tàu {nextName}
                </button>
              )}
              <button className={`btn ${goNext ? "btn-ghost" : "btn-primary"}`} disabled={applying} onClick={() => onApply()}>
                Đồng ý: mở khoá tới {r.start_lesson?.title || "ga đề xuất"}
              </button>
              <Link to="/hoc" className="btn btn-ghost">
                Giữ lộ trình, học từ đầu
              </Link>
            </>
          ) : (
            <Link to="/hoc" className="btn btn-primary">
              Bắt đầu từ ga 1
            </Link>
          )}
        </div>
        {kind !== "guest" && !r.applied && r.mastered_lessons > 0 && (
          <p className="mt-2 text-xs text-muted">Mở khoá chỉ đánh dấu các ga trước là đã qua (không có điểm); bạn vẫn vào học lại được bất cứ lúc nào.</p>
        )}
      </Reveal>
      <div className="panel overflow-hidden">
        <button className="flex w-full items-center justify-between p-5 font-semibold" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          Xem lại {r.review.length} câu
          <ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        <AnimatePresence>
          {open && (
            <motion.ol initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="divide-y divide-line overflow-hidden border-t border-line">
              {r.review.map((q, i) => (
                <li key={q.id} className="p-4 text-sm">
                  <p className="flex gap-2">
                    {q.is_correct ? <CheckCircle2 size={18} className="shrink-0 text-ok" /> : <XCircle size={18} className="shrink-0 text-err" />}
                    <span>
                      <b>{i + 1}.</b> <span lang="ja" className="font-jp">{q.question_text}</span>
                    </span>
                  </p>
                  <p className="ml-7 mt-1 text-muted">
                    Đáp án: <span lang="ja" className="font-jp text-ink">{q.options.find((o) => o.key === q.correct_key)?.text}</span>
                    {!q.is_correct && q.chosen_key && (
                      <>
                        {" "}· bạn chọn <span lang="ja" className="font-jp">{q.options.find((o) => o.key === q.chosen_key)?.text}</span>
                      </>
                    )}
                  </p>
                  {q.explanation && <p className="ml-7 mt-1">{q.explanation}</p>}
                </li>
              ))}
            </motion.ol>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function AdaptiveTest({ kind }) {
  const apiBase = useApiBase(kind);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState(null);
  // Đang chờ câu tiếp theo quá 0,3 s thì mới hiện thanh chờ (mạng nhanh thì không bị nháy)
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (chosen === null) {
      setSlow(false);
      return undefined;
    }
    const t = setTimeout(() => setSlow(true), 300);
    return () => clearTimeout(t);
  }, [chosen]);
  const guest = kind === "guest";
  const navigate = useNavigate();
  // Tuyến ngay trên N5 (N4) đã có bài: dùng cho nút "Áp dụng và lên tàu" ở kết quả test đầu vào
  const { data: lines } = useApi(guest ? null : "/learning/roadmaps");
  const nextLine = lines?.find((l) => l.level === "N4" && l.lesson_count > 0);

  // làm dở (cùng thiết bị) thì mở lại
  useEffect(() => {
    let id = null;
    try {
      id = localStorage.getItem(KEY(kind));
    } catch {
      /* bỏ qua */
    }
    if (!id) return;
    apiBase.get(id).then((d) => !d.finished && setData(d)).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = async () => {
    setBusy(true);
    setError("");
    try {
      const d = await apiBase.start();
      try {
        localStorage.setItem(KEY(kind), d.attempt_id);
      } catch {
        /* bỏ qua */
      }
      setData(d);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const expire = useCallback(() => {
    if (data && !data.finished) apiBase.get(data.attempt_id).then(setData).catch(() => {});
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = useCountdown(data && !data.finished ? data.deadline_at : null, data?.server_now, expire);

  const answer = async (key) => {
    if (busy || !data?.question) return;
    setChosen(key);
    setBusy(true);
    try {
      const d = await apiBase.answer(data.attempt_id, data.question.id, key);
      await new Promise((r) => setTimeout(r, 220));
      setData(d);
      if (d.finished && !guest) refresh("/progress/");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setChosen(null);
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!data?.question) return;
    const onKey = (e) => {
      const i = ["1", "2", "3", "4"].indexOf(e.key);
      if (i >= 0 && data.question.options[i]) answer(data.question.options[i].key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!data)
    return (
      <Reveal className="panel relative overflow-hidden p-6 sm:p-10">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <Gauge size={28} />
        </span>
        <h2 className="mt-4 text-2xl font-extrabold">{guest ? "20 câu · 15 phút · không cần tài khoản" : "20 - 30 câu · tối đa 30 phút"}</h2>
        <p className="mt-2 max-w-prose text-muted">
          Câu hỏi khó dần hoặc dễ dần theo câu trả lời của bạn. Kết thúc, bạn biết mình đã vững tới ga nào của tuyến N5 và nên bắt đầu từ đâu.
          {guest ? " Mỗi thiết bị làm tối đa 3 lượt trong 24 giờ." : " Phiên được giữ 24 giờ, thoát ra vẫn làm tiếp được."}
        </p>
        <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
          {["Không cần ôn trước", "Chọn đáp án bằng phím 1 - 4", "Xem lại từng câu khi xong"].map((t) => (
            <li key={t} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2">
              <CheckCircle2 size={16} className="text-ok" /> {t}
            </li>
          ))}
        </ul>
        {error && <p className="mt-4 rounded-lg bg-err/10 px-3 py-2 text-sm text-err">{error}</p>}
        <button className="btn btn-primary mt-6 px-6 py-3" disabled={busy} onClick={begin}>
          {busy ? "Đang tạo đề..." : "Bắt đầu"}
        </button>
      </Reveal>
    );

  if (data.finished)
    return (
      <Result
        kind={kind}
        data={data}
        applying={busy}
        nextLine={nextLine}
        onRetry={() => {
          setData(null);
          setError("");
        }}
        onApply={async (line) => {
          setBusy(true);
          try {
            const r = data.result.applied ? data.result : await api.post(`/placement/${data.attempt_id}/apply`);
            setData({ ...data, result: r });
            if (line) {
              // áp dụng xong là đã qua hết ga N5 nên đủ điều kiện lên tuyến sau
              await api.post(`/learning/roadmaps/${line.code}/start`);
              invalidate("/progress");
              refresh("/learning/");
              toast(`Đã mở khoá các ga đã vững và chuyển sang ${LINES[line.level]?.name || line.title}`);
              navigate("/hoc");
              return;
            }
            refresh("/learning/");
            toast("Đã mở khoá các ga bạn đã vững");
          } catch (e) {
            toast.error(e.message);
          } finally {
            setBusy(false);
          }
        }}
      />
    );

  const q = data.question;
  const warn = left != null && left < 60_000;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
          <motion.div className="h-full rounded-full bg-brand" animate={{ width: `${(data.answered / data.max_questions) * 100}%` }} />
        </div>
        <span className="text-sm tabular-nums text-muted">
          Câu {data.answered + 1}
          {data.min_questions === data.max_questions ? `/${data.max_questions}` : ` (${data.min_questions} - ${data.max_questions})`}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-sm tabular-nums ${warn ? "animate-pulse bg-err/15 text-err" : "bg-surface-2"}`}>
          <Timer size={14} /> {fmtClock(left)}
        </span>
      </div>
      <AnimatePresence mode="wait">
        {q && (
          <motion.div key={q.id} className="panel p-6" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
            <p lang="ja" className="font-jp text-2xl leading-relaxed">{q.question_text}</p>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {q.options.map((o, i) => (
                <motion.button
                  key={o.key}
                  whileTap={{ scale: 0.98 }}
                  disabled={busy}
                  onClick={() => answer(o.key)}
                  className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-[colors,opacity] ${
                    chosen === o.key ? "border-brand bg-brand-soft" : chosen ? "border-line opacity-50" : "border-line hover:border-brand"
                  }`}
                >
                  <kbd className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-xs font-bold text-muted">{i + 1}</kbd>
                  <span lang="ja" className="font-jp text-lg">{o.text}</span>
                  {chosen === o.key && slow && <Loader2 size={18} className="ml-auto shrink-0 animate-spin text-brand" aria-hidden />}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Thanh chờ câu tiếp theo: luôn giữ chỗ để trang không bị giật khi hiện/ẩn; chỉ dùng dịch chuyển + độ mờ nên nhẹ */}
      <div className={`mt-4 transition-opacity duration-200 ${slow ? "opacity-100" : "opacity-0"}`} role="status" aria-live="polite">
        <div className="mx-auto h-1 w-40 overflow-hidden rounded-full bg-line">
          {slow && (
            <motion.div
              className="h-full w-1/3 rounded-full bg-brand"
              initial={{ x: "-100%" }}
              animate={{ x: "300%" }}
              transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          {slow ? (data.answered + 1 >= data.max_questions ? "Đang chấm bài…" : "Đang chọn câu phù hợp với trình độ của bạn…") : "\u00a0"}
        </p>
      </div>
      <p className="mt-3 text-center text-xs text-muted">Không chắc thì cứ chọn đáp án bạn nghĩ đúng nhất; bài test không trừ điểm.</p>
    </div>
  );
}
