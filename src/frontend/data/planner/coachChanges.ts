// Changes the coach suggests, made to the person's upcoming workouts: an exercise's weight, sets and reps, or hold
// time, in every session from today on that isn't done yet; an exercise added to a workout's upcoming sessions (for a
// muscle that's getting little work); or one session moved to another day. Done sessions, and
// earlier ones, keep what they had, the same way an edit to a saved workout is saved. Each change can be undone.

import { supabase } from '../supabase';
import type { Exercise, WorkoutEdit } from '@moonshot/core/types';
import { nameKey, toExercise } from './convert';
import { ok, isAhead, SESSION_COLS } from './db';
import { updateWorkout } from './workouts';
import { updateWorkoutTemplate } from './workoutTemplate';
import { splitSide } from '@moonshot/core/sides';

const sameExercise = (a: string, b: string) => {
  const x = splitSide(a);
  const y = splitSide(b);
  return nameKey(x.base) === nameKey(y.base) && (x.side === y.side || !x.side || !y.side);
};

/** The fields of an exercise a coach change touches. */
export type ExercisePatch = Partial<Pick<Exercise, 'sets' | 'weight'>>;

/** One upcoming session with the exercise: when, which workout, and the exercise as it is there now. */
export interface Hit {
  entryId: string;
  date: string;
  workoutId: string;
  workoutName: string;
  exerciseId: string;
  exercise: Exercise;
}

/** Every session from today on, not done, whose workout has this exercise (and, if given, is this workout). */
export async function upcomingWithExercise(exercise: string, todayIso: string, workoutName?: string | null): Promise<Hit[]> {
  const rows: any[] = await ok(
    supabase.from('plan_entries').select(SESSION_COLS + ', workout_id').gte('scheduled_date', todayIso).order('scheduled_date'),
  );
  const ahead = rows.filter((r) => isAhead(r, todayIso));
  const ids = [...new Set(ahead.map((r) => r.workout_id as string))];
  if (!ids.length) return [];
  const [workouts, exercises]: any[][] = await Promise.all([
    ok(supabase.from('workouts').select('id, name').in('id', ids)),
    ok(supabase.from('workout_exercises').select('*').in('workout_id', ids).order('order_index')),
  ]);
  const nameOf = new Map(workouts.map((w) => [w.id as string, w.name as string]));
  const hits: Hit[] = [];
  for (const r of ahead) {
    const wName = nameOf.get(r.workout_id) ?? '';
    if (workoutName && nameKey(wName) !== nameKey(workoutName)) continue;
    exercises
      .filter((x) => x.workout_id === r.workout_id && sameExercise(x.name, exercise))
      .forEach((x) =>
        hits.push({ entryId: r.id, date: r.scheduled_date, workoutId: r.workout_id, workoutName: wName, exerciseId: x.id, exercise: toExercise(x) }),
      );
  }
  return hits;
}

/**
 * Gives each listed session's exercise its patch. Sessions on one workout with the same patch change together: a
 * workout only they use is changed in place; one shared with other sessions (done ones, earlier ones) is saved the way
 * a saved workout is, with those others moved onto a copy that keeps what they had.
 */
export async function patchSessions(exercise: string, plan: { entryId: string; patch: ExercisePatch }[], todayIso: string) {
  await editSessions(
    plan.map((p) => ({ entryId: p.entryId, key: JSON.stringify(p.patch) })),
    todayIso,
    (rows, key) => {
      const patch = JSON.parse(key) as ExercisePatch;
      const update = rows.filter((x) => sameExercise(x.name, exercise)).map((x) => ({ id: x.id as string, patch }));
      return update.length ? { update, removeIds: [], add: [] } : null;
    },
  );
}

/**
 * Makes `change` to each listed session's workout. Sessions on one workout with the same `key` change together: a
 * workout only they use is changed in place; one shared with other sessions (done ones, earlier ones) is saved the way
 * a saved workout is, with those others moved onto a copy that keeps what they had. `change` gets the workout's
 * exercises (id and name) and returns the edit, or null for nothing to do.
 */
export async function editSessions(
  plan: { entryId: string; key: string }[],
  todayIso: string,
  change: (exercises: any[], key: string) => WorkoutEdit['exercises'] | null,
) {
  if (!plan.length) return;
  const rows: any[] = await ok(
    supabase.from('plan_entries').select('id, workout_id').in('id', plan.map((p) => p.entryId)),
  );
  const workoutOf = new Map(rows.map((r) => [r.id as string, r.workout_id as string]));
  const groups = new Map<string, { workoutId: string; key: string; follows: Set<string> }>();
  for (const p of plan) {
    const workoutId = workoutOf.get(p.entryId);
    if (!workoutId) continue;
    const g = groups.get(workoutId + '|' + p.key) ?? { workoutId, key: p.key, follows: new Set<string>() };
    g.follows.add(p.entryId);
    groups.set(workoutId + '|' + p.key, g);
  }
  for (const g of groups.values()) {
    const exercises: any[] = await ok(
      supabase.from('workout_exercises').select('*').eq('workout_id', g.workoutId),
    );
    const exerciseEdit = change(exercises, g.key);
    if (!exerciseEdit) continue;
    const edit: WorkoutEdit = {
      entryId: '',
      workoutId: g.workoutId,
      actual: null,
      ride: null,
      repeatDates: [],
      exercises: exerciseEdit,
    };
    const sharers: any[] = await ok(supabase.from('plan_entries').select('id').eq('workout_id', g.workoutId));
    if (sharers.every((r) => g.follows.has(r.id))) await updateWorkout(edit);
    else await updateWorkoutTemplate(edit, { mode: 'update', updateUpcoming: true, todayIso, follows: g.follows });
  }
}

/** Every session of this workout (by name) from today on that isn't done, with how many exercises it has and
 * whether it already has `exercise`. */
export async function upcomingOfWorkoutNamed(
  workoutName: string,
  todayIso: string,
  exercise: string,
): Promise<{ entryId: string; date: string; count: number; has: boolean }[]> {
  const rows: any[] = await ok(
    supabase.from('plan_entries').select(SESSION_COLS + ', workout_id').gte('scheduled_date', todayIso).order('scheduled_date'),
  );
  const ahead = rows.filter((r) => isAhead(r, todayIso));
  const ids = [...new Set(ahead.map((r) => r.workout_id as string))];
  if (!ids.length) return [];
  const [workouts, exercises]: any[][] = await Promise.all([
    ok(supabase.from('workouts').select('id, name').in('id', ids)),
    ok(supabase.from('workout_exercises').select('workout_id, name').in('workout_id', ids)),
  ]);
  const mine = new Set(workouts.filter((w) => nameKey(w.name) === nameKey(workoutName)).map((w) => w.id as string));
  return ahead
    .filter((r) => mine.has(r.workout_id))
    .map((r) => {
      const list = exercises.filter((x) => x.workout_id === r.workout_id);
      return { entryId: r.id, date: r.scheduled_date, count: list.length, has: list.some((x) => sameExercise(x.name, exercise)) };
    });
}

/** An exercise from the Spellbook by name: the person's own first, then the built-in one. */
export async function spellbookExercise(name: string): Promise<Exercise | null> {
  const [own, builtin]: any[][] = await Promise.all([
    ok(supabase.from('library_exercises').select('*').eq('name', name).limit(1)),
    ok(supabase.from('builtin_exercises').select('*').eq('name', name).limit(1)),
  ]);
  const row = own[0] ?? builtin[0];
  if (!row) return null;
  const { id: _id, ...e } = toExercise(row);
  return { ...e, builtin: undefined };
}

/** Adds the exercise to the end of each listed session's workout, where it isn't there already. */
export async function addToSessions(exercise: Exercise, entryIds: string[], todayIso: string) {
  await editSessions(
    entryIds.map((entryId) => ({ entryId, key: '' })),
    todayIso,
    (rows) => (rows.some((x) => sameExercise(x.name, exercise.name)) ? null : { update: [], removeIds: [], add: [exercise] }),
  );
}

/** Takes the exercise out of each listed session's workout: Undo for an add. */
export async function removeFromSessions(exercise: string, entryIds: string[], todayIso: string) {
  await editSessions(
    entryIds.map((entryId) => ({ entryId, key: '' })),
    todayIso,
    (rows) => {
      const removeIds = rows.filter((x) => nameKey(x.name) === nameKey(exercise)).map((x) => x.id as string);
      return removeIds.length ? { update: [], removeIds, add: [] } : null;
    },
  );
}

/** Moves one session to another day. */
export async function moveSession(entryId: string, toIso: string) {
  await ok(supabase.from('plan_entries').update({ scheduled_date: toIso }).eq('id', entryId));
}

/** The session of this workout on this day that isn't done, if there is one. */
export async function sessionOn(workoutName: string, iso: string): Promise<{ entryId: string } | null> {
  const rows: any[] = await ok(
    supabase.from('plan_entries').select(SESSION_COLS + ', workout_id').eq('scheduled_date', iso),
  );
  const open = rows.filter((r) => isAhead(r, iso));
  if (!open.length) return null;
  const workouts: any[] = await ok(supabase.from('workouts').select('id, name').in('id', open.map((r) => r.workout_id)));
  const hit = open.find((r) => nameKey(workouts.find((w) => w.id === r.workout_id)?.name ?? '') === nameKey(workoutName));
  return hit ? { entryId: hit.id } : null;
}
