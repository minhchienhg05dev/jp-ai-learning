// Nạp dữ liệu Kanji và từ vựng (file tĩnh trong public/data, xem trang Nguồn dữ liệu).
// Mỗi cấp chia thành các nhóm nhỏ để luyện: Kanji 10 chữ một nhóm, từ vựng 50 từ một nhóm.
import { ALL_KANA, KANA_ROWS } from "./kana";

export const LEVELS = ["N5", "N4", "N3"];
export const KANJI_CHUNK = 10;
export const VOCAB_CHUNK = 50;

const cache = new Map();

async function loadJson(name) {
  if (!cache.has(name)) {
    cache.set(
      name,
      fetch(`/data/${name}.json`).then((r) => {
        if (!r.ok) throw new Error(`Không tải được dữ liệu ${name}`);
        return r.json();
      }),
    );
  }
  return cache.get(name);
}

export async function loadKanji(level) {
  const rows = await loadJson(`kanji-${level.toLowerCase()}`);
  return rows.map((k, i) => ({
    key: `kanji:${k.id}`,
    type: "kanji",
    level,
    group: `${level}-${Math.floor(i / KANJI_CHUNK) + 1}`,
    jp: k.c,
    hv: k.hv,
    vi: k.vi,
    on: k.on,
    kun: k.kun,
  }));
}

export async function loadVocab(level) {
  const rows = await loadJson(`vocab-${level.toLowerCase()}`);
  return rows.map((v, i) => ({
    key: `vocab:${v.id}`,
    type: "vocab",
    level,
    group: `${level}-${Math.floor(i / VOCAB_CHUNK) + 1}`,
    jp: v.w,
    reading: v.r,
    vi: v.vi,
  }));
}

// Các nhóm của một cấp: [{ id, from, to, items }]
export function chunk(items, size) {
  const groups = [];
  for (let i = 0; i < items.length; i += size) {
    const part = items.slice(i, i + size);
    groups.push({ id: part[0].group, from: i + 1, to: i + part.length, items: part });
  }
  return groups;
}

// Lấy toàn bộ mục theo danh sách nhóm đã chọn
export async function loadItems(dojo, groupIds) {
  if (dojo === "kana") {
    return { items: groupIds.flatMap((g) => KANA_ROWS[g]?.items || []), pool: ALL_KANA };
  }
  const levels = [...new Set(groupIds.map((g) => g.split("-")[0]))];
  const loader = dojo === "kanji" ? loadKanji : loadVocab;
  const all = (await Promise.all(levels.map(loader))).flat();
  const set = new Set(groupIds);
  return { items: all.filter((x) => set.has(x.group)), pool: all };
}
