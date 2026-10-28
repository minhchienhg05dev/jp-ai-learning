-- =====================================================================
-- Schema Supabase (Postgres) - Website Tự Học Tiếng Nhật Tích Hợp AI
-- Bản nháp dựng từ mô hình miền CD01 và quy tắc nghiệp vụ BR trong báo cáo.
-- Phụ trách: Chiến. Ai cần thêm bảng/cột thì nhắn Chiến, không tự sửa file này.
--
-- Cách chạy: Supabase > SQL Editor > dán toàn bộ file > Run (chạy trên project trống).
-- Đổi schema sau khi đã chạy: viết file mới backend/db/migrations/NNN_mo_ta.sql, không sửa file này.
--
-- Bảo mật: backend dùng service role key nên bỏ qua RLS. Bật RLS mà không tạo policy
-- để chặn mọi truy cập trực tiếp bằng anon key: frontend chỉ được gọi qua API backend.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Kiểu liệt kê ----------
create type user_role as enum ('learner', 'editor', 'moderator', 'sysadmin', 'superadmin');
create type jlpt_level as enum ('N5', 'N4', 'N3', 'N2', 'N1');
-- Vòng đời nội dung (sơ đồ SD01)
create type content_status as enum (
  'draft', 'pending_review', 'needs_changes', 'approved', 'published', 'hidden', 'rejected', 'archived'
);
create type skill_type as enum ('vocabulary', 'grammar', 'kanji', 'listening', 'reading');

-- ---------- Người dùng ----------
-- Tài khoản nằm ở auth.users (Supabase Auth). Bảng này giữ hồ sơ và vai trò.
create table profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  display_name      text,
  avatar_url        text,
  role              user_role not null default 'learner',
  jlpt_goal         jlpt_level,
  exam_date         date,
  daily_minutes     int not null default 30 check (daily_minutes between 10 and 240),
  reminder_time     time,
  reminder_channel  text check (reminder_channel in ('email', 'browser')),
  streak_count      int not null default 0,
  last_active_date  date,                       -- theo giờ Việt Nam (BR20)
  voice_consent     boolean not null default false, -- đồng ý lưu bản ghi giọng nói (BR18)
  terms_version     text,
  terms_accepted_at timestamptz,
  is_locked         boolean not null default false,
  delete_requested_at timestamptz,               -- yêu cầu xóa, chờ 30 ngày (BR21)
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Tự tạo hồ sơ khi có tài khoản mới
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Nội dung học ----------
create table roadmaps (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique,          -- ví dụ ROADMAP_N5
  title            text not null,
  level            jlpt_level not null,
  description      text,
  estimated_weeks  int,
  allow_ai_personalization boolean not null default true,
  status           content_status not null default 'draft',
  version          int not null default 1,
  created_by       uuid references profiles (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table milestones (
  id          uuid primary key default gen_random_uuid(),
  roadmap_id  uuid not null references roadmaps (id) on delete cascade,
  order_no    int not null,
  title       text not null,
  pass_ratio  numeric(4, 3) not null default 0.8 check (pass_ratio between 0.6 and 1), -- BR07
  unique (roadmap_id, order_no)
);

create table lessons (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,             -- ví dụ N5_L01
  milestone_id  uuid references milestones (id) on delete set null,
  order_no      int not null default 1,           -- thứ tự trong chặng (tối đa 5 bài/chặng, BR08)
  title         text not null,
  level         jlpt_level not null,
  description   text,
  is_sample     boolean not null default false,   -- bài cho khách học thử (UC01)
  status        content_status not null default 'draft',
  version       int not null default 1,
  ai_assisted   boolean not null default false,   -- có dùng gợi ý AI khi biên soạn (UC24)
  created_by    uuid references profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table vocabulary (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references lessons (id) on delete cascade,
  order_no    int not null,
  word        text not null,       -- 学生
  furigana    text not null,       -- がくせい
  han_viet    text,                -- HỌC SINH
  meaning_vi  text not null,
  example_ja  text,
  example_vi  text,
  audio_url   text,
  unique (lesson_id, order_no)
);

create table kanji (
  id            uuid primary key default gen_random_uuid(),
  lesson_id     uuid not null references lessons (id) on delete cascade,
  order_no      int not null,
  character     text not null,
  on_reading    text,
  kun_reading   text,
  han_viet      text,
  meaning_vi    text not null,
  radical       text,
  stroke_count  int,
  stroke_data   jsonb,             -- dữ liệu nét cho hoạt ảnh và chấm viết tay (UC10, UC20)
  compounds     jsonb not null default '[]'::jsonb, -- [{word, furigana, meaning_vi}]
  mnemonic      text,              -- câu chuyện gợi nhớ đã duyệt (UC21)
  unique (lesson_id, order_no)
);

create table grammar_points (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references lessons (id) on delete cascade,
  order_no    int not null,
  pattern     text not null,       -- 〜は〜です
  meaning_vi  text not null,
  usage       text,
  notes       text,                -- lưu ý phân biệt mẫu dễ nhầm
  examples    jsonb not null default '[]'::jsonb, -- [{ja, vi, audio_url}]
  unique (lesson_id, order_no)
);

create table questions (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique,            -- ví dụ Q_N5_0102
  lesson_id      uuid references lessons (id) on delete set null,
  level          jlpt_level not null,
  skill          skill_type not null,
  jlpt_type      text not null,                   -- particle_choice, kanji_reading, star_order...
  difficulty     numeric(3, 2) not null default 0.5 check (difficulty between 0 and 1),
  question_text  text not null,
  passage        text,                            -- đoạn đọc hiểu nếu có
  audio_url      text,
  options        jsonb not null,                  -- [{key, text, explain}] (mẫu biểu MB02)
  correct_key    text not null,
  explanation    text not null check (length(btrim(explanation)) > 0), -- BR12: bắt buộc có giải thích
  status         content_status not null default 'draft',
  ai_generated   boolean not null default false,
  created_by     uuid references profiles (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Nhật ký kiểm duyệt, chỉ thêm không sửa (UC25, FR-41)
create table content_reviews (
  id           uuid primary key default gen_random_uuid(),
  entity_type  text not null check (entity_type in ('lesson', 'question', 'roadmap', 'mock_exam', 'mnemonic')),
  entity_id    uuid not null,
  reviewer_id  uuid not null references profiles (id),
  decision     text not null check (decision in ('approve', 'request_changes', 'reject')),
  comment      text,
  created_at   timestamptz not null default now()
);

-- ---------- Tiến độ học ----------
create table user_roadmaps (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references profiles (id) on delete cascade,
  roadmap_id       uuid not null references roadmaps (id),
  is_active        boolean not null default true,
  personalization  jsonb,              -- bài bỏ qua / bài bổ trợ do AI đề xuất (UC16)
  reason           text,               -- lý do đề xuất hiển thị cho học viên
  activated_at     timestamptz not null default now()
);
create unique index one_active_roadmap_per_user on user_roadmaps (user_id) where is_active;

create table lesson_progress (
  user_id        uuid not null references profiles (id) on delete cascade,
  lesson_id      uuid not null references lessons (id) on delete cascade,
  vocab_done     boolean not null default false,
  kanji_done     boolean not null default false,
  grammar_done   boolean not null default false,
  practice_done  boolean not null default false,
  best_ratio     numeric(4, 3),        -- tỷ lệ đúng cao nhất của bài kiểm tra cuối bài
  completed_at   timestamptz,          -- đạt ngưỡng mở khóa
  updated_at     timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table quiz_attempts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references profiles (id) on delete cascade, -- null với test thử của khách
  kind           text not null check (kind in ('lesson', 'milestone', 'placement', 'guest', 'mock_exam', 'review')),
  lesson_id      uuid references lessons (id),
  milestone_id   uuid references milestones (id),
  started_at     timestamptz not null default now(),
  finished_at    timestamptz,
  total          int,
  correct        int,
  correct_ratio  numeric(4, 3),
  passed         boolean
);

create table attempt_answers (
  id           uuid primary key default gen_random_uuid(),
  attempt_id   uuid not null references quiz_attempts (id) on delete cascade,
  question_id  uuid not null references questions (id),
  chosen_key   text,
  is_correct   boolean not null,
  answered_at  timestamptz not null default now(),
  unique (attempt_id, question_id)
);

-- Sổ tay lỗi sai (UC12, BR19)
create table mistake_items (
  user_id          uuid not null references profiles (id) on delete cascade,
  question_id      uuid not null references questions (id) on delete cascade,
  wrong_count      int not null default 1,
  correct_streak   int not null default 0,  -- đúng 2 lần liên tiếp ở 2 phiên khác nhau thì gỡ
  last_session_id  uuid,
  first_wrong_at   timestamptz not null default now(),
  last_wrong_at    timestamptz not null default now(),
  resolved_at      timestamptz,
  primary key (user_id, question_id)
);

-- Ôn tập ngắt quãng (UC22)
create table srs_items (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references profiles (id) on delete cascade,
  item_type        text not null check (item_type in ('vocabulary', 'kanji', 'grammar', 'question')),
  item_id          uuid not null,
  stability        numeric,
  difficulty       numeric,
  reps             int not null default 0,
  lapses           int not null default 0,
  due_at           timestamptz not null default now(),
  last_reviewed_at timestamptz,
  unique (user_id, item_type, item_id)
);
create index srs_due_idx on srs_items (user_id, due_at);

-- ---------- Báo lỗi (UC15, UC30) ----------
create table feedback_tickets (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references profiles (id) on delete set null,
  entity_type     text check (entity_type in ('lesson', 'question', 'ai_explanation', 'other')),
  entity_id       uuid,
  issue_type      text not null check (issue_type in ('wrong_answer', 'typo_furigana', 'unclear_explanation', 'audio', 'ai_wrong', 'other')),
  description     text not null check (length(btrim(description)) >= 10), -- BR23
  attachment_url  text,
  report_count    int not null default 1,
  severity        text not null default 'normal' check (severity in ('normal', 'critical')),
  status          text not null default 'new' check (status in ('new', 'in_progress', 'fixed', 'not_an_issue')),
  handler_id      uuid references profiles (id),
  response        text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------- AI ----------
create table ai_configs (
  id           uuid primary key default gen_random_uuid(),
  feature      text not null,          -- explain, placement, kaiwa, pronunciation, handwriting, mnemonic, srs, content_assistant
  version      int not null,
  model        text,
  params       jsonb not null default '{}'::jsonb,
  prompt       text,
  daily_limit  int,                    -- hạn mức mỗi học viên mỗi ngày (BR17)
  status       text not null default 'testing' check (status in ('testing', 'active', 'disabled')),
  created_by   uuid references profiles (id),
  created_at   timestamptz not null default now(),
  unique (feature, version)
);

create table ai_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references profiles (id) on delete set null,
  feature         text not null,
  config_version  int,
  latency_ms      int,
  cost_usd        numeric(10, 6),
  status          text not null check (status in ('ok', 'error', 'blocked', 'fallback')),
  user_rating     text check (user_rating in ('helpful', 'wrong')),
  created_at      timestamptz not null default now()
);
create index ai_logs_user_day_idx on ai_logs (user_id, feature, created_at);

-- Giải thích AI đã kiểm duyệt dùng lại (UC19, bước 3)
create table ai_explanations (
  question_id  uuid not null references questions (id) on delete cascade,
  chosen_key   text not null,
  content      text not null,
  approved_by  uuid references profiles (id),
  created_at   timestamptz not null default now(),
  primary key (question_id, chosen_key)
);

-- ---------- Bật RLS cho mọi bảng (chặn truy cập trực tiếp bằng anon key) ----------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'roadmaps', 'milestones', 'lessons', 'vocabulary', 'kanji', 'grammar_points', 'questions',
    'content_reviews', 'user_roadmaps', 'lesson_progress', 'quiz_attempts', 'attempt_answers',
    'mistake_items', 'srs_items', 'feedback_tickets', 'ai_configs', 'ai_logs', 'ai_explanations'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
