-- ============================================================
-- 圣诞礼物 MVP：Supabase 初始化脚本
-- 使用方法：登录 supabase.com → 打开你的项目 → 左侧 SQL Editor
-- → 新建查询 → 粘贴本文件全部内容 → Run（只执行一次即可）
-- ============================================================

-- 1) 礼物表（MVP 最小结构）
create table if not exists public.gifts (
  id              uuid primary key,
  recipient_name  text not null,
  message         jsonb not null default '{}'::jsonb,   -- {subtitle, heading, body, signature, finalPhotoId}
  photos          jsonb not null default '[]'::jsonb,   -- [{id, url, caption}]
  music           jsonb not null default '{}'::jsonb,   -- {enabled, type, name, volume, url?}
  template        text not null default 'christmas',
  status          text not null default 'active',
  created_at      timestamptz not null default now()
);

create index if not exists gifts_created_at_idx on public.gifts (created_at desc);

-- 2) 行级安全（RLS）：默认拒绝一切，只开下面两条策略
alter table public.gifts enable row level security;

-- 任何拿到链接的人可读取 active 礼物
drop policy if exists "anyone can read active gifts" on public.gifts;
create policy "anyone can read active gifts"
  on public.gifts for select to anon
  using (status = 'active');

-- 任何人可创建礼物（MVP 无登录；id 为 UUIDv4 不可枚举）
drop policy if exists "anyone can create a gift" on public.gifts;
create policy "anyone can create a gift"
  on public.gifts for insert to anon
  with check (status = 'active');

-- 注意：没有创建 update / delete 策略 → 匿名用户无法修改或删除任何礼物

-- 3) Storage：创建公开 bucket（若已在界面创建，此句会更新其 public 属性）
insert into storage.buckets (id, name, public)
values ('gifts', 'gifts', true)
on conflict (id) do update set public = true;

-- Storage 访问策略：礼物文件可公开读取、可匿名上传（路径由前端按 giftId 组织）
drop policy if exists "public read gift files" on storage.objects;
create policy "public read gift files"
  on storage.objects for select to anon
  using (bucket_id = 'gifts');

drop policy if exists "anon can upload gift files" on storage.objects;
create policy "anon can upload gift files"
  on storage.objects for insert to anon
  with check (bucket_id = 'gifts');

-- 完成。现在到 Project Settings → API 复制 Project URL 与 anon public key，
-- 填入项目根目录的 .env（参考 .env.example）。
