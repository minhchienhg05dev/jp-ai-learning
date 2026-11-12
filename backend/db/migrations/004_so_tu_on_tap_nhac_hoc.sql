-- 004: Sổ từ và câu nghe chép sai vào lịch ôn tập ngắt quãng (srs_items nhận thêm loại 'note', 'sentence').
-- Nội dung của hai loại này nằm trong ai_items (migration 003): 'note' trỏ tới mục kind = 'word',
-- 'sentence' trỏ tới mục kind = 'sentence'. Đăng ký nhận thông báo nhắc học cũng lưu ở ai_items (kind = 'push').
-- Chạy một lần trong Supabase > SQL Editor sau 003. Chạy lại nhiều lần cũng không lỗi.

alter table srs_items drop constraint if exists srs_items_item_type_check;
alter table srs_items add constraint srs_items_item_type_check
  check (item_type in ('vocabulary', 'kanji', 'grammar', 'question', 'note', 'sentence'));

-- tìm nhanh người cần nhắc học theo giờ đã chọn
create index if not exists profiles_reminder_idx on profiles (reminder_time) where reminder_time is not null;
