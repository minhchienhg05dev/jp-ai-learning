// Luyện thêm từ điểm yếu (UC22.2): bộ bài tập sinh từ thẻ hay quên và câu sai chưa gỡ.
// Làm từng câu, biết đúng sai ngay kèm giải thích; câu sai được đưa lại vào lịch ôn hôm nay.
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, CheckCircle2, RotateCcw, Sparkles, Target, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { CountUp, EASE_OUT } from "../../components/fx";
import { api } from "../../lib/api";
import { invalidate } from "../../lib/cache";
import { celebrate } from "../../lib/celebrate";
import { sound } from "../../lib/sound";
import { PageState } from "../learning/LessonShell";

const TYPE = {
  vocab_meaning: "Nghĩa của từ",
  vocab_word: "Chọn từ",
  vocab_reading: "Cách đọc",
  kanji_meaning: "Kanji",
  grammar_cloze: "Điền mẫu ngữ pháp",
  ai_cloze: "Câu mới",
};

export default function PracticeSetPage() {
  const [set, setSet] = useState(null);
  const [error, setError] = useState(null);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [summary, setSummary] = useState(null);

  const start = useCallback(async () => {
    setSet(null);
    setError(null);
    setI(0);
    setPicked(null);
    setAnswers([]);
    setSummary(null);
    try {
      setSet(await api.post("/srs/practice-set", { size: 10 }));
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    start();
  }, [start]);

  const item = set?.items[i];
  const choose = (o) => {
    if (picked != null) return;
    setPicked(o);
    const ok = o === item.answer;
    (ok ? sound.correct : sound.wrong)?.();
    setAnswers((a) => [...a, { item_type: item.item_type, item_id: item.item_id, correct: ok, item }]);
  };
  const next = async () => {
    if (i + 1 < set.items.length) {
      setI(i + 1);
      setPicked(null);
      return;
    }
    try {
      const r = await api.post("/srs/practice-set/result", { results: answers.map(({ item_type, item_id, correct }) => ({ item_type, item_id, correct })) });
      invalidate("/srs/due");
      invalidate("/srs/today");
      setSummary(r);
      if (r.correct === r.total) celebrate(1);
    } catch (e) {
      setError(e.message);
    }
  };

  // phím tắt: 1-4 chọn, Enter sang câu
  useEffect(() => {
    const onKey = (e) => {
      if (!item || summary) return;
      if (picked == null && /^[1-4]$/.test(e.key) && item.options[+e.key - 1]) choose(item.options[+e.key - 1]);
      else if (picked != null && e.key === "Enter") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section className="mx-auto max-w-2xl px-4 py-8">
      <BackBar to="/on-tap" className="mb-5">
        <Crumb>Ôn tập</Crumb>
        <Crumb last>Luyện thêm từ điểm yếu</Crumb>
      </BackBar>
      {!set ? (
        <PageState loading={!error} error={error} />
      ) : summary ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }} className="panel p-6 text-center">
          <Target size={28} className="mx-auto text-brand" />
          <p className="mt-3 text-5xl font-bold tabular-nums">
            <CountUp value={summary.correct} />
            <span className="text-2xl text-muted">/{summary.total}</span>
          </p>
          <p className="mt-2 text-muted">
            {summary.requeued ? `${summary.requeued} mục làm sai đã được đưa vào lịch ôn hôm nay.` : "Không sai câu nào. Rất tốt!"}
          </p>
          {answers.some((a) => !a.correct) && (
            <ul className="mx-auto mt-5 max-w-md space-y-2 text-left text-sm">
              {answers
                .filter((a) => !a.correct)
                .map((a) => (
                  <li key={a.item.id} className="rounded-xl bg-surface-2 px-3 py-2">
                    <span lang="ja" className="font-jp">{a.item.prompt}</span>
                    <span className="block text-muted">{a.item.explain}</span>
                  </li>
                ))}
            </ul>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button className="btn btn-primary rounded-full px-5" onClick={start}>
              <RotateCcw size={16} /> Bộ mới
            </button>
            <Link to="/on-tap" className="btn btn-ghost rounded-full px-5">
              Về Ôn tập hôm nay
            </Link>
          </div>
        </motion.div>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
              <motion.div className="h-full rounded-full bg-brand" animate={{ width: `${((i + (picked != null ? 1 : 0)) / set.items.length) * 100}%` }} transition={{ duration: 0.3, ease: EASE_OUT }} />
            </div>
            <span className="text-sm text-muted tabular-nums">
              {i + 1}/{set.items.length}
            </span>
          </div>
          {i === 0 && picked == null && (
            <p className="mb-4 text-sm text-muted">
              {set.sources.weak_cards || set.sources.mistakes
                ? `Bộ này sinh từ ${set.sources.weak_cards} thẻ hay quên và ${set.sources.mistakes} câu sai chưa gỡ của bạn.`
                : "Bạn chưa có điểm yếu nào được ghi nhận, nên bộ này lấy từ các bài bạn đã học."}
              {set.ai_used && " Có vài câu mới do AI viết."}
            </p>
          )}
          <AnimatePresence mode="wait">
            <motion.div key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12, ease: EASE_OUT }} className="panel p-5 sm:p-6">
              <p className="flex items-center gap-2 text-xs font-semibold text-muted">
                {TYPE[item.type] || "Câu hỏi"}
                {item.weak && <span className="rounded bg-surface-2 px-1.5 py-0.5">điểm yếu</span>}
                {item.ai_generated && (
                  <span className="inline-flex items-center gap-1 text-brand">
                    <Sparkles size={12} /> AI viết
                  </span>
                )}
              </p>
              <p lang="ja" className="mt-2 font-jp text-2xl leading-snug">{item.prompt}</p>
              {item.prompt_vi && picked != null && <p className="mt-1 text-sm text-muted">{item.prompt_vi}</p>}
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {item.options.map((o, k) => {
                  const state = picked == null ? "" : o === item.answer ? "ok" : o === picked ? "bad" : "dim";
                  return (
                    <button
                      key={o}
                      onClick={() => choose(o)}
                      disabled={picked != null}
                      className="flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-[transform,background-color] duration-150 active:scale-[0.98] disabled:active:scale-100"
                      style={{
                        boxShadow: `0 0 0 ${state === "ok" || state === "bad" ? 2 : 1}px ${state === "ok" ? "var(--ok)" : state === "bad" ? "var(--err)" : "var(--hairline-strong)"}`,
                        opacity: state === "dim" ? 0.55 : 1,
                        background: state === "ok" ? "color-mix(in oklab, var(--ok) 10%, var(--surface))" : state === "bad" ? "color-mix(in oklab, var(--err) 10%, var(--surface))" : "var(--surface)",
                      }}
                    >
                      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-surface-2 text-xs font-semibold text-muted">{k + 1}</span>
                      <span lang="ja" className="font-jp">{o}</span>
                    </button>
                  );
                })}
              </div>
              {picked != null && (
                <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }} className="mt-5 flex flex-wrap items-start justify-between gap-3">
                  <p className="flex min-w-0 flex-1 items-start gap-2 text-sm">
                    {picked === item.answer ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-ok" /> : <XCircle size={18} className="mt-0.5 shrink-0 text-err" />}
                    {item.explain}
                  </p>
                  <button autoFocus className="btn btn-primary rounded-full px-5" onClick={next}>
                    {i + 1 < set.items.length ? "Câu tiếp" : "Xem kết quả"} <ArrowRight size={16} />
                  </button>
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </section>
  );
}
