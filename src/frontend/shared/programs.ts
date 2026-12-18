// A program's weeks on the calendar: a run starts on a date and goes through its blocks in order, from the block it
// started at. Its week 1 is the seven days from the start; each workout falls on its weekdays within each week.

import { isoOf } from './helpers';

// A workout with a week is that week's own copy (in a block that goes week by week); one without is in every week.
type Blocks = { name: string; weeks: number; workouts?: { id: string; days: number[]; week?: number | null }[] }[];

const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** How many weeks a run lasts: its blocks from `startBlock` on. */
export const runWeeks = (blocks: Blocks, startBlock: number) =>
  blocks.slice(startBlock).reduce((sum, b) => sum + b.weeks, 0);

/** Each time a run was pushed back: the day it pushed from, and how many weeks. */
export type Push = { from: string; weeks: number };

/** A run's last day: later by every week it was pushed back. */
export const runEnd = (blocks: Blocks, startIso: string, startBlock: number, pushes: Push[] = []) =>
  isoOf(addDays(fromIso(startIso), (Math.max(1, runWeeks(blocks, startBlock)) + pushes.reduce((n, p) => n + p.weeks, 0)) * 7 - 1));

/**
 * A run's day as it was before it was pushed back. Each push (`pushes`, oldest first) moved everything still to do from
 * the day it pushed from its weeks later, so a day that far or more after it maps back by them. The weeks it left free,
 * and anything done that stayed there, map to themselves.
 */
export function unpushed(iso: string, pushes: Push[] = []) {
  let d = fromIso(iso);
  for (let i = pushes.length - 1; i >= 0; i--) {
    const by = pushes[i].weeks * 7;
    if (isoOf(d) >= isoOf(addDays(fromIso(pushes[i].from), by))) d = addDays(d, -by);
  }
  return isoOf(d);
}

/** Where a date falls in a run (pushed back by `pushes`): its block, and the week within it (1 = the first). Null outside the run. */
export function runPlace(blocks: Blocks, startIso: string, startBlock: number, iso: string, pushes: Push[] = []) {
  const days = Math.round((fromIso(unpushed(iso, pushes)).getTime() - fromIso(startIso).getTime()) / 86400000);
  if (days < 0) return null;
  let week = Math.floor(days / 7);
  for (let b = startBlock; b < blocks.length; b++) {
    if (week < blocks[b].weeks) return { block: b, name: blocks[b].name, week: week + 1, weeks: blocks[b].weeks };
    week -= blocks[b].weeks;
  }
  return null;
}

/** Each block's dates in a run: when it starts and ends. */
export function runBlockDates(blocks: Blocks, startIso: string, startBlock: number) {
  let at = fromIso(startIso);
  return blocks.slice(startBlock).map((b) => {
    const from = at;
    at = addDays(at, b.weeks * 7);
    return { name: b.name, from, to: addDays(at, -1) };
  });
}

/** Whether a block's workout is in its week `week` (1 = the first). */
export const inWeek = (w: { week?: number | null }, week: number) => w.week == null || w.week === week;

/** How many sessions a block puts on the calendar: each workout on each of its weekdays, in each week it's in. */
export const blockSessions = (b: { weeks: number; workouts: { days: number[]; week?: number | null }[] }) =>
  b.workouts.reduce((n, w) => n + w.days.length * (w.week == null ? b.weeks : 1), 0);

/** Every session a run puts on the calendar: each workout on each of its weekdays, week by week. */
export function runSessions(blocks: Blocks, startIso: string, startBlock: number) {
  const out: { workoutId: string; date: string }[] = [];
  let week0 = fromIso(startIso);
  for (let b = startBlock; b < blocks.length; b++) {
    for (let w = 0; w < blocks[b].weeks; w++) {
      for (let i = 0; i < 7; i++) {
        const day = addDays(week0, w * 7 + i);
        (blocks[b].workouts || []).forEach((x) => {
          if (inWeek(x, w + 1) && x.days.includes(day.getDay())) out.push({ workoutId: x.id, date: isoOf(day) });
        });
      }
    }
    week0 = addDays(week0, blocks[b].weeks * 7);
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Pushing a run back `weeks` weeks: each of its sessions still to do (`open`), from `from` on, moves that many weeks later. */
export function pushMoves(open: { id: string; iso: string }[], from: string, weeks = 1) {
  return open
    .filter((s) => s.iso >= from)
    .sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0))
    .map((s) => ({ id: s.id, from: s.iso, to: isoOf(addDays(fromIso(s.iso), weeks * 7)) }));
}

/** How many weeks a push can be: 1 to 4. */
export const PUSH_WEEKS = { min: 1, max: 4 };

/**
 * Where a push can start from, on `todayIso` for a run that started on `startIso`: the first of its workouts missed in
 * the last six days (`missed`: days of its sessions gone by and not done), or null; today; and the start of its next
 * week (pushes move whole weeks, so its weeks still start on the weekday it started on).
 */
export function pushStarts(startIso: string, todayIso: string, missed: string[]) {
  const weekAgo = isoOf(addDays(fromIso(todayIso), -6));
  const first = missed.filter((d) => d >= weekAgo && d < todayIso && d >= startIso).sort()[0] ?? null;
  const days = Math.round((fromIso(todayIso).getTime() - fromIso(startIso).getTime()) / 86400000);
  const next = isoOf(addDays(fromIso(todayIso), days < 0 ? -days : 7 - (days % 7)));
  return { missed: first, today: todayIso, next };
}

/** The pushes noted in these rows (coach_checkins, kind "push_back"), by run, oldest first. */
export function pushesByRun(rows: { result?: any; created_at?: string }[]): Record<string, Push[]> {
  const out: Record<string, Push[]> = {};
  [...rows]
    .sort((a, b) => ((a.created_at || '') < (b.created_at || '') ? -1 : (a.created_at || '') > (b.created_at || '') ? 1 : 0))
    .forEach((r) => {
      const { runId, from, weeks } = r.result || {};
      // Pushes from before the weeks could be picked were one week.
      const n = weeks == null ? 1 : Number(weeks);
      if (typeof runId === 'string' && typeof from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(from) && Number.isInteger(n) && n >= PUSH_WEEKS.min && n <= PUSH_WEEKS.max)
        (out[runId] = out[runId] || []).push({ from, weeks: n });
    });
  return out;
}

/** How many days a week a block has a workout on. */
export const blockDays = (b: { workouts: { days: number[] }[] }) => new Set(b.workouts.flatMap((w) => w.days)).size;

/**
 * Moves a week's training days onto the weekdays chosen: its days, in order, go to the chosen days in order (spread
 * out when there are more chosen than it needs). Each of `used` maps to its new day; null when it needs more days than
 * were chosen, or has none, and stays as it is.
 */
export function dayMap(used: number[], chosen: number[]): Map<number, number> | null {
  const from = [...new Set(used)].sort((a, b) => a - b);
  const to = [...new Set(chosen)].sort((a, b) => a - b);
  if (!from.length || from.length > to.length) return null;
  const n = from.length;
  return new Map(from.map((d, i) => [d, to[n === 1 ? 0 : Math.round((i * (to.length - 1)) / (n - 1))]]));
}

/** A block's workouts moved onto the chosen weekdays (see dayMap); as they were when they don't fit. */
export function blockOnDays<W extends { days: number[] }>(workouts: W[], chosen: number[]): W[] {
  const map = dayMap(workouts.flatMap((w) => w.days), chosen);
  return map ? workouts.map((w) => ({ ...w, days: w.days.map((d) => map.get(d)!).sort((a, b) => a - b) })) : workouts;
}

type ModelLike = {
  workouts: { id: string }[];
  programs: { id: string; blocks: { id: string; workouts: { id: string }[] }[] }[];
};

/** The program, block and workout a program's workout id belongs to, or null for any other workout. */
export function programOfWorkout<M extends ModelLike>(model: M, id: string) {
  for (const program of model.programs || [])
    for (const block of program.blocks) {
      const workout = block.workouts.find((w) => w.id === id);
      if (workout)
        return { program, block, workout } as {
          program: M['programs'][number];
          block: M['programs'][number]['blocks'][number];
          workout: M['programs'][number]['blocks'][number]['workouts'][number];
        };
    }
  return null;
}

/** Where a program's session is: "Build, week 2 of 3", or in a program of one block "Week 2 of 8". */
export const programPlace = (p: { block: string; week: number; weeks: number }) =>
  p.block ? p.block + ', week ' + p.week + ' of ' + p.weeks : 'Week ' + p.week + ' of ' + p.weeks;
