import type { PlanRows, SetLog } from '@/frontend/data/plannerData';

/** Part of a workout done with no signal, waiting to be saved (see PlannerLogic.waiting): a ride marked done or not,
 * the finish (its time), and the Chronicle entry. */
export type Waiting = {
  rideDone?: boolean;
  finish?: { ride: boolean; minutes: number; dist?: string; elev?: string };
  diary?: { mood: string | null; rpe: number | null; note: string };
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
  const plan = (rows.plan as any[]).map((r) => {
    const t = ticks[r.id];
    const w = waiting[r.id];
    if (!t && !w) return r;
    let row = { ...r };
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
  return { ...rows, plan, diary };
}
