-- ============================================================================
-- ITSC EventFlow — Supabase Database Schema, RLS, Realtime & Seed Data
-- Đồng bộ 100% với `src/types/database.ts` và `docs/design.md`.
-- Cách chạy: Mở Supabase Dashboard -> SQL Editor -> dán toàn bộ file -> Run.
-- File này an toàn khi chạy lại nhiều lần (idempotent).
-- ============================================================================

-- 1. BẢNG EVENTS (Sự kiện CLB)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  event_date date not null,
  start_time text not null check (char_length(trim(start_time)) > 0),
  location text not null default '',
  speaker text,
  status text not null default 'planning'
    check (status in ('planning', 'active', 'completed')),
  shared_notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2. BẢNG EVENT_MEMBERS (Thành viên & Vai trò theo sự kiện / ban)
create table if not exists public.event_members (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (char_length(trim(display_name)) > 0),
  email text not null check (char_length(trim(email)) > 0),
  department text not null
    check (department in ('event', 'media', 'tech')),
  role text not null default 'member'
    check (role in ('event_lead', 'dept_lead', 'member')),
  unique (event_id, email)
);

-- 3. BẢNG TASKS (Thẻ công việc)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  department text not null
    check (department in ('event', 'media', 'tech')),
  assignee_id uuid references auth.users (id) on delete set null,
  due_at timestamptz not null,
  status text not null default 'todo'
    check (
      status in (
        'todo',
        'in_progress',
        'blocked',
        'in_review',
        'changes_requested',
        'approved'
      )
    ),
  blocker_note text,
  checklist jsonb not null default '[]'::jsonb,
  caption_text text,
  poster_url text,
  review_note text,
  used_fields text[] not null default '{}'::text[],
  needs_review boolean not null default false,
  impact_response text
    check (
      impact_response is null
      or impact_response in ('updated', 'not_affected', 'need_help')
    ),
  requires_approval boolean not null default false,
  depends_on uuid[] not null default '{}'::uuid[],
  review_history jsonb not null default '[]'::jsonb,
  change_version integer not null default 0,
  created_at timestamptz not null default now()
);

-- Bổ sung idempotent 4 cột nhẹ cho DB đã tạo từ phiên bản schema trước (Issue #10)
alter table public.tasks
  add column if not exists requires_approval boolean not null default false,
  add column if not exists depends_on uuid[] not null default '{}'::uuid[],
  add column if not exists review_history jsonb not null default '[]'::jsonb,
  add column if not exists change_version integer not null default 0;

-- 4. BẢNG NOTIFICATIONS (Thông báo Realtime & Email — Tech Challenge)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  type text not null
    check (type in ('event_changed', 'task_assigned', 'review_result')),
  title text not null check (char_length(trim(title)) > 0),
  old_value text,
  new_value text,
  is_read boolean not null default false,
  email_sent boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- INDEXES (Tối ưu truy vấn theo sự kiện, ban, trạng thái và người nhận)
-- ============================================================================
create index if not exists idx_event_members_event_id
  on public.event_members (event_id);
create index if not exists idx_event_members_user_id
  on public.event_members (user_id);
create index if not exists idx_tasks_event_dept_status
  on public.tasks (event_id, department, status);
create index if not exists idx_tasks_assignee_id
  on public.tasks (assignee_id);
create index if not exists idx_tasks_depends_on
  on public.tasks using gin (depends_on);
create index if not exists idx_notifications_recipient_read
  on public.notifications (recipient_id, is_read, created_at desc);

-- ============================================================================
-- TABLE PRIVILEGES (Cấp quyền mức bảng cho role anon & authenticated)
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on public.events, public.event_members, public.tasks to anon, authenticated;
grant insert, update, delete on public.events, public.event_members, public.tasks to authenticated;
grant select, insert, update on public.notifications to authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.events enable row level security;
alter table public.event_members enable row level security;
alter table public.tasks enable row level security;
alter table public.notifications enable row level security;

-- Events: Cho phép đọc công khai (để demo/giám khảo xem ngay), ghi khi đã đăng nhập
drop policy if exists "events_select_public" on public.events;
create policy "events_select_public"
  on public.events for select
  to anon, authenticated
  using (true);

drop policy if exists "events_insert_authenticated" on public.events;
create policy "events_insert_authenticated"
  on public.events for insert
  to authenticated
  with check (true);

drop policy if exists "events_update_authenticated" on public.events;
create policy "events_update_authenticated"
  on public.events for update
  to authenticated
  using (true)
  with check (true);

-- Event Members: Đọc công khai dữ liệu mẫu, ghi khi đã đăng nhập
drop policy if exists "event_members_select_public" on public.event_members;
create policy "event_members_select_public"
  on public.event_members for select
  to anon, authenticated
  using (true);

drop policy if exists "event_members_write_authenticated" on public.event_members;
create policy "event_members_write_authenticated"
  on public.event_members for all
  to authenticated
  using (true)
  with check (true);

-- Tasks: Đọc công khai dữ liệu mẫu, tạo/sửa/xóa khi đã đăng nhập
drop policy if exists "tasks_select_public" on public.tasks;
create policy "tasks_select_public"
  on public.tasks for select
  to anon, authenticated
  using (true);

drop policy if exists "tasks_insert_authenticated" on public.tasks;
create policy "tasks_insert_authenticated"
  on public.tasks for insert
  to authenticated
  with check (true);

drop policy if exists "tasks_update_authenticated" on public.tasks;
create policy "tasks_update_authenticated"
  on public.tasks for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "tasks_delete_authenticated" on public.tasks;
create policy "tasks_delete_authenticated"
  on public.tasks for delete
  to authenticated
  using (true);

-- Notifications: Chỉ chủ sở hữu (recipient_id = auth.uid()) đọc và đánh dấu đã đọc
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using (recipient_id = auth.uid());

drop policy if exists "notifications_insert_authenticated" on public.notifications;
create policy "notifications_insert_authenticated"
  on public.notifications for insert
  to authenticated
  with check (true);

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- ============================================================================
-- SUPABASE REALTIME (Bật cho bảng notifications để chuông web cập nhật tức thì)
-- ============================================================================
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- ============================================================================
-- DỮ LIỆU MẪU (SEED DATA — Dữ liệu giả phục vụ demo, KHÔNG dùng thông tin thật)
-- Sau khi tạo 3 tài khoản mẫu trong Supabase Auth, có thể cập nhật `user_id`
-- và `assignee_id` khớp với email tương ứng.
-- ============================================================================
insert into public.events (id, title, event_date, start_time, location, speaker, status, shared_notes)
values
  (
    '11111111-1111-4111-8111-111111111101',
    'Workshop GitHub & PR Workflow',
    '2027-01-10',
    '18:00',
    'Phòng 302 · FPTU Đà Nẵng',
    'Mentor Minh Quân',
    'active',
    'Timeline dự kiến: 17:30 đón khách, 18:00 khai mạc, 18:15 thực hành Git/PR, 19:30 Q&A.'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Tech Talk AI cho Sinh viên',
    '2027-01-24',
    '14:00',
    'Hội trường Gamma',
    'Diễn giả khách mời (TBD)',
    'planning',
    'Đang chốt chủ đề chi tiết và form đăng ký với Ban Truyền thông.'
  )
on conflict (id) do nothing;

insert into public.event_members (id, event_id, display_name, email, department, role)
values
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    'Lan Anh (Lead Sự kiện)',
    'lead.demo@itsc.local',
    'event',
    'event_lead'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111101',
    'Minh Huy (MC)',
    'mc.demo@itsc.local',
    'event',
    'member'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111101',
    'Khánh Linh (Đón khách & Media)',
    'reception.demo@itsc.local',
    'media',
    'member'
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    '11111111-1111-4111-8111-111111111101',
    'Gia Bảo (Sơ đồ & Tech)',
    'floorplan.demo@itsc.local',
    'tech',
    'member'
  )
on conflict (id) do nothing;

insert into public.tasks (
  id,
  event_id,
  title,
  description,
  department,
  due_at,
  status,
  checklist,
  caption_text,
  poster_url,
  used_fields,
  needs_review,
  requires_approval
)
values
  (
    '33333333-3333-4333-8333-333333333301',
    '11111111-1111-4111-8111-111111111101',
    'Hoàn thiện kịch bản MC khai mạc',
    'Soạn lời dẫn khai mạc và giới thiệu diễn giả đúng khung giờ 18:00.',
    'event',
    '2027-01-08T14:00:00Z',
    'approved',
    '[{"id":"c1","label":"Chốt lời mở đầu","done":true},{"id":"c2","label":"Khớp mốc giờ với Lead","done":true}]'::jsonb,
    null,
    null,
    array['start_time', 'event_date', 'speaker']::text[],
    false,
    true
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '11111111-1111-4111-8111-111111111101',
    'Bài đăng truyền thông & đón khách check-in',
    'Hoàn thiện caption nhắc giờ check-in 17:30 và poster chính thức của Workshop.',
    'media',
    '2027-01-07T14:00:00Z',
    'in_review',
    '[{"id":"c1","label":"Viết caption nháp","done":true},{"id":"c2","label":"Gắn link poster bản final","done":true}]'::jsonb,
    'Workshop GitHub & PR Workflow chính thức mở cổng lúc 18:00 ngày 10/01 tại Phòng 302!',
    'https://drive.google.com/file/d/demo-poster-workshop-github/view',
    array['start_time', 'event_date', 'location']::text[],
    false,
    true
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '11111111-1111-4111-8111-111111111101',
    'Vẽ sơ đồ chỗ ngồi & bố trí ổ điện Phòng 302',
    'Sắp xếp bàn ghế và vị trí máy chiếu tại Phòng 302 (không phụ thuộc giờ bắt đầu).',
    'tech',
    '2027-01-09T10:00:00Z',
    'in_progress',
    '[{"id":"c1","label":"Khảo sát ổ cắm Phòng 302","done":true},{"id":"c2","label":"Vẽ sơ đồ chỗ ngồi","done":false}]'::jsonb,
    null,
    null,
    array['location']::text[],
    false,
    false
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '11111111-1111-4111-8111-111111111101',
    'Chuẩn bị slide demo bài tập PR & xử lý conflict',
    'Kiểm tra repo sandbox mẫu chạy ổn định trước buổi thực hành.',
    'tech',
    '2027-01-09T14:00:00Z',
    'todo',
    '[{"id":"c1","label":"Tạo nhánh mẫu","done":false}]'::jsonb,
    null,
    null,
    array['speaker']::text[],
    false,
    false
  )
on conflict (id) do nothing;

-- Đồng bộ cờ requires_approval cho 2 thẻ mẫu cần duyệt trên DB đã seed trước đó
update public.tasks
  set requires_approval = true
where id in (
  '33333333-3333-4333-8333-333333333301',
  '33333333-3333-4333-8333-333333333302'
);
