-- THRIVAR: insights a person chooses to keep (from the coach, her journal, or written herself).
-- Run ONCE in Supabase -> SQL Editor -> New query -> Run. It only ADDS a new table.

create table if not exists public.insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  source text not null default 'manual' check (source in ('coach', 'journal', 'assessment', 'manual')),
  dimension text,
  created_at timestamptz not null default now()
);

create index if not exists insights_user_created_idx on public.insights (user_id, created_at desc);

alter table public.insights enable row level security;

drop policy if exists "insights select own" on public.insights;
drop policy if exists "insights insert own" on public.insights;
drop policy if exists "insights update own" on public.insights;
drop policy if exists "insights delete own" on public.insights;

create policy "insights select own" on public.insights for select using (auth.uid() = user_id);
create policy "insights insert own" on public.insights for insert with check (auth.uid() = user_id);
create policy "insights update own" on public.insights for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "insights delete own" on public.insights for delete using (auth.uid() = user_id);
