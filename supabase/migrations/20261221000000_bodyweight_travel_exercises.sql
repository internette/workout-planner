-- No-equipment exercises for days away from the gym, so a legs or push day can be swapped for bodyweight moves.
-- The rest of the list is already in the catalog: Bodyweight Squat, Single-Leg Glute Bridge, Wall Sit, Push-Up,
-- Knee Push-Up, Incline Push-Up, Pike Push-Up and Forearm Plank. Chair Dip is a Bench Dip that needs no bench.
-- Muscles are filled in here, so swaps and the coach don't have to guess them from the name.
-- Needs 20260929000000_exercise_equipment.sql and 20261026000000_timed_holds.sql first. Safe to re-run: an exercise
-- already in the catalog is left as it is.

alter table public.builtin_exercises add column if not exists muscles text[];

insert into public.builtin_exercises
  (sort_order, name, sets, reps, hold_seconds, weight_value, weight_unit, rest_seconds, icon, target_areas, equipment, muscles)
values
  -- Rear foot up on a chair, bed or step behind you, then lower straight down on the front leg. Each side.
  (236, 'Bulgarian Split Squat', 3, 10, null, null, null, 60, 'v', '{Legs}', '{}', '{Quads,Glutes}'),
  -- Lying on one side, legs straight: lift the top leg toward the ceiling and lower it slowly. Each side.
  (237, 'Side-Lying Leg Raise', 3, 15, null, null, null, 45, 'v', '{Legs}', '{}', '{Glutes,Hips}'),
  -- On one foot on the edge of a step, heel hanging off: rise onto your toes, then lower below the step. Each side.
  (238, 'Single-Leg Calf Raise', 3, 15, null, null, null, 45, 'v', '{Legs}', '{}', '{Calves}'),
  -- A push-up with your feet up on a bed or chair, which puts more of the work in the upper chest and shoulders.
  (239, 'Decline Push-Up', 3, 8, null, null, null, 60, 'v', '{Chest,Shoulders,Arms}', '{}', '{Chest,Front delts,Triceps}'),
  -- Hands on the edge of a sturdy chair or bed behind you: bend the elbows to lower, then press back up.
  (240, 'Chair Dip', 3, 10, null, null, null, 60, 'v', '{Arms,Chest}', '{}', '{Triceps,Chest}')
on conflict (name) do nothing;

-- Make the API pick up the new rows straight away.
notify pgrst, 'reload schema';
