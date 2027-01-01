// Build my prep (docs/specs/coach.md, Readiness, rules 42 and 43): the weekdays already trained up to a check's date,
// and which planned workouts each exercise of the coach's block goes into. Pure: pass in the planned workouts.
import type { PlannedWorkout } from './moveUp';

/** One exercise of the coach's prep block, as the server sends it (days: 0 is Sunday). */
export interface PrepItem {
  exercise: string;
  sets: number;
  reps?: number;
  seconds?: number;
  days: number[];
}

const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekday = (iso: string) => new Date(iso + 'T00:00:00Z').getUTCDay();
const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

/** The weekdays with a planned workout from today through the date. */
export function trainDays(planned: PlannedWorkout[], today: string, date: string): number[] {
  return Array.from(new Set(planned.filter((p) => p.iso >= today && p.iso <= date).map((p) => weekday(p.iso)))).sort();
}

/** "Tue and Thu" */
export const daysText = (days: number[]) => listed([...days].sort().map((d) => DAY3[d]));

/** "Wall Sit 3 × 45 sec" */
export const prepDose = (x: PrepItem) => x.exercise + ' ' + x.sets + ' × ' + (x.seconds ? x.seconds + ' sec' : x.reps ?? 1);

/** The planned workouts (today through the date, on its weekdays) each exercise goes into, leaving out any that
 * already hold it; and how many workouts change in all. */
export function prepPlan(items: PrepItem[], planned: PlannedWorkout[], today: string, date: string): { items: (PrepItem & { entryIds: string[] })[]; workouts: number } {
  const key = (n: string) => n.replace(/ · (Left|Right)$/, '').trim().toLowerCase();
  const within = planned.filter((p) => p.iso >= today && p.iso <= date);
  const out = items.map((x) => ({
    ...x,
    entryIds: within.filter((p) => x.days.includes(weekday(p.iso)) && !p.exercises.some((n) => key(n) === key(x.exercise))).map((p) => p.entryId),
  }));
  return { items: out, workouts: new Set(out.flatMap((x) => x.entryIds)).size };
}
