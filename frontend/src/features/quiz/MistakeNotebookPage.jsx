// Sổ tay lỗi sai (UC12, BR19) - Phụ trách: Chiến - Đợt 1
// Câu làm sai tự vào sổ; đúng 2 lần liên tiếp ở 2 lượt kiểm tra khác nhau thì tự gỡ.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import QuestionReview from "./QuestionReview";

export default function MistakeNotebookPage() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/quiz/mistakes").then(setItems).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="mx-auto max-w-3xl p-6 text-err">{error}</p>;
  if (!items) return <p className="p-6 text-muted">Đang tải...</p>;

  return (
    <section className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-semibold">Sổ tay lỗi sai</h1>
      <p className="mt-1 text-sm text-muted">
        Câu bạn làm sai sẽ nằm ở đây. Làm đúng 2 lần liên tiếp ở 2 lượt kiểm tra khác nhau thì câu tự được gỡ.
      </p>
      {items.length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-surface p-5">
          Sổ tay đang trống. <Link to="/hoc" className="text-brand underline">Tiếp tục học</Link>
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {items.map((m) => (
            <div key={m.question_id}>
              <p className="mb-1 text-xs text-muted">
                {m.lesson_code && (
                  <Link to={`/hoc/bai/${m.lesson_id}/kiem-tra`} className="hover:text-brand">
                    {m.lesson_code} · làm lại bài kiểm tra
                  </Link>
                )}
                {" · "}sai {m.wrong_count} lần · đã đúng lại {m.correct_streak}/2
              </p>
              <QuestionReview notebook item={{ ...m, chosen_key: null, is_correct: false }} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
