-- Muscles: which ones each exercise works, picked under its target areas (Arms: Biceps, Triceps, Forearms; Back: Lats,
-- Upper back, Lower back; ...), so swapping an exercise mid-workout keeps to the same ones. Null until picked: the app
-- guesses them from the exercise's name (src/frontend/shared/muscles.ts), which is also how built-in exercises get
-- theirs. Until this runs, the app shows no muscle chips, and swaps use the guess. Safe to re-run.

alter table public.builtin_exercises add column if not exists muscles text[];
alter table public.library_exercises add column if not exists muscles text[];
alter table public.workout_exercises add column if not exists muscles text[];

-- Make the API pick up the new columns straight away.
notify pgrst, 'reload schema';
