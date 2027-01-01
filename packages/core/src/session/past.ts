// Workouts on a day gone by (live-workout spec, rules 43–44): not timed; each exercise opens to fill in what its sets
// were (Log sets, or Change sets once done) and saves all at once; a missed one offers "I did it", which logs every
// set as planned. Shared by the web app and the phone app.
import { plural } from '../helpers';
import type { Exercise, LoggedSet } from '../types';
import { weightStep, stepWeight } from '../weightSteps';
import { planSet, typedSet } from './setLog';
import { setsIn } from './sets';
import { tickExercise, type LiveState } from './live';

/** One set's weight and reps as typed ('' for none). */
export type PastRow = { w: string; r: string };

const str = (n: number | null) => (n == null ? '' : String(n));

/** An exercise opened to log: its sets as logged, else each as the plan has it, as many as it has sets or was logged. */
export function pastRows(e: Exercise, logged: LoggedSet[]): PastRow[] {
  const plan = planSet(e);
  return Array.from({ length: Math.max(setsIn(e), logged.length) }, (_, i) => logged[i] || logged[logged.length - 1] || plan).map((x) => ({ w: str(x.w), r: str(x.r) }));
}

/** Typing in a box: weight keeps digits and a point, reps only digits. */
export const typePast = (key: 'w' | 'r', text: string) => (key === 'w' ? text.replace(/[^0-9.]/g, '') : text.replace(/[^0-9]/g, ''));

/** − or + on a box: weight by the exercise's step, reps by one; none below one. */
export function stepPast(e: Exercise, cur: string, key: 'w' | 'r', dir: 1 | -1): string {
  const next = key === 'w' ? stepWeight(cur, dir, weightStep(e)) : String(Math.max(0, (parseInt(cur, 10) || 0) + dir));
  return next === '0' ? '' : next;
}

/** The sets as typed, to log. */
export const pastSets = (e: Exercise, rows: PastRow[]): LoggedSet[] => rows.map((x) => typedSet(planSet(e), x.w, x.r));

/** Saving an opened exercise on the phone: its sets as typed, and it's ticked off. */
export function savePast(s: LiveState, list: Exercise[], name: string, rows: PastRow[], finished: boolean) {
  const e = list.find((x) => x.name === name);
  if (!e) return null;
  const sets = pastSets(e, rows);
  const names = s.done.includes(name) ? s.done : s.done.concat([name]);
  const setLog = { ...s.setLog, [name]: sets };
  return {
    s: { ...s, done: names, setsDone: { ...s.setsDone, [name]: sets.length }, setLog, justDone: null },
    announce: plural(sets.length, 'set') + ' of ' + name + ' saved.',
    ticks: { names, completed: names.length === list.length || finished, log: setLog },
  };
}

/** "I did it" on the phone: every exercise still to do ticked off, each set logged as planned. One save. */
export function didItAll(s: LiveState, list: Exercise[], finished: boolean) {
  let at = s;
  let n = 0;
  for (const e of list) {
    if (at.done.includes(e.name)) continue;
    const had = Math.min(setsIn(e), at.setsDone[e.name] || 0);
    const step = tickExercise(at, list, e.name, finished);
    if (!step) continue;
    at = step.s;
    n += setsIn(e) - had;
  }
  const text = 'Logged ' + plural(n, 'set') + ' as planned.';
  return { s: at, notice: text, ticks: { names: at.done, completed: at.done.length === list.length || finished, log: at.setLog } };
}

/** How long the workout was planned to take, in minutes, from "~45 min" or "1 h 15 min"; 0 if it doesn't say. */
export function plannedMinutes(time: string): number {
  const h = String(time || '').match(/(\d+)\s*h/);
  const m = String(time || '').match(/(\d+)\s*min/);
  return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
}
