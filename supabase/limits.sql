-- Run once in Supabase -> SQL Editor -> New query -> Run.
-- Adds two small tables. It does not change or delete any existing data. Safe to run more than once.
--
-- usage_events: one row each time someone uses a capped feature (coach message, map, weekly plan...).
-- entitlements: who is a member. Only YOU add rows here (Table Editor). People cannot upgrade themselves.

create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);
create index if not exists usage_events_user_kind_idx on public.usage_events(user_id, kind, created_at);

alter table public.usage_events enable row level security;
drop policy if exists "usage_events select own" on public.usage_events;
drop policy if exists "usage_events insert own" on public.usage_events;
create policy "usage_events select own" on public.usage_events for select using (auth.uid() = user_id);
create policy "usage_events insert own" on public.usage_events for insert with check (auth.uid() = user_id);

create table if not exists public.entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'member')),
  expires_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);

alter table public.entitlements enable row level security;
drop policy if exists "entitlements select own" on public.entitlements;
create policy "entitlements select own" on public.entitlements for select using (auth.uid() = user_id);
-- No insert/update/delete policy on purpose: only the owner, using the Supabase dashboard, can grant membership.
