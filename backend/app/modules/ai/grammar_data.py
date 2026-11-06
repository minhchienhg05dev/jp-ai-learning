"""Các cặp ngữ pháp hay nhầm ở trình độ N5 - N4, soạn sẵn cho UC19.2 (dùng khi AI tắt và làm nguồn chính thống).

Mỗi cặp: tóm tắt, bảng so sánh theo khía cạnh, ví dụ cho từng bên, mẹo nhớ, 2 câu hỏi kiểm tra nhanh.
Nội dung do nhóm soạn; cần người giỏi tiếng Nhật duyệt lại trước khi phát hành chính thức.
"""


def E(ja: str, vi: str) -> dict:
    return {"ja": ja, "vi": vi}


def Q(question: str, options: list[str], answer: str, explain: str) -> dict:
    return {"question": question, "options": options, "answer": answer, "explain": explain}


PAIRS = [
    {
        "key": "wa-ga",
        "a": "は",
        "b": "が",
        "level": "N5",
        "summary": "は nêu chủ đề (đang nói về cái gì), trọng tâm ở phần sau. が đánh dấu chủ ngữ, trọng tâm ở chính danh từ đứng trước.",
        "rows": [
            {"aspect": "Vai trò", "a": "Chủ đề của câu: “còn về … thì”", "b": "Chủ ngữ của hành động / trạng thái"},
            {"aspect": "Thông tin", "a": "Điều đã biết; thông tin mới nằm ở phần sau", "b": "Thông tin mới, cần nhấn mạnh"},
            {"aspect": "Với từ để hỏi", "a": "Không đứng sau だれ, なに, どこ… khi chúng làm chủ ngữ", "b": "だれが, なにが… và câu trả lời cũng dùng が"},
            {"aspect": "Với 好き, わかる, ある…", "a": "Người cảm nhận / sở hữu: 私は…", "b": "Đối tượng: …が好きです, …がわかります"},
        ],
        "examples": {
            "a": [E("私は学生です。", "Tôi là sinh viên."), E("東京は大きいです。", "Tokyo thì rộng lớn.")],
            "b": [E("だれが来ましたか。", "Ai đã đến vậy?"), E("田中さんが来ました。", "Anh Tanaka đã đến."), E("私は猫が好きです。", "Tôi thích mèo.")],
        },
        "tip": "Hỏi hoặc trả lời “ai / cái gì làm?” thì dùng が. Muốn nói “về … thì” thì dùng は.",
        "quiz": [
            Q("だれ（　）来ましたか。", ["は", "が"], "が", "Từ để hỏi làm chủ ngữ luôn đi với が."),
            Q("私（　）ベトナム人です。", ["は", "が"], "は", "Giới thiệu về bản thân: “tôi” là chủ đề, thông tin chính là “người Việt”."),
        ],
    },
    {
        "key": "ni-de",
        "a": "に",
        "b": "で",
        "level": "N5",
        "summary": "Cùng chỉ nơi chốn: に là nơi tồn tại hoặc điểm đến, で là nơi một hành động diễn ra. で còn chỉ phương tiện, công cụ.",
        "rows": [
            {"aspect": "Nơi chốn", "a": "Nơi có / ở (あります, います, 住んでいます)", "b": "Nơi diễn ra hành động (勉強します, 食べます)"},
            {"aspect": "Chuyển động", "a": "Đích đến: 学校に行きます", "b": "Không dùng chỉ đích đến"},
            {"aspect": "Thời gian", "a": "Thời điểm cụ thể: 7時に", "b": "Không dùng"},
            {"aspect": "Cách thức", "a": "Không dùng", "b": "Phương tiện, công cụ: バスで, はしで"},
        ],
        "examples": {
            "a": [E("部屋に猫がいます。", "Trong phòng có con mèo."), E("7時に起きます。", "Tôi thức dậy lúc 7 giờ.")],
            "b": [E("図書館で勉強します。", "Tôi học ở thư viện."), E("バスで行きます。", "Tôi đi bằng xe buýt.")],
        },
        "tip": "Có hành động xảy ra tại đó thì dùng で. Chỉ “ở đó” hoặc “tới đó” thì dùng に.",
        "quiz": [
            Q("公園（　）サッカーをします。", ["に", "で"], "で", "Đá bóng là hành động diễn ra ở công viên."),
            Q("机の上（　）本があります。", ["に", "で"], "に", "あります chỉ sự tồn tại, nơi tồn tại đi với に."),
        ],
    },
    {
        "key": "ni-e",
        "a": "に",
        "b": "へ",
        "level": "N5",
        "summary": "Với động từ di chuyển (行く, 来る, 帰る) hai trợ từ thường thay nhau được: に nhấn điểm đến, へ nhấn hướng đi.",
        "rows": [
            {"aspect": "Ý nhấn", "a": "Điểm đến cụ thể", "b": "Hướng đi về phía đó"},
            {"aspect": "Đến nơi, vào trong", "a": "着く, 入る, 乗る dùng に", "b": "Ít dùng"},
            {"aspect": "Đứng trước の", "a": "Không nói にの", "b": "への: 母への手紙 (thư gửi mẹ)"},
            {"aspect": "Nghĩa khác", "a": "Thời điểm, người nhận, nơi tồn tại…", "b": "Chỉ có nghĩa chỉ hướng"},
        ],
        "examples": {
            "a": [E("駅に着きました。", "Tôi đã đến ga."), E("電車に乗ります。", "Tôi lên tàu điện.")],
            "b": [E("日本へ行きます。", "Tôi đi Nhật."), E("母への手紙を書きました。", "Tôi đã viết thư gửi mẹ.")],
        },
        "tip": "Đến nơi, vào, lên xe dùng に. Trước の chỉ dùng へ (への).",
        "quiz": [
            Q("駅（　）着きました。", ["に", "へ"], "に", "着く (đến nơi) đi với に."),
            Q("友だち（　）のプレゼントです。", ["に", "へ"], "へ", "Trước の chỉ dùng へ: 友だちへのプレゼント."),
        ],
    },
    {
        "key": "kara-node",
        "a": "から",
        "b": "ので",
        "level": "N5",
        "summary": "Cùng nêu lý do. から chủ quan, thẳng, dùng được trước mệnh lệnh. ので khách quan, mềm, lịch sự hơn khi xin phép hay giải thích.",
        "rows": [
            {"aspect": "Sắc thái", "a": "Chủ quan, nhấn mạnh lý do của người nói", "b": "Khách quan, nhẹ nhàng"},
            {"aspect": "Vế sau", "a": "Dùng được mệnh lệnh, rủ rê, ý chí", "b": "Hợp với xin phép, nhờ vả lịch sự"},
            {"aspect": "Sau danh từ / tính từ な", "a": "…だから: 雨だから", "b": "…なので: 雨なので"},
            {"aspect": "Ngữ cảnh", "a": "Hội thoại thân mật", "b": "Công việc, với người trên"},
        ],
        "examples": {
            "a": [E("暑いから、窓を開けて。", "Nóng nên mở cửa sổ ra đi."), E("危ないから、触らないで。", "Nguy hiểm nên đừng chạm vào.")],
            "b": [E("雨なので、行きません。", "Vì trời mưa nên tôi không đi."), E("用事があるので、早く帰ってもいいですか。", "Vì có việc nên tôi về sớm được không ạ?")],
        },
        "tip": "Xin phép, xin lỗi với thầy cô hay cấp trên thì dùng ので sẽ lịch sự hơn.",
        "quiz": [
            Q("頭が痛い（　）、休んでもいいですか。", ["から", "ので"], "ので", "Xin phép lịch sự nên dùng ので."),
            Q("危ない（　）、走るな！", ["から", "ので"], "から", "Vế sau là mệnh lệnh mạnh, hợp với から."),
        ],
    },
    {
        "key": "ageru-kureru",
        "a": "あげる",
        "b": "くれる",
        "level": "N5",
        "summary": "Đều là “cho”. あげる: hướng ra xa người nói (mình cho người khác). くれる: hướng về phía người nói (người khác cho mình hoặc người nhà mình).",
        "rows": [
            {"aspect": "Hướng của món đồ", "a": "Từ mình (hoặc người ngoài) sang người khác", "b": "Từ người khác về mình / người phía mình"},
            {"aspect": "Chủ ngữ", "a": "Người cho: 私は…にあげます", "b": "Người cho: 友だちが私にくれます"},
            {"aspect": "Người nhận là “tôi”", "a": "Không dùng", "b": "Luôn dùng くれる"},
            {"aspect": "Nói theo phía người nhận", "a": "Dùng もらう: …に／から もらう", "b": "Dùng もらう"},
        ],
        "examples": {
            "a": [E("私は友だちに本をあげました。", "Tôi đã tặng bạn quyển sách."), E("姉は弟にペンをあげました。", "Chị gái đã cho em trai cây bút.")],
            "b": [E("友だちが私に本をくれました。", "Bạn đã tặng tôi quyển sách."), E("先生が妹に辞書をくれました。", "Thầy giáo đã cho em gái tôi quyển từ điển.")],
        },
        "tip": "Đồ đi về phía mình thì dùng くれる. Muốn nói “mình nhận” thì dùng もらう: 友だちに本をもらいました。",
        "quiz": [
            Q("母が私にケーキを（　）。", ["あげました", "くれました"], "くれました", "Mẹ cho tôi, đồ đi về phía người nói."),
            Q("私は弟にゲームを（　）。", ["あげました", "くれました"], "あげました", "Tôi cho em trai, đồ đi ra xa người nói."),
        ],
    },
    {
        "key": "mou-mada",
        "a": "もう",
        "b": "まだ",
        "level": "N5",
        "summary": "もう: đã, rồi (việc đã xong hoặc trạng thái đã đổi). まだ: vẫn còn, chưa (trạng thái chưa đổi).",
        "rows": [
            {"aspect": "Câu khẳng định", "a": "Đã … rồi: もう食べました", "b": "Vẫn còn: まだ時間があります"},
            {"aspect": "Câu phủ định", "a": "Không còn … nữa: もう行きません", "b": "Vẫn chưa: まだ食べていません"},
            {"aspect": "Trả lời “đã … chưa?”", "a": "はい、もう…ました", "b": "いいえ、まだです / まだ…ていません"},
        ],
        "examples": {
            "a": [E("もう昼ごはんを食べました。", "Tôi đã ăn trưa rồi."), E("もう11時です。", "Đã 11 giờ rồi.")],
            "b": [E("まだ食べていません。", "Tôi vẫn chưa ăn."), E("まだ時間があります。", "Vẫn còn thời gian.")],
        },
        "tip": "Chưa làm thì nói まだ…ていません hoặc gọn là まだです, không nói まだ…ませんでした.",
        "quiz": [
            Q("A：もう宿題をしましたか。B：いいえ、（　）です。", ["もう", "まだ"], "まだ", "Chưa làm thì trả lời いいえ、まだです."),
            Q("（　）11時ですね。寝ましょう。", ["もう", "まだ"], "もう", "Đã muộn rồi, trạng thái đã đổi."),
        ],
    },
    {
        "key": "shiru-wakaru",
        "a": "知る",
        "b": "わかる",
        "level": "N5",
        "summary": "知っている: biết một thông tin, sự việc (có được từ trước). わかる: hiểu, nắm được ý nghĩa hoặc cách làm.",
        "rows": [
            {"aspect": "Nghĩa", "a": "Biết (có thông tin)", "b": "Hiểu (nắm được ý, nội dung)"},
            {"aspect": "Dạng hay dùng", "a": "知っています / phủ định là 知りません", "b": "わかります / わかりません"},
            {"aspect": "Trợ từ", "a": "…を知っています", "b": "…がわかります"},
            {"aspect": "Lỗi hay gặp", "a": "Không nói 知っていません", "b": "Không nói わかっています để trả lời “hiểu chưa?”"},
        ],
        "examples": {
            "a": [E("田中さんの電話番号を知っていますか。", "Bạn có biết số điện thoại của anh Tanaka không?"), E("いいえ、知りません。", "Không, tôi không biết.")],
            "b": [E("説明がわかりました。", "Tôi đã hiểu lời giải thích."), E("日本語が少しわかります。", "Tôi hiểu một chút tiếng Nhật.")],
        },
        "tip": "Hỏi “có biết … không” dùng 知っていますか, không biết thì trả lời 知りません.",
        "quiz": [
            Q("この漢字の意味が（　）か。", ["知っています", "わかります"], "わかります", "Hiểu nghĩa của chữ, và đi với が nên dùng わかる."),
            Q("あの人の名前を（　）か。", ["知っています", "わかります"], "知っています", "Biết một thông tin (tên người), đi với を."),
        ],
    },
    {
        "key": "aru-iru",
        "a": "ある",
        "b": "いる",
        "level": "N5",
        "summary": "Đều là “có, ở”. ある cho đồ vật, cây cối, sự kiện. いる cho người và động vật.",
        "rows": [
            {"aspect": "Dùng cho", "a": "Đồ vật, cây cối, nơi chốn, sự kiện", "b": "Người, động vật (tự di chuyển được)"},
            {"aspect": "Sự kiện", "a": "明日テストがあります", "b": "Không dùng"},
            {"aspect": "Sở hữu", "a": "車があります (tôi có xe)", "b": "兄がいます (tôi có anh trai)"},
        ],
        "examples": {
            "a": [E("机の上に本があります。", "Trên bàn có quyển sách."), E("明日テストがあります。", "Ngày mai có bài kiểm tra.")],
            "b": [E("庭に犬がいます。", "Ngoài vườn có con chó."), E("私は兄が二人います。", "Tôi có hai anh trai.")],
        },
        "tip": "Thứ gì tự di chuyển được thì dùng いる. Cây cối không tự đi nên vẫn dùng ある.",
        "quiz": [
            Q("公園に子どもが（　）。", ["あります", "います"], "います", "Trẻ em là người, dùng いる."),
            Q("駅の前に銀行が（　）。", ["あります", "います"], "あります", "Ngân hàng là toà nhà, dùng ある."),
        ],
    },
    {
        "key": "tekara-taatode",
        "a": "〜てから",
        "b": "〜たあとで",
        "level": "N4",
        "summary": "Đều là “sau khi”. 〜てから nhấn thứ tự (làm A xong rồi mới B, A là bước trước). 〜たあとで chỉ đơn giản B xảy ra sau A.",
        "rows": [
            {"aspect": "Ý nhấn", "a": "Trình tự, A là điều kiện trước của B", "b": "Mốc thời gian: sau A thì B"},
            {"aspect": "Khoảng cách", "a": "B thường ngay sau A", "b": "B có thể cách A một lúc"},
            {"aspect": "“Kể từ khi”", "a": "Dùng được: 日本に来てから三年です", "b": "Không dùng nghĩa này"},
            {"aspect": "Dạng động từ", "a": "Thể て + から", "b": "Thể た + あとで (danh từ: …のあとで)"},
        ],
        "examples": {
            "a": [E("手を洗ってから、食べます。", "Rửa tay xong rồi mới ăn."), E("日本に来てから、三年になります。", "Kể từ khi đến Nhật đã được ba năm.")],
            "b": [E("授業が終わったあとで、図書館へ行きます。", "Sau khi giờ học kết thúc, tôi đi thư viện."), E("食事のあとで、散歩しました。", "Sau bữa ăn tôi đã đi dạo.")],
        },
        "tip": "Muốn nói “kể từ khi … đã được bao lâu” thì chỉ dùng 〜てから.",
        "quiz": [
            Q("日本に来（　）、もう２年です。", ["てから", "たあとで"], "てから", "Nghĩa “kể từ khi” chỉ dùng てから."),
            Q("大学を卒業し（　）、ずっとこの会社で働いています。", ["てから", "たあとで"], "てから", "“Kể từ khi tốt nghiệp” đến nay vẫn làm, nghĩa này chỉ dùng てから."),
        ],
    },
]
PAIR_BY_KEY = {p["key"]: p for p in PAIRS}

# Trợ từ và đuôi câu dùng để tách cụm khi AI tắt (UC19.1 dự phòng). Dài trước ngắn sau.
PARTICLES = {
    "から": "từ / vì", "まで": "đến", "より": "so với", "だけ": "chỉ", "ので": "vì (lý do)", "のに": "mặc dù", "けど": "nhưng",
    "は": "chủ đề", "が": "chủ ngữ", "を": "tân ngữ", "に": "đích, thời điểm, nơi tồn tại", "で": "nơi diễn ra, phương tiện",
    "へ": "hướng", "と": "cùng với / và", "も": "cũng", "や": "và (liệt kê)", "の": "sở hữu, bổ nghĩa", "か": "câu hỏi", "ね": "tìm đồng tình", "よ": "nhấn thông tin",
}
ENDINGS = {
    "ませんでした": "phủ định quá khứ lịch sự", "ましょう": "rủ rê", "ませんか": "mời, rủ", "ました": "quá khứ lịch sự",
    "ません": "phủ định lịch sự", "ます": "đuôi động từ lịch sự", "でした": "quá khứ của です", "ではありません": "phủ định của です",
    "じゃありません": "phủ định của です", "です": "đuôi câu lịch sự", "ています": "đang / trạng thái", "てください": "nhờ, yêu cầu",
    "たいです": "muốn", "たことがあります": "đã từng",
}
ROLE_BEFORE = {"は": "Chủ đề", "が": "Chủ ngữ", "を": "Tân ngữ", "に": "Đích / thời điểm", "で": "Nơi / phương tiện", "へ": "Hướng đi",
               "と": "Đối tượng cùng", "も": "Cũng", "の": "Bổ nghĩa", "から": "Điểm bắt đầu / lý do", "まで": "Điểm kết thúc"}
