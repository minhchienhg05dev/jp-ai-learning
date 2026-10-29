// Từ vựng - Flashcard (UC08) - Phụ trách: Chiến - Đợt 1
// Mặt trước: chữ Nhật. Bấm lật: cách đọc, Hán Việt, nghĩa, ví dụ. Nút loa đọc bằng giọng tiếng Nhật.
import { useState } from "react";
import { useParams } from "react-router-dom";
import LessonShell, { DoneButton, PageState } from "./LessonShell";
import { speakJa, useLesson } from "./useLesson";

export default function FlashcardPage() {
  const { lessonId } = useParams();
  const { lesson, error, loading, markDone } = useLesson(lessonId);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);

  if (loading || error) return <PageState loading={loading} error={error} />;
  const cards = lesson.vocabulary;
  if (cards.length === 0)
    return (
      <LessonShell lesson={lesson} title="Từ vựng">
        <p className="mt-4 text-muted">Bài này chưa có từ vựng.</p>
      </LessonShell>
    );

  const card = cards[index];
  const go = (step) => {
    setFlipped(false);
    setIndex((i) => (i + step + cards.length) % cards.length);
  };

  return (
    <LessonShell lesson={lesson} title="Từ vựng">
      <div className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>
          Thẻ {index + 1}/{cards.length}
        </span>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={showFurigana} onChange={(e) => setShowFurigana(e.target.checked)} className="accent-brand" />
          Hiện furigana
        </label>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="mt-3 flex min-h-72 w-full flex-col items-center justify-center rounded-2xl border-2 border-line bg-white p-6 text-center hover:border-brand"
      >
        {!flipped ? (
          <>
            <p lang="ja" className={`font-jp text-6xl font-bold ${showFurigana ? "" : "no-furigana"}`}>
              <ruby>
                {card.word}
                <rt>{card.furigana}</rt>
              </ruby>
            </p>
            <p className="mt-6 text-sm text-muted">Bấm để lật thẻ</p>
          </>
        ) : (
          <>
            <p className="font-jp text-2xl">{card.furigana}</p>
            {card.han_viet && <p className="mt-1 text-sm tracking-wide text-muted">{card.han_viet}</p>}
            <p className="mt-3 text-2xl font-bold text-brand">{card.meaning_vi}</p>
            {card.example_ja && (
              <div className="mt-4 text-sm">
                <p className="font-jp">{card.example_ja}</p>
                <p className="text-muted">{card.example_vi}</p>
              </div>
            )}
          </>
        )}
      </button>

      <div className="mt-4 flex items-center justify-between">
        <button onClick={() => go(-1)} className="rounded-lg border border-line bg-white px-4 py-2 hover:border-brand">
          ← Trước
        </button>
        <button
          onClick={() => speakJa(card.word)}
          className="rounded-lg border border-line bg-white px-4 py-2 hover:border-brand"
          aria-label="Phát âm"
        >
          🔊 Phát âm
        </button>
        <button onClick={() => go(1)} className="rounded-lg border border-line bg-white px-4 py-2 hover:border-brand">
          Sau →
        </button>
      </div>

      <DoneButton done={lesson.progress.vocab_done} onClick={() => markDone("vocab")} />
    </LessonShell>
  );
}
