// Từ điển Nhật - Việt dùng chung cho khu Học tập: từ điển, truyện đọc (tra từ khi chạm), nghe chép chính tả.
// Dữ liệu tĩnh trong public/data (3.053 từ N5 - N3, 617 Kanji có Hán Việt), tải một lần rồi giữ trong bộ nhớ.
import { toHiragana, toKatakana, toRomaji } from "wanakana";

const LEVELS = ["N5", "N4", "N3"];
const RANK = { N5: 0, N4: 1, N3: 2 };
let cache = null;
let loading = null;

const stripVi = (s) =>
  (s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

export const isKanji = (c) => /[一-鿿々]/.test(c);
export const hasKanji = (s) => /[一-鿿々]/.test(s || "");

// ---------------------------------------------------------------- chia động từ / tính từ (để tra được 食べました, 行って...)
const GODAN = {
  う: ["い", "わ", "って", "った"], く: ["き", "か", "いて", "いた"], ぐ: ["ぎ", "が", "いで", "いだ"], す: ["し", "さ", "して", "した"],
  つ: ["ち", "た", "って", "った"], ぬ: ["に", "な", "んで", "んだ"], ぶ: ["び", "ば", "んで", "んだ"], む: ["み", "ま", "んで", "んだ"],
  る: ["り", "ら", "って", "った"],
};
const IE_ROW = /[いきぎしじちぢにひびぴみりえけげせぜてでねへべぺめれ]$/;

/** Các dạng bề mặt (chữ, cách đọc) sinh ra từ một từ điển hình. */
function forms(w, r) {
  const out = [[w, r]];
  const last = r.slice(-1);
  if (!w.endsWith(last)) return out;
  const wb = w.slice(0, -1);
  const rb = r.slice(0, -1);
  // する / 来る
  if (r.endsWith("する")) {
    const ws = w.slice(0, -2);
    const rs = r.slice(0, -2);
    for (const t of ["し", "して", "した", "さ", "しな"]) out.push([ws + t, rs + t]);
    return out;
  }
  if (r === "くる") {
    for (const [a, b] of [["来", "き"], ["来て", "きて"], ["来た", "きた"], ["来", "こ"]]) out.push([a, b]);
    return out;
  }
  if (GODAN[last]) {
    const special = r === "いく" ? ["き", "か", "って", "った"] : GODAN[last];
    for (const t of special) out.push([wb + t, rb + t]);
  }
  if (last === "る" && IE_ROW.test(rb)) for (const t of ["", "て", "た", "な"]) out.push([wb + t, rb + t]); // động từ nhóm 2
  if (last === "い" && rb.length) for (const t of ["く", "かった", "くて", "ければ", "くな", "さ"]) out.push([wb + t, rb + t]); // tính từ đuôi い
  return out;
}

export async function loadDict() {
  if (cache) return cache;
  loading ||= Promise.all([
    ...LEVELS.map((l) => fetch(`/data/vocab-${l.toLowerCase()}.json`).then((r) => r.json())),
    ...LEVELS.map((l) => fetch(`/data/kanji-${l.toLowerCase()}.json`).then((r) => r.json())),
  ]).then((all) => {
    const words = [];
    const seen = new Set();
    LEVELS.forEach((level, i) => {
      for (const v of all[i]) {
        const key = `${v.w}|${v.r}`;
        if (seen.has(key)) continue;
        seen.add(key);
        words.push({ w: v.w, r: v.r, vi: v.vi, en: v.en, level });
      }
    });
    const kanji = {};
    LEVELS.forEach((level, i) => {
      for (const k of all[3 + i]) kanji[k.c] ||= { ...k, level };
    });
    // chỉ mục bề mặt để tách câu: dạng chữ và dạng kana
    const surface = new Map();
    for (const e of words) {
      for (const [sw, sr] of forms(e.w, e.r)) {
        for (const key of new Set([sw, sr])) {
          if (!key || (key.length === 1 && !isKanji(key) && key !== e.w)) continue;
          const list = surface.get(key) || [];
          if (!list.some((c) => c.entry === e && c.reading === sr)) list.push({ entry: e, reading: sr });
          surface.set(key, list);
        }
      }
    }
    for (const list of surface.values()) list.sort((x, y) => RANK[x.entry.level] - RANK[y.entry.level] || x.reading.length - y.reading.length);
    for (const w of words) {
      w.hv = hanViet(w.w, kanji);
      w._k = [w.w, w.r, toRomaji(w.r), stripVi(w.vi), stripVi(w.hv)];
    }
    cache = { words, kanji, surface, maxLen: Math.max(...[...surface.keys()].map((k) => k.length)) };
    return cache;
  });
  return loading;
}

/** Âm Hán Việt của một từ: ghép âm của từng chữ Kanji (bỏ qua kana). */
export function hanViet(w, kanji) {
  const parts = [...w].filter(isKanji).map((c) => (kanji[c]?.hv || "").split(/[,;/]/)[0].trim());
  return parts.length && parts.every(Boolean) ? parts.join(" ") : "";
}

/** Tìm từ: theo chữ, kana, romaji, nghĩa tiếng Việt (không cần dấu), Hán Việt. Khớp hẳn trước, khớp đầu, rồi chứa. */
export function search(dict, query, level = "", limit = 60) {
  const q = query.trim();
  if (!q) return [];
  const qs = new Set([q, toHiragana(q, { passRomaji: false }), toKatakana(q), stripVi(q), q.toLowerCase()]);
  // gõ có dấu (ăn, học): ưu tiên nghĩa / Hán Việt khớp đúng dấu, khớp không dấu xếp sau
  const lower = q.toLowerCase();
  const accented = stripVi(q) !== lower;
  const scored = [];
  for (const w of dict.words) {
    if (level && w.level !== level) continue;
    let best = 99;
    for (const s of qs) {
      if (!s) continue;
      w._k.forEach((k, i) => {
        if (!k) return;
        const viField = i >= 3;
        const words = viField ? k.split(/[\s,;()]+/) : null;
        const score = k === s ? 0 : viField && words.includes(s) ? 1 : k.startsWith(s) ? 2 : k.includes(s) ? 3 + (viField ? 1 : 0) : 99;
        best = Math.min(best, score + (i === 2 ? 0.5 : 0));
      });
    }
    if (accented && best < 99 && !`${w.vi} ${w.hv}`.toLowerCase().split(/[\s,;()]+/).includes(lower) && !w.vi.toLowerCase().includes(lower)) best += 3;
    if (best < 99) scored.push([best + w.w.length / 100 + (w.level === "N5" ? 0 : w.level === "N4" ? 0.05 : 0.1), w]);
  }
  return scored.sort((a, b) => a[0] - b[0]).slice(0, limit).map((x) => x[1]);
}

/**
 * Căn câu với cách đọc chuẩn của nó: mỗi cụm Kanji liền nhau nhận đúng phần cách đọc tương ứng.
 * Ví dụ 降り始めました / ふりはじめました -> 降=ふ, 始=はじ. Trả về null nếu không khớp.
 */
export function align(ja, kana, dict = null) {
  if (!kana) return null;
  const parts = ja.match(/[\u4e00-\u9fff々]+|[^\u4e00-\u9fff々]+/g) || [];
  const k = toHiragana(kana, { passRomaji: true });
  const known = (run) => {
    const out = new Set();
    for (const c of dict?.surface.get(run) || []) out.add(toHiragana(c.reading));
    if (run.length === 1 && dict?.kanji[run]) {
      const kj = dict.kanji[run];
      for (const r of [...(kj.on || []), ...(kj.kun || [])]) out.add(toHiragana(r.replace(/[-.].*$/, "").replace(/-/g, "")));
    }
    return out;
  };
  // tìm cách chia: cụm Kanji ưu tiên cách đọc đã biết, sau đó thử từ ngắn đến dài
  const res = [];
  const go = (pi, pos) => {
    if (pi === parts.length) return pos === k.length;
    const p = parts[pi];
    if (!isKanji(p[0])) {
      const lit = toHiragana(p, { passRomaji: true });
      if (k.startsWith(lit, pos)) {
        res[pi] = kana.slice(pos, pos + lit.length);
        return go(pi + 1, pos + lit.length);
      }
      return false;
    }
    const kn = known(p);
    const lens = [];
    for (let L = 1; pos + L <= k.length && L <= p.length * 5; L++) lens.push(L);
    lens.sort((a, b) => (kn.has(k.slice(pos, pos + b)) ? 1 : 0) - (kn.has(k.slice(pos, pos + a)) ? 1 : 0) || a - b);
    for (const L of lens) {
      res[pi] = kana.slice(pos, pos + L);
      if (go(pi + 1, pos + L)) return true;
    }
    return false;
  };
  if (!go(0, 0)) return null;
  let pos = 0;
  return parts.map((p, n) => {
    const seg = { text: p, reading: res[n], kanji: isKanji(p[0]), start: pos, end: pos + p.length };
    pos += p.length;
    return seg;
  });
}

// Đuôi câu, trợ động từ: để nguyên, không tra như từ (tránh ました bị hiểu là 増す, します là 島...)
const AUX = [
  "ませんでした", "ましょう", "ません", "ました", "ます", "でしょう", "でした", "です", "ていました", "ています", "ていません", "ている",
  "いました", "いません", "います", "しまいました", "しました", "しません", "します", "だった", "たら", "ながら", "ので", "のに",
  "けど", "から", "まで", "より", "など", "ぐらい", "くらい", "でも", "には", "では", "いた", "いて", "して", "した", "たい", "って",
].sort((a, b) => b.length - a.length);

function spanReading(al, i, j) {
  if (!al) return undefined;
  let out = "";
  for (const s of al) {
    if (s.end <= i || s.start >= j) continue;
    if (s.kanji) {
      if (s.start < i || s.end > j) return null; // cắt ngang một cụm Kanji
      out += s.reading;
    } else out += s.text.slice(Math.max(i, s.start) - s.start, Math.min(j, s.end) - s.start);
  }
  return out;
}

const sameKana = (a, b) => kanaOnly(a) === kanaOnly(b);

/**
 * Tách câu thành các đoạn để tra khi chạm: ưu tiên từ dài nhất trong từ điển (kể cả dạng đã chia) và bảng từ riêng
 * của truyện (gloss). Có cách đọc chuẩn (kana) thì chọn đúng nghĩa theo cách đọc và không cắt ngang cụm Kanji.
 * Phần không tra được giữ nguyên (trợ từ, đuôi câu...).
 */
export function segment(dict, text, gloss = {}, kana = null) {
  const al = kana ? align(text, kana, dict) : null;
  const out = [];
  let plain = "";
  const glossKeys = Object.keys(gloss).sort((a, b) => b.length - a.length);
  const flush = () => {
    if (plain) out.push({ text: plain });
    plain = "";
  };
  let i = 0;
  while (i < text.length) {
    const g = glossKeys.find((k) => text.startsWith(k, i));
    if (g) {
      flush();
      out.push({ text: g, reading: gloss[g][0], entries: [{ w: g, r: gloss[g][0], vi: gloss[g][1] }] });
      i += g.length;
      continue;
    }
    const aux = out.length || plain ? AUX.find((x) => text.startsWith(x, i)) : null;
    if (aux) {
      plain += aux;
      i += aux.length;
      continue;
    }
    let hit = null;
    for (let L = Math.min(dict.maxLen, text.length - i); L >= 1; L--) {
      const s = text.slice(i, i + L);
      const list = dict.surface.get(s);
      if (!list || (L === 1 && !isKanji(s))) continue; // một chữ kana đứng riêng dễ là trợ từ
      const want = spanReading(al, i, i + L);
      if (want === null) continue; // không cắt ngang cụm Kanji
      const pick = want === undefined ? list[0] : list.find((c) => sameKana(c.reading, want));
      if (!pick && want !== undefined && hasKanji(s)) continue; // cách đọc trong câu khác mọi nghĩa đã biết
      if (pick) {
        hit = { s, reading: want ?? pick.reading, entries: [pick.entry, ...list.filter((c) => c !== pick && sameKana(c.reading, pick.reading)).map((c) => c.entry)] };
        break;
      }
    }
    if (hit) {
      flush();
      out.push({ text: hit.s, reading: hit.reading, entries: hit.entries });
      i += hit.s.length;
      continue;
    }
    // cụm Kanji không có trong từ điển: giữ cả cụm, tra từng chữ
    const run = /^[\u4e00-\u9fff々]+/.exec(text.slice(i))?.[0];
    if (run) {
      flush();
      const seg = al?.find((x) => x.start === i && x.kanji);
      out.push({ text: run, reading: seg?.reading || "", kanji: [...run].map((c) => dict.kanji[c]).filter(Boolean) });
      i += run.length;
      continue;
    }
    plain += text[i];
    i += 1;
  }
  flush();
  return out;
}

/** Đổi câu người học gõ (có thể có Kanji) sang hiragana. hintKana: cách đọc chuẩn của câu mẫu để đọc đúng Kanji. */
export function toReading(dict, text, hintJa = "", hintKana = "") {
  let t = text;
  const al = hintJa && hintKana ? align(hintJa, hintKana, dict) : null;
  if (al) for (const s of al.filter((x) => x.kanji).sort((a, b) => b.text.length - a.text.length)) t = t.split(s.text).join(s.reading);
  return segment(dict, t)
    .map((x) => (hasKanji(x.text) ? x.reading || "" : x.text))
    .join("");
}

// ---------------------------------------------------------------- so khớp âm tiết (mora) cho nghe chép chính tả
const SMALL = "ゃゅょぁぃぅぇぉゎ";
export function kanaOnly(s) {
  return toHiragana(s || "", { passRomaji: true })
    .normalize("NFKC")
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[^ぁ-ゖー]/g, "");
}
export function morae(s) {
  const out = [];
  for (const c of s) {
    if (SMALL.includes(c) && out.length) out[out.length - 1] += c;
    else out.push(c);
  }
  return out;
}
// trợ từ は へ を thường được gõ theo cách đọc わ え お: chấp nhận cả hai
const SAME = { は: "わ", わ: "は", へ: "え", え: "へ", を: "お", お: "を" };
const eq = (a, b) => a === b || SAME[a] === b;

/** Căn hai dãy âm tiết bằng khoảng cách sửa: trả về trạng thái từng âm tiết (đúng, sai, thiếu, thừa). */
export function alignMorae(target, heard) {
  const a = morae(target);
  const b = morae(heard);
  const n = a.length;
  const m = b.length;
  const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (eq(a[i - 1], b[j - 1]) ? 0 : 1));
  const out = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (eq(a[i - 1], b[j - 1]) ? 0 : 1)) {
      out.push({ mora: a[i - 1], heard: b[j - 1], status: eq(a[i - 1], b[j - 1]) ? "ok" : "wrong" });
      i--;
      j--;
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      out.push({ mora: a[i - 1], heard: null, status: "missing" });
      i--;
    } else {
      out.push({ mora: null, heard: b[j - 1], status: "extra" });
      j--;
    }
  }
  out.reverse();
  const ok = out.filter((x) => x.status === "ok").length;
  return { parts: out, score: Math.round((100 * ok) / Math.max(n, out.filter((x) => x.status !== "missing").length, 1)) };
}

export async function loadReaders() {
  return fetch("/data/readers.json").then((r) => r.json());
}
