-- Run once in Supabase -> SQL Editor -> New query -> Run.
-- Adds one optional column so THRIVAR can keep each answer and read the layers of Identity.
-- Safe to run more than once. It does not change or delete any existing data.
alter table public.profiles add column if not exists answers jsonb;
