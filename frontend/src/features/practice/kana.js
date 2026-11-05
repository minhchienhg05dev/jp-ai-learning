// Bảng chữ Kana: cơ bản (gojūon), biến âm (dakuten, handakuten), âm ghép (yōon).
// Mỗi hàng là một nhóm luyện tập. Romaji theo kiểu Hepburn.

const BASIC = [
  ["a", "あいうえお", "アイウエオ", "a i u e o"],
  ["ka", "かきくけこ", "カキクケコ", "ka ki ku ke ko"],
  ["sa", "さしすせそ", "サシスセソ", "sa shi su se so"],
  ["ta", "たちつてと", "タチツテト", "ta chi tsu te to"],
  ["na", "なにぬねの", "ナニヌネノ", "na ni nu ne no"],
  ["ha", "はひふへほ", "ハヒフヘホ", "ha hi fu he ho"],
  ["ma", "まみむめも", "マミムメモ", "ma mi mu me mo"],
  ["ya", "やゆよ", "ヤユヨ", "ya yu yo"],
  ["ra", "らりるれろ", "ラリルレロ", "ra ri ru re ro"],
  ["wa", "わをん", "ワヲン", "wa wo n"],
];

const DAKUTEN = [
  ["ga", "がぎぐげご", "ガギグゲゴ", "ga gi gu ge go"],
  ["za", "ざじずぜぞ", "ザジズゼゾ", "za ji zu ze zo"],
  ["da", "だぢづでど", "ダヂヅデド", "da ji zu de do"],
  ["ba", "ばびぶべぼ", "バビブベボ", "ba bi bu be bo"],
  ["pa", "ぱぴぷぺぽ", "パピプペポ", "pa pi pu pe po"],
];

const YOON = [
  ["kya", "きゃ きゅ きょ", "キャ キュ キョ", "kya kyu kyo"],
  ["sha", "しゃ しゅ しょ", "シャ シュ ショ", "sha shu sho"],
  ["cha", "ちゃ ちゅ ちょ", "チャ チュ チョ", "cha chu cho"],
  ["nya", "にゃ にゅ にょ", "ニャ ニュ ニョ", "nya nyu nyo"],
  ["hya", "ひゃ ひゅ ひょ", "ヒャ ヒュ ヒョ", "hya hyu hyo"],
  ["mya", "みゃ みゅ みょ", "ミャ ミュ ミョ", "mya myu myo"],
  ["rya", "りゃ りゅ りょ", "リャ リュ リョ", "rya ryu ryo"],
  ["gya", "ぎゃ ぎゅ ぎょ", "ギャ ギュ ギョ", "gya gyu gyo"],
  ["ja", "じゃ じゅ じょ", "ジャ ジュ ジョ", "ja ju jo"],
  ["bya", "びゃ びゅ びょ", "ビャ ビュ ビョ", "bya byu byo"],
  ["pya", "ぴゃ ぴゅ ぴょ", "ピャ ピュ ピョ", "pya pyu pyo"],
];

function split(chars) {
  return chars.includes(" ") ? chars.split(" ") : [...chars];
}

function build(script, sectionId, sectionName, rows) {
  const idx = script === "h" ? 1 : 2;
  return {
    id: `${script}-${sectionId}`,
    name: sectionName,
    rows: rows.map((r) => {
      const chars = split(r[idx]);
      const romaji = r[3].split(" ");
      return {
        id: `${script}-${r[0]}`,
        label: chars[0],
        items: chars.map((c, i) => ({
          key: `kana:${c}`,
          type: "kana",
          script,
          jp: c,
          romaji: romaji[i],
          group: `${script}-${r[0]}`,
        })),
      };
    }),
  };
}

export const KANA = {
  h: {
    id: "h",
    name: "Hiragana",
    jp: "ひらがな",
    sections: [build("h", "basic", "Cơ bản", BASIC), build("h", "dakuten", "Biến âm", DAKUTEN), build("h", "yoon", "Âm ghép", YOON)],
  },
  k: {
    id: "k",
    name: "Katakana",
    jp: "カタカナ",
    sections: [build("k", "basic", "Cơ bản", BASIC), build("k", "dakuten", "Biến âm", DAKUTEN), build("k", "yoon", "Âm ghép", YOON)],
  },
};

export const KANA_ROWS = Object.fromEntries(
  Object.values(KANA).flatMap((s) => s.sections.flatMap((sec) => sec.rows.map((r) => [r.id, r]))),
);

export const ALL_KANA = Object.values(KANA_ROWS).flatMap((r) => r.items);
