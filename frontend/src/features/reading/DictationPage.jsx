// Nghe chép chính tả: nghe một câu trong truyện đọc, gõ lại bằng kana (hoặc romaji, tự đổi sang kana),
// chấm theo từng âm tiết: đúng, sai, thiếu, thừa. Chấp nhận gõ Kanji (đổi sang cách đọc) và は/へ/を gõ như わ/え/お.
import { motion } from "motion/react";
import { ArrowRight, Check, Keyboard, Play, RotateCcw, Snail } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { bind, unbind } from "wanakana";
import BackBar, { Crumb } from "../../components/BackButton";
import { EASE_OUT, SPRING } from "../../components/fx";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import { celebrate } from "../../lib/celebrate";
import { sound, speakJa } from "../../lib/sound";
import { PageState } from "../learning/LessonShell";
import { alignMorae, kanaOnly, loadDict, toReading } from "./dict";
import { useReaders } from "./hooks";

const COUNT = 10;
const stripSpeaker = (s) => s.replace(/^[^：]{1,8}：/, "");

function makeRound(stories, level) {
  const pool = [];
  for (const st of stories)
    if (!level || st.level === level)
      for (const x of st.sentences) {
        const ja = stripSpeaker(x.ja);
        const kana = stripSpeaker(x.kana);
        if (/[A-Za-z0-9]/.test(ja) || kanaOnly(kana).length > 28) continue;
        pool.push({ ja, kana, vi: x.vi, story: st });
      }
  return pool.sort(() => Math.random() - 0.5).slice(0, COUNT);
}

export default function DictationPage() {
  const { stories, error } = useReaders();
  const [dict, setDict] = useState(null);
  const [level, setLevel] = useState("N5");
  const [round, setRound] = useState(null);
  const [i, setI] = useState(0);
  const [results, setResults] = useState([]);
  const { isLoggedIn } = useAuth();
  useEffect(() => {
    loadDict().then(setDict);
    return () => window.speechSynthesis?.cancel();
  }, []);
  useEffect(() => {
    if (stories) setRound(makeRound(stories, level));
    setI(0);
    setResults([]);
  }, [stories, level]);

  const restart = () => {
    setRound(makeRound(stories, level));
    setI(0);
    setResults([]);
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <BackBar to="/luyen-tap" className="mb-5">
        <Crumb>Luyện tập</Crumb>
        <Crumb last>Nghe chép</Crumb>
      </BackBar>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Nghe chép chính tả</h1>
          <p className="mt-1 text-muted">Nghe câu, gõ lại bằng kana hoặc romaji. Hệ thống chấm từng âm tiết.</p>
        </div>
        <div className="flex gap-1 rounded-full bg-surface-2 p-1" data-tour="nc-cap">
          {["N5", "N4", ""].map((l) => (
            <button key={l || "all"} onClick={() => setLevel(l)} className={`rounded-full px-3 py-1 text-sm font-medium transition-colors duration-150 ${level === l ? "bg-surface text-ink shadow-[var(--shadow-sm)]" : "text-muted hover:text-ink"}`}>
              {l || "Tất cả"}
            </button>
          ))}
        </div>
      </div>

      {!round || !dict ? (
        <div className="mt-8">
          <PageState loading={!error} error={error} />
        </div>
      ) : i >= round.length ? (
        <Summary results={results} onRestart={restart} isLoggedIn={isLoggedIn} />
      ) : (
        <>
          <div className="mt-6 flex items-center gap-3 text-sm text-muted">
            <span className="tabular-nums">
              Câu {i + 1}/{round.length}
            </span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
              <motion.div className="h-full bg-brand" animate={{ width: `${(i / round.length) * 100}%` }} transition={SPRING} />
            </div>
          </div>
          <Item
            key={`${level}-${i}-${round[i].ja}`}
            item={round[i]}
            dict={dict}
            onNext={(r) => {
              setResults((x) => [...x, r]);
              // đã đăng nhập: lưu kết quả; câu chưa đúng hết tự vào lịch ôn tập
              if (isLoggedIn && !r.skipped)
                api
                  .post("/learning/dictation", { ja: r.ja, kana: r.kana, vi: r.vi, story: r.story?.id, score: r.score, plays: r.plays })
                  .then((res) => res?.in_review && setResults((x) => x.map((y) => (y === r ? { ...y, inReview: true } : y))))
                  .catch(() => {});
              setI((n) => n + 1);
            }}
          />
        </>
      )}
    </section>
  );
}

function Item({ item, dict, onNext }) {
  const [text, setText] = useState("");
  const [ime, setIme] = useState(true);
  const [result, setResult] = useState(null);
  const [plays, setPlays] = useState(0);
  const inputRef = useRef(null);
  const play = (slow) => {
    speakJa(item.kana, slow ? 0.55 : 0.85);
    setPlays((p) => p + 1);
  };
  useEffect(() => {
    const t = setTimeout(() => play(false), 300);
    inputRef.current?.focus();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const el = inputRef.current;
    if (!el || !ime) return;
    bind(el, { IMEMode: "toHiragana" });
    return () => unbind(el);
  }, [ime]);

  const check = () => {
    if (!text.trim()) return;
    const target = kanaOnly(item.kana);
    const heard = kanaOnly(toReading(dict, inputRef.current?.value || text, item.ja, item.kana));
    const r = alignMorae(target, heard);
    setResult(r);
    (r.score === 100 ? sound.correct : r.score >= 70 ? sound.tap : sound.wrong)();
  };

  return (
    <div className="panel mt-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-2" data-tour="nc-nghe">
        <button onClick={() => play(false)} className="btn btn-primary rounded-full px-5">
          <Play size={16} /> Nghe
        </button>
        <button onClick={() => play(true)} className="btn btn-ghost rounded-full px-4">
          <Snail size={16} /> Chậm
        </button>
        </span>
        <span className="text-sm text-muted tabular-nums">Đã nghe {plays} lần</span>
        <button
          onClick={() => setIme((v) => !v)}
          data-tour="nc-ime"
          aria-pressed={ime}
          className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${ime ? "bg-brand-soft text-brand" : "text-muted hover:text-ink"}`}
          title="Tự đổi romaji sang hiragana khi gõ"
        >
          <Keyboard size={15} /> Romaji → かな
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          result ? onNext({ ...item, score: result.score, plays }) : check();
        }}
        className="mt-5"
      >
        <input
          key={ime ? "ime" : "raw"}
          ref={inputRef}
          lang="ja"
          defaultValue={text}
          onInput={(e) => setText(e.currentTarget.value)}
          readOnly={!!result}
          placeholder={ime ? "Gõ romaji, ví dụ: watashi wa..." : "Gõ bằng bộ gõ tiếng Nhật"}
          className="field w-full rounded-2xl px-4 py-3 font-jp text-xl"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="Câu bạn nghe được"
          data-tour="nc-o"
        />
        {!result ? (
          <div className="mt-4 flex justify-between gap-2">
            <button type="button" className="btn btn-ghost rounded-full px-4 text-sm" onClick={() => onNext({ ...item, score: 0, plays, skipped: true })}>
              Bỏ qua
            </button>
            <button type="submit" disabled={!text.trim()} className="btn btn-primary rounded-full px-6 disabled:opacity-40">
              <Check size={16} /> Kiểm tra
            </button>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: EASE_OUT }} className="mt-5">
            <p className={`text-lg font-bold tabular-nums ${result.score === 100 ? "text-ok" : result.score >= 70 ? "text-ink" : "text-err"}`}>
              {result.score === 100 ? "Chính xác!" : `Đúng ${result.score}%`}
            </p>
            <p lang="ja" className="mt-2 flex flex-wrap gap-0.5 font-jp text-2xl">
              {result.parts.map((p, k) => (
                <span
                  key={k}
                  title={p.status === "wrong" ? `Bạn gõ: ${p.heard}` : p.status === "extra" ? "Thừa" : p.status === "missing" ? "Thiếu" : ""}
                  className={`rounded px-0.5 ${
                    p.status === "ok"
                      ? ""
                      : p.status === "wrong"
                        ? "bg-[color-mix(in_oklab,var(--err)_16%,transparent)] text-err"
                        : p.status === "missing"
                          ? "text-err underline decoration-dotted underline-offset-4 opacity-70"
                          : "text-muted line-through"
                  }`}
                >
                  {p.mora ?? p.heard}
                </span>
              ))}
            </p>
            <p className="mt-1 text-xs text-muted">Đỏ: sai · gạch chân chấm: thiếu · gạch ngang: thừa</p>
            <div className="mt-4 rounded-xl bg-surface-2 px-4 py-3">
              <p lang="ja" className="font-jp text-lg">{item.ja}</p>
              <p className="text-sm text-muted">{item.vi}</p>
              <Link to={`/doc/${item.story.id}`} className="mt-1 inline-block text-xs text-muted hover:text-brand">
                Trong truyện “{item.story.title_vi}”
              </Link>
            </div>
            <div className="mt-4 flex justify-end">
              <button type="submit" autoFocus className="btn btn-primary rounded-full px-6">
                Câu tiếp <ArrowRight size={16} />
              </button>
            </div>
          </motion.div>
        )}
      </form>
    </div>
  );
}

function Summary({ results, onRestart, isLoggedIn }) {
  const queued = results.filter((r) => r.inReview).length;
  const avg = useMemo(() => Math.round(results.reduce((s, r) => s + r.score, 0) / Math.max(results.length, 1)), [results]);
  useEffect(() => {
    if (avg >= 90) celebrate(0.8);
  }, [avg]);
  return (
    <div className="panel mt-6 p-6">
      <p className="text-sm text-muted">Điểm trung bình</p>
      <p className="text-5xl font-bold tabular-nums">{avg}%</p>
      <ul className="mt-5 divide-y divide-[var(--hairline)]">
        {results.map((r, k) => (
          <li key={k} className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1">
              <span lang="ja" className="block truncate font-jp">{r.ja}</span>
              <span className="block truncate text-xs text-muted">{r.vi}</span>
            </span>
            <span className={`text-sm font-semibold tabular-nums ${r.score === 100 ? "text-ok" : r.score >= 70 ? "" : "text-err"}`}>{r.skipped ? "Bỏ qua" : `${r.score}%`}</span>
          </li>
        ))}
      </ul>
      {isLoggedIn ? (
        queued > 0 && (
          <p className="mt-4 rounded-xl bg-brand-soft px-4 py-3 text-sm">
            <span className="font-semibold tabular-nums">{queued} câu</span> chưa đúng hết đã vào{" "}
            <Link to="/on-tap" className="font-semibold text-brand hover:underline">
              Ôn tập hôm nay
            </Link>
            , bắt đầu từ ngày mai.
          </p>
        )
      ) : (
        <p className="mt-4 text-sm text-muted">
          <Link to="/dang-nhap" className="font-medium text-brand hover:underline">
            Đăng nhập
          </Link>{" "}
          để lưu kết quả và tự đưa câu sai vào ôn tập.
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <button className="btn btn-primary rounded-full px-5" onClick={onRestart}>
          <RotateCcw size={16} /> Lượt mới
        </button>
        <Link to="/doc" className="btn btn-ghost rounded-full px-5">
          Đọc truyện
        </Link>
      </div>
    </div>
  );
}
