// Tên tiếng Việt của các bộ thủ / bộ phận hay gặp trong Kanji N5 - N3 (dùng cho câu chuyện gợi nhớ, UC21).
// Bộ phận nào không có ở đây mà lại là một chữ Kanji trong khoá học thì lấy nghĩa của chữ đó.
export const RADICALS = {
  亻: "người", 人: "người", 儿: "chân người", 口: "miệng", 囗: "vòng vây", 日: "mặt trời", 月: "mặt trăng", 木: "cây",
  氵: "nước", 水: "nước", 冫: "băng", 言: "lời nói", 宀: "mái nhà", 一: "một", 二: "hai", 十: "mười", 扌: "tay", 手: "tay",
  心: "tim", 忄: "tim", 貝: "vỏ sò, tiền", 亠: "nắp đậy", 土: "đất", 女: "phụ nữ", 子: "đứa con", 糸: "sợi tơ", 刂: "con dao",
  刀: "con dao", 艹: "cỏ", 禾: "lúa", 米: "gạo", 力: "sức lực", 大: "to lớn", 小: "nhỏ", 彳: "bước đi", "⻌": "con đường",
  "⻖": "gò đất", 丿: "nét phẩy", 厶: "riêng tư", 目: "mắt", 見: "nhìn", 耳: "tai", 田: "ruộng", 灬: "lửa", 火: "lửa",
  頁: "cái đầu", 王: "vua", 玉: "ngọc", 又: "lại, bàn tay", 門: "cổng", 广: "mái hiên", 攵: "đánh, gõ", 八: "tám", 欠: "ngáp, thiếu",
  寺: "chùa", 斤: "cái rìu", 礻: "thần linh", 示: "thần linh", 隹: "chim", 卜: "bói", 冂: "khung", 牛: "con bò", 夂: "bước chậm",
  匕: "cái thìa", 夕: "buổi tối", 殳: "binh khí", 青: "xanh", 方: "phương hướng", 止: "dừng lại", 里: "làng", 白: "trắng",
  穴: "hang", 竹: "tre", 艮: "dừng, cứng", 士: "kẻ sĩ", 寸: "tấc", 立: "đứng", 歹: "xương tàn", 至: "đến", 干: "khô",
  尸: "thân người nằm", 工: "thợ", 皮: "da", 走: "chạy", 舌: "lưỡi", 疒: "bệnh", 石: "đá", 罒: "lưới", 耂: "người già",
  己: "bản thân", 飠: "ăn", 食: "ăn", 山: "núi", 千: "nghìn", 弋: "cọc", 几: "cái bàn", 凵: "cái hộp há miệng", 矢: "mũi tên",
  厂: "sườn núi", 夫: "chồng, đàn ông", 羊: "con dê", 弓: "cái cung", 生: "sống", 自: "tự mình", 音: "âm thanh", 車: "xe",
  馬: "ngựa", 魚: "cá", 鳥: "chim", 金: "kim loại", 雨: "mưa", 衣: "áo", 衤: "áo", 足: "chân", 角: "sừng", 皿: "cái đĩa",
  戈: "cây giáo", 毛: "lông", 气: "hơi", 黒: "đen", 長: "dài", 高: "cao", 行: "đi", 西: "phía tây", 牜: "con bò", 犭: "con thú",
  阝: "gò đất", 巾: "khăn", 黄: "vàng", 赤: "đỏ", 用: "dùng", 文: "văn", 古: "cũ", 正: "đúng",
};

/** Tên của một bộ phận: ưu tiên bảng bộ thủ, sau đó nghĩa của chữ Kanji cùng mặt chữ trong khoá học. */
export function partName(c, kanjiByChar) {
  if (RADICALS[c]) return RADICALS[c];
  const k = kanjiByChar?.[c];
  return k ? k.vi.split(/[,;]/)[0].trim() : "";
}
