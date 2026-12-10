// A lighter week (a deload): the same workouts on the same days, with lifts at about two-thirds the weight and one set
// fewer, so the body can catch up after weeks of effort climbing. Only lifting workouts change; warm-ups, stretching,
// yoga, rides, runs and timed holds keep what they had. Only the sessions in that week change, so the week after is
// already back to the plan. Saved the way the coach's other changes are (editSessions), and undone the same way.
//
// Each lighter week taken is also noted in coach_checkins (a row whose result has kind "lighter_week"), so the coach
// knows lower numbers that week were on purpose and doesn't suggest another one too soon. No new table is needed.

import { supabase } from '../supabase';
import type { ExercisePatch } from './coachChanges';
import { editSessions } from './coachChanges';
import { ok, isAhead, SESSION_COLS } from './db';
import { fmtSets, parseSets, parseWeight, toExercise } from './convert';

/** How light: one set fewer only, or also about two-thirds the weight. */
export type LighterMode = 'sets' | 'full';

/** One exercise that changes in one session. */
export interface LighterChange {
  name: string;
  before: string;
  after: string;
  patch: ExercisePatch;
  undo: ExercisePatch;
}
export interface LighterSession {
  entryId: string;
  date: string;
  workout: string;
  changes: LighterChange[];
}
export interface LighterPlan {
  from: string;
  to: string;
  mode: LighterMode;
  sessions: LighterSession[];
  /** Workouts in the week that stay as they are (stretching, warm-ups, rides…), by name. */
  same: string[];
}

const isLift = (w: any) => w && w.kind !== 'ride' && !w.is_warmup && !w.is_stretch && !w.is_yoga && !w.is_run;

/** Two-thirds of a weight, rounded to 5 lb (2.5 kg), never more than it was and never under one step. */
function lighterWeight(value: number, unit: string): number {
  const step = unit === 'kg' ? 2.5 : 5;
  return Math.max(step, Math.round((value * 2) / 3 / step) * step);
}

const setsText = (e: { sets: string; weight: string; band?: string }) =>
  e.sets + (/^\d/.test(e.weight) ? ' · ' + e.weight : e.band ? ' · ' + e.band : '');

/** What one exercise becomes in a lighter week, or null when it stays (a hold, or nothing to take off). */
export function lighterExercise(row: any, mode: LighterMode): LighterChange | null {
  const ex = toExercise(row);
  const sets = parseSets(ex.sets);
  if (!sets || sets.sets == null || sets.hold != null) return null;
  const patch: ExercisePatch = {};
  if (sets.sets > 2) patch.sets = fmtSets(sets.sets - 1, sets.reps);
  const w = parseWeight(ex.weight);
  if (mode === 'full' && w.value != null && w.value > 0 && w.unit) {
    const nw = lighterWeight(w.value, w.unit);
    if (nw < w.value) patch.weight = `${nw} ${w.unit}`;
  }
  if (!patch.sets && !patch.weight) return null;
  const after = { ...ex, ...patch };
  return {
    name: ex.name,
    before: setsText(ex),
    after: setsText(after),
    patch,
    undo: { ...(patch.sets ? { sets: ex.sets } : {}), ...(patch.weight ? { weight: ex.weight } : {}) },
  };
}

/** What a lighter week from `from` to `to` would change, from today on, in sessions not done yet. */
export async function lighterPlan(from: string, to: string, mode: LighterMode, todayIso: string): Promise<LighterPlan> {
  const start = from < todayIso ? todayIso : from;
  const rows: any[] = await ok(
    supabase.from('plan_entries').select(SESSION_COLS + ', workout_id').gte('scheduled_date', start).lte('scheduled_date', to).order('scheduled_date'),
  );
  const ahead = rows.filter((r) => isAhead(r, todayIso) && !(r.done_exercises || []).length);
  const ids = [...new Set(ahead.map((r) => r.workout_id as string))];
  if (!ids.length) return { from, to, mode, sessions: [], same: [] };
  const [workouts, exercises]: any[][] = await Promise.all([
    ok(supabase.from('workouts').select('*').in('id', ids)),
    ok(supabase.from('workout_exercises').select('*').in('workout_id', ids).order('order_index')),
  ]);
  const byId = new Map(workouts.map((w) => [w.id as string, w]));
  const sessions: LighterSession[] = [];
  const same = new Set<string>();
  for (const r of ahead) {
    const w = byId.get(r.workout_id);
    if (!w) continue;
    const changes = isLift(w)
      ? (exercises.filter((x) => x.workout_id === r.workout_id).map((x) => lighterExercise(x, mode)).filter(Boolean) as LighterChange[])
      : [];
    if (changes.length) sessions.push({ entryId: r.id, date: r.scheduled_date, workout: w.name, changes });
    else same.add(w.name);
  }
  sessions.forEach((s) => same.delete(s.workout));
  return { from, to, mode, sessions, same: [...same] };
}

/** One session's exercises, by name, and what each gets: the lighter numbers, or (for Undo) the old ones. */
export type LighterPatches = { entryId: string; patches: Record<string, ExercisePatch> }[];

export const lighterPatches = (plan: LighterPlan): LighterPatches =>
  plan.sessions.map((s) => ({ entryId: s.entryId, patches: Object.fromEntries(s.changes.map((c) => [c.name, c.patch])) }));
export const lighterUndo = (plan: LighterPlan): LighterPatches =>
  plan.sessions.map((s) => ({ entryId: s.entryId, patches: Object.fromEntries(s.changes.map((c) => [c.name, c.undo])) }));

/** Gives each session's exercises their patches. Used for the lighter week and for its Undo. */
export async function patchLighter(list: LighterPatches, todayIso: string) {
  await editSessions(
    list.map((p) => ({ entryId: p.entryId, key: JSON.stringify(p.patches) })),
    todayIso,
    (rows, key) => {
      const patches = JSON.parse(key) as Record<string, ExercisePatch>;
      const update = rows.filter((x) => patches[x.name]).map((x) => ({ id: x.id as string, patch: patches[x.name] }));
      return update.length ? { update, removeIds: [], add: [] } : null;
    },
  );
}

/** A lighter week taken, as noted for the coach. */
export interface LighterMark {
  id: string;
  from: string;
  to: string;
}

const mondayOf = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

/** Notes a lighter week for the coach. Returns the note's id (for Undo), or null where it couldn't be saved. */
export async function markLighterWeek(from: string, to: string, mode: LighterMode): Promise<string | null> {
  const { data, error } = await supabase
    .from('coach_checkins')
    .insert({ week_start: mondayOf(from), result: { kind: 'lighter_week', from, to, mode } })
    .select('id')
    .single();
  return error ? null : ((data as { id: string }).id ?? null);
}

export async function unmarkLighterWeek(id: string) {
  await supabase.from('coach_checkins').delete().eq('id', id);
}

/** Lighter weeks taken, newest first: the last ten. Null when they couldn't be read (offline, no coach table). */
export async function lighterWeeks(): Promise<LighterMark[] | null> {
  const { data, error } = await supabase
    .from('coach_checkins')
    .select('id, result')
    .eq('result->>kind', 'lighter_week')
    .order('week_start', { ascending: false })
    .limit(10);
  if (error || !data) return null;
  return (data as any[])
    .filter((r) => typeof r.result?.from === 'string' && typeof r.result?.to === 'string')
    .map((r) => ({ id: r.id, from: r.result.from, to: r.result.to }));
}
