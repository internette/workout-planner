// A weight changed in one session of a program's run, carried to the run's later sessions: every later workout in the
// plan that has the same exercise (the same side, for one done a side at a time) moves by the same amount, so a week
// planned heavier stays heavier by as much (workout-editor spec, rule 31). Sessions done, and those before this one,
// keep the weight they had.

import { supabase } from '../supabase';
import type { WorkoutEdit } from '@moonshot/core/types';
import { parseSets, parseWeight, toExercise } from './convert';
import { ok, isFinished, SESSION_COLS } from './db';
import { updateWorkout } from './workouts';
import { updateWorkoutTemplate } from './workoutTemplate';
import { sameExercise } from '@moonshot/core/sides';

/** An exercise's new weight, by its name in the session, and the weight it had there before (`from`). */
export interface WeightChange {
  name: string;
  weight: string;
  from?: string;
}

const round = (n: number) => Math.round(n * 100) / 100;

const changeFor = <T extends { name: string }>(changes: T[], name: string) => changes.find((c) => sameExercise(c.name, name));

/** How far a change moved the weight, when both ends are weights in the same unit: 40 lb to 45 lb is +5. */
export function weightStep(c: WeightChange): { step: number; unit: string } | null {
  if (c.from == null) return null;
  const a = parseWeight(c.from);
  const b = parseWeight(c.weight);
  return a.value != null && b.value != null && a.unit === b.unit && a.unit ? { step: b.value - a.value, unit: a.unit } : null;
}

/**
 * The weight patches for one workout's exercise rows (as stored: weight_value + weight_unit). Each matching row moves
 * by the same amount as the session's weight did, never below nothing; a row with no weight in that unit (or a change
 * whose step can't be measured) takes the new weight as it is. Rows whose exercise isn't in the changes, or that
 * would stay the same, are left alone.
 */
export function weightPatches(rows: any[], changes: WeightChange[]) {
  const out: { id: string; patch: { weight: string } }[] = [];
  for (const r of rows) {
    const c = changeFor(changes, r.name);
    if (!c) continue;
    const by = weightStep(c);
    const unit = r.weight_unit || 'lb';
    const weight =
      by && r.weight_value != null && unit === by.unit ? Math.max(0, round(r.weight_value + by.step)) + ' ' + unit : c.weight;
    if ((toExercise(r).weight || '') !== weight) out.push({ id: r.id as string, patch: { weight } });
  }
  return out;
}

/** A set's weight and reps changed mid-workout: from what the plan said (`from`) to what was saved (`to`). Pounds
 * (null for none) and reps (null for none). */
export interface SetChange {
  name: string;
  from: { w: number | null; r: number | null };
  to: { w: number | null; r: number | null };
}

/**
 * The patches that carry a set's change to one later workout's exercise rows (as stored). Each matching exercise moves
 * by the same amount as the set did from its plan, so a week planned heavier stays heavier by as much (a flat plan
 * just takes the new numbers): every set's reps, and the weight. A weight changes only where the row has one in
 * pounds, reps only where it has reps (not a timed set); reps never go below 1 nor weight below nothing. Rows already
 * there, or for other exercises, are left alone.
 */
export function setPatches(rows: any[], changes: SetChange[]) {
  const out: { id: string; patch: { weight?: string; sets?: string } }[] = [];
  for (const r of rows) {
    const c = changeFor(changes, r.name);
    if (!c) continue;
    const patch: { weight?: string; sets?: string } = {};
    const lb = r.weight_unit == null || r.weight_unit === 'lb';
    if (c.to.w != null && r.weight_value != null && lb) {
      const w = Math.max(0, round(c.from.w != null ? r.weight_value + (c.to.w - c.from.w) : c.to.w));
      if (w !== r.weight_value) patch.weight = w + ' lb';
    }
    const sets = parseSets(toExercise(r).sets);
    if (c.to.r != null && sets && sets.reps != null && sets.hold == null) {
      const reps = Math.max(1, c.from.r != null ? sets.reps + (c.to.r - c.from.r) : c.to.r);
      if (reps !== sets.reps) patch.sets = (sets.sets || 1) + ' × ' + reps;
    }
    if (Object.keys(patch).length) out.push({ id: r.id as string, patch });
  }
  return out;
}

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
  const has = new Set(exercises.filter((x) => changeFor(changes, x.name)).map((x) => x.workout_id));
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

/** What a change makes of each later session's exercises: by session, by exercise name, its weight and sets as they'll
 * be (only what changes). Worked out once, when a change kept on the phone is first sent, and saved with it. */
export type PlanTargets = Record<string, Record<string, { weight?: string; sets?: string }>>;

/** The numbers `patchesOf` gives each of the run's later sessions (see PlanTargets), without changing anything. */
export function targetsFrom(later: any[], exercises: any[], patchesOf: (rows: any[]) => { id: string; patch: { weight?: string; sets?: string } }[]) {
  const out: PlanTargets = {};
  for (const r of later) {
    const rows = exercises.filter((x) => x.workout_id === r.workout_id);
    for (const p of patchesOf(rows)) {
      const name = rows.find((x) => x.id === p.id)?.name;
      if (name) (out[r.id] = out[r.id] || {})[name] = p.patch;
    }
  }
  return out;
}

/** The patches that give one workout's exercise rows the numbers its sessions are to have (from `targets`, for the
 * sessions on it). A row already there is left alone, so applying the same numbers twice changes nothing more. */
export function targetPatches(rows: any[], sessions: string[], targets: PlanTargets) {
  const want: Record<string, { weight?: string; sets?: string }> = Object.assign({}, ...sessions.map((id) => targets[id] || {}));
  const out: { id: string; patch: { weight?: string; sets?: string } }[] = [];
  for (const r of rows) {
    const t = want[r.name];
    if (!t) continue;
    const now = toExercise(r);
    const patch: { weight?: string; sets?: string } = {};
    if (t.weight != null && (now.weight || '') !== t.weight) patch.weight = t.weight;
    if (t.sets != null && (now.sets || '') !== t.sets) patch.sets = t.sets;
    if (Object.keys(patch).length) out.push({ id: r.id as string, patch });
  }
  return out;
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
