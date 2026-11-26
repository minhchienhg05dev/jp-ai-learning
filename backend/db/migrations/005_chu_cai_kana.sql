-- 005: Chặng chữ cái (Hiragana, Katakana) đứng đầu lộ trình N5.
-- - lessons.kind: 'standard' (bài thường: từ vựng, Kanji, ngữ pháp, câu hỏi) hoặc 'kana' (bài chữ cái).
--   Nội dung bài chữ cái (bảng chữ, câu gợi nhớ, từ ví dụ) cố định trong frontend, không qua soạn và kiểm duyệt,
--   nên 10 bài N5_K01 - N5_K10 được xuất bản thẳng và không có câu hỏi trong ngân hàng đề.
-- - Hai chặng mới "Nhập môn 1: Hiragana", "Nhập môn 2: Katakana" thành chặng 1, 2; các chặng cũ thành 3 - 7
--   (file seed n5_l01 - n5_l25 cũng đã ghi chặng 3 - 7). Mã 25 bài cũ (N5_L01 - N5_L25) giữ nguyên nên tiến độ không mất.
-- - kana_progress: mức thuộc từng chữ của mỗi người (danh sách "Chữ cần ôn"), tách khỏi sổ tay lỗi sai và lịch ôn tập.
-- - kana_lesson_state: đang học tới bước nào của bài chữ cái, để quay lại hoặc tải lại trang vẫn học tiếp đúng chỗ.
-- Chạy một lần trong Supabase > SQL Editor sau 004. Chạy lại nhiều lần cũng không lỗi.

alter table lessons add column if not exists kind text not null default 'standard';
alter table lessons drop constraint if exists lessons_kind_check;
alter table lessons add constraint lessons_kind_check check (kind in ('standard', 'kana'));

do $$
declare
  rm uuid;
  m1 uuid;
  m2 uuid;
  shift int;
begin
  select id into rm from roadmaps where code = 'ROADMAP_N5' limit 1;
  if rm is null then
    raise notice 'Chưa có lộ trình ROADMAP_N5: nạp bài N5 trước (scripts.import_seed) rồi chạy lại file này.';
    return;
  end if;

  -- Đã chạy rồi thì bỏ qua phần thêm chặng, thêm bài
  if exists (select 1 from lessons where code = 'N5_K01') then
    return;
  end if;

  -- Chừa chỗ 1, 2 cho chặng chữ cái. Database nạp từ file seed cũ có chặng 1 - 5 thì lùi xuống 3 - 7;
  -- file seed mới đã ghi sẵn 3 - 7 nên không phải lùi. Đi hai bước để không vướng unique (roadmap_id, order_no).
  select greatest(0, 3 - coalesce(min(order_no), 3)) into shift from milestones where roadmap_id = rm;
  if shift > 0 then
    update milestones set order_no = order_no + 1000 where roadmap_id = rm;
    update milestones set order_no = order_no - 1000 + shift where roadmap_id = rm;
  end if;

  insert into milestones (roadmap_id, order_no, title, pass_ratio)
  values (rm, 1, 'Nhập môn 1: Hiragana', 0.8)
  returning id into m1;

  insert into milestones (roadmap_id, order_no, title, pass_ratio)
  values (rm, 2, 'Nhập môn 2: Katakana', 0.8)
  returning id into m2;

  insert into lessons (code, milestone_id, order_no, title, level, description, status, kind) values
    ('N5_K01', m1, 1, 'Hiragana: hàng あ, か, さ', 'N5',
     'Ba bộ chữ của tiếng Nhật, 5 nguyên âm あいうえお và hai hàng か, さ (15 chữ).', 'published', 'kana'),
    ('N5_K02', m1, 2, 'Hiragana: hàng た, な, は', 'N5',
     'Ba hàng た, な, は (15 chữ) và những chữ đọc khác quy luật: し, ち, つ, ふ.', 'published', 'kana'),
    ('N5_K03', m1, 3, 'Hiragana: hàng ま, や, ら, わ và ん', 'N5',
     '13 chữ cuối của bảng Hiragana, xong bảng chữ cơ bản 46 chữ.', 'published', 'kana'),
    ('N5_K04', m1, 4, 'Hiragana: âm đục và âm bán đục', 'N5',
     'Thêm dấu ゛ và ゜ để đổi âm: が, ざ, だ, ば, ぱ (25 chữ).', 'published', 'kana'),
    ('N5_K05', m1, 5, 'Hiragana: âm ghép, âm ngắt, trường âm', 'N5',
     'Âm ghép きゃ, しゅ..., âm ngắt っ và trường âm (おかあさん, とうきょう).', 'published', 'kana'),
    ('N5_K06', m2, 1, 'Katakana: ア đến ノ', 'N5',
     'Katakana dùng cho từ mượn tiếng nước ngoài. Năm hàng ア, カ, サ, タ, ナ (25 chữ).', 'published', 'kana'),
    ('N5_K07', m2, 2, 'Katakana: ハ đến ン', 'N5',
     'Các hàng ハ, マ, ヤ, ラ, ワ và ン, xong bảng Katakana cơ bản. Phân biệt シ/ツ, ソ/ン.', 'published', 'kana'),
    ('N5_K08', m2, 3, 'Katakana: âm đục, âm ghép, dấu ー', 'N5',
     'Âm đục, âm bán đục, âm ghép của Katakana và dấu kéo dài ー (コーヒー).', 'published', 'kana'),
    ('N5_K09', m2, 4, 'Katakana: âm mượn tiếng nước ngoài', 'N5',
     'Các tổ hợp chỉ có trong từ mượn: ファ, ティ, ウィ, ジェ, ヴ... và cách đọc từ ngoại lai.', 'published', 'kana'),
    ('N5_K10', m2, 5, 'Tổng ôn: đọc chữ trong đời sống', 'N5',
     'Đọc biển hiệu, thực đơn, tên ga; cách đọc riêng của は, へ, を khi làm trợ từ; bài kiểm tra cuối chặng.', 'published', 'kana');
end $$;

-- Mức thuộc từng chữ (chữ đơn hoặc âm ghép như きゃ). due_at: lần ôn tới.
create table if not exists kana_progress (
  user_id       uuid not null references profiles (id) on delete cascade,
  kana          text not null check (char_length(kana) between 1 and 3),
  correct       int not null default 0,
  wrong         int not null default 0,
  streak        int not null default 0,          -- số lần đúng liên tiếp
  due_at        timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  primary key (user_id, kana)
);
create index if not exists kana_progress_due_idx on kana_progress (user_id, due_at);

-- Bước đang học của mỗi bài chữ cái (frontend tự quyết định cấu trúc, tối đa vài KB)
create table if not exists kana_lesson_state (
  user_id     uuid not null references profiles (id) on delete cascade,
  lesson_id   uuid not null references lessons (id) on delete cascade,
  state       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

-- Chặn truy cập trực tiếp bằng anon key như các bảng khác (backend dùng service role)
alter table kana_progress enable row level security;
alter table kana_lesson_state enable row level security;
