# Script hỗ trợ

- `import_seed.py`: nạp các file JSON trong `db/seed/` vào Supabase.
  - `python -m scripts.import_seed --check`: chỉ kiểm tra file.
  - `python -m scripts.import_seed`: nạp, bài và câu hỏi ở trạng thái Đã xuất bản.
  - `python -m scripts.import_seed --review`: nạp ở trạng thái Chờ duyệt (đi qua kiểm duyệt bốn mắt); bài đã xuất bản giữ nguyên nội dung.
