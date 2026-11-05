-- 002: Quản trị người dùng (UC28), giám sát AI (UC29), thiết kế lộ trình (UC27).
-- Chạy một lần trong Supabase > SQL Editor sau 001. Chạy lại nhiều lần cũng không lỗi.

-- Nhật ký thao tác quản trị: khoá / mở khoá, đổi vai trò, đổi cấu hình AI, sửa lộ trình
create table if not exists admin_audit (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references profiles (id) on delete set null,
  target_id   uuid,                                -- người dùng, cấu hình hoặc lộ trình bị tác động
  action      text not null,                       -- lock, unlock, role, ai_config, roadmap
  detail      jsonb not null default '{}'::jsonb,  -- lý do, giá trị cũ / mới
  created_at  timestamptz not null default now()
);
create index if not exists admin_audit_target_idx on admin_audit (target_id, created_at desc);
alter table admin_audit enable row level security;

-- Lý do khoá hiển thị cho người bị khoá khi đăng nhập
alter table profiles add column if not exists locked_reason text;

-- Mô tả chặng hiển thị trong lộ trình
alter table milestones add column if not exists description text;
