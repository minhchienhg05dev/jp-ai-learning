// Bài kiểm tra cuối bài (UC12) - Phụ trách: Chiến - Đợt 1
// Bắt đầu -> chọn đáp án -> nộp -> server chấm, hiện kết quả từng câu; đạt ngưỡng thì bài sau mở khoá.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { Stamp } from "../../components/transit";
import { api } from "../../lib/api";
import { refresh } from "../../lib/cache";
import { celebrate } from "../../lib/celebrate";
import { sound } from "../../lib/sound";
import QuestionReview from "./QuestionReview";

export default function QuizPage() {
  const { lessonId } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function start() {
    setError("");
    setResult(null);
    setAnswers({});
    try {
      setQuiz(await api.post(`/quiz/lessons/${lessonId}/start`));
    } catch (e) {
      setError(e.message);
    }
  }

  // Đạt: nhạc báo tàu đến; vừa mở ga mới thì thêm pháo giấy
  useEffect(() => {
    if (!result?.passed) return;
    sound.arrive();
    if (result.newly_completed) setTimeout(() => celebrate(1.4), 300);
  }, [result]);

  useEffect(() => {
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  async function submit() {
    const unanswered = quiz.questions.length - Object.keys(answers).length;
    if (unanswered > 0 && !window.confirm(`Còn ${unanswered} câu chưa trả lời. Vẫn nộp bài?`)) return;
    setBusy(true);
    try {
      const body = {
        answers: quiz.questions.map((q) => ({ question_id: q.id, chosen_key: answers[q.id] ?? null })),
      };
      setResult(await api.post(`/quiz/attempts/${quiz.attempt_id}/submit`, body));
      // tiến độ, khoá bài, sổ tay lỗi sai đã đổi: các trang đó tải lại khi mở
      refresh("/learning/");
      refresh("/quiz/mistakes");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (error)
    return (
      <section className="mx-auto max-w-3xl p-6">
        <BackBar to={`/hoc/bai/${lessonId}`} />
        <p className="mt-4 rounded-lg border border-err/30 bg-surface p-4 text-err">{error}</p>
      </section>
    );
  if (!quiz) return <p className="p-6 text-muted">Đang tải câu hỏi...</p>;

  // ---------- Kết quả ----------
  if (result) {
    const percent = Math.round(result.correct_ratio * 100);
    return (
      <section className="mx-auto max-w-3xl p-6">
        <BackBar to={`/hoc/bai/${lessonId}`}>
          <Crumb>
            <Link to="/hoc" className="hover:text-brand">
              Lộ trình của tôi
            </Link>
          </Crumb>
          <Crumb>
            <Link to={`/hoc/bai/${lessonId}`} className="hover:text-brand">
              {quiz.lesson_title}
            </Link>
          </Crumb>
          <Crumb last>Kiểm tra cuối bài</Crumb>
        </BackBar>
        <div
          className={`mt-4 rounded-2xl border p-5 ${result.passed ? "border-ok/40 bg-ok/5" : "border-err/40 bg-err/5"}`}
        >
          <div className="flex items-center justify-between gap-4">
            <p className="text-3xl font-bold">
              {result.correct}/{result.total} câu đúng ({percent}%)
            </p>
            {result.passed && <Stamp animate size="lg" caption={`${percent}%`} />}
          </div>
          <p className="mt-1">
            {result.passed
              ? result.newly_completed
                ? "Đạt. Ga tiếp theo đã mở."
                : "Đạt! Bạn đã hoàn thành bài này từ trước."
              : `Chưa đạt: cần đúng từ ${Math.round(result.pass_ratio * 100)}%. Xem lại các câu sai rồi làm lại nhé.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={start} className="rounded-lg border border-line bg-surface px-4 py-2 hover:border-brand">
              Làm lại
            </button>
            <Link to="/hoc" className="rounded-lg bg-brand px-4 py-2 font-medium text-on-brand">
              Về lộ trình
            </Link>
            {!result.passed && (
              <Link to="/so-tay-loi-sai" className="rounded-lg border border-line bg-surface px-4 py-2 hover:border-brand">
                Sổ tay lỗi sai
              </Link>
            )}
          </div>
        </div>
        <div className="mt-6 space-y-4">
          {result.details.map((d, i) => (
            <QuestionReview key={d.question_id} index={i} item={d} />
          ))}
        </div>
      </section>
    );
  }

  // ---------- Làm bài ----------
  const answered = Object.keys(answers).length;
  return (
    <section className="mx-auto max-w-3xl p-6">
      <BackBar to={`/hoc/bai/${lessonId}`}>
        <Crumb>
          <Link to="/hoc" className="hover:text-brand">
            Lộ trình của tôi
          </Link>
        </Crumb>
        <Crumb>
          <Link to={`/hoc/bai/${lessonId}`} className="hover:text-brand">
            {quiz.lesson_title}
          </Link>
        </Crumb>
        <Crumb last>Kiểm tra cuối bài</Crumb>
      </BackBar>
      <h1 className="mt-4 text-2xl font-semibold">Kiểm tra cuối bài</h1>
      <p className="text-sm text-muted">
        {quiz.questions.length} câu · cần đúng từ {Math.round(quiz.pass_ratio * 100)}% để mở bài sau
      </p>

      <div className="mt-6 space-y-4">
        {quiz.questions.map((q, i) => (
          <fieldset key={q.id} className="rounded-xl border border-line bg-surface p-4">
            <legend className="sr-only">Câu {i + 1}</legend>
            {q.passage && <p className="mb-2 whitespace-pre-line rounded-lg bg-line/40 p-3 font-jp text-sm">{q.passage}</p>}
            <p className="font-jp font-medium">
              <span className="mr-1 text-muted">Câu {i + 1}.</span>
              {q.question_text}
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {q.options.map((o) => {
                const checked = answers[q.id] === o.key;
                return (
                  <label
                    key={o.key}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 ${
                      checked ? "border-brand bg-brand-soft" : "border-line hover:border-brand"
                    }`}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      value={o.key}
                      checked={checked}
                      onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.key }))}
                      className="accent-brand"
                    />
                    <span className="font-jp">
                      <span className="font-medium">{o.key}.</span> {o.text}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="sticky bottom-0 mt-6 flex items-center justify-between border-t border-line bg-surface/95 py-3">
        <span className="text-sm text-muted">
          Đã trả lời {answered}/{quiz.questions.length}
        </span>
        <button
          onClick={submit}
          disabled={busy}
          className="rounded-lg bg-brand px-5 py-2 font-medium text-on-brand disabled:opacity-60"
        >
          {busy ? "Đang chấm..." : "Nộp bài"}
        </button>
      </div>
    </section>
  );
}
