// Kanji (UC10) - Phụ trách: Chiến - Đợt 1
// Mỗi chữ: âm On, âm Kun, Hán Việt, nghĩa, bộ thủ, số nét, từ ghép. (Hoạt ảnh nét viết làm ở Đợt 2.)
import { useParams } from "react-router-dom";
import LessonShell, { DoneButton, PageState } from "./LessonShell";
import { speakJa, useLesson } from "./useLesson";

export default function KanjiPage() {
  const { lessonId } = useParams();
  const { lesson, error, loading, markDone } = useLesson(lessonId);
  if (loading || error) return <PageState loading={loading} error={error} />;

  return (
    <LessonShell lesson={lesson} title="Kanji">
      <div className="mt-4 grid gap-4">
        {lesson.kanji.map((k) => (
          <article key={k.id} className="flex gap-5 rounded-xl border border-line bg-surface p-4">
            <div className="flex w-24 shrink-0 flex-col items-center">
              <span className="font-jp text-6xl">{k.character}</span>
              {k.han_viet && <span className="mt-1 text-sm font-medium tracking-wide text-brand">{k.han_viet}</span>}
            </div>
            <div className="flex-1 text-sm">
              <p className="text-base font-medium">{k.meaning_vi}</p>
              <dl className="mt-2 grid grid-cols-[6rem_1fr] gap-y-1">
                <dt className="text-muted">Âm On</dt>
                <dd className="font-jp">{k.on_reading || "-"}</dd>
                <dt className="text-muted">Âm Kun</dt>
                <dd className="font-jp">{k.kun_reading || "-"}</dd>
                <dt className="text-muted">Bộ thủ</dt>
                <dd className="font-jp">{k.radical || "-"}</dd>
                <dt className="text-muted">Số nét</dt>
                <dd>{k.stroke_count ?? "-"}</dd>
              </dl>
              {k.compounds.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {k.compounds.map((c) => (
                    <li key={c.word}>
                      <button onClick={() => speakJa(c.word)} className="hover:text-brand">
                        <ruby className="font-jp">
                          {c.word}
                          <rt>{c.furigana}</rt>
                        </ruby>{" "}
                        <span className="text-muted">: {c.meaning_vi}</span> 🔊
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        ))}
        {lesson.kanji.length === 0 && <p className="text-muted">Bài này chưa có Kanji.</p>}
      </div>
      <DoneButton done={lesson.progress.kanji_done} onClick={() => markDone("kanji")} />
    </LessonShell>
  );
}
