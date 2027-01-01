// "Done set" on the live workout (docs/specs/live-workout.md): counting a set done, logging what it was, ticking the
// exercise off with its last set, starting the clock and the rest. One step shared by the web app and the phone app,
// so a set counts the same on both. Plain data in and out: no screen, no saving (the caller saves `ticks`).

import { pairName } from '../sides';
import type { Exercise, LoggedSet, SetLog } from '../types';
import type { Clock, HoldState, RestState } from './clock';
import { nextIn, restIn, setsIn, type JustDone } from './sets';

/** One session's live state, as far as "Done set" works on it. */
export interface LiveSession {
  /** Exercises ticked off. */
  done: string[];
  /** Sets done so far, by exercise. */
  setsDone: Record<string, number>;
  /** What each set done was, by exercise. */
  setLog: SetLog;
  clock: Clock | null;
  rest: RestState | null;
  hold: HoldState | null;
  justDone: JustDone | null;
}

export interface DoneSetResult {
  session: LiveSession;
  /** The ticks to save, or null when nothing needs saving yet. */
  ticks: { names: string[]; completed: boolean; log?: SetLog } | null;
  /** Said to a screen reader: "Set 2 of 3 done. Rest 60 seconds." */
  announce: string;
}

/**
 * Counts the next set of `name` done in session `id` at `now`. `logged`: what the set was (as changed on the card,
 * else where it started), or null for a timed set, which logs nothing. `finished`: the session was finished with
 * Finish, so ticking doesn't decide whether it's complete. `setLogReady`: the set log migration has run, so a set that
 * doesn't tick its exercise off is saved too. Returns null when there's nothing to count (the exercise is ticked off).
 */
export function doneSet(
  s: LiveSession,
  id: string,
  list: Exercise[],
  name: string,
  now: number,
  opts: { logged: LoggedSet | null; finished: boolean; setLogReady: boolean },
): DoneSetResult | null {
  const e = list.find((x) => x.name === name);
  if (!e || s.done.includes(name)) return null;
  const of = setsIn(e);
  const count = Math.min(of, (s.setsDone[name] || 0) + 1);
  const setsDone = { ...s.setsDone, [name]: count };
  // Starts the clock if it isn't going.
  const clock = !s.clock || !s.clock.runningSince ? { elapsed: s.clock ? s.clock.elapsed : 0, runningSince: now } : s.clock;
  let log: SetLog | undefined;
  let setLog = s.setLog;
  if (opts.logged) {
    const prior = (s.setLog[name] || []).slice(0, count - 1);
    log = { ...s.setLog, [name]: prior.concat([opts.logged]) };
    setLog = log;
  }
  const ticked = count >= of;
  const names = ticked ? s.done.concat([name]) : s.done;
  const next = nextIn(list, names, setsDone, name);
  const restSec = restIn(e);
  // Straight on to the other side once this side's sets are all done: that side has rested meanwhile.
  const toOtherSide = ticked && !!next && next.e.name === pairName(name);
  const rest: RestState | null = next && restSec > 0 && !toOtherSide ? { id, after: name, endsAt: now + restSec * 1000, total: restSec } : null;
  const announce =
    (ticked ? name + ' done. ' + names.length + ' of ' + list.length + ' exercises done.' : 'Set ' + count + ' of ' + of + ' done.') +
    (rest ? ' Rest ' + restSec + ' seconds.' : '');
  return {
    session: { done: names, setsDone, setLog, clock, rest, hold: null, justDone: { id, name, set: count } },
    ticks: ticked || (log && opts.setLogReady) ? { names, completed: names.length === list.length || opts.finished, ...(log ? { log } : {}) } : null,
    announce,
  };
}
