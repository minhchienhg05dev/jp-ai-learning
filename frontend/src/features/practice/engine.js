// Bộ máy câu hỏi cho khu luyện tập: tạo câu hỏi theo chế độ, chọn đáp án nhiễu, chấm câu trả lời gõ tay.
import { isRomaji, toHiragana, toKana } from "wanakana";

export const MODES = {
  pick: { id: "pick", name: "Chọn đáp án", typed: false },
  reverse: { id: "reverse", name: "Chọn ngược", typed: false },
  input: { id: "input", name: "Gõ đáp án", typed: true },
  "reverse-input": { id: "reverse-input", name: "Gõ ngược", typed: true },
  listen: { id: "listen", name: "Nghe và chọn", typed: false, audio: true },
};

export const DOJO_MODES = {
  kana: ["pick", "reverse", "input", "listen"],
  kanji: ["pick", "reverse", "input", "reverse-input"],
  vocab: ["pick", "reverse", "input", "reverse-input", "listen"],
};

// Ví dụ minh hoạ mỗi chế độ: thấy gì, trả lời gì
export const MODE_EXAMPLES = {
  kana: {
    pick: ["か", "chọn ka"],
    reverse: ["ka", "chọn か"],
    input: ["か", "gõ ka"],
    listen: ["nghe ka", "chọn か"],
  },
  kanji: {
    pick: ["日", "chọn NHẬT, ngày"],
    reverse: ["NHẬT, ngày", "chọn 日"],
    input: ["日", "gõ nhat hoặc nichi"],
    "reverse-input": ["NHẬT, ngày", "gõ nichi hoặc hi"],
  },
  vocab: {
    pick: ["会う", "chọn gặp"],
    reverse: ["gặp", "chọn 会う"],
    input: ["会う", "gõ au"],
    "reverse-input": ["gặp", "gõ au"],
    listen: ["nghe あう", "chọn 会う"],
  },
};

export const DOJO_NAMES = { kana: "Kana", kanji: "Kanji", vocab: "Từ vựng" };

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Nhãn đáp án dạng nghĩa / cách đọc
export function meaningLabel(item) {
  if (item.type === "kana") return { main: item.romaji };
  if (item.type === "kanji") return { main: item.hv || item.on[0] || item.kun[0], sub: item.vi };
  return { main: item.vi };
}

// Nhãn đáp án dạng chữ Nhật
export function jpLabel(item) {
  return { main: item.jp, jp: true };
}

export function speechText(item) {
  return item.type === "vocab" ? item.reading : item.jp;
}

function promptFor(item, mode) {
  if (mode === "listen") return { kind: "audio", say: speechText(item) };
  if (mode === "pick" || mode === "input") return { kind: "jp", text: item.jp };
  if (item.type === "kana") return { kind: "text", text: item.romaji };
  if (item.type === "kanji") return { kind: "text", text: item.hv || "(không có âm Hán Việt)", sub: item.vi };
  return { kind: "text", text: item.vi };
}

// Hai mục có thể bị nhầm là cùng một đáp án trong chế độ này không
function ambiguous(a, b, mode) {
  if (a.key === b.key) return true;
  if (a.type === "kana" && a.romaji === b.romaji) return true;
  if (mode === "pick") {
    const la = meaningLabel(a);
    const lb = meaningLabel(b);
    return la.main === lb.main && la.sub === lb.sub;
  }
  if (mode === "listen") return speechText(a) === speechText(b) || a.jp === b.jp;
  // reverse: nghĩa giống nhau thì không phân biệt được
  return a.jp === b.jp || (a.type !== "kana" && a.vi === b.vi) || (a.type === "kanji" && a.hv && a.hv === b.hv);
}

function pickDistractors(item, mode, items, pool, n = 3) {
  const sameScript = (x) => item.type !== "kana" || mode === "pick" || x.script === item.script;
  const out = [];
  for (const source of [items, pool.filter((x) => x.level === item.level), pool]) {
    for (const cand of shuffle(source)) {
      if (out.length >= n) break;
      if (!sameScript(cand)) continue;
      if (ambiguous(item, cand, mode) || out.some((o) => ambiguous(o, cand, mode))) continue;
      out.push(cand);
    }
    if (out.length >= n) break;
  }
  return out;
}

// Chọn mục kế tiếp: ưu tiên mục chưa gặp và mục hay sai, không lặp lại liền nhau
export function nextItem(items, stats, lastKey) {
  const cands = items.length > 1 ? items.filter((x) => x.key !== lastKey) : items;
  const weights = cands.map((x) => {
    const s = stats[x.key];
    if (!s) return 2.5;
    const errRate = (s.w + 1) / (s.c + s.w + 2);
    return Math.max(0.25, 1 + 3 * errRate - Math.min(s.s, 5) * 0.15);
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < cands.length; i++) {
    r -= weights[i];
    if (r <= 0) return cands[i];
  }
  return cands[cands.length - 1];
}

export function makeQuestion(item, mode, items, pool) {
  const q = { id: `${item.key}-${Date.now()}`, item, mode, prompt: promptFor(item, mode) };
  if (!MODES[mode].typed) {
    const others = pickDistractors(item, mode, items, pool);
    const label = mode === "pick" ? meaningLabel : jpLabel;
    q.options = shuffle([item, ...others]).map((x) => ({ key: x.key, item: x, label: label(x), correct: x.key === item.key }));
  }
  return q;
}

// ---------- Chấm câu trả lời gõ tay ----------
const stripMarks = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z]/g, "")
    .toLowerCase();

// So kana: giữ dấu trường âm ー, và cũng chấp nhận cách gõ nguyên âm dài (koohii = コーヒー)
const hira = (s) => toHiragana(s, { convertLongVowelMark: false });
const forms = (s) => [hira(s), toHiragana(s)];
const cleanReading = (r) => r.replace(/[-.()（）\s]/g, "");

function readingsOf(item) {
  let raw;
  if (item.type === "kanji") {
    // chấp nhận cả phần gốc trước okurigana: たか(い) -> たか
    raw = [...item.on, ...item.kun].map(cleanReading).concat(item.kun.map((k) => k.split("(")[0].replace(/[-.\s]/g, "")));
  } else raw = [item.type === "vocab" ? item.reading : item.jp];
  return new Set(raw.filter(Boolean).flatMap(forms));
}

export function toKanaPreview(text) {
  return toKana(text, { IMEMode: true });
}

export function checkTyped(item, mode, raw) {
  const text = raw.trim();
  if (!text) return false;
  const lower = text.toLowerCase();
  const typedKana = isRomaji(lower) ? toKana(lower.replace(/\s+/g, "")) : text.replace(/\s+/g, "");
  const typedForms = forms(typedKana);

  if (item.type === "kana") {
    if (lower === item.romaji) return true;
    if ((item.jp === "を" || item.jp === "ヲ") && lower === "o") return true;
    return forms(item.jp).some((f) => typedForms.includes(f));
  }
  if (text === item.jp) return true;
  if (item.type === "kanji" && mode === "input" && item.hv && stripMarks(text) === stripMarks(item.hv)) return true;
  const readings = readingsOf(item);
  return typedForms.some((f) => readings.has(f));
}

// Đáp án đúng để hiện sau khi trả lời sai
export function expectedText(item, mode) {
  if (item.type === "kana") return mode === "reverse" || mode === "listen" ? item.jp : item.romaji;
  if (item.type === "kanji") {
    const reads = [...item.on, ...item.kun].join(", ");
    if (mode === "input") return `${item.hv ? item.hv + " hoặc " : ""}${reads}`;
    if (mode === "reverse-input") return reads;
    return mode === "pick" ? `${item.hv}: ${item.vi}` : item.jp;
  }
  if (mode === "input" || mode === "reverse-input") return item.reading;
  return mode === "pick" ? item.vi : item.jp;
}
