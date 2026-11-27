// Bài chữ cái (chặng Nhập môn của lộ trình N5) - Phụ trách: Chiến.
// Một bài gồm nhiều lượt, mỗi lượt khoảng 5 chữ: xem chữ -> nhận chữ -> nghe chọn chữ -> tập viết -> ôn chữ cũ -> đọc từ.
// Cuối bài: phân biệt chữ dễ nhầm, rồi bài kiểm tra (đạt ngưỡng của chặng thì mở bài sau).
// Đang học tới đâu được lưu lên server sau mỗi bước, nên bấm quay lại hay tải lại trang vẫn học tiếp đúng chỗ.
// KanaQuiz (trắc nghiệm theo danh sách chữ) dùng chung cho trang Chữ cần ôn và bài test bỏ qua chặng.
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Lightbulb, RotateCcw, Volume2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { StationCode, lineColor } from "../../components/transit";
import { celebrate } from "../../lib/celebrate";
import { sound, speakJa } from "../../lib/sound";
import { toast } from "../../lib/toast";
import { PageState } from "../learning/LessonShell";
import { KANA_LESSONS, PAIR_MEANING, allItems, itemsBefore, romajiOf, scriptOf } from "./data";
import { StrokeAnimation, WriteBoard } from "./KanaStrokeBoard";
import { useKanaLesson } from "./useKanaLesson";

const COLOR = lineColor("N5");
const STEP_LABEL = {
  learn: "Xem chữ",
  recognize: "Nhận chữ",
  listen: "Nghe chọn chữ",
  write: "Tập viết",
  review: "Ôn chữ cũ",
  read: "Đọc từ",
  pairs: "Chữ dễ nhầm",
  test: "Kiểm tra cuối bài",
};

// ---------------------------------------------------------------- tiện ích
const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const sample = (a, n) => shuffle(a).slice(0, n);
const uniq = (a) => [...new Set(a)];
const say = (text) => speakJa(text, text.length <= 2 ? 0.7 : 0.8);
const stationOf = (code) => `K${/_K(\d+)/.exec(code || "")?.[1] || "00"}`;
const isWord = (g) => g.kind === "word";
const nonWordItems = (groups) => groups.filter((g) => !isWord(g)).flatMap((g) => g.items);
const ITEM_BY_K = Object.fromEntries(
  Object.values(KANA_LESSONS).flatMap((l) => l.groups.filter((g) => !isWord(g)).flatMap((g) => g.items.map((it) => [it.k, it]))),
);

// Các đơn vị học của một bài theo thứ tự: từng bước của từng lượt, rồi chữ dễ nhầm, rồi kiểm tra.
function buildUnits(code, lesson) {
  const before = itemsBefore(code).length;
  const units = [];
  lesson.groups.forEach((g, gi) => {
    const steps = ["learn", "recognize", "listen"];
    // tập viết chỉ với chữ đơn (âm ghép như キャ không có bước viết riêng)
    if (!isWord(g) && (lesson.write ?? "all") !== 0 && g.items.some((it) => it.k.length === 1)) steps.push("write");
    if (!isWord(g) && (gi > 0 || before > 0)) steps.push("review");
    if (g.words?.length) steps.push("read");
    steps.forEach((step) => units.push({ step, g: gi }));
  });
  if (lesson.pairs?.length) units.push({ step: "pairs" });
  units.push({ step: "test" });
  return units;
}

// ---------------------------------------------------------------- tạo câu hỏi
let qid = 0;
const q = (o) => ({ id: ++qid, ...o });
const opts = (labels, jp) => shuffle(labels).map((l) => ({ key: l, label: l, jp }));

function pickOptions(answer, extra, pool, n = 4) {
  return uniq([answer, ...extra, ...shuffle(pool)]).filter(Boolean).slice(0, n);
}

// Chữ -> cách đọc
function qRecognize(item, pool) {
  const ans = romajiOf(item);
  const others = pool.filter((p) => romajiOf(p) !== ans).map(romajiOf);
  return q({
    type: "recognize",
    show: item.k,
    ask: "Chữ này đọc là gì?",
    options: opts(pickOptions(ans, (item.alt || []).map(romajiOf), others), false),
    answer: ans,
    kana: item.k,
    explain: item.hint,
    speakAfter: item.k,
  });
}

// Nghe -> chọn chữ
function qListen(item, pool) {
  const ans = romajiOf(item);
  const others = pool.filter((p) => romajiOf(p) !== ans).map((p) => p.k);
  return q({
    type: "listen",
    speak: item.k,
    ask: "Bạn nghe thấy chữ nào?",
    options: opts(pickOptions(item.k, item.alt || [], others), true),
    answer: item.k,
    kana: item.k,
    explain: `${item.k} đọc là “${ans}”. ${item.hint || ""}`,
  });
}

// Cách đọc -> chọn chữ
function qReverse(item, pool) {
  const ans = romajiOf(item);
  const others = pool.filter((p) => romajiOf(p) !== ans).map((p) => p.k);
  return q({
    type: "reverse",
    showRomaji: ans,
    ask: `Chữ nào đọc là “${ans}”?`,
    options: opts(pickOptions(item.k, item.alt || [], others), true),
    answer: item.k,
    kana: item.k,
    explain: item.hint,
    speakAfter: item.k,
  });
}

// Từ -> cách đọc (từ chỉ gồm chữ đã học)
function qRead(word, words) {
  const ans = romajiOf(word.w);
  const others = words.filter((w) => w.w !== word.w).map((w) => romajiOf(w.w));
  return q({
    type: "read",
    show: word.w,
    ask: "Từ này đọc là gì?",
    options: opts(pickOptions(ans, [], others), false),
    answer: ans,
    after: `${word.w} (${ans}): ${word.vi}`,
    speakAfter: word.w,
  });
}

// Lượt học quy tắc qua từ (âm ngắt, trường âm)
// r: cách đọc đúng ghi tay (trợ từ は, へ, を), altR: cách đọc sai hay gặp
function qWordRead(item, items) {
  const ans = romajiOf(item);
  const others = items.filter((x) => x.k !== item.k).map((x) => romajiOf(x));
  return q({
    type: "read",
    show: item.k,
    ask: item.r ? "Câu này đọc là gì?" : "Từ này đọc là gì?",
    options: opts(pickOptions(ans, [...(item.altR || []), ...(item.alt || []).map(romajiOf)], others), false),
    answer: ans,
    after: `${item.k} (${ans}): ${item.vi}`,
    speakAfter: item.k,
  });
}

function qWordListen(item, items) {
  const others = items.filter((x) => x.k !== item.k).map((x) => x.k);
  return q({
    type: "listen",
    speak: item.k,
    ask: "Bạn nghe thấy từ nào? Chú ý ngắn hay dài, có ngắt hay không.",
    options: opts(pickOptions(item.k, item.alt || [], others), true),
    answer: item.k,
    after: `${item.k} (${romajiOf(item)}): ${item.vi}`,
  });
}

// Chữ dễ nhầm: nghe và xem cách đọc, chọn đúng chữ trong nhóm
function qPair(x, group) {
  const item = ITEM_BY_K[x];
  const explain = group
    .map((g) => {
      const it = ITEM_BY_K[g];
      return `${g} = ${romajiOf(it || g)}${PAIR_MEANING[g] ? ` (${PAIR_MEANING[g]})` : ""}`;
    })
    .join(" · ");
  return q({
    type: "pair",
    speak: x,
    showRomaji: romajiOf(item || x),
    ask: "Nghe và chọn đúng chữ",
    options: opts(group, true),
    answer: x,
    kana: item ? x : undefined,
    explain,
  });
}

function buildQuestions(unit, code, lesson) {
  const { step, g: gi } = unit;
  const learned = [...itemsBefore(code), ...nonWordItems(lesson.groups.slice(0, (gi ?? lesson.groups.length - 1) + 1))];
  if (step === "pairs") return shuffle(lesson.pairs.flatMap((p) => p.map((x) => qPair(x, p))));
  if (step === "test") return buildTest(code, lesson);
  const g = lesson.groups[gi];
  if (isWord(g)) {
    if (step === "recognize") return shuffle(g.items).map((it) => qWordRead(it, g.items));
    if (step === "listen") return shuffle(g.items).map((it) => qWordListen(it, g.items));
  }
  if (step === "recognize") return shuffle(g.items).map((it) => qRecognize(it, samePool(it, learned)));
  if (step === "listen") return shuffle(g.items).map((it) => qListen(it, samePool(it, learned)));
  if (step === "review") {
    const older = [...itemsBefore(code), ...nonWordItems(lesson.groups.slice(0, gi))];
    return sample(older, 6).map((it, i) => (i % 2 ? qListen(it, samePool(it, learned)) : qRecognize(it, samePool(it, learned))));
  }
  if (step === "read") {
    const words = lesson.groups.slice(0, gi + 1).flatMap((x) => x.words || []);
    return shuffle(g.words).map((w) => qRead(w, words));
  }
  return [];
}

// Bài kiểm tra cuối bài: khoảng 20 câu trộn đủ dạng, không được làm lại câu sai trong lúc làm
function buildTest(code, lesson) {
  const items = lesson.final ? mixedSample(14) : nonWordItems(lesson.groups);
  const pool = [...itemsBefore(code), ...nonWordItems(lesson.groups)];
  const kinds = [qRecognize, qListen, qReverse];
  const qs = sample(items, 14).map((it, i) => kinds[i % 3](it, samePool(it, pool)));
  const words = lesson.groups.flatMap((g) => g.words || []);
  sample(words, 4).forEach((w) => qs.push(qRead(w, words)));
  const wordItems = lesson.groups.filter(isWord).flatMap((g) => g.items);
  sample(wordItems, 6).forEach((it, i) => qs.push(i % 2 ? qWordListen(it, wordItems) : qWordRead(it, wordItems)));
  return shuffle(qs).slice(0, 20);
}

// Phương án nhiễu cùng bảng chữ với câu hỏi: câu nghe chữ Katakana không lẫn chữ Hiragana (dễ loại quá)
function samePool(item, pool) {
  const script = scriptOf(item.k);
  return pool.filter((p) => scriptOf(p.k) === script);
}

// n chữ lấy đều từ Hiragana và Katakana (bài kiểm tra cuối chặng, test bỏ qua chặng)
function mixedSample(n) {
  const all = allItems();
  const hira = all.filter((it) => scriptOf(it.k) === "hiragana");
  const kata = all.filter((it) => scriptOf(it.k) === "katakana");
  return shuffle([...sample(hira, Math.ceil(n / 2)), ...sample(kata, Math.floor(n / 2))]);
}

// ---------------------------------------------------------------- nút nghe
function SpeakButton({ text, big = false, label = "Nghe" }) {
  return (
    <button
      type="button"
      onClick={() => say(text)}
      className={
        big
          ? "inline-flex h-28 w-28 items-center justify-center rounded-full text-on-line shadow-md transition-transform active:scale-95"
          : "btn btn-ghost rounded-full px-3.5 py-1.5 text-sm"
      }
      style={big ? { background: COLOR } : undefined}
      aria-label={`${label}: ${text}`}
    >
      <Volume2 size={big ? 44 : 16} />
      {!big && label}
    </button>
  );
}

// ---------------------------------------------------------------- bước: xem chữ
function LearnStep({ group, onDone }) {
  const [i, setI] = useState(0);
  const item = group.items[i];
  const word = isWord(group);
  const last = i === group.items.length - 1;

  useEffect(() => {
    say(item.k);
  }, [item.k]);

  return (
    <div>
      {group.note && (
        <p className="mb-4 rounded-xl border-l-4 bg-surface-2 p-3 text-sm" style={{ borderColor: COLOR }}>
          {group.note}
        </p>
      )}
      <AnimatePresence mode="wait">
        <motion.div
          key={item.k}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.2 }}
          className="panel p-5 sm:p-6"
        >
          <div className="flex flex-row items-center justify-center gap-4 sm:gap-10">
            <div className="flex flex-col items-center text-center">
              <span className={`font-jp leading-none ${word ? "text-5xl sm:text-7xl" : "text-[5.5rem] sm:text-[7.5rem]"}`} lang="ja">
                {item.k}
              </span>
              <span className="mt-3 text-2xl font-bold tracking-wide">{romajiOf(item)}</span>
              {item.say && item.say !== romajiOf(item) && <span className="text-sm text-muted">Đọc gần giống: “{item.say}”</span>}
              {item.vi && <span className="mt-1 text-muted">Nghĩa: {item.vi}</span>}
              <div className="mt-3">
                <SpeakButton text={item.k} />
              </div>
            </div>
            {!word && item.k.length === 1 && <StrokeAnimation ch={item.k} size="clamp(7.5rem, 34vw, 10rem)" />}
          </div>
          {item.hint && (
            <p className="mt-5 flex gap-2 rounded-xl bg-brand-soft p-3 text-sm">
              <Lightbulb size={18} className="shrink-0 text-brand" aria-hidden="true" />
              <span>
                <span className="font-semibold">Gợi nhớ: </span>
                {item.hint}
              </span>
            </p>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button type="button" className="btn btn-ghost" disabled={i === 0} onClick={() => setI(i - 1)}>
          <ChevronLeft size={18} /> Trước
        </button>
        <div className="flex gap-1.5" aria-label={`Chữ ${i + 1}/${group.items.length}`}>
          {group.items.map((it, j) => (
            <button
              key={it.k}
              type="button"
              onClick={() => setI(j)}
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: j === i ? COLOR : "var(--line)" }}
              aria-label={`Xem ${it.k}`}
            />
          ))}
        </div>
        <button type="button" className="btn btn-primary" onClick={() => (last ? onDone([]) : setI(i + 1))}>
          {last ? "Luyện tập" : "Tiếp"} <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- bước: tập viết
function WriteStep({ items, onDone }) {
  const [i, setI] = useState(0);
  const [graded, setGraded] = useState(false);
  const item = items[i];
  const last = i === items.length - 1;
  const next = () => {
    setGraded(false);
    if (last) onDone([]);
    else setI(i + 1);
  };
  return (
    <div>
      <p className="mb-4 text-sm text-muted">
        Xem thứ tự nét rồi viết theo mẫu mờ. Viết quen rồi thì bấm “Ẩn mẫu” để tự viết. Chữ {i + 1}/{items.length}.
      </p>
      <div className="panel grid gap-6 p-5 sm:grid-cols-[auto_1fr] sm:p-6">
        <div className="flex flex-col items-center gap-2">
          <span className="font-jp text-5xl" lang="ja">
            {item.k}
          </span>
          <span className="font-semibold">{romajiOf(item)}</span>
          <StrokeAnimation ch={item.k} size="8.5rem" />
        </div>
        <WriteBoard key={item.k} ch={item.k} onGraded={() => setGraded(true)} />
      </div>
      <div className="mt-4 flex items-center justify-end gap-3">
        {!graded && (
          <button type="button" className="text-sm text-muted underline" onClick={next}>
            Bỏ qua chữ này
          </button>
        )}
        <button type="button" className="btn btn-primary" disabled={!graded} onClick={next}>
          {last ? "Xong phần viết" : "Chữ tiếp"} <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- bước: câu hỏi
/**
 * Hỏi từng câu một. practice: câu sai được hỏi lại một lần ở cuối (học tới khi đúng);
 * test: không hỏi lại. onDone(results) với results = [{ id, kana, correct }] (lần trả lời đầu của mỗi câu).
 */
function QuizRunner({ questions, mode = "practice", onDone }) {
  const [queue, setQueue] = useState(questions);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const results = useRef(new Map());
  const cur = queue[i];
  const correct = picked != null && picked === cur.answer;

  useEffect(() => {
    if (cur?.speak) say(cur.speak);
  }, [cur]);

  const choose = useCallback(
    (key) => {
      if (picked != null) return;
      setPicked(key);
      const ok = key === cur.answer;
      if (ok) sound.correct();
      else sound.wrong();
      if (cur.speakAfter) setTimeout(() => say(cur.speakAfter), 250);
      const first = cur.origin ?? cur.id;
      if (!results.current.has(first)) results.current.set(first, { id: first, kana: cur.kana, correct: ok });
      if (!ok && mode === "practice" && cur.origin == null) {
        setQueue((qq) => [...qq, { ...cur, id: ++qid, origin: cur.id, options: shuffle(cur.options) }]);
      }
    },
    [picked, cur, mode],
  );

  const next = useCallback(() => {
    if (picked == null) return;
    if (i + 1 >= queue.length) return onDone([...results.current.values()]);
    setPicked(null);
    setI(i + 1);
  }, [picked, i, queue.length, onDone]);

  // Phím tắt: 1 - 4 chọn đáp án, Enter để sang câu sau
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input, textarea")) return;
      const n = Number(e.key);
      if (n >= 1 && n <= cur.options.length) choose(cur.options[n - 1].key);
      else if (e.key === "Enter" && picked != null) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cur, choose, next, picked]);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-sm text-muted">
        <span>
          Câu {i + 1}/{queue.length}
          {cur.origin != null && " · hỏi lại câu sai"}
        </span>
        <span className="hidden sm:inline">Phím 1 - {cur.options.length} để chọn, Enter để tiếp</span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={cur.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="panel p-5 sm:p-6"
        >
          <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
            {cur.show && (
              <span className={`font-jp leading-none ${cur.show.length <= 2 ? "text-[6.5rem]" : "text-5xl sm:text-6xl"}`} lang="ja">
                {cur.show}
              </span>
            )}
            {cur.speak && <SpeakButton text={cur.speak} big={!cur.showRomaji} label="Nghe lại" />}
            {cur.showRomaji && <span className="text-4xl font-bold tracking-wide">{cur.showRomaji}</span>}
            <p className="font-medium">{cur.ask}</p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            {cur.options.map((o, n) => {
              const isAns = picked != null && o.key === cur.answer;
              const isWrong = picked === o.key && !isAns;
              return (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => choose(o.key)}
                  disabled={picked != null}
                  className={`relative flex min-h-16 items-center justify-center rounded-xl border-2 px-3 py-3 text-center transition-colors ${
                    isAns ? "border-[var(--ok)] bg-[color-mix(in_oklab,var(--ok)_12%,transparent)]" : isWrong ? "border-[var(--err)] bg-[color-mix(in_oklab,var(--err)_10%,transparent)]" : "border-line hover:border-brand"
                  } ${o.jp ? "font-jp text-3xl" : "text-xl font-semibold"}`}
                  lang={o.jp ? "ja" : undefined}
                >
                  <span className="absolute left-2 top-1.5 font-sans text-xs font-normal text-muted">{n + 1}</span>
                  {o.label}
                  {isAns && <Check size={18} className="absolute right-2 top-2 text-ok" aria-label="Đáp án đúng" />}
                  {isWrong && <X size={18} className="absolute right-2 top-2 text-err" aria-label="Chọn sai" />}
                </button>
              );
            })}
          </div>

          {picked != null && (
            <div className="mt-4 rounded-xl bg-surface-2 p-3 text-sm" aria-live="polite">
              <p className={`font-semibold ${correct ? "text-ok" : "text-err"}`}>
                {correct ? "Đúng rồi!" : `Chưa đúng. Đáp án: ${cur.answer}`}
              </p>
              {cur.after && <p className="mt-1">{cur.after}</p>}
              {!correct && cur.explain && <p className="mt-1 text-muted">{cur.explain}</p>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="mt-4 flex justify-end">
        <button type="button" className="btn btn-primary" disabled={picked == null} onClick={next} autoFocus>
          {i + 1 >= queue.length ? (mode === "test" ? "Nộp bài" : "Xong") : "Câu tiếp"} <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

/**
 * Trắc nghiệm theo danh sách chữ, dùng cho trang Chữ cần ôn và test bỏ qua chặng.
 * items: chữ cần hỏi (bỏ trống thì lấy ngẫu nhiên count chữ đều hai bảng); mỗi chữ một câu, xoay vòng
 * nhận chữ -> nghe chọn chữ -> chọn chữ theo cách đọc. Phương án nhiễu lấy trong cả chặng, cùng bảng chữ.
 */
export function KanaQuiz({ items, count = 30, mode = "practice", onDone }) {
  const [questions] = useState(() => {
    const pool = allItems();
    const list = items?.length ? shuffle(items) : mixedSample(count);
    const kinds = [qRecognize, qListen, qReverse];
    return list.map((it, i) => kinds[i % 3](it, samePool(it, pool)));
  });
  if (!questions.length) return null;
  return <QuizRunner questions={questions} mode={mode} onDone={onDone} />;
}

// ---------------------------------------------------------------- màn mở đầu, kết quả
function Intro({ lesson, info, onStart }) {
  const done = info.progress.is_completed;
  const next = info.next_lesson;
  return (
    <div className="panel p-5 sm:p-6">
      <p className="text-ink/85">{lesson.intro}</p>
      <ol className="mt-5 space-y-2">
        {lesson.groups.map((g, gi) => (
          <li key={g.title} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-surface-2 px-3 py-2">
            <span className="text-sm font-semibold text-muted">Lượt {gi + 1}</span>
            <span className="font-medium">{g.title}</span>
            <span className="font-jp text-lg tracking-wider" lang="ja">
              {g.items.map((it) => it.k).join(isWord(g) || g.items[0].k.length > 1 ? " " : "")}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted">
        Cuối bài có bài kiểm tra khoảng 20 câu, đúng từ {Math.round(info.lesson.pass_ratio * 100)}% thì mở bài sau. Chữ trả lời sai
        được đưa vào danh sách “Chữ cần ôn” riêng của chặng chữ cái.
      </p>
      {done && (
        <p className="mt-3 rounded-xl bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] p-3 text-sm font-medium text-ok">
          Bạn đã qua bài này
          {info.progress.best_ratio != null && ` · điểm kiểm tra cao nhất ${Math.round(info.progress.best_ratio * 100)}%`}.
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={onStart}>
          {done ? "Học lại bài này" : "Bắt đầu học"} <ChevronRight size={18} />
        </button>
        {done && next && <NextLink next={next} />}
      </div>
    </div>
  );
}

function NextLink({ next, primary = false }) {
  const to = next.kind === "kana" ? `/hoc/chu-cai/${next.id}` : `/hoc/bai/${next.id}`;
  return (
    <Link to={to} className={`btn ${primary ? "btn-primary" : "btn-ghost"}`}>
      Bài tiếp: {next.title} <ChevronRight size={18} />
    </Link>
  );
}

function Result({ result, wrong, onRetryTest, onRestart }) {
  const pct = Math.round(result.ratio * 100);
  useEffect(() => {
    if (result.passed) {
      sound.arrive();
      celebrate(1.4);
    }
  }, [result.passed]);
  return (
    <div className="panel p-5 text-center sm:p-8">
      <p className="text-sm font-semibold" style={{ color: result.passed ? "var(--ok)" : "var(--err)" }}>
        {result.passed ? "Qua bài!" : "Chưa đạt"}
      </p>
      <p className="mt-1 text-6xl font-extrabold tabular-nums">{pct}%</p>
      <p className="mt-2 text-muted">
        Đúng {result.correct}/{result.total} câu · cần từ {Math.round(result.pass_ratio * 100)}%
      </p>
      {wrong.length > 0 && (
        <div className="mt-5">
          <p className="text-sm font-medium">Chữ cần ôn thêm</p>
          <p className="mt-1 font-jp text-2xl tracking-widest" lang="ja">
            {wrong.join(" ")}
          </p>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {result.passed && result.next_lesson ? (
          <NextLink next={result.next_lesson} primary />
        ) : (
          !result.passed && (
            <button type="button" className="btn btn-primary" onClick={onRetryTest}>
              <RotateCcw size={18} /> Làm lại bài kiểm tra
            </button>
          )
        )}
        {!result.passed && (
          <button type="button" className="btn btn-ghost" onClick={onRestart}>
            Học lại từ đầu
          </button>
        )}
        <Link to="/hoc" className="btn btn-ghost">
          Về lộ trình
        </Link>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- trang
function KanaLesson({ lessonId }) {
  const { data, error, loading, saveState, sendAnswers, complete } = useKanaLesson(lessonId);
  const code = data?.lesson.code;
  const lesson = code ? KANA_LESSONS[code] : null;
  const units = useMemo(() => (lesson ? buildUnits(code, lesson) : []), [code, lesson]);
  const [pos, setPos] = useState(null); // null: màn mở đầu; số: đơn vị đang học; "result": kết quả kiểm tra
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0); // tăng mỗi lần chuyển bước: quay lại cùng bước thì câu hỏi được tạo mới
  const started = useRef(false);

  // Vào lại bài: học tiếp đúng bước đã lưu (chỉ đọc một lần, lúc tải xong)
  useEffect(() => {
    if (!data || !lesson || started.current) return;
    started.current = true;
    const st = data.state;
    if (st?.v === 1 && Number.isInteger(st.i) && st.i >= 0 && st.i < units.length) setPos(st.i);
  }, [data, lesson, units.length]);

  const unit = typeof pos === "number" ? units[pos] : null;
  // Câu hỏi tạo một lần cho mỗi bước (tạo lại khi quay lại bước đó)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- round chỉ để tạo lại câu hỏi
  const questions = useMemo(() => (unit && lesson ? buildQuestions(unit, code, lesson) : []), [unit, code, lesson, round]);
  const writeItems = useMemo(() => {
    if (!unit || unit.step !== "write") return [];
    const items = lesson.groups[unit.g].items.filter((it) => it.k.length === 1);
    return lesson.write === undefined || lesson.write === "all" ? items : sample(items, lesson.write);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- round chỉ để chọn lại chữ
  }, [unit, lesson, round]);

  const go = (i) => {
    setRound((r) => r + 1);
    setPos(i);
    saveState({ v: 1, i });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const stepDone = (results) => {
    sendAnswers(results);
    go(pos + 1);
  };

  const testDone = async (results) => {
    sendAnswers(results);
    const total = results.length;
    const right = results.filter((r) => r.correct).length;
    const ratio = total ? right / total : 0;
    setBusy(true);
    try {
      const res = await complete(ratio);
      const wrongKana = uniq(results.filter((r) => !r.correct && r.kana).map((r) => r.kana));
      setResult({ ...res, ratio, correct: right, total, wrong: wrongKana });
      setPos("result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast.error(e.message || "Không nộp được bài, thử lại nhé");
    } finally {
      setBusy(false);
    }
  };

  if (loading || error) return <PageState loading={loading} error={error} />;

  const info = data;
  const crumbs = (
    <BackBar to="/hoc" className="mb-5">
      <Crumb>
        <Link to="/hoc" className="hover:text-brand">
          Lộ trình của tôi
        </Link>
      </Crumb>
      <Crumb>{info.lesson.milestone_title}</Crumb>
      <Crumb last>{info.lesson.title}</Crumb>
    </BackBar>
  );
  const head = (
    <div className="mb-5 flex items-center gap-3">
      <StationCode level="N5" number={stationOf(code)} size="sm" />
      <h1 className="text-2xl font-bold">{info.lesson.title}</h1>
    </div>
  );

  if (!lesson) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-8">
        {crumbs}
        {head}
        <div className="panel p-6">
          <p>Bài này đang được biên soạn và sẽ có trong bản cập nhật tới.</p>
          <Link to="/hoc" className="btn btn-ghost mt-4">
            Về lộ trình
          </Link>
        </div>
      </section>
    );
  }

  const group = unit?.g != null ? lesson.groups[unit.g] : null;
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      {crumbs}
      {head}

      {unit && (
        <div className="mb-5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold">
              {group ? `Lượt ${unit.g + 1}/${lesson.groups.length} · ${group.title}` : "Tổng kết bài"}
            </span>
            <span className="text-muted">{STEP_LABEL[unit.step]}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={units.length} aria-valuenow={pos}>
            <motion.div className="h-full rounded-full" style={{ background: COLOR }} animate={{ width: `${(pos / units.length) * 100}%` }} />
          </div>
        </div>
      )}

      {pos === null && <Intro lesson={lesson} info={info} onStart={() => go(0)} />}

      {unit?.step === "learn" && <LearnStep key={round} group={group} onDone={stepDone} />}
      {unit?.step === "write" && <WriteStep key={round} items={writeItems} onDone={stepDone} />}
      {unit && !["learn", "write"].includes(unit.step) && questions.length > 0 && (
        <>
          {unit.step === "test" && (
            <p className="mb-4 text-sm text-muted">
              {questions.length} câu, đúng từ {Math.round(info.lesson.pass_ratio * 100)}% thì qua bài. Câu sai không được hỏi lại.
            </p>
          )}
          {unit.step === "pairs" && <p className="mb-4 text-sm text-muted">Những chữ trông hoặc nghe giống nhau. Nghe kỹ và nhìn kỹ nhé.</p>}
          {busy ? (
            <p className="text-muted">Đang chấm bài...</p>
          ) : (
            <QuizRunner key={round} questions={questions} mode={unit.step === "test" ? "test" : "practice"} onDone={unit.step === "test" ? testDone : stepDone} />
          )}
        </>
      )}
      {unit && !["learn", "write"].includes(unit.step) && questions.length === 0 && (
        <button type="button" className="btn btn-primary" onClick={() => stepDone([])}>
          Tiếp <ChevronRight size={18} />
        </button>
      )}

      {pos === "result" && result && (
        <Result result={result} wrong={result.wrong} onRetryTest={() => go(units.length - 1)} onRestart={() => go(0)} />
      )}
    </section>
  );
}

export default function KanaLessonPage() {
  const { lessonId } = useParams();
  return <KanaLesson key={lessonId} lessonId={lessonId} />;
}
