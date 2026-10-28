# Dữ liệu mẫu (seed)

Mỗi bài học là một file JSON, đặt tên `n5_lXX.json` (ví dụ `n5_l02.json`). Mẫu đầy đủ: `n5_l01.json`.

- **Sơn** soạn nội dung các bài N5_L02 đến N5_L05 theo đúng cấu trúc file mẫu.
- **Chiến** viết script nạp các file này vào Supabase (`backend/scripts/import_seed.py`).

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

Kiểm tra file hợp lệ trước khi gửi: `python -m json.tool n5_l02.json` không báo lỗi là được.
