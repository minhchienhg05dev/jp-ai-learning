// Ngữ pháp (UC09) - Phụ trách: Chiến - Đợt 1
// Mỗi mẫu: cấu trúc, nghĩa, cách dùng, lưu ý, ít nhất 3 câu ví dụ song ngữ (bấm để nghe).
import { useParams } from "react-router-dom";
import LessonShell, { DoneButton, PageState } from "./LessonShell";
import { speakJa, useLesson } from "./useLesson";

export default function GrammarPage() {
  const { lessonId } = useParams();
  const { lesson, error, loading, markDone } = useLesson(lessonId);
  if (loading || error) return <PageState loading={loading} error={error} />;

  return (
    <LessonShell lesson={lesson} title="Ngữ pháp">
      <div className="mt-4 space-y-4">
        {lesson.grammar.map((g, i) => (
          <article key={g.id} className="rounded-xl border border-line bg-surface p-5">
            <p className="text-xs text-muted">Mẫu {i + 1}</p>
            <h2 className="font-jp text-xl font-semibold text-brand">{g.pattern}</h2>
            <p className="mt-1 font-medium">{g.meaning_vi}</p>
            {g.usage && <p className="mt-2 text-sm">{g.usage}</p>}
            {g.notes && (
              <p className="mt-2 rounded-lg bg-brand-soft px-3 py-2 text-sm">
                <span className="font-medium">Lưu ý: </span>
                {g.notes}
              </p>
            )}
            <ul className="mt-3 space-y-2">
              {g.examples.map((ex) => (
                <li key={ex.ja}>
                  <button onClick={() => speakJa(ex.ja)} className="text-left hover:text-brand">
                    <span className="font-jp">{ex.ja}</span> 🔊
                  </button>
                  <p className="text-sm text-muted">{ex.vi}</p>
                </li>
              ))}
            </ul>
          </article>
        ))}
        {lesson.grammar.length === 0 && <p className="text-muted">Bài này chưa có ngữ pháp.</p>}
      </div>
      <DoneButton done={lesson.progress.grammar_done} onClick={() => markDone("grammar")} />
    </LessonShell>
  );
}
