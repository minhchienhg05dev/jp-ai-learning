// Danh sách thành tích. test(state, lastSession) trả về true khi đạt.
import { ALL_KANA } from "./kana";

const learned = (st) => Boolean(st && st.c >= 2 && st.s >= 1);
const allLearned = (state, items) => items.every((x) => learned(state.items[x.key]));
const countPrefix = (state, prefix) => Object.entries(state.items).filter(([k, v]) => k.startsWith(prefix) && learned(v)).length;

const HIRA_BASIC = ALL_KANA.filter((x) => x.script === "h" && /^h-(a|ka|sa|ta|na|ha|ma|ya|ra|wa)$/.test(x.group));
const KATA_BASIC = ALL_KANA.filter((x) => x.script === "k" && /^k-(a|ka|sa|ta|na|ha|ma|ya|ra|wa)$/.test(x.group));

function streak(state) {
  const p = (n) => String(n).padStart(2, "0");
  const key = (d) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  let n = 0;
  const d = new Date();
  if (!state.days[key(d)]) d.setDate(d.getDate() - 1);
  while (state.days[key(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export const ACHIEVEMENTS = [
  { id: "first-ride", icon: "TrainFront", name: "Chuyến tàu đầu tiên", desc: "Hoàn thành lượt luyện đầu tiên.", test: (s) => s.sessions.length >= 1 },
  { id: "correct-100", icon: "Check", name: "Một trăm câu đúng", desc: "Trả lời đúng tổng cộng 100 câu.", test: (s) => s.totals.correct >= 100 },
  { id: "correct-1000", icon: "CheckCheck", name: "Một nghìn câu đúng", desc: "Trả lời đúng tổng cộng 1.000 câu.", test: (s) => s.totals.correct >= 1000 },
  { id: "combo-10", icon: "Zap", name: "Tàu nhanh", desc: "Đúng 10 câu liên tiếp trong một lượt.", test: (s, l) => l.bestCombo >= 10 },
  { id: "combo-30", icon: "Zap", name: "Tàu tốc hành", desc: "Đúng 30 câu liên tiếp trong một lượt.", test: (s, l) => l.bestCombo >= 30 },
  { id: "combo-50", icon: "Rocket", name: "Shinkansen", desc: "Đúng 50 câu liên tiếp trong một lượt.", test: (s, l) => l.bestCombo >= 50 },
  { id: "perfect", icon: "Target", name: "Đúng giờ từng giây", desc: "Một lượt từ 10 câu trở lên, không sai câu nào.", test: (s, l) => l.total >= 10 && l.correct === l.total },
  { id: "speed", icon: "Timer", name: "Nhanh như chớp", desc: "Lượt từ 20 câu, trung bình dưới 2 giây một câu, đúng từ 90%.", test: (s, l) => l.total >= 20 && l.avgMs < 2000 && l.correct / l.total >= 0.9 },
  { id: "blitz-30", icon: "Hourglass", name: "Sáu mươi giây", desc: "Đúng từ 30 câu trong thử thách 60 giây.", test: (s, l) => l.timed && l.correct >= 30 },
  { id: "hiragana", icon: "Languages", name: "Thuộc bảng Hiragana", desc: "Thuộc toàn bộ 46 chữ Hiragana cơ bản.", test: (s) => allLearned(s, HIRA_BASIC) },
  { id: "katakana", icon: "Languages", name: "Thuộc bảng Katakana", desc: "Thuộc toàn bộ 46 chữ Katakana cơ bản.", test: (s) => allLearned(s, KATA_BASIC) },
  { id: "kana-all", icon: "Award", name: "Trọn bộ Kana", desc: "Thuộc cả 208 chữ Kana, gồm biến âm và âm ghép.", test: (s) => allLearned(s, ALL_KANA) },
  { id: "kanji-20", icon: "PenLine", name: "Hai mươi chữ Hán", desc: "Thuộc 20 chữ Kanji.", test: (s) => countPrefix(s, "kanji:") >= 20 },
  { id: "kanji-n5", icon: "Flag", name: "Ga cuối Kanji N5", desc: "Thuộc cả 80 chữ Kanji N5.", test: (s) => countPrefix(s, "kanji:N5-") >= 80 },
  { id: "kanji-200", icon: "Mountain", name: "Hai trăm chữ Hán", desc: "Thuộc 200 chữ Kanji.", test: (s) => countPrefix(s, "kanji:") >= 200 },
  { id: "vocab-100", icon: "BookOpen", name: "Một trăm từ", desc: "Thuộc 100 từ vựng.", test: (s) => countPrefix(s, "vocab:") >= 100 },
  { id: "vocab-500", icon: "Library", name: "Năm trăm từ", desc: "Thuộc 500 từ vựng.", test: (s) => countPrefix(s, "vocab:") >= 500 },
  { id: "streak-3", icon: "CalendarCheck", name: "Ba ngày liền", desc: "Luyện tập 3 ngày liên tiếp.", test: (s) => streak(s) >= 3 },
  { id: "streak-7", icon: "CalendarRange", name: "Một tuần không nghỉ", desc: "Luyện tập 7 ngày liên tiếp.", test: (s) => streak(s) >= 7 },
  { id: "streak-30", icon: "Medal", name: "Một tháng trên tàu", desc: "Luyện tập 30 ngày liên tiếp.", test: (s) => streak(s) >= 30 },
  { id: "all-modes", icon: "Shuffle", name: "Đủ năm cách đi", desc: "Thử đủ năm chế độ luyện tập.", test: (s) => ["pick", "reverse", "input", "reverse-input", "listen"].every((m) => s.modes[m]) },
  { id: "listener", icon: "Headphones", name: "Đôi tai nhạy", desc: "Đúng 50 câu ở chế độ Nghe và chọn.", test: (s) => (s.totals.listenCorrect || 0) >= 50 },
  { id: "night", icon: "Moon", name: "Chuyến tàu đêm", desc: "Hoàn thành một lượt sau 22 giờ.", test: () => new Date().getHours() >= 22 },
  { id: "early", icon: "Sunrise", name: "Chuyến tàu sớm", desc: "Hoàn thành một lượt trước 6 giờ sáng.", test: () => new Date().getHours() < 6 },
];
