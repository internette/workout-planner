// Saves made with no signal, waiting on the phone or the browser to be sent (getting-in spec, rules 14–21), and the
// plan as it'll be once they're saved, so it shows them already. Shared by the web app and the phone app; keeping the
// queue and sending it are each app's.

import type { Exercise, SetLog, WorkoutEdit } from '../types';
import type { PlanRows } from '../plan/reads';
import type { PlanTargets, SetChange, WeightChange } from '../plan/planTargets';
import { exerciseRow, parseSets } from '../plan/convert';

/** Part of a workout done with no signal, waiting to be saved (see PlannerLogic.waiting): its exercises after a swap,
 * a ride marked done or not, the finish (its time), and the Chronicle entry. */
export type Waiting = {
  /** The session's whole exercise list after a swap, in order (see data/planner/swap.ts). Also Edit's "Only this
   * workout": the list the editor showed. */
  swap?: Exercise[];
  /** Edit's "Only this workout" (or a change to the session's date or ride logged): columns of the session's own copy
   * of its workout (`workout`) and of the session itself (`entry`), see patchSession. */
  patch?: { workout?: Record<string, unknown>; entry?: Record<string, unknown> };
  /** Edit's "This one and the saved workout" or "This workout and later ones": the edit, saved to the workout itself
   * (updateWorkoutTemplate, mode update), with the list the editor showed and the workout's columns, so this session
   * shows it at once. */
  template?: { edit: WorkoutEdit; todayIso: string; list: Exercise[]; workout: Record<string, unknown> };
  /** Weights or sets carried to a program's later sessions, in the order they were changed: what changed, and once it
   * was first sent, the numbers that makes of each later session (`targets`), so sending it again is always right. */
  spread?: SpreadWaiting[];
  rideDone?: boolean;
  finish?: { ride: boolean; minutes: number; dist?: string; elev?: string };
  diary?: { mood: string | null; rpe: number | null; note: string };
};

/** A session's waiting changes with a newer one on top: each part is the latest, and an edit's columns add to those of
 * an earlier edit still waiting (the newer value of a column wins). */
export function mergeWaiting(was: Waiting | undefined, next: Waiting): Waiting {
  const before = was || {};
  const patch = next.patch
    ? { workout: { ...before.patch?.workout, ...next.patch.workout }, entry: { ...before.patch?.entry, ...next.patch.entry } }
    : before.patch;
  const spread = next.spread ? [...(before.spread || []), ...next.spread] : before.spread;
  return { ...before, ...next, ...(patch ? { patch } : {}), ...(spread ? { spread } : {}) };
}

/** One carry to a program's later sessions (see Waiting.spread): Save set's "Use in later workouts too" (`sets`) or the
 * workout editor's "This workout and later ones" (`weights`). */
export type SpreadWaiting = {
  runId: string;
  entryId: string;
  todayIso: string;
  sets?: SetChange[];
  weights?: WeightChange[];
  targets?: PlanTargets;
};

const completion = (completed: boolean, row: any) => ({
  status: completed ? 'completed' : 'planned',
  completed_at: completed ? row.completed_at || new Date().toISOString() : null,
});
const numOrNull = (v?: string) => (v ? Number(v) : null);

/** The rows as they'll be once what's waiting is saved, so the plan shows it already (ticked, finished, written about),
 * with a connection or without. The same columns the saves write (see data/planner/sessions.ts). */
export function withWaiting(
  rows: PlanRows,
  ticks: Record<string, { names: string[]; completed: boolean; log?: SetLog }>,
  waiting: Record<string, Waiting>,
): PlanRows {
  if (!Object.keys(ticks).length && !Object.keys(waiting).length) return rows;
  // A session with exercises swapped is on a copy of its workout of its own, as it will be once saved: the copy and its
  // exercises are made up here, under ids no saved row has.
  const workouts = rows.workouts as any[];
  const copies: any[] = [];
  const copiedExercises: any[] = [];
  const swapped = (r: any) => {
    const list = waiting[r.id]?.swap || waiting[r.id]?.template?.list;
    const w = list && workouts.find((x) => x.id === r.workout_id);
    if (!list || !w) return r.workout_id;
    const id = 'swap-' + r.id;
    copies.push({ ...w, ...waiting[r.id]?.template?.workout, ...waiting[r.id]?.patch?.workout, id, archived: true, repeat_enabled: false });
    list.forEach((e, i) =>
      copiedExercises.push({
        ...exerciseRow(e),
        // Its time, whether or not the column is known yet: these rows are only read.
        hold_seconds: parseSets(e.sets)?.hold ?? null,
        id: id + '-' + i,
        workout_id: id,
        order_index: i,
      }),
    );
    return id;
  };
  const plan = (rows.plan as any[]).map((r) => {
    const t = ticks[r.id];
    const w = waiting[r.id];
    if (!t && !w) return r;
    let row = { ...r };
    if (w?.swap || w?.template) row = { ...row, workout_id: swapped(r) };
    if (w?.patch?.entry) row = { ...row, ...w.patch.entry };
    if (t) row = { ...row, done_exercises: t.names, ...completion(t.completed, row), ...(t.log && 'set_log' in row ? { set_log: t.log } : {}) };
    if (w?.rideDone != null) row = { ...row, ...completion(w.rideDone, row) };
    if (w?.finish)
      row = {
        ...row,
        actual_minutes: w.finish.minutes || null,
        ...completion(true, row),
        ...(w.finish.ride ? { actual_distance_miles: numOrNull(w.finish.dist), actual_elevation_ft: numOrNull(w.finish.elev) } : {}),
      };
    return row;
  });
  const written = Object.entries(waiting).filter(([, w]) => w.diary);
  const diary = written.length
    ? [
        ...(rows.diary as any[]).filter((d) => !waiting[d.plan_entry_id]?.diary),
        ...written.map(([id, w]) => ({
          ...(rows.diary as any[]).find((d) => d.plan_entry_id === id),
          plan_entry_id: id,
          mood: w.diary!.mood ? w.diary!.mood.toLowerCase() : null,
          rpe: w.diary!.rpe || null,
          notes: w.diary!.note,
        })),
      ]
    : rows.diary;
  return copies.length
    ? { ...rows, plan, diary, workouts: workouts.concat(copies), exercises: (rows.exercises as any[]).concat(copiedExercises) }
    : { ...rows, plan, diary };
}

/** What's waiting to be saved, a line each, by workout: "Sets and ticks on Pull day", "Finishing Pull day". */
export function waitingLines(unsaved: Record<string, unknown>, waiting: Record<string, Waiting>, name: (id: string) => string): string[] {
  const lines: string[] = [];
  Object.keys(unsaved).forEach((id) => lines.push('Sets and ticks on ' + name(id)));
  Object.entries(waiting).forEach(([id, w]) => {
    if (w.patch || w.template) lines.push('Changes to ' + name(id));
    else if (w.swap) lines.push('Exercises swapped on ' + name(id));
    (w.spread || []).forEach(() => lines.push('Later workouts after ' + name(id)));
    if (w.rideDone != null) lines.push((w.rideDone ? 'Marking ' : 'Unmarking ') + name(id) + ' done');
    if (w.finish) lines.push('Finishing ' + name(id));
    if (w.diary) lines.push('Chronicle entry for ' + name(id));
  });
  return lines;
}

/** The pill at the top (getting-in spec, rule 16): "Offline · 4 waiting" with no signal, "Saved" for a moment once it
 * has all gone through, otherwise none. */
export const syncPill = (o: { offline: boolean; waitingCount: number; justSaved: boolean }) =>
  o.offline
    ? { tone: 'offline' as const, text: o.waitingCount ? `Offline · ${o.waitingCount} waiting` : 'Offline' }
    : o.justSaved
      ? { tone: 'saved' as const, text: 'Saved' }
      : null;
