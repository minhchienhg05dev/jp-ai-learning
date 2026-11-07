// Đọc một truyện: furigana bật / tắt, chạm từ để tra, nghe từng câu hoặc cả bài (câu đang đọc được làm nổi),
// bản dịch từng câu, câu hỏi đọc hiểu cuối bài; kết quả được lưu khi đã đăng nhập.
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, CheckCircle2, Languages, Pause, Play, Snail, Type, Volume2, XCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import BackBar, { Crumb } from "../../components/BackButton";
import { EASE_OUT } from "../../components/fx";
import { lineColor } from "../../components/transit";
import { api } from "../../lib/api";
import { invalidate } from "../../lib/cache";
import { celebrate } from "../../lib/celebrate";
import { sound, speakJa } from "../../lib/sound";
import { PageState } from "../learning/LessonShell";
import { hasKanji, loadDict, segment } from "./dict";
import { useReaders } from "./hooks";
import WordSheet from "./WordSheet";

const PREF = "ekigo_reader";
function loadPref() {
  try {
    return { furigana: true, translate: false, slow: false, ...JSON.parse(localStorage.getItem(PREF) || "{}") };
  } catch {
    return { furigana: true, translate: false, slow: false };
  }
}

function Token({ t, furigana, onPick, active }) {
  const lookup = t.entries || t.kanji?.length;
  const body =
    furigana && t.reading && hasKanji(t.text) ? (
      <ruby>
        {t.text}
        <rt>{t.reading}</rt>
      </ruby>
    ) : (
      t.text
    );
  if (!lookup) return <span>{body}</span>;
  return (
    <button
      type="button"
      onClick={() => onPick(t)}
      className={`rounded-[0.3rem] px-[1px] transition-colors duration-100 hover:bg-brand-soft focus-visible:bg-brand-soft ${active ? "bg-brand-soft" : ""}`}
    >
      {body}
    </button>
  );
}

function Quiz({ story, onDone }) {
  const [picked, setPicked] = useState({});
  const done = Object.keys(picked).length === story.questions.length;
  const score = story.questions.filter((q, i) => picked[i] === q.answer).length;
  const reported = useRef(false);
  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true;
      onDone(score, story.questions.length);
    }
  }, [done, score, story.questions.length, onDone]);
  return (
    <section className="panel mt-8 p-5 sm:p-6" data-tour="doc-quiz">
      <h2 className="text-lg font-bold">Câu hỏi đọc hiểu</h2>
      <ol className="mt-4 space-y-6">
        {story.questions.map((q, i) => {
          const chosen = picked[i];
          return (
            <li key={i}>
              <p lang="ja" className="font-jp text-lg">
                {i + 1}. {q.q}
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {q.options.map((o) => {
                  const st = chosen == null ? "" : o === q.answer ? "ok" : o === chosen ? "bad" : "dim";
                  return (
                    <button
                      key={o}
                      lang="ja"
                      disabled={chosen != null}
                      onClick={() => {
                        setPicked((p) => ({ ...p, [i]: o }));
                        (o === q.answer ? sound.correct : sound.wrong)?.();
                      }}
                      className="rounded-xl px-4 py-2.5 text-left font-jp transition-transform duration-150 active:scale-[0.98]"
                      style={{
                        boxShadow: `0 0 0 ${st === "ok" || st === "bad" ? 2 : 1}px ${st === "ok" ? "var(--ok)" : st === "bad" ? "var(--err)" : "var(--hairline-strong)"}`,
                        background: st === "ok" ? "color-mix(in oklab, var(--ok) 10%, var(--surface))" : st === "bad" ? "color-mix(in oklab, var(--err) 10%, var(--surface))" : "var(--surface)",
                        opacity: st === "dim" ? 0.55 : 1,
                      }}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
              {chosen != null && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 flex items-start gap-1.5 text-sm">
                  {chosen === q.answer ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" /> : <XCircle size={16} className="mt-0.5 shrink-0 text-err" />}
                  {q.explain}
                </motion.p>
              )}
            </li>
          );
        })}
      </ol>
      {done && (
        <p className="mt-6 text-lg font-semibold tabular-nums">
          Đúng {score}/{story.questions.length} câu
        </p>
      )}
    </section>
  );
}

export default function StoryPage() {
  const { id } = useParams();
  const { stories, error } = useReaders();
  const { isLoggedIn } = useAuth();
  const [dict, setDict] = useState(null);
  const [pref, setPrefState] = useState(loadPref);
  const [showVi, setShowVi] = useState({});
  const [picked, setPicked] = useState(null);
  const [playing, setPlaying] = useState(-1);
  const startedAt = useRef(Date.now());
  const stopRef = useRef(false);

  useEffect(() => {
    loadDict().then(setDict);
    return () => window.speechSynthesis?.cancel();
  }, []);
  const setPref = (patch) =>
    setPrefState((p) => {
      const n = { ...p, ...patch };
      try {
        localStorage.setItem(PREF, JSON.stringify(n));
      } catch {
        /* bỏ qua */
      }
      return n;
    });

  const idx = stories?.findIndex((s) => s.id === id) ?? -1;
  const story = stories?.[idx];
  const next = stories?.[idx + 1];
  const lines = useMemo(() => (story && dict ? story.sentences.map((x) => segment(dict, x.ja, story.gloss, x.kana)) : null), [story, dict]);
  const rate = pref.slow ? 0.6 : 0.9;

  const playAll = useCallback(
    (from = 0) => {
      window.speechSynthesis?.cancel();
      stopRef.current = false;
      const step = (k) => {
        if (stopRef.current || !story || k >= story.sentences.length) return setPlaying(-1);
        setPlaying(k);
        speakJa(story.sentences[k].kana.replace(/^[^：]+：/, ""), rate, () => setTimeout(() => step(k + 1), 250));
      };
      step(from);
    },
    [story, rate],
  );
  const stop = () => {
    stopRef.current = true;
    window.speechSynthesis?.cancel();
    setPlaying(-1);
  };

  const onQuizDone = useCallback(
    (score, total) => {
      if (score === total) celebrate(0.8);
      if (!isLoggedIn) return;
      const minutes = Math.round((Date.now() - startedAt.current) / 60000);
      api.put(`/learning/readers/${id}/progress`, { score, total, minutes }).then(() => invalidate("/learning/readers")).catch(() => {});
    },
    [id, isLoggedIn],
  );

  if (!story || !lines) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-8">
        <PageState loading={!error && (!stories || idx >= 0)} error={error || (stories && idx < 0 ? "Không có truyện này" : null)} />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <BackBar to="/doc" className="mb-5">
        <Crumb>Truyện đọc</Crumb>
        <Crumb last>{story.title_vi}</Crumb>
      </BackBar>
      <p className="text-xs font-semibold">
        <span className="rounded-full px-2 py-0.5 text-on-line" style={{ background: lineColor(story.level) }}>
          {story.level}
        </span>
      </p>
      <h1 lang="ja" className="mt-3 font-jp text-4xl font-bold">{story.title}</h1>
      <p className="mt-1 text-lg text-muted">{story.title_vi}</p>

      {/* thanh công cụ nổi */}
      <div className="material z-20 -mx-2 mt-5 flex items-center gap-1 sm:gap-1.5 md:sticky rounded-2xl px-2 py-2 shadow-[0_0_0_1px_var(--hairline)] md:top-[3.75rem]">
        <button data-tour="doc-nghe" className="btn rounded-full px-3.5 py-1.5 text-sm shadow-[0_0_0_1px_var(--hairline-strong)]" onClick={() => (playing >= 0 ? stop() : playAll(0))}>
          {playing >= 0 ? <Pause size={15} /> : <Play size={15} />} {playing >= 0 ? "Dừng" : <>Nghe<span className="hidden sm:inline"> cả bài</span></>}
        </button>
        <Toggle on={pref.slow} onClick={() => setPref({ slow: !pref.slow })} icon={Snail} label="Chậm" />
        <Toggle on={pref.furigana} onClick={() => setPref({ furigana: !pref.furigana })} icon={Type} label="Furigana" tour="doc-furigana" />
        <Toggle on={pref.translate} onClick={() => setPref({ translate: !pref.translate })} icon={Languages} label="Dịch" tour="doc-dich" />
        <span className="ml-auto hidden text-xs text-muted sm:inline">Chạm vào từ để tra nghĩa</span>
      </div>

      <ol className="mt-6 space-y-1">
        {story.sentences.map((x, k) => {
          const open = pref.translate || showVi[k];
          return (
            <li key={k} data-tour={k === 0 ? "doc-cau" : undefined} className={`group -mx-3 rounded-2xl px-3 py-3 transition-colors duration-200 ${playing === k ? "bg-brand-soft" : ""}`}>
              <div className="flex items-start gap-2">
                <button
                  onClick={() => {
                    stop();
                    speakJa(x.kana.replace(/^[^：]+：/, ""), rate);
                  }}
                  className="mt-2 shrink-0 rounded-full p-1.5 text-muted transition-colors hover:bg-[var(--hairline)] hover:text-ink"
                  aria-label={`Nghe câu ${k + 1}`}
                >
                  <Volume2 size={16} />
                </button>
                <div className="min-w-0 flex-1">
                  <p lang="ja" className={`font-jp text-[1.4rem] [&_ruby]:[ruby-align:center] [&_rt]:text-[0.5em] ${pref.furigana ? "leading-[2.4]" : "leading-relaxed"}`}>
                    {lines[k].map((t, n) => (
                      <Token key={n} t={t} furigana={pref.furigana} onPick={setPicked} active={picked === t} />
                    ))}
                  </p>
                  <AnimatePresence initial={false}>
                    {open ? (
                      <motion.p
                        key="vi"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="overflow-hidden text-muted"
                      >
                        {x.vi}
                      </motion.p>
                    ) : (
                      <button key="btn" className="text-xs font-medium text-muted opacity-60 transition-opacity hover:text-brand hover:opacity-100 group-hover:opacity-100" onClick={() => setShowVi((s) => ({ ...s, [k]: true }))}>
                        Xem nghĩa
                      </button>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <Quiz story={story} onDone={onQuizDone} />

      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/nghe-chep" className="btn btn-ghost rounded-full px-5">
          Luyện nghe chép câu trong truyện
        </Link>
        {next && (
          <Link to={`/doc/${next.id}`} className="btn btn-primary rounded-full px-5">
            Truyện tiếp: {next.title_vi} <ArrowRight size={16} />
          </Link>
        )}
      </div>

      <WordSheet token={picked} dict={dict} onClose={() => setPicked(null)} source={`truyen:${story.id}`} />
    </section>
  );
}

function Toggle({ on, onClick, icon, label, tour }) {
  const Icon = icon;
  return (
    <button
      onClick={onClick}
      data-tour={tour}
      aria-pressed={on}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 sm:px-3 text-sm font-medium transition-[background-color,color,transform] duration-150 active:scale-95 ${on ? "bg-brand-soft text-brand" : "text-muted hover:bg-[var(--hairline)] hover:text-ink"}`}
    >
      <Icon size={15} /> {label}
    </button>
  );
}
