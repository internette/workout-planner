// Changes the coach suggests, made to the person's upcoming workouts: an exercise's weight, sets and reps, or hold
// time, in every session from today on that isn't done yet; or one session moved to another day. Done sessions, and
// earlier ones, keep what they had, the same way an edit to a saved workout is saved. Each change can be undone.

import { supabase } from '../supabase';
import type { Exercise, WorkoutEdit } from './types';
import { nameKey, toExercise } from './convert';
import { ok, isAhead, SESSION_COLS } from './db';
import { updateWorkout } from './workouts';
import { updateWorkoutTemplate } from './workoutTemplate';
import { splitSide } from '@/frontend/shared/sides';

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
  if (!plan.length) return;
  const rows: any[] = await ok(
    supabase.from('plan_entries').select('id, workout_id').in('id', plan.map((p) => p.entryId)),
  );
  const workoutOf = new Map(rows.map((r) => [r.id as string, r.workout_id as string]));
  const groups = new Map<string, { workoutId: string; patch: ExercisePatch; follows: Set<string> }>();
  for (const p of plan) {
    const workoutId = workoutOf.get(p.entryId);
    if (!workoutId) continue;
    const key = workoutId + '|' + JSON.stringify(p.patch);
    const g = groups.get(key) ?? { workoutId, patch: p.patch, follows: new Set<string>() };
    g.follows.add(p.entryId);
    groups.set(key, g);
  }
  for (const g of groups.values()) {
    const exercises: any[] = await ok(
      supabase.from('workout_exercises').select('id, name').eq('workout_id', g.workoutId),
    );
    const update = exercises.filter((x) => sameExercise(x.name, exercise)).map((x) => ({ id: x.id as string, patch: g.patch }));
    if (!update.length) continue;
    const edit: WorkoutEdit = {
      entryId: '',
      workoutId: g.workoutId,
      actual: null,
      ride: null,
      repeatDates: [],
      exercises: { update, removeIds: [], add: [] },
    };
    const sharers: any[] = await ok(supabase.from('plan_entries').select('id').eq('workout_id', g.workoutId));
    if (sharers.every((r) => g.follows.has(r.id))) await updateWorkout(edit);
    else await updateWorkoutTemplate(edit, { mode: 'update', updateUpcoming: true, todayIso, follows: g.follows });
  }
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
