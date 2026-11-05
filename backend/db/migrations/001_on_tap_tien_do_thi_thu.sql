-- 001: Ôn tập hôm nay (UC22), tiến độ (UC14), thi thử (UC13), test năng lực (UC02, UC16).
-- Chạy một lần trong Supabase > SQL Editor sau schema.sql. Chạy lại nhiều lần cũng không lỗi.

-- ---------- Chuỗi ngày học (BR20) ----------
-- last_active_date đang dùng cho "lần đăng nhập gần nhất"; chuỗi ngày học tính theo ngày học thật.
alter table profiles add column if not exists streak_date date;              -- ngày gần nhất được tính vào chuỗi
alter table profiles add column if not exists longest_streak int not null default 0;

-- ---------- Nhật ký học theo ngày (FR-20: thời gian học, lịch hoạt động) ----------
create table if not exists study_days (
  user_id   uuid not null references profiles (id) on delete cascade,
  day       date not null,                 -- theo giờ Việt Nam
  minutes   int not null default 0,        -- phút có tương tác trên trang học
  reviews   int not null default 0,        -- số thẻ đã ôn
  lessons   int not null default 0,        -- số bài hoàn thành
  primary key (user_id, day)
);

-- ---------- Đề thi thử (UC13, UC26, BR24) ----------
create table if not exists mock_exams (
  id            uuid primary key default gen_random_uuid(),
  level         jlpt_level not null,
  title         text not null,
  duration_min  int not null check (duration_min between 5 and 240),
  -- Ma trận: [{"key":"vocab","title":"Từ vựng","skill":"vocabulary","count":10}, ...]
  sections      jsonb not null,
  pass_score    int not null default 80,          -- thang 180 như JLPT
  status        content_status not null default 'published',
  created_at    timestamptz not null default now()
);

-- Bài làm thi thử và test năng lực dùng chung quiz_attempts (kind 'mock_exam', 'placement', 'guest')
alter table quiz_attempts add column if not exists exam_id uuid references mock_exams (id);
alter table quiz_attempts add column if not exists deadline_at timestamptz;          -- đồng hồ theo máy chủ (FR-18)
alter table quiz_attempts add column if not exists state jsonb not null default '{}'::jsonb; -- câu đã bốc, đáp án lưu tạm (FR-19)
alter table quiz_attempts add column if not exists score jsonb;                     -- điểm từng phần, trình độ ước lượng

create index if not exists quiz_attempts_user_kind_idx on quiz_attempts (user_id, kind, started_at desc);

alter table study_days enable row level security;
alter table mock_exams enable row level security;

-- Đề mẫu N5: 3 phần theo cấu trúc JLPT rút gọn, câu bốc ngẫu nhiên từ ngân hàng câu hỏi đã xuất bản
insert into mock_exams (level, title, duration_min, sections, pass_score)
select 'N5', 'Thi thử N5 - Đề tổng hợp', 40,
  '[{"key":"vocabulary","title":"Từ vựng","skills":["vocabulary"],"count":12},
    {"key":"kanji","title":"Chữ Hán","skills":["kanji"],"count":8},
    {"key":"grammar","title":"Ngữ pháp - Đọc hiểu","skills":["grammar","reading"],"count":15}]'::jsonb,
  80
where not exists (select 1 from mock_exams where level = 'N5');
