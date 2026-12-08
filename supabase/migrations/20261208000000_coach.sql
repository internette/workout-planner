-- The weekly coach check-in: Claude looks back over the person's recent workouts and suggests what to change.
-- coach_checkins keeps each check-in, so opening Progress again shows the saved one without asking Claude again.
-- coach_usage counts each person's coach requests per day (UTC), so the daily limit holds. Only coach_take() writes
-- it: people can read their own count but not change it.
-- Until this runs, /api/coach answers "not_ready" and nothing calls Claude. Needs 20260921000000_per_user_rls.sql first.
-- Safe to re-run.

create table if not exists public.coach_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.jwt() ->> 'sub'),
  -- The Monday of the week the check-in was made in: "this week's check-in".
  week_start date not null,
  -- What Claude sent back: { headline, summary, suggestions: [...] }, as the server checked it.
  result jsonb not null,
  model text,
  created_at timestamptz not null default now()
);

create index if not exists coach_checkins_user_week on public.coach_checkins (user_id, week_start, created_at desc);

alter table public.coach_checkins enable row level security;
drop policy if exists "owner full access" on public.coach_checkins;
create policy "owner full access" on public.coach_checkins for all to authenticated
  using (user_id = (auth.jwt() ->> 'sub'))
  with check (user_id = (auth.jwt() ->> 'sub'));

create table if not exists public.coach_usage (
  user_id text not null,
  day date not null,
  used integer not null default 0,
  primary key (user_id, day)
);

alter table public.coach_usage enable row level security;
drop policy if exists "owner reads" on public.coach_usage;
create policy "owner reads" on public.coach_usage for select to authenticated
  using (user_id = (auth.jwt() ->> 'sub'));

-- Takes one coach request for the signed-in person if today's count is under p_limit. Returns how many are left
-- after this one, or -1 when the limit is already reached (nothing is counted then).
create or replace function public.coach_take(p_limit integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  who text := auth.jwt() ->> 'sub';
  v_used integer;
begin
  if who is null then
    raise exception 'not signed in';
  end if;
  if p_limit is null or p_limit < 1 then
    return -1;
  end if;
  insert into public.coach_usage as u (user_id, day, used)
  values (who, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set used = u.used + 1
    where u.used < p_limit
  returning u.used into v_used;
  if v_used is null then
    return -1;
  end if;
  return p_limit - v_used;
end;
$$;

revoke all on function public.coach_take(integer) from public, anon;
grant execute on function public.coach_take(integer) to authenticated;

notify pgrst, 'reload schema';
