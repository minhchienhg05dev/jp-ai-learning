# Script hỗ trợ

Chạy ở thư mục `backend`, đã bật `.venv` và điền `.env`.

- `import_seed.py` (Chiến): nạp các file JSON trong `db/seed/` vào Supabase.
  - `python -m scripts.import_seed --check`: chỉ kiểm tra file JSON theo quy tắc (không cần `.env`, Sơn dùng được để tự kiểm tra bài mình soạn).
  - `python -m scripts.import_seed`: kiểm tra rồi nạp tất cả file `n*_l*.json`. Chạy lại nhiều lần không bị trùng dữ liệu.
  - `python -m scripts.import_seed n5_l02.json`: chỉ nạp một file.
