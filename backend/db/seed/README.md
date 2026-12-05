# Dữ liệu mẫu (seed)

Mỗi bài học là một file JSON, đặt tên `n5_lXX.json` (ví dụ `n5_l02.json`). Mẫu đầy đủ: `n5_l01.json`.

Lộ trình N5 có **35 bài trong 7 chặng**: 2 chặng chữ cái đứng đầu, rồi 25 bài ngữ pháp (`n5_l01.json` đến `n5_l25.json`, phủ đủ 80 Kanji N5).

| Chặng | Bài | Nội dung chính |
|---|---|---|
| 1. Nhập môn 1: Hiragana | N5_K01 - K05 | 46 chữ cơ bản, âm đục, âm ghép, âm ngắt, trường âm |
| 2. Nhập môn 2: Katakana | N5_K06 - K10 | 46 chữ cơ bản, âm đục, âm ghép, dấu ー, âm mượn, tổng ôn |
| 3. Làm quen | 1 - 5 | です, これ・この, ここ・どこ, số đếm và giờ, động từ ます |
| 4. Sinh hoạt hằng ngày | 6 - 10 | へ・で・と, を, cho nhận, tính từ, 好き・わかります・から |
| 5. Xung quanh ta | 11 - 15 | あります・います, lượng từ, so sánh, ほしい・たい, thể て |
| 6. Các thể của động từ | 16 - 20 | ～てもいい・てはいけない, ～てから, thể ない, thể từ điển, thể た |
| 7. Giao tiếp tự nhiên | 21 - 25 | thể thông thường, と思います・と言いました, bổ nghĩa danh từ, とき・たら・ても, tổng ôn trợ từ |

Chặng 1, 2 **không có file seed**: bài chữ cái tạo bằng migration `005_chu_cai_kana.sql`, nội dung (bảng chữ, câu gợi nhớ, từ ví dụ, câu hỏi) cố định ở frontend, không qua soạn và kiểm duyệt. Vì vậy các file seed ghi `milestone.order_no` từ 3 đến 7.

Bài 2 - 25 do nhóm biên soạn mới, **cần đi qua kiểm duyệt** trước khi học viên thấy. Nạp bằng:

```bash
cd backend
python -m scripts.import_seed --check     # kiểm tra file
python -m scripts.import_seed --review    # nạp: bài 2 - 25 vào hàng Chờ duyệt, bài 1 đã xuất bản giữ nguyên
```

Sau đó vào **Quản trị > Kiểm duyệt**, bằng tài khoản kiểm duyệt viên: xem từng bài, bấm Duyệt rồi Xuất bản.

## Lộ trình N4 (`n4_lXX.json`)

Nối tiếp N5, **25 bài trong 5 chặng** (mỗi chặng 5 bài), bám theo Minna no Nihongo bài 26 - 50. File `n4_l01.json` có khối `roadmap` (`ROADMAP_N4`); file đầu của mỗi chặng ghi `milestone.title`. Chặng N4 đánh số từ 1, không có chặng chữ cái. Mỗi bài: 14 - 16 từ vựng, 5 Kanji (125 chữ N4, không trùng 80 chữ N5), 3 mẫu ngữ pháp x 3 ví dụ, 5 câu hỏi (3 ngữ pháp, 1 từ vựng, 1 Kanji).

| Chặng | Bài | Nội dung chính |
|---|---|---|
| 1. Nói tự nhiên hơn | 1 - 5 | ～んです, ～ていただけませんか, thể khả năng, ～ながら, ～し, tự/tha động từ, ～てしまう, ～てある, ～ておく |
| 2. Dự định, lời khuyên, điều kiện | 6 - 10 | ～ようと思っています, ～つもり, ～予定, ～たほうがいい, ～でしょう, ～かもしれない, thể mệnh lệnh/cấm chỉ, ～という意味, ～とおりに, ～たあとで, ～ば, ～なら, ～ば～ほど |
| 3. Mục đích và thay đổi | 11 - 15 | ～ように, ～ようになる, ～ようにする, thể bị động, danh từ hóa ～の, nguyên nhân ～て／で／ので, ～か, ～かどうか, ～てみる |
| 4. Cho nhận và cảm nhận | 16 - 20 | ～てあげる／もらう／くれる (いただく, くださる), ～ために, ～のに (mục đích), ～そうです (vẻ ngoài), ～てくる／ていく, ～すぎる, ～やすい／にくい, ～くする, ～場合, ～のに (vậy mà), ～と |
| 5. Tin đồn, sai khiến, kính ngữ | 21 - 25 | ～たばかり, ～はず, ～ところ, ～そうです (nghe nói), ～ようです, ～がします, thể sai khiến, ～させていただけませんか, tôn kính ngữ, khiêm nhường ngữ |

Nạp riêng N4 vào hàng Chờ duyệt (không đụng tới bài N5; bài N4 đã xuất bản thì giữ nguyên):

```bash
python -m scripts.import_seed --check --level N4
python -m scripts.import_seed --review --level N4
```

Lộ trình N4 hiện "Sắp mở" với học viên cho tới khi có bài được duyệt và xuất bản.


## Quy tắc khi soạn (theo báo cáo, mục 4.6 và BR08, BR12)

| Phần | Quy tắc |
|---|---|
| `lesson` | `code` dạng `N5_L02`, `order_no` là thứ tự trong chặng. Mỗi chặng tối đa 5 bài |
| `vocabulary` | Tối đa 20 từ/bài; bắt buộc `word`, `furigana`, `meaning_vi`; nên có `han_viet`, ví dụ song ngữ |
| `kanji` | Tối đa 5 chữ/bài; có âm On, Kun, Hán Việt, nghĩa, bộ thủ, số nét |
| `grammar` | Tối đa 3 mẫu/bài; mỗi mẫu ít nhất 3 câu ví dụ song ngữ |
| `questions` | Đúng 4 phương án, đúng một đáp án đúng; **bắt buộc** `explanation` và `explain` cho từng phương án; `code` dạng `Q_N5_L02_001` |

`roadmap` và `milestone` chỉ cần ghi ở file đầu tiên của chặng; các file sau có thể chỉ ghi `milestone.order_no` để biết bài thuộc chặng nào.

Câu ví dụ, câu hỏi phải tự viết hoặc biên soạn lại, không sao chép nguyên văn giáo trình hay đề thi có bản quyền (mục 4.3 báo cáo).

Kiểm tra file hợp lệ trước khi nạp: `python -m scripts.import_seed --check`.
