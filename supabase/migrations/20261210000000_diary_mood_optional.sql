-- A Chronicle entry can hold just how hard a workout felt (effort, rpe) without a mood: mood becomes optional.
-- Entries already saved keep their mood. Safe to run more than once.
alter table public.diary_entries alter column mood drop not null;
