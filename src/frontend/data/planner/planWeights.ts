// A weight changed in one session of a program's run, carried to the run's later sessions: every later workout in the
// plan that has the same exercise (the same side, for one done a side at a time) moves by the same amount, so a week
// planned heavier stays heavier by as much (workout-editor spec, rule 31). Sessions done, and those before this one,
// keep the weight they had.

import { supabase } from '../supabase';
import type { WorkoutEdit } from '@moonshot/core/types';
import { ok, isFinished, SESSION_COLS } from './db';
import { updateWorkout } from './workouts';
import { updateWorkoutTemplate } from './workoutTemplate';
import { sameExercise } from '@moonshot/core/sides';
import { setPatches, targetPatches, targetsFrom, weightPatches, type PlanTargets, type SetChange, type WeightChange } from '@moonshot/core/plan/planTargets';

export { setPatches, targetPatches, targetsFrom, weightPatches, weightStep } from '@moonshot/core/plan/planTargets';
export type { PlanTargets, SetChange, WeightChange } from '@moonshot/core/plan/planTargets';

/** The run's sessions after this one (from today on, not done), and the exercises of the workouts they're on. */
async function laterSessions(runId: string, entryId: string, todayIso: string) {
  const [me]: any[] = await ok(supabase.from('plan_entries').select('scheduled_date').eq('id', entryId));
  const from = me && me.scheduled_date > todayIso ? me.scheduled_date : todayIso;
  const rows: any[] = await ok(
    supabase.from('plan_entries').select(SESSION_COLS + ', workout_id').eq('program_run_id', runId).gte('scheduled_date', from),
  );
  const later = rows.filter((r) => r.id !== entryId && !isFinished(r));
  const ids = [...new Set(later.map((r) => r.workout_id as string))];
  const exercises: any[] = ids.length
    ? await ok(supabase.from('workout_exercises').select('*').in('workout_id', ids))
    : [];
  return { later, exercises };
}

/** How many of the run's later sessions have one of these exercises, and the date of the last. */
export async function planWeightScope(runId: string, entryId: string, todayIso: string, changes: WeightChange[]) {
  const { later, exercises } = await laterSessions(runId, entryId, todayIso);
  const has = new Set(exercises.filter((x) => changes.some((c) => sameExercise(c.name, x.name))).map((x) => x.workout_id));
  const hit = later.filter((r) => has.has(r.workout_id)).sort((a, b) => (a.scheduled_date < b.scheduled_date ? -1 : 1));
  return { count: hit.length, last: hit.length ? (hit[hit.length - 1].scheduled_date as string) : null };
}

/**
 * Gives the run's later sessions the changes `patchesOf` makes to each workout's exercise rows. A workout only those
 * sessions use is changed in place; one shared with other sessions (done ones, earlier ones) is changed the way a saved
 * workout is, with those others moved onto a copy that keeps what it had. Returns how many sessions changed.
 */
async function spreadPlan(
  runId: string,
  entryId: string,
  todayIso: string,
  patchesOf: (rows: any[], sessions: string[]) => WorkoutEdit['exercises']['update'],
) {
  const { later, exercises } = await laterSessions(runId, entryId, todayIso);
  const follows = new Set(later.map((r) => r.id as string));
  let changed = 0;
  for (const workoutId of [...new Set(later.map((r) => r.workout_id as string))]) {
    const update = patchesOf(
      exercises.filter((x) => x.workout_id === workoutId),
      later.filter((r) => r.workout_id === workoutId).map((r) => r.id as string),
    );
    if (!update.length) continue;
    changed += later.filter((r) => r.workout_id === workoutId).length;
    const edit: WorkoutEdit = {
      entryId: '',
      workoutId,
      actual: null,
      ride: null,
      repeatDates: [],
      exercises: { update, removeIds: [], add: [] },
    };
    const sharers: any[] = await ok(supabase.from('plan_entries').select('id').eq('workout_id', workoutId));
    if (sharers.every((r) => follows.has(r.id))) await updateWorkout(edit);
    else await updateWorkoutTemplate(edit, { mode: 'update', updateUpcoming: true, todayIso, follows });
  }
  return changed;
}

/** Gives the run's later sessions the new weights (from the workout editor's "This workout and later ones"). */
export async function spreadPlanWeights(runId: string, entryId: string, todayIso: string, changes: WeightChange[]) {
  if (!changes.length) return;
  await spreadPlan(runId, entryId, todayIso, (rows) => weightPatches(rows, changes));
}

/** Carries a set's change (Save set's "Use in later workouts too") to the run's later sessions. Returns how many changed. */
export async function spreadPlanSets(runId: string, entryId: string, todayIso: string, changes: SetChange[]) {
  if (!changes.length) return 0;
  return spreadPlan(runId, entryId, todayIso, (rows) => setPatches(rows, changes));
}

/** The numbers Save set's "Use in later workouts too" gives the run's later sessions (see PlanTargets). */
export async function planSetTargets(runId: string, entryId: string, todayIso: string, changes: SetChange[]) {
  if (!changes.length) return {};
  const { later, exercises } = await laterSessions(runId, entryId, todayIso);
  return targetsFrom(later, exercises, (rows) => setPatches(rows, changes));
}

/** The numbers the workout editor's "This workout and later ones" gives the run's later sessions (see PlanTargets). */
export async function planWeightTargets(runId: string, entryId: string, todayIso: string, changes: WeightChange[]) {
  if (!changes.length) return {};
  const { later, exercises } = await laterSessions(runId, entryId, todayIso);
  return targetsFrom(later, exercises, (rows) => weightPatches(rows, changes));
}

/** Gives the run's later sessions exactly these numbers. Saving it again changes nothing more. Returns how many
 * sessions changed. */
export async function spreadPlanTargets(runId: string, entryId: string, todayIso: string, targets: PlanTargets) {
  return spreadPlan(runId, entryId, todayIso, (rows, sessions) => targetPatches(rows, sessions, targets));
}
