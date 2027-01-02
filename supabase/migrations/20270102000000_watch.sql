-- What a watch measured during a session, brought in by the phone app through Health Connect (phone-app spec,
-- rule 68): average and highest heart rate, calories, when it started and ended, and which watch workout it came
-- from, as one jsonb per plan entry. The apps work without it and hide the watch card until it's here.
alter table public.plan_entries
  add column if not exists watch jsonb;
