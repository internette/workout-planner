// Carrying a weight or a set's change to a program's later workouts (workout-editor spec, rule 31; live-workout spec,
// rule 28b), as plain data: the patches each later workout's exercise rows take, and the numbers worked out once so
// saving them again changes nothing more. Shared by the web app, its server and (through the server) the phone; the
// reads and writes stay with each.

import { sameExercise } from '../sides';
import { parseSets, parseWeight, toExercise } from './convert';

const round = (n: number) => Math.round(n * 100) / 100;

const changeFor = <T extends { name: string }>(changes: T[], name: string) => changes.find((c) => sameExercise(c.name, name));

/** An exercise's new weight, by its name in the session, and the weight it had there before (`from`). */
export interface WeightChange {
  name: string;
  weight: string;
  from?: string;
}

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

