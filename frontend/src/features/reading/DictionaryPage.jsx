// Từ điển Nhật - Việt (tra theo chữ, kana, romaji, nghĩa tiếng Việt không dấu, âm Hán Việt) và sổ từ cá nhân
// có ôn nhanh bằng thẻ lật. Câu ví dụ lấy từ các truyện đọc có chứa từ đó.
import { AnimatePresence, motion } from "motion/react";
import { BookmarkCheck, BookmarkPlus, RotateCcw, Search, Trash2, Volume2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toRomaji } from "wanakana";
import BackBar, { Crumb } from "../../components/BackButton";
import { EASE_OUT, SPRING, SPRING_TAB } from "../../components/fx";
import { lineColor } from "../../components/transit";
import { speakJa } from "../../lib/sound";
import { PageState } from "../learning/LessonShell";
import { loadDict, search } from "./dict";
import { useReaders } from "./hooks";
import { useNotebook } from "./hooks";
import WordSheet from "./WordSheet";

const TABS = [
  { id: "tra", label: "Tra từ" },
  { id: "so-tu", label: "Sổ từ của tôi" },
];

export default function DictionaryPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "so-tu" ? "so-tu" : "tra";
  const [dict, setDict] = useState(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(null);
  const nb = useNotebook();
  useEffect(() => {
    loadDict()
      .then(setDict)
      .catch(() => setError("Không tải được từ điển"));
  }, []);

  return (
    <section className="mx-auto max-w-4xl px-4 py-8">
      <BackBar to="/luyen-tap" className="mb-5">
        <Crumb>Luyện tập</Crumb>
        <Crumb last>Từ điển</Crumb>
      </BackBar>
      <h1 className="text-3xl font-bold">Từ điển Nhật - Việt</h1>
      <p className="mt-1 text-muted">Gõ chữ Nhật, romaji, nghĩa tiếng Việt (không cần dấu) hoặc âm Hán Việt. Lưu từ vào sổ để ôn lại.</p>

      <div className="mt-6 inline-flex gap-1 rounded-full bg-surface-2 p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            data-tour={t.id === "so-tu" ? "td-so-tu" : undefined}
            aria-selected={tab === t.id}
            onClick={() => setParams(t.id === "tra" ? {} : { tab: t.id }, { replace: true })}
            className={`relative rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-150 ${tab === t.id ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            {tab === t.id && <motion.span layoutId="dict-tab" transition={SPRING_TAB} className="absolute inset-0 rounded-full bg-surface shadow-[var(--shadow-sm)]" />}
            <span className="relative">
              {t.label}
              {t.id === "so-tu" && nb.items.length > 0 && <span className="ml-1.5 text-muted tabular-nums">{nb.items.length}</span>}
            </span>
          </button>
        ))}
      </div>

      {!dict ? (
        <div className="mt-8">
          <PageState loading={!error} error={error} />
        </div>
      ) : tab === "tra" ? (
        <Lookup dict={dict} nb={nb} onPick={setPicked} />
      ) : (
        <Notebook dict={dict} nb={nb} onPick={setPicked} />
      )}
      <WordSheet token={picked} dict={dict} onClose={() => setPicked(null)} source="tu-dien" />
    </section>
  );
}

const asToken = (dict, w) => ({ text: w.w, reading: w.r, entries: [w], kanji: [...w.w].map((c) => dict.kanji[c]).filter(Boolean) });

function Lookup({ dict, nb, onPick }) {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [level, setLevel] = useState("");
  const inputRef = useRef(null);
  const { stories } = useReaders();
  const results = useMemo(() => search(dict, q, level), [dict, q, level]);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setParams(q ? { q } : {}, { replace: true }), 300);
    return () => clearTimeout(t);
  }, [q, setParams]);

  const examples = (w) => {
    const out = [];
    for (const s of stories || [])
      for (const x of s.sentences) if (out.length < 2 && (x.ja.includes(w.w) || (w.r.length > 2 && x.ja.includes(w.r)))) out.push({ ...x, story: s });
    return out;
  };
  const top = results[0];

  return (
    <div className="mt-5">
      <label className="field flex items-center gap-2 rounded-2xl px-4 py-3" data-tour="td-tim">
        <Search size={18} className="text-muted" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ví dụ: taberu, ăn, 学校, học hiệu"
          className="min-w-0 flex-1 bg-transparent text-lg outline-none"
          aria-label="Tìm từ"
        />
        {q && (
          <button onClick={() => setQ("")} className="text-sm text-muted hover:text-ink">
            Xoá
          </button>
        )}
      </label>
      <div className="mt-3 flex flex-wrap gap-1.5" data-tour="td-cap">
        {["", "N5", "N4", "N3"].map((l) => (
          <button
            key={l || "all"}
            onClick={() => setLevel(l)}
            className={`rounded-full px-3 py-1 text-sm font-medium transition-[background-color,color,transform] duration-150 active:scale-95 ${level === l ? "bg-ink text-surface" : "bg-surface-2 text-muted hover:text-ink"}`}
          >
            {l || "Mọi cấp"}
          </button>
        ))}
        {q && <span className="ml-auto self-center text-sm text-muted tabular-nums">{results.length >= 60 ? "60+" : results.length} kết quả</span>}
      </div>

      {!q ? (
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {["ăn", "gakkou", "đi", "thời tiết", "べんきょう", "nhất"].map((s) => (
            <button key={s} onClick={() => setQ(s)} className="panel lift px-4 py-3 text-left">
              <span className="text-xs text-muted">Thử tìm</span>
              <span className="block font-semibold">{s}</span>
            </button>
          ))}
          <p className="text-sm text-muted sm:col-span-3">Từ điển gồm 3.053 từ N5 - N3 và 617 chữ Kanji có âm Hán Việt, dùng chung với phần tra từ trong truyện đọc.</p>
        </div>
      ) : results.length === 0 ? (
        <p className="mt-10 text-center text-muted">Không tìm thấy từ nào khớp “{q}”.</p>
      ) : (
        <ul className="mt-5 space-y-2">
          {results.map((w, i) => {
            const ex = i === 0 && top ? examples(top) : [];
            const isSaved = nb.saved.has(w.w);
            return (
              <li key={`${w.w}|${w.r}`} className={`panel ${i === 0 ? "p-5" : "px-4 py-3"}`}>
                <div className="flex items-center gap-3">
                  <button className="min-w-0 flex-1 text-left" onClick={() => onPick(asToken(dict, w))}>
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      <span lang="ja" className={`font-jp font-bold ${i === 0 ? "text-3xl" : "text-xl"}`}>{w.w}</span>
                      {w.r !== w.w && <span lang="ja" className="font-jp text-muted">{w.r}</span>}
                      <span className="text-sm text-muted">{toRomaji(w.r)}</span>
                      {w.hv && <span className="text-sm font-semibold tracking-wide">{w.hv}</span>}
                    </span>
                    <span className="mt-0.5 block">{w.vi}</span>
                  </button>
                  <span className="rounded-full px-2 py-0.5 text-xs font-semibold text-on-line" style={{ background: lineColor(w.level) }}>
                    {w.level}
                  </span>
                  <button onClick={() => speakJa(w.r)} className="rounded-full p-2 text-muted transition-colors hover:bg-[var(--hairline)] hover:text-ink" aria-label={`Nghe ${w.w}`}>
                    <Volume2 size={17} />
                  </button>
                  {nb.isLoggedIn && (
                    <button
                      onClick={() => (isSaved ? nb.remove(w.w) : nb.save({ ...w, source: "tu-dien" }))}
                      className="rounded-full p-2 text-muted transition-[color,transform] hover:text-ink active:scale-90"
                      aria-label={isSaved ? "Bỏ khỏi sổ từ" : "Lưu vào sổ từ"}
                    >
                      {isSaved ? <BookmarkCheck size={17} className="text-ok" /> : <BookmarkPlus size={17} />}
                    </button>
                  )}
                </div>
                {ex.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-[var(--hairline)] pt-3">
                    {ex.map((x, k) => (
                      <Link key={k} to={`/doc/${x.story.id}`} className="block rounded-xl px-2 py-1 transition-colors hover:bg-[var(--hairline)]">
                        <span lang="ja" className="block font-jp">{x.ja}</span>
                        <span className="block text-sm text-muted">
                          {x.vi} · <span className="italic">{x.story.title_vi}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Notebook({ dict, nb, onPick }) {
  const [review, setReview] = useState(false);
  if (!nb.isLoggedIn)
    return (
      <div className="panel mt-6 p-6 text-center">
        <p>Sổ từ lưu theo tài khoản để bạn ôn trên mọi thiết bị.</p>
        <Link to="/dang-nhap" className="btn btn-primary mt-4 rounded-full px-5">
          Đăng nhập
        </Link>
      </div>
    );
  if (!nb.items.length)
    return (
      <div className="panel mt-6 p-6 text-center text-muted">
        Sổ từ còn trống. Chạm vào từ khi đọc truyện hoặc bấm biểu tượng dấu trang trong kết quả tra để lưu.
        <div className="mt-4 flex justify-center gap-2">
          <Link to="/doc" className="btn btn-ghost rounded-full px-5">
            Đọc truyện
          </Link>
        </div>
      </div>
    );
  if (review) return <Review items={nb.items} onExit={() => setReview(false)} />;
  return (
    <div className="mt-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted">
          <span className="tabular-nums">{nb.items.length}</span> từ đã lưu. Từ trong sổ tự vào{" "}
          <Link to="/on-tap" className="font-medium text-brand hover:underline">
            Ôn tập hôm nay
          </Link>{" "}
          theo độ nhớ của bạn.
        </p>
        <button className="btn btn-primary rounded-full px-5" onClick={() => setReview(true)}>
          <RotateCcw size={16} /> Ôn bằng thẻ lật
        </button>
      </div>
      <ul className="mt-4 divide-y divide-[var(--hairline)] overflow-hidden rounded-2xl bg-surface shadow-[0_0_0_1px_var(--hairline)]">
        <AnimatePresence initial={false}>
          {nb.items.map((w) => {
            const full = dict.words.find((x) => x.w === w.w && (!w.r || x.r === w.r)) || { ...w, en: "" };
            return (
              <motion.li key={w.w} layout exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }} className="flex items-center gap-3 px-4 py-3">
                <button className="min-w-0 flex-1 text-left" onClick={() => onPick(asToken(dict, full))}>
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span lang="ja" className="font-jp text-xl font-bold">{w.w}</span>
                    {w.r && w.r !== w.w && <span lang="ja" className="font-jp text-sm text-muted">{w.r}</span>}
                  </span>
                  <span className="block truncate text-sm">{w.vi}</span>
                </button>
                {w.source?.startsWith("truyen:") && (
                  <Link to={`/doc/${w.source.slice(7)}`} className="hidden text-xs text-muted hover:text-brand sm:inline">
                    từ truyện
                  </Link>
                )}
                <button onClick={() => speakJa(w.r || w.w)} className="rounded-full p-2 text-muted hover:text-ink" aria-label={`Nghe ${w.w}`}>
                  <Volume2 size={16} />
                </button>
                <button onClick={() => nb.remove(w.w)} className="rounded-full p-2 text-muted transition-colors hover:text-err" aria-label={`Xoá ${w.w}`}>
                  <Trash2 size={16} />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function Review({ items, onExit }) {
  const deck = useMemo(() => [...items].sort(() => Math.random() - 0.5), [items]);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [known, setKnown] = useState(0);
  const w = deck[i];
  const next = (ok) => {
    if (ok) setKnown((k) => k + 1);
    setFlip(false);
    setI((n) => n + 1);
  };
  useEffect(() => {
    const onKey = (e) => {
      if (!w) return;
      if (e.key === " ") {
        e.preventDefault();
        setFlip((f) => !f);
      } else if (flip && e.key === "ArrowRight") next(true);
      else if (flip && e.key === "ArrowLeft") next(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!w)
    return (
      <div className="panel mt-6 p-8 text-center">
        <p className="text-2xl font-bold tabular-nums">
          Nhớ {known}/{deck.length} từ
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button className="btn btn-ghost rounded-full px-5" onClick={onExit}>
            Về sổ từ
          </button>
          <button
            className="btn btn-primary rounded-full px-5"
            onClick={() => {
              setI(0);
              setKnown(0);
            }}
          >
            Ôn lại
          </button>
        </div>
      </div>
    );
  return (
    <div className="mt-6">
      <div className="flex items-center justify-between text-sm text-muted">
        <button onClick={onExit} className="hover:text-ink">
          Thoát
        </button>
        <span className="tabular-nums">
          {i + 1}/{deck.length}
        </span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
        <motion.div className="h-full bg-brand" animate={{ width: `${(i / deck.length) * 100}%` }} transition={SPRING} />
      </div>
      <button onClick={() => setFlip((f) => !f)} className="panel mt-5 grid min-h-64 w-full place-items-center p-8 text-center transition-transform duration-150 active:scale-[0.99]" aria-label="Lật thẻ">
        <div>
          <p lang="ja" className="font-jp text-5xl font-bold">{w.w}</p>
          <AnimatePresence mode="wait" initial={false}>
            {flip ? (
              <motion.div key="b" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: EASE_OUT }} className="mt-4">
                {w.r && w.r !== w.w && <p lang="ja" className="font-jp text-xl text-muted">{w.r}</p>}
                <p className="mt-1 text-xl">{w.vi}</p>
              </motion.div>
            ) : (
              <motion.p key="f" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="mt-4 text-sm text-muted">
                Chạm hoặc nhấn Space để lật
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </button>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button disabled={!flip} onClick={() => next(false)} className="btn btn-ghost rounded-full py-3 disabled:opacity-40">
          Chưa nhớ
        </button>
        <button disabled={!flip} onClick={() => next(true)} className="btn btn-primary rounded-full py-3 disabled:opacity-40">
          Đã nhớ
        </button>
      </div>
    </div>
  );
}
