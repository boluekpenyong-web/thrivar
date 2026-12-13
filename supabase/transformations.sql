-- THRIVAR: the person's chosen focus, "what we are changing".
-- Run ONCE in Supabase -> SQL Editor -> New query -> Run.
-- It only ADDS a new table. Nothing existing is changed or deleted.

create table if not exists public.transformations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dimension text,
  from_state text not null,
  to_state text not null,
  why text,
  commitment text,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- One active focus per person at a time.
create unique index if not exists transformations_one_active
  on public.transformations (user_id) where status = 'active';

create index if not exists transformations_user_created_idx
  on public.transformations (user_id, created_at desc);

alter table public.transformations enable row level security;

drop policy if exists "transformations select own" on public.transformations;
drop policy if exists "transformations insert own" on public.transformations;
drop policy if exists "transformations update own" on public.transformations;
drop policy if exists "transformations delete own" on public.transformations;

create policy "transformations select own" on public.transformations
  for select using (auth.uid() = user_id);
create policy "transformations insert own" on public.transformations
  for insert with check (auth.uid() = user_id);
create policy "transformations update own" on public.transformations
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "transformations delete own" on public.transformations
  for delete using (auth.uid() = user_id);
