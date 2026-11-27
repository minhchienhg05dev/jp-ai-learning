// Nhận dạng nét viết Kanji ngay trên trình duyệt (UC20), không gửi nét vẽ lên máy chủ, không tốn lượt AI.
// Dữ liệu nét mẫu: KanjiVG (CC BY-SA 3.0, Ulrich Apel), rút gọn trong public/data/kanji-strokes.json
// và public/data/kana-strokes.json (Hiragana, Katakana cho chặng chữ cái).
// Cách chấm: mỗi nét (của người học và của mẫu) được lấy mẫu thành N điểm cách đều, chuẩn hoá theo khung bao
// của cả chữ; so khoảng cách trung bình giữa các điểm tương ứng. So cả chiều ngược để phát hiện viết ngược nét.

const N = 14;
let strokeData = null;
let loading = null;
const sampled = new Map();

export async function loadStrokes() {
  if (strokeData) return strokeData;
  loading ||= fetch("/data/kanji-strokes.json").then((r) => r.json());
  strokeData = await loading;
  return strokeData;
}

// Nét Hiragana, Katakana (chặng chữ cái). Tải riêng để trang Kanji không phải tải thêm.
let kanaData = null;
let kanaLoading = null;

export async function loadKanaStrokes() {
  if (kanaData) return kanaData;
  kanaLoading ||= fetch("/data/kana-strokes.json")
    .then((r) => r.json())
    .catch((e) => {
      kanaLoading = null; // lần sau thử tải lại
      throw e;
    });
  kanaData = await kanaLoading;
  return kanaData;
}

const entryOf = (ch) => strokeData?.[ch] || kanaData?.[ch] || null;

let svgPath = null;
function pathPoints(d, n = N) {
  if (!svgPath) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svgPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.appendChild(svgPath);
  }
  svgPath.setAttribute("d", d);
  const len = svgPath.getTotalLength();
  return Array.from({ length: n }, (_, i) => {
    const p = svgPath.getPointAtLength((len * i) / (n - 1));
    return [p.x, p.y];
  });
}

function resample(points, n = N) {
  if (points.length === 1) return Array.from({ length: n }, () => points[0]);
  const dists = [0];
  for (let i = 1; i < points.length; i++) dists.push(dists[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = dists[dists.length - 1] || 1;
  const out = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const t = (total * k) / (n - 1);
    while (j < dists.length - 2 && dists[j + 1] < t) j++;
    const seg = dists[j + 1] - dists[j] || 1;
    const u = Math.min(1, Math.max(0, (t - dists[j]) / seg));
    const a = points[j];
    const b = points[j + 1] || a;
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return out;
}

// Chuẩn hoá cả chữ về khung vuông 0..1 (giữ tỉ lệ), để vẽ to nhỏ, lệch góc vẫn so được
function normalize(strokes) {
  const all = strokes.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const size = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY, 1e-6);
  const offX = (1 - (Math.max(...xs) - minX) / size) / 2;
  const offY = (1 - (Math.max(...ys) - minY) / size) / 2;
  return strokes.map((s) => s.map(([x, y]) => [(x - minX) / size + offX, (y - minY) / size + offY]));
}

export function templateFor(ch) {
  if (sampled.has(ch)) return sampled.get(ch);
  const entry = entryOf(ch);
  if (!entry) return null;
  const t = normalize(entry.s.map((d) => pathPoints(d)));
  sampled.set(ch, t);
  return t;
}

const dist = (a, b) => a.reduce((s, p, i) => s + Math.hypot(p[0] - b[i][0], p[1] - b[i][1]), 0) / a.length;

/** Chuẩn bị nét người học: mảng nét, mỗi nét là mảng [x, y] theo toạ độ bất kỳ. */
export function prepare(userStrokes) {
  const clean = userStrokes.filter((s) => s.length > 0);
  if (!clean.length) return [];
  return normalize(clean.map((s) => resample(s)));
}

const OK = 0.16; // ngưỡng lệch trung bình (theo cạnh khung = 1)

/**
 * Chấm bài tập viết một chữ (UC20.1): số nét, thứ tự nét, chiều viết, hình nét.
 * Trả về { score, strokeCount: {user, expected}, strokes: [{index, status, note, expected}] }
 */
export function grade(ch, userStrokes) {
  const tpl = templateFor(ch);
  const user = prepare(userStrokes);
  if (!tpl || !user.length) return null;
  const strokes = user.map((u, i) => {
    const t = tpl[i];
    const fwd = t ? dist(u, t) : Infinity;
    const rev = t ? dist([...u].reverse(), t) : Infinity;
    if (fwd <= OK) return { index: i, status: "ok", note: "Đúng" };
    // nét này giống nét khác của chữ: viết sai thứ tự
    let best = -1;
    let bestD = Infinity;
    tpl.forEach((tt, j) => {
      const d = Math.min(dist(u, tt), dist([...u].reverse(), tt) + 0.02);
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    });
    if (rev <= OK) return { index: i, status: "reversed", note: "Viết ngược chiều nét" };
    if (best !== i && bestD <= OK) return { index: i, status: "order", note: `Nét này là nét thứ ${best + 1}`, expected: best };
    if (!t) return { index: i, status: "extra", note: "Thừa nét" };
    return { index: i, status: "shape", note: "Lệch hình hoặc vị trí" };
  });
  const ok = strokes.filter((s) => s.status === "ok").length;
  const score = Math.round((100 * ok) / Math.max(tpl.length, user.length));
  return { score, strokeCount: { user: user.length, expected: tpl.length }, strokes };
}

/** Tra chữ bằng nét vẽ (UC20.2): chữ gần nhất trong danh sách, ưu tiên đúng số nét. */
export function recognize(userStrokes, candidates, top = 8) {
  const user = prepare(userStrokes);
  if (!user.length || (!strokeData && !kanaData)) return [];
  const n = user.length;
  const scored = [];
  for (const ch of candidates) {
    const entry = entryOf(ch);
    if (!entry || Math.abs(entry.s.length - n) > 2) continue;
    const tpl = templateFor(ch);
    const m = Math.min(n, tpl.length);
    let s = 0;
    for (let i = 0; i < m; i++) s += Math.min(dist(user[i], tpl[i]), dist([...user[i]].reverse(), tpl[i]) + 0.04);
    s = s / m + 0.12 * Math.abs(tpl.length - n);
    scored.push({ ch, score: s });
  }
  return scored.sort((a, b) => a.score - b.score).slice(0, top);
}

export function strokesOf(ch) {
  return entryOf(ch);
}
