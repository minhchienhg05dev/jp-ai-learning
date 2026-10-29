// Bài học (UC07) - Phụ trách: Chiến - Đợt 1
// Trang tổng của một bài: 4 phần Từ vựng, Kanji, Ngữ pháp, Kiểm tra cuối bài.
import { Link, useParams } from "react-router-dom";
import ReportIssueButton from "../feedback/ReportIssueButton";
import LessonShell, { PageState } from "./LessonShell";
import { useLesson } from "./useLesson";

function PartCard({ to, title, detail, done }) {
  return (
    <Link to={to} className="block rounded-xl border border-line bg-white p-4 hover:border-brand">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">{title}</h3>
        {done && <span className="text-sm font-medium text-ok">✓ Xong</span>}
      </div>
      <p className="mt-1 text-sm text-muted">{detail}</p>
    </Link>
  );
}

export default function LessonPage() {
  const { lessonId } = useParams();
  const { lesson, error, loading } = useLesson(lessonId);
  if (loading || error) return <PageState loading={loading} error={error} />;

  const p = lesson.progress;
  const base = `/hoc/bai/${lesson.id}`;
  return (
    <LessonShell lesson={lesson}>
      {lesson.description && <p className="mt-1 text-muted">{lesson.description}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <PartCard to={`${base}/tu-vung`} title="Từ vựng" detail={`${lesson.vocabulary.length} từ · flashcard có phát âm`} done={p.vocab_done} />
        <PartCard to={`${base}/kanji`} title="Kanji" detail={`${lesson.kanji.length} chữ · âm On, Kun, Hán Việt`} done={p.kanji_done} />
        <PartCard to={`${base}/ngu-phap`} title="Ngữ pháp" detail={`${lesson.grammar.length} mẫu câu · ví dụ song ngữ`} done={p.grammar_done} />
        <PartCard
          to={`${base}/kiem-tra`}
          title="Kiểm tra cuối bài"
          detail={p.best_ratio != null ? `Điểm cao nhất ${Math.round(p.best_ratio * 100)}%` : "Đạt ngưỡng để mở bài sau"}
          done={p.is_completed}
        />
      </div>
      <div className="mt-6">
        <ReportIssueButton entityType="lesson" entityId={lesson.id} />
      </div>
    </LessonShell>
  );
}
