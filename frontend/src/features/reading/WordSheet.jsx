// Ngăn tra từ trượt lên từ đáy (dùng ở truyện đọc và từ điển).
// Theo Apple Design: kéo bám theo tay, vuốt xuống nhanh hoặc kéo quá nửa là đóng (dùng vận tốc, không chỉ quãng đường),
// đóng / mở cùng một đường, không nảy khi tự mở; có nền mờ phía sau và đóng bằng Esc.
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { BookmarkCheck, BookmarkPlus, PenLine, Volume2, X } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { toRomaji } from "wanakana";
import { SPRING, SPRING_MOMENTUM } from "../../components/fx";
import { speakJa } from "../../lib/sound";
import { hanViet, hasKanji, isKanji } from "./dict";
import { useNotebook } from "./hooks";

/** token: { text, reading?, entries?: [{w,r,vi,en,level}], kanji?: [kanji...] } */
export default function WordSheet({ token, dict, onClose, source }) {
  const controls = useDragControls();
  const nb = useNotebook();
  useEffect(() => {
    if (!token) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [token, onClose]);

  const entries = token?.entries || [];
  const kanjiList = token ? [...new Set([...token.text].filter(isKanji))].map((c) => dict?.kanji[c]).filter(Boolean) : [];
  const reading = token?.reading || entries[0]?.r || "";
  const hv = token && dict ? hanViet(entries[0]?.w || token.text, dict.kanji) : "";
  const main = entries[0] || (token ? { w: token.text, r: reading, vi: kanjiList.map((k) => k.vi).join("; ") } : null);

  return (
    <AnimatePresence>
      {token && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-label={`Tra từ ${token.text}`}
            className="material-thick fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[80dvh] w-full max-w-xl overflow-y-auto rounded-t-[1.5rem] px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:bottom-4 sm:rounded-[1.5rem]"
            initial={{ y: "100%" }}
            animate={{ y: 0, transition: SPRING }}
            exit={{ y: "100%", transition: { type: "spring", bounce: 0, duration: 0.28 } }}
            drag="y"
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.9 }}
            dragTransition={{ bounceStiffness: 500, bounceDamping: 40 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 500) onClose();
            }}
            transition={SPRING_MOMENTUM}
          >
            <div className="flex cursor-grab touch-none justify-center pb-3 active:cursor-grabbing" onPointerDown={(e) => controls.start(e)}>
              <span className="mt-1 h-1.5 w-10 rounded-full bg-[var(--hairline-strong)]" />
            </div>
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                {reading && hasKanji(token.text) && <p lang="ja" className="text-sm text-muted">{reading}</p>}
                <p lang="ja" className="font-jp text-4xl leading-tight font-bold">{entries[0]?.w || token.text}</p>
                <p className="mt-1 text-sm text-muted">
                  {reading && <span className="mr-2">{toRomaji(reading)}</span>}
                  {hv && <span className="font-semibold tracking-wide text-ink">{hv}</span>}
                  {entries[0]?.level && <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-xs">{entries[0].level}</span>}
                </p>
              </div>
              <button onClick={() => speakJa(reading || token.text)} className="rounded-full bg-surface-2 p-2.5 transition-transform active:scale-95" aria-label="Nghe">
                <Volume2 size={18} />
              </button>
              <button onClick={onClose} className="rounded-full p-2.5 text-muted transition-colors hover:bg-[var(--hairline)]" aria-label="Đóng">
                <X size={18} />
              </button>
            </div>

            {entries.length > 0 ? (
              <ol className="mt-4 space-y-2">
                {entries.slice(0, 4).map((e, i) => (
                  <li key={`${e.w}${e.r}${i}`} className="flex gap-3">
                    {entries.length > 1 && <span className="text-sm font-semibold text-muted tabular-nums">{i + 1}.</span>}
                    <div>
                      <p className="text-base">{e.vi}</p>
                      {entries.length > 1 && e.w !== token.text && (
                        <p lang="ja" className="text-xs text-muted">
                          {e.w}（{e.r}）
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              main?.vi && <p className="mt-4">{main.vi}</p>
            )}
            {token.text !== entries[0]?.w && entries[0] && (
              <p lang="ja" className="mt-2 text-xs text-muted">
                Trong câu: {token.text}（{reading}）· dạng gốc {entries[0].w}
              </p>
            )}

            {kanjiList.length > 0 && (
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {kanjiList.map((k) => (
                  <Link key={k.c} to={`/ai/kanji?c=${encodeURIComponent(k.c)}`} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 transition-colors hover:bg-[var(--hairline)]">
                    <span lang="ja" className="font-jp text-2xl">{k.c}</span>
                    <span className="min-w-0 text-sm">
                      <span className="block font-semibold">{k.hv}</span>
                      <span className="block truncate text-muted">{k.vi}</span>
                    </span>
                    <PenLine size={15} className="ml-auto shrink-0 text-muted" />
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-5">
              {!nb.isLoggedIn ? (
                <Link to="/dang-nhap" className="text-sm font-medium text-brand hover:underline">
                  Đăng nhập để lưu từ vào sổ từ
                </Link>
              ) : nb.saved.has(main.w) ? (
                <button className="btn btn-ghost rounded-full px-4 py-2 text-sm" onClick={() => nb.remove(main.w)}>
                  <BookmarkCheck size={16} className="text-ok" /> Đã có trong sổ từ
                </button>
              ) : (
                <button className="btn btn-primary rounded-full px-4 py-2 text-sm" onClick={() => nb.save({ ...main, source })}>
                  <BookmarkPlus size={16} /> Lưu vào sổ từ
                </button>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
