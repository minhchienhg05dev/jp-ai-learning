// Nội dung chặng chữ cái (migration 005): bảng chữ, cách đọc gần đúng bằng tiếng Việt, câu gợi nhớ, cặp chữ dễ nhầm,
// từ để luyện đọc. Nội dung cố định ở đây (không qua trang soạn bài của admin), backend chỉ lưu tiến độ.
// Câu gợi nhớ và danh sách từ do nhóm tự viết. Mỗi từ luyện đọc chỉ dùng chữ đã học tới lượt đó.
//
// Một bài = nhiều lượt (group). Mỗi lượt học 5 chữ (âm ghép: 9 - 12 chữ) theo vòng:
//   xem chữ -> nhận chữ -> nghe chọn chữ -> tập viết -> ôn trộn chữ cũ -> đọc từ.
// Cuối bài: phân biệt chữ dễ nhầm -> bài kiểm tra (đạt ngưỡng của chặng thì mở bài sau).
//
// Trường của một chữ: k (chữ), r (romaji Hepburn), say (đọc gần đúng theo tiếng Việt), hint (câu gợi nhớ),
// alt (chữ, từ dễ nghe nhầm, dùng làm phương án nhiễu).
// Lượt kind "word": học quy tắc qua từ (âm ngắt, trường âm), mỗi mục là một từ có vi (nghĩa).
import { toRomaji } from "wanakana";
import { KATAKANA_LESSONS, KATAKANA_PAIR_MEANING } from "./data_katakana";

// ---------------------------------------------------------------- Bài 1
const K01 = {
  intro:
    "Hiragana là bảng chữ mềm, dùng để viết đuôi động từ, trợ từ và những từ chưa có Kanji. Bài này học 15 chữ đầu: 5 nguyên âm và hai hàng か, さ.",
  groups: [
    {
      title: "Hàng あ: 5 nguyên âm",
      note: "Năm nguyên âm là gốc của cả bảng: các chữ khác đều là một phụ âm ghép với một trong năm âm này. う đọc gần “ư”, え gần “ê”, お gần “ô”.",
      items: [
        { k: "あ", r: "a", say: "a", hint: "Dấu cộng bị một vòng tròn cuộn quanh, ai thấy cũng thốt lên “A!”." },
        { k: "い", r: "i", say: "i", hint: "Hai nét đứng cạnh nhau như hai chữ i viết thường đứng sát vai." },
        { k: "う", r: "u", say: "ư", hint: "Một nét ngắn trên đầu, bên dưới là cái miệng đang chu ra nói “ư”." },
        { k: "え", r: "e", say: "ê", hint: "Người đội mũ bước chéo chân gọi bạn: “Ê, đi đâu đấy?”." },
        { k: "お", r: "o", say: "ô", hint: "Giống あ nhưng có thêm giọt nước bắn ra bên phải: tràn nước rồi, “Ô!”." },
      ],
      words: [
        { w: "あい", vi: "tình yêu" },
        { w: "いえ", vi: "ngôi nhà" },
        { w: "うえ", vi: "phía trên" },
        { w: "あお", vi: "màu xanh" },
        { w: "いいえ", vi: "không (phủ định)" },
      ],
    },
    {
      title: "Hàng か: ka ki ku ke ko",
      note: "Hàng か là phụ âm k ghép với 5 nguyên âm. く đọc gần “cư”, け gần “kê”, こ gần “cô”.",
      items: [
        { k: "か", r: "ka", say: "ca", hint: "Con cá há miệng (nét móc) bên một giọt nước: cá → ka." },
        { k: "き", r: "ki", say: "ki", hint: "Hai nét ngang là đầu bàn chải, nét chéo là cán, nét cong dưới là bọt: kì cọ → ki." },
        { k: "く", r: "ku", say: "cư", hint: "Cái mỏ chim mở ra: chim cu gáy “cu cu” → ku." },
        { k: "け", r: "ke", say: "kê", hint: "Cây cột bên trái, bên phải là cái kệ có thanh ngang và chân dài: kệ → ke." },
        { k: "こ", r: "ko", say: "cô", hint: "Hai nét ngang như hai hàng lông mày của cô giáo: cô → ko." },
      ],
      words: [
        { w: "かお", vi: "khuôn mặt" },
        { w: "えき", vi: "nhà ga" },
        { w: "いけ", vi: "cái ao" },
        { w: "こえ", vi: "giọng nói" },
        { w: "あかい", vi: "màu đỏ" },
        { w: "きく", vi: "nghe" },
        { w: "ここ", vi: "chỗ này" },
      ],
    },
    {
      title: "Hàng さ: sa shi su se so",
      note: "し đọc “shi” (uốn lưỡi nhẹ), không phải “si”. す đọc gần “xư”, せ gần “xê”, そ gần “xô”.",
      items: [
        { k: "さ", r: "sa", say: "xa", hint: "Nét ngang bị nét chéo cắt qua, bên dưới là nét cong như cái sàng gạo: sàng → sa." },
        { k: "し", r: "shi", say: "si (uốn lưỡi)", hint: "Một sợi tóc dài buông xuống rồi uốn lên: cô gái si tình → shi." },
        { k: "す", r: "su", say: "xư", hint: "Nhà sư cầm chuỗi hạt: nét ngang là cành cây, vòng tròn là chuỗi hạt treo xuống → su." },
        { k: "せ", r: "se", say: "xê", hint: "Thanh ngang dài có hai nét đứng chặn, nét phải gập xuống như càng xe kéo: xe → se." },
        { k: "そ", r: "so", say: "xô", hint: "Dải ruy băng gấp khúc trên hộp sô-cô-la → so." },
      ],
      words: [
        { w: "すし", vi: "sushi" },
        { w: "あさ", vi: "buổi sáng" },
        { w: "かさ", vi: "cái ô" },
        { w: "いす", vi: "cái ghế" },
        { w: "せかい", vi: "thế giới" },
        { w: "おかし", vi: "bánh kẹo" },
        { w: "そこ", vi: "chỗ đó" },
        { w: "しお", vi: "muối" },
      ],
    },
  ],
  pairs: [
    ["あ", "お"],
    ["き", "さ"],
    ["い", "こ"],
  ],
};

// ---------------------------------------------------------------- Bài 2
const K02 = {
  intro: "Ba hàng tiếp theo: た, な, は. Hàng た có hai chữ không theo quy tắc là ち (chi) và つ (tsu).",
  groups: [
    {
      title: "Hàng た: ta chi tsu te to",
      note: "ち đọc “chi”, つ đọc “tsu” (đầu lưỡi chạm răng rồi bật hơi, như tiếng “ts” trong tsunami). て gần “tê”, と gần “tô”.",
      items: [
        { k: "た", r: "ta", say: "ta", hint: "Chữ thập nghiêng đứng cạnh hai bậc thềm こ: ta về nhà ta → ta." },
        { k: "ち", r: "chi", say: "chi", hint: "Giống số 5 viết vội, không có nét trên cùng: tờ năm nghìn để chi tiêu → chi. Ngược chiều với さ." },
        { k: "つ", r: "tsu", say: "chư (bật “ts”)", hint: "Một con sóng vắt ngang: sóng thần tsunami bắt đầu bằng chữ つ." },
        { k: "て", r: "te", say: "tê", hint: "Nét ngang rồi bẻ cong xuống như cánh tay chìa ra bị tê → te." },
        { k: "と", r: "to", say: "tô", hint: "Chiếc thìa nhỏ (nét chéo ngắn) cắm vào tô canh (nét cong) → to." },
      ],
      words: [
        { w: "たかい", vi: "cao, đắt" },
        { w: "ちかい", vi: "gần" },
        { w: "つくえ", vi: "cái bàn" },
        { w: "そと", vi: "bên ngoài" },
        { w: "くつ", vi: "đôi giày" },
        { w: "した", vi: "bên dưới" },
        { w: "ちかてつ", vi: "tàu điện ngầm" },
      ],
    },
    {
      title: "Hàng な: na ni nu ne no",
      note: "ぬ gần “nư”, ね gần “nê”, の gần “nô”. ぬ và ね đều có vòng cuộn ở đuôi.",
      items: [
        { k: "な", r: "na", say: "na", hint: "Chữ thập bên trái, bên phải là quả na có cuống thắt nút → na." },
        { k: "に", r: "ni", say: "ni", hint: "Cây cột đứng cạnh こ: ni cô đứng cạnh cột chùa → ni." },
        { k: "ぬ", r: "nu", say: "nư", hint: "Cành cây bắt chéo, cuối cành có nụ hoa cuộn tròn: nụ → nu." },
        { k: "ね", r: "ne", say: "nê", hint: "Nét đứng bên trái, bên phải lượn rồi cuộn vòng như đuôi con mèo (ねこ, neko) → ne." },
        { k: "の", r: "no", say: "nô", hint: "Một vòng xoáy như biển báo cấm: “No!” – không!" },
      ],
      words: [
        { w: "なつ", vi: "mùa hè" },
        { w: "いぬ", vi: "con chó" },
        { w: "ねこ", vi: "con mèo" },
        { w: "あなた", vi: "bạn" },
        { w: "にく", vi: "thịt" },
        { w: "なに", vi: "cái gì" },
        { w: "おかね", vi: "tiền" },
      ],
    },
    {
      title: "Hàng は: ha hi fu he ho",
      note: "ふ đọc “fu”: thổi nhẹ hơi qua hai môi, môi không chạm răng. Sau này ở bài ngữ pháp: は làm trợ từ đọc là “wa”, へ làm trợ từ đọc là “e”.",
      items: [
        { k: "は", r: "ha", say: "ha", hint: "Người đứng cạnh cây cột ôm bụng cười “ha ha”." },
        { k: "ひ", r: "hi", say: "hi", hint: "Cái miệng cười toe toét: “hi hi”." },
        { k: "ふ", r: "fu", say: "phư", hint: "Hai tay hai bên, môi chúm ở giữa đang thổi “phù” → fu." },
        { k: "へ", r: "he", say: "hê", hint: "Mái nhà hình ^ : về nhà nghỉ hè → he. Chữ này Hiragana và Katakana viết gần như nhau." },
        { k: "ほ", r: "ho", say: "hô", hint: "Giống は nhưng có thêm nét ngang trên cùng như mái che: có mái thì bớt ho khi mưa → ho." },
      ],
      words: [
        { w: "はな", vi: "hoa; cái mũi" },
        { w: "ひと", vi: "người" },
        { w: "ふね", vi: "con thuyền" },
        { w: "へた", vi: "vụng về" },
        { w: "ほし", vi: "ngôi sao" },
        { w: "ふたつ", vi: "hai cái" },
        { w: "ひとつ", vi: "một cái" },
      ],
    },
  ],
  pairs: [
    ["さ", "ち"],
    ["は", "ほ"],
    ["ぬ", "ね"],
    ["た", "な"],
  ],
};

// ---------------------------------------------------------------- Bài 3
const K03 = {
  intro: "Những hàng cuối của bảng chữ cơ bản: ま, や, わ, ら và chữ ん. Học xong bài này là đọc được 46 chữ Hiragana gốc.",
  groups: [
    {
      title: "Hàng ま: ma mi mu me mo",
      note: "む gần “mư”, め gần “mê”, も gần “mô”. め giống ぬ nhưng không có vòng cuộn ở đuôi.",
      items: [
        { k: "ま", r: "ma", say: "ma", hint: "Hai nét ngang và cái nơ cuộn bên dưới, như chiếc nơ trên tóc má → ma." },
        { k: "み", r: "mi", say: "mi", hint: "Sợi mì xoắn một vòng rồi có chiếc đũa gắp chéo → mi." },
        { k: "む", r: "mu", say: "mư", hint: "Người đội mũ (vòng cuộn) có cắm chiếc lông vũ (dấu chấm) → mu." },
        { k: "め", r: "me", say: "mê", hint: "Hai nét bắt chéo như con mắt nhắm tịt vì mê ngủ → me. Không có vòng cuộn như ぬ." },
        { k: "も", r: "mo", say: "mô", hint: "Lưỡi câu móc lên, có hai thanh ngang gác qua: đi câu ở mỏ đá → mo." },
      ],
      words: [
        { w: "みみ", vi: "cái tai" },
        { w: "むし", vi: "côn trùng" },
        { w: "あめ", vi: "mưa; kẹo" },
        { w: "もも", vi: "quả đào" },
        { w: "まち", vi: "thành phố" },
        { w: "くも", vi: "mây" },
        { w: "さむい", vi: "lạnh" },
        { w: "なまえ", vi: "tên" },
      ],
    },
    {
      title: "Hàng や và わ: ya yu yo wa wo",
      note: "Hàng や chỉ có 3 chữ: や gần “ia”, ゆ gần “iu”, よ gần “iô”. わ gần “oa”. を chỉ dùng làm trợ từ (đánh dấu vật bị tác động), đọc giống お.",
      items: [
        { k: "や", r: "ya", say: "ia", hint: "Người cúi đầu, một tay khoanh trước ngực, thưa “dạ” → ya." },
        { k: "ゆ", r: "yu", say: "iu", hint: "ゆ là chữ in trên rèm cửa các nhà tắm suối nước nóng ở Nhật: thấy ゆ là thấy nước nóng → yu." },
        { k: "よ", r: "yo", say: "iô", hint: "Nét ngang ngắn trên cái cột có vòng cuộn: người giơ tay chào “Yo!”." },
        { k: "わ", r: "wa", say: "oa", hint: "Nét đứng và đường cong tròn ôm vào trong như cái bụng: em bé khóc “oa oa” → wa." },
        { k: "を", r: "wo", say: "ô", hint: "Người vác cái bao trên lưng bước tới: を đứng sau vật bị tác động. Đọc như お." },
      ],
      words: [
        { w: "やま", vi: "núi" },
        { w: "ゆき", vi: "tuyết" },
        { w: "よむ", vi: "đọc" },
        { w: "わたし", vi: "tôi" },
        { w: "かわ", vi: "sông" },
        { w: "へや", vi: "căn phòng" },
        { w: "やすみ", vi: "ngày nghỉ" },
        { w: "ゆめ", vi: "giấc mơ" },
      ],
    },
    {
      title: "Hàng ら và ん: ra ri ru re ro n",
      note: "Âm r tiếng Nhật nằm giữa r và l: đầu lưỡi chạm nhẹ lợi trên rồi bật ra, không rung. ん là chữ duy nhất chỉ có phụ âm, không bao giờ đứng đầu từ.",
      items: [
        { k: "ら", r: "ra", say: "ra", hint: "Dấu chấm trên đầu và cái ghế cong: kê ghế ra hiên hóng mát → ra." },
        { k: "り", r: "ri", say: "ri", hint: "Hai cọng lúa, cọng phải dài hơn: gà ri mổ lúa → ri. い thì hai nét ngắn gần bằng nhau." },
        { k: "る", r: "ru", say: "rư", hint: "Sợi dây gấp khúc rồi cuộn tròn ở đuôi: rút dây cuộn lại → ru. ろ không có vòng." },
        { k: "れ", r: "re", say: "rê", hint: "Nét bên phải chạy rồi rẽ hất ra ngoài → re. ね thì cuộn vòng, わ thì cong tròn vào trong." },
        { k: "ろ", r: "ro", say: "rô", hint: "Giống る nhưng đuôi để hở như cái rổ thủng đáy → ro." },
        { k: "ん", r: "n", say: "n / m / ng", hint: "Giống chữ n viết tay kéo dài đuôi: ん là âm “n” đứng cuối." },
      ],
      words: [
        { w: "さくら", vi: "hoa anh đào" },
        { w: "くるま", vi: "ô tô" },
        { w: "そら", vi: "bầu trời" },
        { w: "ほん", vi: "quyển sách" },
        { w: "にほん", vi: "Nhật Bản" },
        { w: "てんき", vi: "thời tiết" },
        { w: "しろい", vi: "màu trắng" },
        { w: "みかん", vi: "quả quýt" },
        { w: "れきし", vi: "lịch sử" },
      ],
    },
  ],
  pairs: [
    ["ぬ", "め"],
    ["る", "ろ"],
    ["ね", "れ", "わ"],
    ["い", "り"],
    ["ま", "も"],
  ],
};

// ---------------------------------------------------------------- Bài 4: âm đục, âm bán đục
const DAKU = {
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
};
const dakuItem = (ch) => {
  const base = String.fromCharCode(ch.charCodeAt(0) - (DAKU[ch].startsWith("p") ? 2 : 1));
  const mark = DAKU[ch].startsWith("p") ? "゜" : "゛";
  return { k: ch, r: DAKU[ch], base, hint: `${base} thêm dấu ${mark} → ${DAKU[ch]}` };
};
const dakuGroup = (title, chars, note, words) => ({ title, note, items: [...chars].map(dakuItem), words });

const K04 = {
  intro:
    "Không cần học thêm hình chữ mới: thêm hai chấm ゛(tenten) vào hàng か, さ, た, は thì âm thành âm đục (k→g, s→z, t→d, h→b); thêm vòng tròn ゜(maru) vào hàng は thì thành p.",
  write: 2,
  groups: [
    dakuGroup("Hàng が: ga gi gu ge go", "がぎぐげご", "か + ゛ → が. Âm g đọc như “g” trong “ga”, không bật hơi.", [
      { w: "ごはん", vi: "cơm" },
      { w: "かぎ", vi: "chìa khoá" },
      { w: "がくせい", vi: "học sinh" },
      { w: "げんき", vi: "khoẻ mạnh" },
      { w: "えいが", vi: "phim" },
      { w: "りんご", vi: "quả táo" },
      { w: "ひらがな", vi: "chữ Hiragana" },
    ]),
    dakuGroup("Hàng ざ: za ji zu ze zo", "ざじずぜぞ", "さ + ゛ → ざ. じ đọc “ji” (gần “gi” trong tiếng Việt), không phải “zi”.", [
      { w: "みず", vi: "nước" },
      { w: "かぜ", vi: "gió; cảm lạnh" },
      { w: "ちず", vi: "bản đồ" },
      { w: "かぞく", vi: "gia đình" },
      { w: "じかん", vi: "thời gian" },
      { w: "しずか", vi: "yên tĩnh" },
    ]),
    dakuGroup("Hàng だ: da ji zu de do", "だぢづでど", "た + ゛ → だ. ぢ, づ đọc giống じ, ず và rất ít gặp: viết “ji”, “zu” thì gần như luôn dùng じ, ず.", [
      { w: "でんわ", vi: "điện thoại" },
      { w: "まど", vi: "cửa sổ" },
      { w: "どこ", vi: "ở đâu" },
      { w: "からだ", vi: "cơ thể" },
      { w: "だいがく", vi: "đại học" },
      { w: "はなぢ", vi: "chảy máu cam" },
      { w: "つづく", vi: "tiếp tục" },
    ]),
    dakuGroup("Hàng ば: ba bi bu be bo", "ばびぶべぼ", "は + ゛ → ば. Hàng は thêm hai chấm thành âm b.", [
      { w: "かばん", vi: "cái cặp" },
      { w: "えび", vi: "con tôm" },
      { w: "ぶた", vi: "con lợn" },
      { w: "たべる", vi: "ăn" },
      { w: "ばんごはん", vi: "bữa tối" },
      { w: "そば", vi: "mì soba; bên cạnh" },
    ]),
    dakuGroup("Hàng ぱ: pa pi pu pe po", "ぱぴぷぺぽ", "は + ゜ → ぱ. Chỉ hàng は mới có vòng tròn ゜. Âm p bật hơi nhẹ như “p” trong “pin”.", [
      { w: "ぱん", vi: "bánh mì" },
      { w: "てんぷら", vi: "tempura (đồ chiên giòn)" },
      { w: "えんぴつ", vi: "bút chì" },
      { w: "さんぽ", vi: "đi dạo" },
      { w: "ぺこぺこ", vi: "đói meo" },
      { w: "たんぽぽ", vi: "hoa bồ công anh" },
    ]),
  ],
  pairs: [
    ["は", "ば", "ぱ"],
    ["ふ", "ぶ", "ぷ"],
    ["か", "が"],
    ["し", "じ"],
    ["そ", "ぞ"],
  ],
};

// ---------------------------------------------------------------- Bài 5: âm ghép, âm ngắt, trường âm
const YOON = {
  きゃ: "kya", きゅ: "kyu", きょ: "kyo", しゃ: "sha", しゅ: "shu", しょ: "sho", ちゃ: "cha", ちゅ: "chu", ちょ: "cho",
  にゃ: "nya", にゅ: "nyu", にょ: "nyo", ひゃ: "hya", ひゅ: "hyu", ひょ: "hyo", みゃ: "mya", みゅ: "myu", みょ: "myo",
  りゃ: "rya", りゅ: "ryu", りょ: "ryo",
  ぎゃ: "gya", ぎゅ: "gyu", ぎょ: "gyo", じゃ: "ja", じゅ: "ju", じょ: "jo", びゃ: "bya", びゅ: "byu", びょ: "byo",
  ぴゃ: "pya", ぴゅ: "pyu", ぴょ: "pyo",
};
const BIG = { ゃ: "や", ゅ: "ゆ", ょ: "よ" };
const yoonItem = (k) => ({
  k,
  r: YOON[k],
  hint: `${k[0]} + ${k[1]} nhỏ → ${YOON[k]} (đọc liền thành một âm)`,
  alt: [k[0] + BIG[k[1]]], // chữ ゃゅょ viết to thì đọc thành hai âm: きや = ki-ya
});
const yoonGroup = (title, keys, note, words) => ({ title, note, items: keys.split(" ").map(yoonItem), words });

const K05 = {
  intro:
    "Ba quy tắc cuối của Hiragana: âm ghép (chữ cột i + ゃ ゅ ょ viết nhỏ), âm ngắt (っ nhỏ: dừng một nhịp) và trường âm (kéo dài nguyên âm gấp đôi). Viết to hay nhỏ, ngắn hay dài là ra từ khác nghĩa.",
  write: 0,
  groups: [
    yoonGroup(
      "Âm ghép với き, し, ち",
      "きゃ きゅ きょ しゃ しゅ しょ ちゃ ちゅ ちょ",
      "Chữ cột i (き, し, ち…) + ゃ ゅ ょ viết nhỏ thì đọc liền thành một âm: きゃ = kya. Viết to きや thì đọc thành hai âm ki-ya.",
      [
        { w: "おちゃ", vi: "trà" },
        { w: "でんしゃ", vi: "tàu điện" },
        { w: "しゃしん", vi: "bức ảnh" },
        { w: "きゃく", vi: "khách" },
        { w: "しゅみ", vi: "sở thích" },
        { w: "ちゃわん", vi: "bát cơm" },
        { w: "きょねん", vi: "năm ngoái" },
        { w: "しょくじ", vi: "bữa ăn" },
      ],
    ),
    yoonGroup(
      "Âm ghép với に, ひ, み, り",
      "にゃ にゅ にょ ひゃ ひゅ ひょ みゃ みゅ みょ りゃ りゅ りょ",
      "Cùng quy tắc: に + ゃ → nya, ひ + ょ → hyo, り + ょ → ryo.",
      [
        { w: "ひゃく", vi: "một trăm" },
        { w: "ひゃくえん", vi: "100 yên" },
        { w: "りょかん", vi: "nhà trọ kiểu Nhật" },
        { w: "こんにゃく", vi: "khoai nưa" },
        { w: "みゃく", vi: "mạch (đập)" },
      ],
    ),
    yoonGroup(
      "Âm ghép với ぎ, じ, び, ぴ",
      "ぎゃ ぎゅ ぎょ じゃ じゅ じょ びゃ びゅ びょ ぴゃ ぴゅ ぴょ",
      "Âm đục cũng ghép được: ぎ + ゃ → gya, じ + ゃ → ja (không viết “jya”).",
      [
        { w: "ぎゃく", vi: "ngược lại" },
        { w: "じゃま", vi: "làm phiền" },
        { w: "じしょ", vi: "từ điển" },
        { w: "さんびゃく", vi: "ba trăm" },
        { w: "じゅんび", vi: "chuẩn bị" },
      ],
    ),
    {
      title: "Âm ngắt っ",
      kind: "word",
      note: "っ viết nhỏ không đọc thành tiếng: dừng lại một nhịp rồi bật mạnh phụ âm sau. Romaji viết đôi phụ âm: きって = kitte.",
      items: [
        { k: "きって", vi: "con tem", alt: ["きて"] },
        { k: "ざっし", vi: "tạp chí", alt: ["ざし"] },
        { k: "まって", vi: "đợi đã", alt: ["まて"] },
        { k: "いっぱい", vi: "đầy, nhiều", alt: ["いぱい"] },
        { k: "みっつ", vi: "ba cái", alt: ["みつ"] },
        { k: "きっぷ", vi: "vé tàu", alt: ["きぷ"] },
        { k: "ちょっと", vi: "một chút", alt: ["ちょと"] },
      ],
    },
    {
      title: "Trường âm",
      kind: "word",
      note: "Kéo dài nguyên âm gấp đôi thời gian. Hàng a + あ, hàng i + い, hàng u + う; hàng e thường + い (せんせい), hàng o thường + う (おとうさん). Ngắn hay dài là khác nghĩa: おばさん (cô) ≠ おばあさん (bà).",
      items: [
        { k: "おかあさん", vi: "mẹ", alt: ["おかさん"] },
        { k: "おにいさん", vi: "anh trai", alt: ["おにさん"] },
        { k: "すうがく", vi: "môn toán", alt: ["すがく"] },
        { k: "せんせい", vi: "giáo viên", alt: ["せんせ"] },
        { k: "おとうさん", vi: "bố", alt: ["おとさん"] },
        { k: "おおきい", vi: "to, lớn", alt: ["おきい"] },
        { k: "ひこうき", vi: "máy bay", alt: ["ひこき"] },
        { k: "がっこう", vi: "trường học", alt: ["がっこ"] },
      ],
    },
  ],
  pairs: [
    ["きゃ", "きや"],
    ["しょ", "しよ"],
    ["きて", "きって"],
    ["おばさん", "おばあさん"],
    ["びよういん", "びょういん"],
  ],
};

// Nghĩa của từ trong cặp dễ nhầm (hiện sau khi trả lời)
export const PAIR_MEANING = {
  きて: "hãy đến",
  きって: "con tem",
  おばさん: "cô, dì",
  おばあさん: "bà",
  びよういん: "tiệm làm tóc",
  びょういん: "bệnh viện",
  ...KATAKANA_PAIR_MEANING,
};

export const KANA_LESSONS = {
  N5_K01: { script: "hiragana", ...K01 },
  N5_K02: { script: "hiragana", ...K02 },
  N5_K03: { script: "hiragana", ...K03 },
  N5_K04: { script: "hiragana", ...K04 },
  N5_K05: { script: "hiragana", ...K05 },
  ...KATAKANA_LESSONS,
};

// Chữ Katakana đọc gần đúng giống chữ Hiragana cùng âm: lấy say của chữ Hiragana (ア ← あ, キャ ← きゃ)
const HIRA_SAY = Object.fromEntries(
  Object.values(KANA_LESSONS)
    .filter((l) => l.script === "hiragana")
    .flatMap((l) => l.groups.flatMap((g) => g.items.filter((it) => it.say).map((it) => [it.k, it.say]))),
);
const toHira = (k) => [...k].map((c) => (c >= "ァ" && c <= "ヶ" ? String.fromCharCode(c.charCodeAt(0) - 0x60) : c)).join("");
for (const l of Object.values(KATAKANA_LESSONS)) {
  for (const g of l.groups) for (const it of g.items) if (!it.say && HIRA_SAY[toHira(it.k)]) it.say = HIRA_SAY[toHira(it.k)];
}

// Âm mượn chỉ có trong Katakana (bài 9): wanakana mặc định đọc ティ thành "tei", フォ thành "fuo"
const LOAN_ROMAJI = {
  てぃ: "ti", でぃ: "di", とぅ: "tu", どぅ: "du", でゅ: "dyu",
  うぃ: "wi", うぇ: "we", うぉ: "wo",
  ふぁ: "fa", ふぃ: "fi", ふぇ: "fe", ふぉ: "fo",
  ゔぁ: "va", ゔぃ: "vi", ゔぇ: "ve", ゔぉ: "vo",
};

/** Romaji của một chữ hoặc một từ (ưu tiên romaji ghi tay trong bảng, còn lại dùng wanakana). */
export function romajiOf(item) {
  if (typeof item === "string") return toRomaji(item, { customRomajiMapping: LOAN_ROMAJI });
  return item.r || romajiOf(item.k);
}

/** Chữ thuộc bảng nào: "katakana" nếu chữ đầu là Katakana, còn lại "hiragana". */
export const scriptOf = (k) => (k[0] >= "ァ" && k[0] <= "ヺ" ? "katakana" : "hiragana");

// Mọi chữ, âm ghép của các bài trước bài code (dùng cho phần ôn trộn và phương án nhiễu).
// Bài Katakana chỉ lấy chữ Katakana, để câu nghe không lẫn chữ Hiragana làm phương án nhiễu quá dễ loại.
export function itemsBefore(code) {
  const out = [];
  const script = KANA_LESSONS[code]?.script;
  for (const [c, lesson] of Object.entries(KANA_LESSONS)) {
    if (c === code) break;
    for (const g of lesson.groups) if (g.kind !== "word") out.push(...g.items);
  }
  return script === "katakana" ? out.filter((it) => scriptOf(it.k) === "katakana") : out;
}

/** Mọi chữ, âm ghép của cả chặng (dùng cho trang Chữ cần ôn và bài test bỏ qua). */
export function allItems() {
  return Object.values(KANA_LESSONS).flatMap((l) => l.groups.filter((g) => g.kind !== "word").flatMap((g) => g.items));
}
