// Nội dung bài 6 - 10 của chặng chữ cái: Katakana và tổng ôn. Cùng cấu trúc với bài Hiragana trong data.js
// (xem chú thích ở đầu file đó). Câu gợi nhớ và danh sách từ do nhóm tự viết; mỗi từ luyện đọc chỉ dùng chữ đã học.
// Cách đọc gần đúng (say) của chữ Katakana lấy theo chữ Hiragana cùng âm, ghép ở data.js.
import { toRomaji } from "wanakana";

// ---------------------------------------------------------------- Bài 6
const K06 = {
  intro:
    "Katakana là bảng chữ cứng, nét thẳng và gãy góc, dùng để viết từ mượn tiếng nước ngoài (コーヒー, テレビ), tên nước, tên người nước ngoài và tiếng động. Âm đọc giống hệt Hiragana, chỉ khác hình chữ. Bài này học 25 chữ: hàng ア, カ, サ, タ, ナ.",
  groups: [
    {
      title: "Hàng ア: a i u e o",
      note: "Năm nguyên âm, đọc giống あ い う え お. Nhiều chữ Katakana là một phần của chữ Hán, nên nét thẳng và ít nét hơn Hiragana.",
      items: [
        { k: "ア", r: "a", hint: "Lá cờ gấp khúc trên đầu, nét cong dài là cán cờ cắm xuống đất: cờ đổ, “Á!” → a." },
        { k: "イ", r: "i", hint: "Một người đứng nghiêng (bộ nhân đứng 亻): ít người → i." },
        { k: "ウ", r: "u", hint: "Giống う nhưng có thêm mái nhà: chim cu đậu trên mái → u." },
        { k: "エ", r: "e", hint: "Cái thang có hai bậc: leo nhiều mỏi chân, “ê ẩm” → e." },
        { k: "オ", r: "o", hint: "Chữ thập có nét hất ở chân: người dang tay vấp ngã, “Ô!” → o." },
      ],
      words: [],
    },
    {
      title: "Hàng カ: ka ki ku ke ko",
      note: "カ và キ rất giống か, き của Hiragana, chỉ bỏ bớt nét. Đọc giống か き く け こ.",
      items: [
        { k: "カ", r: "ka", hint: "Giống か nhưng bỏ giọt nước: cá đã lên bờ → ka." },
        { k: "キ", r: "ki", hint: "Giống き nhưng bỏ nét cong dưới: chiếc chìa khoá (key) → ki." },
        { k: "ク", r: "ku", hint: "Mỏ chim nhìn nghiêng có thêm nét che đầu: chim cu → ku." },
        { k: "ケ", r: "ke", hint: "Như chữ K viết nghiêng còn thiếu nét: K → ke." },
        { k: "コ", r: "ko", hint: "Hai nét làm thành góc vuông như cái cốc đặt nằm: cốc → ko." },
      ],
      words: [
        { w: "ココア", vi: "ca cao (đồ uống)" },
        { w: "カカオ", vi: "hạt ca cao" },
        { w: "キウイ", vi: "quả kiwi" },
        { w: "エコ", vi: "thân thiện môi trường (eco)" },
        { w: "イカ", vi: "con mực" },
      ],
    },
    {
      title: "Hàng サ: sa shi su se so",
      note: "シ đọc “shi”. Chú ý シ (shi) và ソ (so): chỉ khác hướng nét, sẽ gặp lại ở phần chữ dễ nhầm.",
      items: [
        { k: "サ", r: "sa", hint: "Hai cột chống lên thanh ngang như cái sạp hàng → sa." },
        { k: "シ", r: "shi", hint: "Hai giọt nước nằm ngang bên trái, nét dài hất từ dưới lên như nụ cười mỉm → shi." },
        { k: "ス", r: "su", hint: "Người dang chân chạy vội: “Sư phụ chạy!” → su." },
        { k: "セ", r: "se", hint: "Giống せ của Hiragana: thanh ngang và nét gập như càng xe → se." },
        { k: "ソ", r: "so", hint: "Một chấm và một nét dài kéo từ trên xuống như cái xô đổ nước → so." },
      ],
      words: [
        { w: "アイス", vi: "kem (ice)" },
        { w: "スイス", vi: "Thụy Sĩ" },
        { w: "オアシス", vi: "ốc đảo" },
        { w: "アクセス", vi: "truy cập (access)" },
        { w: "スカイ", vi: "bầu trời (sky)" },
      ],
    },
    {
      title: "Hàng タ: ta chi tsu te to",
      note: "チ đọc “chi”, ツ đọc “tsu” giống ち, つ. ツ trông giống シ: hai giọt nước của ツ đứng dọc, nét dài kéo từ trên xuống.",
      items: [
        { k: "タ", r: "ta", hint: "Giống ク nhưng có thêm nét chéo ở trong như dấu ta đánh dấu → ta." },
        { k: "チ", r: "chi", hint: "Giống chữ Hán 千 (nghìn) đội nón: tiêu nghìn đồng → chi." },
        { k: "ツ", r: "tsu", hint: "Hai giọt nước đứng dọc ở trên, nét dài ập từ trên xuống như sóng tsunami → tsu." },
        { k: "テ", r: "te", hint: "Một nét ngang trên cây cột chữ T như ăng-ten → te." },
        { k: "ト", r: "to", hint: "Giống と bỏ phần cong: cột đứng có một nhánh → to." },
      ],
      words: [
        { w: "テスト", vi: "bài kiểm tra" },
        { w: "テキスト", vi: "sách giáo khoa" },
        { w: "タコス", vi: "món tacos" },
        { w: "ストア", vi: "cửa hàng (store)" },
        { w: "コスト", vi: "chi phí" },
      ],
    },
    {
      title: "Hàng ナ: na ni nu ne no",
      note: "ニ giống chữ Hán 二 (hai), ヌ giống ス nhưng có thêm nét chéo. Học xong lượt này là viết được từ カタカナ.",
      items: [
        { k: "ナ", r: "na", hint: "Chữ thập nghiêng như một cây na nhỏ → na." },
        { k: "ニ", r: "ni", hint: "Hai nét ngang như chữ Hán 二 (hai, đọc ni) → ni." },
        { k: "ヌ", r: "nu", hint: "Giống ス có thêm nét chéo cắt qua như nút buộc dây → nu." },
        { k: "ネ", r: "ne", hint: "Mái nhà, chữ thập và hai chân: con mèo (ねこ) ngồi → ne." },
        { k: "ノ", r: "no", hint: "Chỉ một nét phẩy, không có gì thêm: “No!” → no." },
      ],
      words: [
        { w: "カタカナ", vi: "chữ Katakana" },
        { w: "テニス", vi: "quần vợt" },
        { w: "ネクタイ", vi: "cà vạt" },
        { w: "サウナ", vi: "phòng xông hơi" },
        { w: "ナイス", vi: "tuyệt (nice)" },
      ],
    },
  ],
  pairs: [
    ["シ", "ツ"],
    ["ス", "ヌ"],
    ["チ", "テ"],
    ["ク", "タ"],
    ["ソ", "ノ"],
  ],
};

// ---------------------------------------------------------------- Bài 7
const K07 = {
  intro: "Các hàng còn lại của bảng Katakana cơ bản: ハ, マ, ヤ, ラ, ワ và ン. Cuối bài luyện kỹ những cặp hay nhầm nhất: シ/ツ, ソ/ン.",
  groups: [
    {
      title: "Hàng ハ: ha hi fu he ho",
      note: "ヘ của Katakana viết gần như y hệt へ của Hiragana. フ đọc “fu”: thổi nhẹ hơi qua hai môi.",
      items: [
        { k: "ハ", r: "ha", hint: "Hai nét toả ra như cái miệng đang cười “ha ha” → ha." },
        { k: "ヒ", r: "hi", hint: "Như cái thìa nằm nghiêng, người cười khúc khích “hi hi” → hi." },
        { k: "フ", r: "fu", hint: "Một nét ngang gập xuống như cái móc, giống phần trên của ふ: thổi phù → fu." },
        { k: "ヘ", r: "he", hint: "Giống hệt へ của Hiragana: mái nhà nghỉ hè → he." },
        { k: "ホ", r: "ho", hint: "Chữ thập có hai chấm hai bên như cây thông phủ tuyết, lạnh quá bị ho → ho." },
      ],
      words: [
        { w: "ヘア", vi: "tóc (hair)" },
        { w: "ホスト", vi: "chủ nhà (host)" },
        { w: "ハイテク", vi: "công nghệ cao" },
      ],
    },
    {
      title: "Hàng マ: ma mi mu me mo",
      note: "メ giống め nhưng không có đuôi cong, モ giống も nhưng nét đứng thẳng. ミ là ba nét chéo song song.",
      items: [
        { k: "マ", r: "ma", hint: "Nét ngang gập xuống và một chấm như cái mặt nạ (mask) → ma." },
        { k: "ミ", r: "mi", hint: "Ba nét chéo như ba sợi mì → mi." },
        { k: "ム", r: "mu", hint: "Hình tam giác có đuôi như cái mũ chóp → mu." },
        { k: "メ", r: "me", hint: "Hai nét bắt chéo như con mắt nhắm vì mê ngủ, giống め mà không có đuôi → me." },
        { k: "モ", r: "mo", hint: "Giống も nhưng nét đứng thẳng không cong: lưỡi câu → mo." },
      ],
      words: [
        { w: "トマト", vi: "cà chua" },
        { w: "マスク", vi: "khẩu trang" },
        { w: "アニメ", vi: "phim hoạt hình" },
        { w: "メモ", vi: "ghi chú" },
        { w: "ハム", vi: "giăm bông" },
        { w: "メキシコ", vi: "Mexico" },
      ],
    },
    {
      title: "Hàng ヤ và ワ: ya yu yo wa wo",
      note: "ヤ giống や. ヲ chỉ dùng làm trợ từ và gần như không gặp trong từ Katakana: chỉ cần nhận ra được.",
      items: [
        { k: "ヤ", r: "ya", hint: "Giống や của Hiragana, bớt nét: người cúi chào “dạ” → ya." },
        { k: "ユ", r: "yu", hint: "Nét gập và nét ngang dài ở đáy như cái bồn tắm nước nóng (ゆ) → yu." },
        { k: "ヨ", r: "yo", hint: "Ba ngón tay giơ ra chào “Yo!” (giống chữ E quay ngược) → yo." },
        { k: "ワ", r: "wa", hint: "Giống ウ nhưng không có dấu trên đầu: cái miệng há ra khóc “oa” → wa." },
        { k: "ヲ", r: "wo", hint: "Giống フ có thêm nét ngang ở giữa. Đọc như オ, rất hiếm gặp." },
      ],
      words: [
        { w: "タイヤ", vi: "lốp xe" },
        { w: "ハワイ", vi: "Hawaii" },
        { w: "ヨコハマ", vi: "Yokohama" },
        { w: "ワカメ", vi: "rong biển wakame" },
      ],
    },
    {
      title: "Hàng ラ và ン: ra ri ru re ro n",
      note: "ン và ソ chỉ khác hướng nét: nét dài của ン hất từ dưới lên, của ソ kéo từ trên xuống. ロ giống chữ Hán 口 (cái miệng).",
      items: [
        { k: "ラ", r: "ra", hint: "Nét ngang ngắn đặt trên chữ フ như cái ghế kê ra hiên → ra." },
        { k: "リ", r: "ri", hint: "Giống り: hai cọng lúa, cọng phải dài hơn → ri." },
        { k: "ル", r: "ru", hint: "Hai chân, chân phải đá hất lên: chạy rượt → ru." },
        { k: "レ", r: "re", hint: "Một nét đứng rồi rẽ hất lên → re." },
        { k: "ロ", r: "ro", hint: "Hình vuông như cái rổ → ro." },
        { k: "ン", r: "n", hint: "Một chấm và nét dài hất từ dưới lên → n. Ngược hướng với ソ." },
      ],
      words: [
        { w: "カメラ", vi: "máy ảnh" },
        { w: "ホテル", vi: "khách sạn" },
        { w: "レモン", vi: "quả chanh vàng" },
        { w: "ミルク", vi: "sữa" },
        { w: "レストラン", vi: "nhà hàng" },
        { w: "トイレ", vi: "nhà vệ sinh" },
        { w: "ワイン", vi: "rượu vang" },
        { w: "メロン", vi: "dưa lưới" },
      ],
    },
  ],
  pairs: [
    ["シ", "ツ", "ソ", "ン"],
    ["ソ", "ン"],
    ["ク", "ワ", "ウ"],
    ["コ", "ユ", "ロ"],
    ["ナ", "メ"],
    ["ア", "マ"],
  ],
};

// ---------------------------------------------------------------- Bài 8: âm đục, dấu ー, âm ngắt ッ, âm ghép
const kataItem = (k, base, mark) => ({ k, r: toRomaji(k), base, hint: `${base} thêm dấu ${mark} → ${toRomaji(k)}` });
const dakuGroup = (title, chars, note, words) => ({
  title,
  note,
  items: [...chars].map((ch) => {
    const p = "パピプペポ".includes(ch);
    return kataItem(ch, String.fromCharCode(ch.charCodeAt(0) - (p ? 2 : 1)), p ? "゜" : "゛");
  }),
  words,
});
const BIG = { ャ: "ヤ", ュ: "ユ", ョ: "ヨ" };
const yoonGroup = (title, keys, note, words) => ({
  title,
  note,
  items: keys.split(" ").map((k) => ({
    k,
    r: toRomaji(k),
    hint: `${k[0]} + ${k[1]} nhỏ → ${toRomaji(k)} (đọc liền thành một âm)`,
    alt: [k[0] + BIG[k[1]]],
  })),
  words,
});

const K08 = {
  intro:
    "Katakana dùng đúng các quy tắc đã học ở Hiragana: thêm ゛ thành âm đục, thêm ゜ thành âm p, chữ ャ ュ ョ viết nhỏ để ghép âm, ッ nhỏ để ngắt. Điểm mới duy nhất: trường âm của Katakana viết bằng dấu gạch ー thay vì thêm nguyên âm.",
  write: 2,
  groups: [
    dakuGroup("Âm đục ガ, ザ, ダ", "ガギグゲゴザジズゼゾダデド", "カ + ゛ → ガ, サ + ゛ → ザ, タ + ゛ → ダ. ヂ, ヅ rất hiếm nên bỏ qua: “ji”, “zu” gần như luôn viết ジ, ズ.", [
      { w: "ガス", vi: "ga, khí đốt" },
      { w: "ドア", vi: "cửa" },
      { w: "ガイド", vi: "hướng dẫn viên" },
      { w: "ダンス", vi: "khiêu vũ" },
      { w: "ジム", vi: "phòng tập gym" },
      { w: "ラジオ", vi: "radio" },
      { w: "デザイン", vi: "thiết kế" },
      { w: "サイズ", vi: "kích cỡ" },
    ]),
    dakuGroup("Âm ba và pa: バ, パ", "バビブベボパピプペポ", "ハ + ゛ → バ (b), ハ + ゜ → パ (p). Từ mượn có âm v thường viết bằng hàng バ: テレビ (TV).", [
      { w: "バス", vi: "xe buýt" },
      { w: "テレビ", vi: "ti vi" },
      { w: "パン", vi: "bánh mì" },
      { w: "ペン", vi: "bút bi" },
      { w: "ピアノ", vi: "đàn piano" },
      { w: "ボタン", vi: "cái nút" },
      { w: "ポスト", vi: "hòm thư" },
      { w: "パンダ", vi: "gấu trúc" },
    ]),
    {
      title: "Trường âm ー",
      kind: "word",
      note: "Katakana kéo dài nguyên âm bằng dấu gạch ー (viết ngang khi viết ngang, viết dọc khi viết dọc). Có ー hay không là ra từ khác: ビル (toà nhà) ≠ ビール (bia).",
      items: [
        { k: "コーヒー", vi: "cà phê", alt: ["コヒー"] },
        { k: "ケーキ", vi: "bánh ngọt", alt: ["ケキ"] },
        { k: "ノート", vi: "quyển vở", alt: ["ノト"] },
        { k: "ビール", vi: "bia", alt: ["ビル"] },
        { k: "スーパー", vi: "siêu thị", alt: ["スパー"] },
        { k: "ゲーム", vi: "trò chơi", alt: ["ゲム"] },
        { k: "カード", vi: "cái thẻ", alt: ["カド"] },
        { k: "メール", vi: "thư điện tử", alt: ["メル"] },
      ],
    },
    {
      title: "Âm ngắt ッ",
      kind: "word",
      note: "ッ viết nhỏ: dừng một nhịp rồi bật mạnh phụ âm sau, giống っ của Hiragana. Từ mượn có phụ âm đôi hoặc âm cuối bật mạnh thường có ッ: bed → ベッド.",
      items: [
        { k: "ベッド", vi: "cái giường", alt: ["ベド"] },
        { k: "ポケット", vi: "túi áo", alt: ["ポケト"] },
        { k: "チケット", vi: "vé", alt: ["チケト"] },
        { k: "ネット", vi: "mạng internet", alt: ["ネト"] },
        { k: "カップ", vi: "cái cốc", alt: ["カプ"] },
        { k: "サッカー", vi: "bóng đá", alt: ["サカー"] },
        { k: "ロボット", vi: "người máy", alt: ["ロボト"] },
      ],
    },
    yoonGroup(
      "Âm ghép キャ, シャ, チャ, ジャ",
      "キャ キュ キョ シャ シュ ショ チャ チュ チョ ジャ ジュ ジョ",
      "Giống Hiragana: chữ cột i + ャ ュ ョ viết nhỏ đọc liền thành một âm. Viết to シヤ thì đọc hai âm shi-ya.",
      [
        { w: "シャツ", vi: "áo sơ mi" },
        { w: "ジャム", vi: "mứt" },
        { w: "ジュース", vi: "nước ép" },
        { w: "シャワー", vi: "vòi hoa sen" },
        { w: "キャンプ", vi: "cắm trại" },
        { w: "チョコレート", vi: "sô-cô-la" },
        { w: "ジョギング", vi: "chạy bộ" },
        { w: "キャベツ", vi: "bắp cải" },
      ],
    ),
  ],
  pairs: [
    ["ハ", "バ", "パ"],
    ["ソ", "ゾ"],
    ["ツ", "ズ"],
    ["ビル", "ビール"],
    ["シャ", "シヤ"],
  ],
};

// ---------------------------------------------------------------- Bài 9: âm mượn tiếng nước ngoài
// Các tổ hợp chỉ có trong Katakana: chữ thường + ァ ィ ゥ ェ ォ viết nhỏ, ghép thành âm tiếng Nhật vốn không có.
const SMALL_BIG = { ァ: "ア", ィ: "イ", ゥ: "ウ", ェ: "エ", ォ: "オ" };
const borrowGroup = (title, pairs, note, words) => ({
  title,
  note,
  items: pairs.split(" ").map((p) => {
    const [k, r, say] = p.split(":");
    return { k, r, say, hint: `${k[0]} + ${k[1]} nhỏ → ${r}. Viết to ${k[0] + SMALL_BIG[k[1]]} thì đọc thành hai âm.`, alt: [k[0] + SMALL_BIG[k[1]]] };
  }),
  words,
});

const K09 = {
  intro:
    "Tiếng Nhật vốn không có các âm fa, ti, we, she… nên Katakana ghép một chữ thường với ァ ィ ゥ ェ ォ viết nhỏ để ghi âm tiếng nước ngoài. Bài này không có hình chữ mới, chỉ là cách ghép mới.",
  write: 0,
  groups: [
    borrowGroup("Âm f: ファ フィ フェ フォ", "ファ:fa:pha フィ:fi:phi フェ:fe:phê フォ:fo:phô", "フ + nguyên âm nhỏ → âm f với nguyên âm đó. フ đứng một mình vẫn đọc fu.", [
      { w: "カフェ", vi: "quán cà phê" },
      { w: "ファイル", vi: "tệp, tập hồ sơ" },
      { w: "フォーク", vi: "cái nĩa" },
      { w: "フィルム", vi: "cuộn phim" },
      { w: "ソファ", vi: "ghế sô-pha" },
    ]),
    borrowGroup("Âm ti, di, tu: ティ ディ トゥ", "ティ:ti:ti ディ:di:đi トゥ:tu:tu", "テ + ィ nhỏ → ti (チ là chi), デ + ィ nhỏ → di (ジ là ji), ト + ゥ nhỏ → tu (ツ là tsu).", [
      { w: "パーティー", vi: "bữa tiệc" },
      { w: "ティッシュ", vi: "khăn giấy" },
      { w: "メロディー", vi: "giai điệu" },
      { w: "タトゥー", vi: "hình xăm" },
      { w: "ディナー", vi: "bữa tối (dinner)" },
    ]),
    borrowGroup("Âm we, she, je, che", "ウィ:wi:uy ウェ:we:uê ウォ:wo:uô シェ:she:sê ジェ:je:giê チェ:che:chê", "ウ + nguyên âm nhỏ → âm w. シ, ジ, チ + ェ nhỏ → she, je, che (tiếng Nhật vốn chỉ có shi, ji, chi).", [
      { w: "ウェブ", vi: "trang web" },
      { w: "ハロウィン", vi: "lễ Halloween" },
      { w: "シェフ", vi: "đầu bếp" },
      { w: "チェック", vi: "kiểm tra" },
      { w: "ウォッカ", vi: "rượu vodka" },
      { w: "ジェット", vi: "máy bay phản lực" },
    ]),
    {
      title: "Đọc từ mượn dài",
      kind: "word",
      note: "Từ mượn dài ghép đủ các quy tắc: trường âm ー, âm ngắt ッ, âm ghép. Đọc theo từng nhịp, đừng bỏ sót ー hay ッ.",
      items: [
        { k: "アイスクリーム", vi: "kem", alt: ["アイスクリム"] },
        { k: "インターネット", vi: "internet", alt: ["インタネット"] },
        { k: "スマートフォン", vi: "điện thoại thông minh", alt: ["スマトフォン"] },
        { k: "コンピューター", vi: "máy tính", alt: ["コンピュタ"] },
        { k: "エレベーター", vi: "thang máy", alt: ["エレベタ"] },
        { k: "ハンバーガー", vi: "bánh hamburger", alt: ["ハンバガー"] },
        { k: "コンビニ", vi: "cửa hàng tiện lợi", alt: ["コンビーニ"] },
      ],
    },
  ],
  pairs: [
    ["チ", "ティ"],
    ["ジ", "ディ"],
    ["ツ", "トゥ"],
    ["フ", "ファ", "フォ"],
    ["シ", "シェ"],
  ],
};

// ---------------------------------------------------------------- Bài 10: tổng ôn
// Lượt kind "word" có thể ghi r (cách đọc đúng) và altR (cách đọc sai hay gặp) khi wanakana đọc theo mặt chữ.
const K10 = {
  intro:
    "Bài cuối chặng: đọc chữ trong đời sống (biển chỉ dẫn, thực đơn), cách đọc riêng của は, へ, を khi làm trợ từ, rồi bài kiểm tra trộn cả Hiragana lẫn Katakana. Qua bài này là bắt đầu tuyến ngữ pháp N5.",
  write: 0,
  final: true,
  groups: [
    {
      title: "Biển chỉ dẫn ở nhà ga",
      kind: "word",
      note: "Ở Nhật, biển chỉ dẫn thường có chữ Hán kèm Hiragana hoặc Katakana. Đọc được phần kana là đã đoán được đường đi.",
      items: [
        { k: "でぐち", vi: "lối ra", alt: ["いりぐち"] },
        { k: "いりぐち", vi: "lối vào", alt: ["でぐち"] },
        { k: "トイレ", vi: "nhà vệ sinh" },
        { k: "きっぷうりば", vi: "quầy bán vé", alt: ["きぷうりば"] },
        { k: "のりば", vi: "chỗ lên tàu, xe" },
        { k: "エレベーター", vi: "thang máy" },
        { k: "コインロッカー", vi: "tủ gửi đồ dùng xu" },
        { k: "タクシーのりば", vi: "bến taxi" },
      ],
    },
    {
      title: "Đọc thực đơn",
      kind: "word",
      note: "Thực đơn trộn cả hai bảng chữ: món Nhật thường viết Hiragana, món nước ngoài viết Katakana.",
      items: [
        { k: "ラーメン", vi: "mì ramen", alt: ["ラメン"] },
        { k: "カレーライス", vi: "cơm cà ri", alt: ["カレライス"] },
        { k: "サラダ", vi: "sa lát" },
        { k: "ぎゅうどん", vi: "cơm thịt bò", alt: ["ぎゅどん"] },
        { k: "おちゃ", vi: "trà xanh", alt: ["おちや"] },
        { k: "コーヒー", vi: "cà phê" },
        { k: "ジュース", vi: "nước ép" },
        { k: "みず", vi: "nước lọc" },
      ],
    },
    {
      title: "Trợ từ は, へ, を",
      kind: "word",
      note: "Khi làm trợ từ, は đọc là “wa”, へ đọc là “e”, を đọc là “o”. Câu chào こんにちは, こんばんは cũng kết thúc bằng は đọc “wa”. Ở những chỗ khác は vẫn đọc “ha”.",
      items: [
        { k: "こんにちは", r: "konnichiwa", altR: ["konnichiha"], vi: "xin chào (ban ngày)" },
        { k: "こんばんは", r: "konbanwa", altR: ["konbanha"], vi: "chào buổi tối" },
        { k: "わたしは", r: "watashi wa", altR: ["watashi ha"], vi: "tôi thì…" },
        { k: "これは ほんです", r: "kore wa hon desu", altR: ["kore ha hon desu"], vi: "đây là quyển sách" },
        { k: "がっこうへ いきます", r: "gakkou e ikimasu", altR: ["gakkou he ikimasu"], vi: "đi đến trường" },
        { k: "みずを のみます", r: "mizu o nomimasu", altR: ["mizu wo nomimasu"], vi: "uống nước" },
        { k: "パンを たべます", r: "pan o tabemasu", altR: ["pan wo tabemasu"], vi: "ăn bánh mì" },
        { k: "はな", r: "hana", altR: ["wana"], vi: "hoa (は ở đây không phải trợ từ, đọc ha)" },
      ],
    },
  ],
  pairs: [
    ["シ", "ツ", "ソ", "ン"],
    ["ぬ", "め"],
    ["る", "ろ"],
    ["ク", "ワ"],
    ["わ", "れ", "ね"],
  ],
};

export const KATAKANA_LESSONS = {
  N5_K06: { script: "katakana", ...K06 },
  N5_K07: { script: "katakana", ...K07 },
  N5_K08: { script: "katakana", ...K08 },
  N5_K09: { script: "katakana", ...K09 },
  N5_K10: { script: "mixed", ...K10 },
};

// Nghĩa của từ trong cặp dễ nhầm (hiện sau khi trả lời)
export const KATAKANA_PAIR_MEANING = { ビル: "toà nhà", ビール: "bia" };
