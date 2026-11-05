# Dữ liệu mẫu (seed)

Mỗi bài học là một file JSON, đặt tên `n5_lXX.json` (ví dụ `n5_l02.json`). Mẫu đầy đủ: `n5_l01.json`.

Hiện có đủ lộ trình N5: **25 bài trong 5 chặng** (`n5_l01.json` đến `n5_l25.json`), phủ đủ 80 Kanji N5.

| Chặng | Bài | Nội dung chính |
|---|---|---|
| 1. Làm quen | 1 - 5 | です, これ・この, ここ・どこ, số đếm và giờ, động từ ます |
| 2. Sinh hoạt hằng ngày | 6 - 10 | へ・で・と, を, cho nhận, tính từ, 好き・わかります・から |
| 3. Xung quanh ta | 11 - 15 | あります・います, lượng từ, so sánh, ほしい・たい, thể て |
| 4. Các thể của động từ | 16 - 20 | ～てもいい・てはいけない, ～てから, thể ない, thể từ điển, thể た |
| 5. Giao tiếp tự nhiên | 21 - 25 | thể thông thường, と思います・と言いました, bổ nghĩa danh từ, とき・たら・ても, tổng ôn trợ từ |

Bài 2 - 25 do nhóm biên soạn mới, **cần đi qua kiểm duyệt** trước khi học viên thấy. Nạp bằng:

```bash
cd backend
python -m scripts.import_seed --check     # kiểm tra file
python -m scripts.import_seed --review    # nạp: bài 2 - 25 vào hàng Chờ duyệt, bài 1 đã xuất bản giữ nguyên
```

Sau đó vào **Quản trị > Kiểm duyệt**, bằng tài khoản kiểm duyệt viên: xem từng bài, bấm Duyệt rồi Xuất bản.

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
