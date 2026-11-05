// Từ vựng - Flashcard (UC08) - Phụ trách: Chiến - Đợt 1
// Mặt trước: chữ Nhật. Bấm lật: cách đọc, Hán Việt, nghĩa, ví dụ. Nút loa đọc bằng giọng tiếng Nhật.
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import LessonShell, { DoneButton, PageState } from "./LessonShell";
import { speakJa, useLesson } from "./useLesson";

export default function FlashcardPage() {
  const { lessonId } = useParams();
  const { lesson, error, loading, markDone } = useLesson(lessonId);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);
  const [dir, setDir] = useState(1);
  const count = lesson?.vocabulary?.length || 0;

  // Phím tắt: mũi tên chuyển thẻ, phím cách lật thẻ
  useEffect(() => {
    if (!count) return;
    const onKey = (e) => {
      if (e.target.tagName === "INPUT") return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const step = e.key === "ArrowRight" ? 1 : -1;
        setDir(step);
        setFlipped(false);
        setIndex((i) => (i + step + count) % count);
      } else if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count]);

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
    setDir(step);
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

      <div className="flip-scene mt-3">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={index}
            custom={dir}
            initial={{ opacity: 0, x: dir * 60, rotate: dir * 2 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={{ opacity: 0, x: dir * -60, rotate: dir * -2 }}
            transition={{ duration: 0.22 }}
          >
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className={`flip-card block h-80 w-full ${flipped ? "flipped" : ""}`}
              aria-label={flipped ? "Lật về mặt trước" : "Lật thẻ xem nghĩa"}
            >
              <span className="flip-face flex flex-col items-center justify-center rounded-3xl border-2 border-line bg-surface p-6 text-center">
                <span lang="ja" className={`font-jp text-7xl font-bold ${showFurigana ? "" : "no-furigana"}`}>
                  <ruby>
                    {card.word}
                    <rt>{card.furigana}</rt>
                  </ruby>
                </span>
                <span className="mt-8 text-sm text-muted">Bấm hoặc nhấn phím cách để lật thẻ</span>
              </span>
              <span className="flip-face flip-back flex flex-col items-center justify-center rounded-3xl border-2 border-brand bg-brand-soft p-6 text-center">
                <span className="font-jp text-3xl" lang="ja">
                  {card.furigana}
                </span>
                {card.han_viet && <span className="mt-1 text-sm tracking-wide text-muted">{card.han_viet}</span>}
                <span className="mt-3 text-3xl font-bold text-brand">{card.meaning_vi}</span>
                {card.example_ja && (
                  <span className="mt-5 text-sm">
                    <span className="block font-jp" lang="ja">
                      {card.example_ja}
                    </span>
                    <span className="block text-muted">{card.example_vi}</span>
                  </span>
                )}
              </span>
            </button>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button onClick={() => go(-1)} className="btn btn-ghost py-2" aria-label="Thẻ trước">
          <ChevronLeft size={18} /> Trước
        </button>
        <button
          onClick={() => speakJa(card.word)}
          className="btn btn-ghost py-2"
          aria-label="Phát âm"
        >
          <Volume2 size={18} /> Phát âm
        </button>
        <button onClick={() => go(1)} className="btn btn-ghost py-2" aria-label="Thẻ sau">
          Sau <ChevronRight size={18} />
        </button>
      </div>

      <DoneButton done={lesson.progress.vocab_done} onClick={() => markDone("vocab")} />
    </LessonShell>
  );
}
