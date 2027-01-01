// The streak running now, worked out from the plan alone (progress spec, rules 1 and 4; charms in the Moonwalk spec),
// as the web's stats stage counts it: days with something planned, oldest first; a day is complete once every
// workout on it is done; a missed day a charm or the week's shield covers neither adds nor breaks. For screens that
// don't have the web's derive stages, such as the phone's home screen widget.
import { idOf, toMinutes } from '../helpers';
import type { Entry, Model } from '../types';
import { coveredDays, dayNumOfIso, usesByDay } from '../moonwalk/effects';
import { shieldsFromPlan } from './shields';
import { currentStreak, type StreakDay } from './count';

/** Done, as everywhere: a ride marked done; a lift with every exercise ticked, or finished with its time recorded. */
export function isDone(model: Model, av: Entry): boolean {
  const id = idOf(av);
  if (av.ride) return !!model.rideDone[id];
  const list = model.EXV[av.exKey] || [];
  const done = model.done[id] || [];
  const actual = av.actual ? toMinutes(av.actual.hrs, av.actual.mins) : 0;
  return (list.length > 0 && list.every((e) => done.includes(e.name))) || actual > 0;
}

/** Each day with something planned up to today, oldest first: complete, or covered by a charm or the week's shield. */
export function streakDays(model: Model, todayIso: string): StreakDay[] {
  const Y = Number(todayIso.slice(0, 4));
  const today = dayNumOfIso(todayIso);
  const complete = new Map<number, boolean>();
  model.entries.forEach((x) => {
    if (x.iso > todayIso) return;
    const n = dayNumOfIso(x.iso);
    complete.set(n, (complete.get(n) ?? true) && isDone(model, x.av));
  });
  const shielded = shieldsFromPlan(model, Y, today, (av) => isDone(model, av));
  const covered = coveredDays(usesByDay(model), (n) => !!complete.get(n));
  return [...complete.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, done]) => ({ complete: done, covered: !done && (covered.has(n) || shielded.has(n)), today: n === today }));
}

export function streakNow(model: Model, todayIso: string): number {
  return currentStreak(streakDays(model, todayIso));
}
