-- 003: Lưu kết quả các tính năng AI của người học (UC16 kế hoạch học, UC21 câu chuyện gợi nhớ Kanji...).
-- Chạy một lần trong Supabase > SQL Editor sau 002. Chạy lại nhiều lần cũng không lỗi.

create table if not exists ai_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  kind        text not null,                       -- mnemonic, plan
  key         text not null,                       -- chữ Kanji, 'current'...
  content     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, kind, key)
);
create index if not exists ai_items_user_kind_idx on ai_items (user_id, kind);
alter table ai_items enable row level security;
