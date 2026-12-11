// Streak shields: one free shield a week. The first planned day in each Sunday-to-Saturday week that went unfinished,
// and that no charm already covers, is shielded: it keeps the streak going but doesn't add to it. Nothing is stored;
// like XP and the bosses, shields are worked out again from the plan, so they're the same on every device.
import type { Entry, Model } from '@/frontend/data/plannerData';
import { coveredDays, usesByDay } from '@/frontend/features/moonwalk/effects';

/** The Sunday-to-Saturday week a day number (days since 1970, as the derive stages count them) falls in. Day 0, 1
 * January 1970, was a Thursday. */
export const weekOfDayNum = (n: number) => Math.floor((n + 4) / 7);

/** The day each week's shield covers: the earliest missed day in its week. Today never needs one: it isn't over. */
export function shieldedDays(missed: Iterable<number>, today: number): Set<number> {
  const firstByWeek = new Map<number, number>();
  for (const n of missed) {
    if (n >= today) continue;
    const w = weekOfDayNum(n);
    const first = firstByWeek.get(w);
    if (first === undefined || n < first) firstByWeek.set(w, n);
  }
  return new Set(firstByWeek.values());
}

/** The shielded days, from the plan: every past planned day not all done, and not covered by a charm. */
export function shieldsFromPlan(model: Model | null, Y: number, today: number, isDoneEntry: (av: Entry) => boolean): Set<number> {
  const complete = new Map<number, boolean>();
  ((model && model.entries) || []).forEach((x) => {
    const n = Math.round(Date.UTC(Y, x.m, x.d) / 864e5);
    if (n >= today) return;
    complete.set(n, (complete.get(n) ?? true) && isDoneEntry(x.av));
  });
  const covered = coveredDays(usesByDay(model), (n) => !!complete.get(n));
  const missed = [...complete].filter(([n, done]) => !done && !covered.has(n)).map(([n]) => n);
  return shieldedDays(missed, today);
}
