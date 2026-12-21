// Pushing a whole week back from the Calendar's Week view (docs/specs/calendar.md, rules 16a–16e): what moves where.
// Pure, so it can be tested; the data layer does the saving (pushWeek in data/planner/programs.ts).

const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const isoOf = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addDays = (iso: string, n: number) => {
  const d = fromIso(iso);
  return isoOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};

/** A workout on the calendar, as the push needs it. */
export type WeekPushEntry = {
  id: string;
  iso: string;
  name: string;
  /** Done (finished) workouts never move. */
  done: boolean;
  /** Put there by a program's run: the run's id. */
  runId?: string | null;
  /** Part of a weekly repeat. */
  repeat?: boolean;
};

/**
 * What pushing the week from `weekStartIso` (its first day) back `weeks` weeks does. Every workout of the week still to
 * do keeps its weekday, `weeks` weeks later:
 * - one-off workouts move (`moves`);
 * - a program's workouts move with the rest of their program (`runs`: push each run from its first such workout; its
 *   later weeks move too, and those show in `moves` for this week's workouts);
 * - a weekly repeat already has next week's, so this week's is skipped (`skips`).
 */
export function weekPushPlan(entries: WeekPushEntry[], weekStartIso: string, weeks: number) {
  const weekEnd = addDays(weekStartIso, 6);
  const open = entries
    .filter((e) => !e.done && e.iso >= weekStartIso && e.iso <= weekEnd)
    .sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0));
  const runs: { runId: string; from: string }[] = [];
  const moves: { id: string; name: string; from: string; to: string }[] = [];
  const skips: { id: string; name: string; iso: string }[] = [];
  for (const e of open) {
    if (e.runId) {
      if (!runs.some((r) => r.runId === e.runId)) runs.push({ runId: e.runId, from: e.iso });
      moves.push({ id: e.id, name: e.name, from: e.iso, to: addDays(e.iso, weeks * 7) });
    } else if (e.repeat) skips.push({ id: e.id, name: e.name, iso: e.iso });
    else moves.push({ id: e.id, name: e.name, from: e.iso, to: addDays(e.iso, weeks * 7) });
  }
  // One-off workouts the data layer moves itself; a program's move with its run.
  const oneOffs = moves.filter((m) => !open.find((e) => e.id === m.id)?.runId).map((m) => m.id);
  return { moves, runs, skips, oneOffs };
}
