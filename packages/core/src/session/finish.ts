// The Finish sheet (docs/specs/live-workout.md, rules 36–38), as far as a lifting workout goes: the time it starts at,
// the recap of what was done, and the note about exercises left unticked. Shared by the web app and the phone app.

import { minText, plural } from '../helpers';
import type { Exercise, LoggedSet, SetLog } from '../types';
import { bestValue, bestsIn } from './bests';

/** Minutes the sheet starts at: the clock's, unless the workout already has a recorded time and the clock only ran a
 * few seconds (a stray tap on Start): that mustn't overwrite what was recorded. `fromTimer` 0 means it's correcting. */
export function finishMinutes(clockSec: number | null, recorded: number, planned = 0) {
  const useTimer = clockSec != null && (clockSec >= 60 || !recorded);
  const fromTimer = useTimer ? Math.max(1, Math.round(clockSec / 60)) : 0;
  return { minutes: fromTimer || recorded || planned, fromTimer, correcting: !fromTimer && recorded > 0 };
}

export interface LiftRecap {
  stats: { value: string; label: string }[];
  /** "New best", "2 new bests" or ''. */
  best: string;
  bests: { name: string; value: string }[];
  /** What was done, in a line, for the Chronicle page after: "9 sets in 32 min, a new best on Bench Press." */
  line: string;
}

/** What was done, for the Finish sheet and the celebration after it: facts only, never what to do next time. */
export function liftRecap(x: { list: Exercise[]; done: string[]; setsDone: Record<string, number>; setLog: SetLog; before: Record<string, LoggedSet[]>; minutes: number }): LiftRecap {
  const doneCount = x.list.filter((e) => x.done.includes(e.name)).length;
  const setsDone = Object.values(x.setsDone).reduce((n: number, c) => n + (Number(c) || 0), 0);
  const lifted = Math.round(
    Object.values(x.setLog).reduce((sum: number, sets) => sum + (sets || []).reduce((t, s) => t + (s.w != null && s.r != null ? s.w * s.r : 0), 0), 0),
  );
  // Every new best in it, in the workout's order. A first time isn't one, so it isn't said for everything.
  const found = bestsIn(x.setLog, x.before);
  const bests = x.list
    .map((e) => e.name)
    .concat(Object.keys(found).filter((n) => !x.list.some((e) => e.name === n)))
    .filter((n) => found[n])
    .map((name) => ({ name, value: bestValue(found[name]) }));
  const best = bests[0];
  const count = setsDone > 0 ? plural(setsDone, 'set') : plural(doneCount, 'exercise');
  const stats = [
    { value: minText(x.minutes) || '—', label: 'Time' },
    setsDone > 0 ? { value: String(setsDone), label: 'Sets' } : { value: doneCount + ' of ' + x.list.length, label: 'Exercises' },
  ];
  if (lifted > 0) stats.push({ value: lifted.toLocaleString('en-US') + ' lb', label: 'Lifted' });
  return {
    stats,
    best: bests.length > 1 ? bests.length + ' new bests' : best ? 'New best' : '',
    bests,
    line:
      count +
      (x.minutes > 0 ? ' in ' + minText(x.minutes) : '') +
      (bests.length > 1 ? ', ' + bests.length + ' new bests' : best ? ', a new best on ' + best.name : '') +
      '.',
  };
}

/** Exercises left unticked stay that way, and the sheet says so (rule 38). */
export const untickedNote = (total: number, done: number) =>
  total > done ? plural(total - done, 'exercise') + (total - done === 1 ? " isn't" : " aren't") + ' ticked off. They’ll stay that way.' : '';

/** The time as one line: "Took 45 min", or "(planned)" when it came from the plan. */
export const tookLine = (minutes: number, planned = false) => (minutes > 0 ? 'Took ' + minText(minutes) + (planned ? ' (planned)' : '') : '');

/** The workout page's time chip (live-workout spec, rule 39): how long it took once finished, which opens "Change your
 * time", else the plan's length. */
export const timeChip = (planned: string | undefined, recorded: number) => (recorded > 0 ? 'Took ' + minText(recorded) : planned || '~50 min');

/** Correcting a time already recorded: a plain edit with Cancel and Save, never the Finish sheet's recap. */
export const correctWords = { title: 'Change your time', note: 'Change what you recorded.', cancel: 'Cancel' };

/** Mark not done, beside it, only for a lift finished with exercises left unticked (one with everything ticked is
 * undone by unticking). */
export const canUnfinish = (done: number, total: number) => done < total;
export const unfinishQuestion = {
  title: 'Mark this workout not done?',
  body: 'The time you recorded is cleared. The exercises you ticked stay ticked.',
  label: 'Mark not done',
};

/** What Save says after correcting, or after a plain finish that doesn't go on to writing about it. */
export const timeSavedText = (minutes: number, correcting: boolean) => (correcting ? 'Time changed to ' + minText(minutes) + '.' : minText(minutes) + ' recorded.');

/** A workout's target areas, for its chips: whatever its exercises target, combined. */
export const areasOf = (list: { areas?: string[] | null }[]) => Array.from(new Set(list.flatMap((e) => e.areas || [])));
