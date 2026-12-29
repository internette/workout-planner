import type { Exercise, LoggedSet } from '@/frontend/data/plannerData';
import { joinSetsReps, splitSetsReps, numericOnly, withLb } from '@/frontend/shared/helpers';

// "Pick up where you left off?": when a workout goes on a day or a program starts, the numbers you did last time on
// each of its lifts, offered in place of the plan's. Last time is the latest session (today or before) that logged
// the lift, by its exact name, so Left and Right count on their own. From it: how many sets were done, and the
// heaviest set's weight and reps ("45 × 8, 45 × 8, 40 × 6" is 3 × 8 at 45 lb). With no weight logged (bodyweight or a
// band) it's the set with the most reps, and the weight stays as planned. Timed sets keep the plan: a set's time
// isn't logged.

export interface LastOffer {
  name: string;
  /** As the plan has it: "3 × 10 · 90 lb". */
  plan: string;
  /** As last time: "3 × 10 · 110 lb". */
  last: string;
  /** The new sets and weight, in the plan's own format ("3 × 10", "110 lb"). */
  sets: string;
  weight: string;
}

const hasWeight = (weight: string) => /\d/.test(weight || '');
const line = (sets: string, weight: string) => (hasWeight(weight) ? sets + ' · ' + weight : sets);

/** The sets logged for a lift in its latest session up to today, or null with none. */
export const lastLogged = (
  entries: { iso: string; av: { id: string } }[],
  setLog: Record<string, Record<string, LoggedSet[]> | undefined> | undefined,
  name: string,
  todayIso: string,
): LoggedSet[] | null => {
  const key = name.trim().toLowerCase();
  const sorted = entries.filter((x) => x.iso <= todayIso).sort((a, b) => (a.iso < b.iso ? 1 : a.iso > b.iso ? -1 : 0));
  for (const x of sorted) {
    const logged = (setLog || {})[x.av.id] || {};
    const hit = Object.keys(logged).find((n) => n.trim().toLowerCase() === key);
    const sets = hit ? (logged[hit] || []).filter((s) => s.w != null || s.r != null) : [];
    if (sets.length) return sets;
  }
  return null;
};

/** What last time would change on one lift, or null when it's timed, never logged, or the same as the plan. */
export const offerFor = (e: Pick<Exercise, 'name' | 'sets' | 'weight'>, sets: LoggedSet[] | null): LastOffer | null => {
  if (!sets || !sets.length) return null;
  const plan = splitSetsReps(e.sets);
  if (plan.time) return null;
  const weighted = hasWeight(e.weight) && sets.some((s) => s.w != null);
  // The top set: heaviest, the most reps among the heaviest; with no weights, the most reps.
  const top = sets.reduce((best, s) => {
    if (weighted) {
      const bw = best.w ?? -1;
      const sw = s.w ?? -1;
      if (sw !== bw) return sw > bw ? s : best;
    }
    return (s.r ?? -1) > (best.r ?? -1) ? s : best;
  });
  const reps = top.r != null ? String(top.r) : plan.reps;
  const newSets = joinSetsReps(String(sets.length), reps);
  const newWeight = weighted && top.w != null ? withLb(String(top.w)) : e.weight;
  const same = joinSetsReps(plan.sets, plan.reps) === newSets && numericOnly(e.weight) === numericOnly(newWeight);
  if (same) return null;
  return {
    name: e.name,
    plan: line(e.sets, e.weight),
    last: line(newSets, newWeight),
    sets: newSets,
    weight: newWeight,
  };
};

/** Every lift whose last time differs from the plan, each name once (the first time it's in the list). */
export const lastOffers = (
  exercises: Pick<Exercise, 'name' | 'sets' | 'weight'>[],
  entries: { iso: string; av: { id: string } }[],
  setLog: Record<string, Record<string, LoggedSet[]> | undefined> | undefined,
  todayIso: string,
): LastOffer[] => {
  const seen = new Set<string>();
  const out: LastOffer[] = [];
  for (const e of exercises) {
    const key = e.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const o = offerFor(e, lastLogged(entries, setLog, e.name, todayIso));
    if (o) out.push(o);
  }
  return out;
};

/**
 * "Copy with what you did?": what one session's own logged sets would change on each of its lifts, by the same rule as
 * last time (sets done, heaviest set's weight and reps). Lifts not logged, timed ones and those done as planned aren't
 * listed; each name once.
 */
export const sessionOffers = (
  exercises: Pick<Exercise, 'name' | 'sets' | 'weight'>[],
  logged: Record<string, LoggedSet[]> | undefined,
): LastOffer[] => {
  const seen = new Set<string>();
  const out: LastOffer[] = [];
  for (const e of exercises) {
    const key = e.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const hit = Object.keys(logged || {}).find((n) => n.trim().toLowerCase() === key);
    const sets = hit ? ((logged || {})[hit] || []).filter((s) => s.w != null || s.r != null) : [];
    const o = offerFor(e, sets.length ? sets : null);
    if (o) out.push(o);
  }
  return out;
};

/** A lift with its last numbers, when there's an offer for it. */
export const withLast = <T extends Pick<Exercise, 'name' | 'sets' | 'weight'>>(e: T, offers: LastOffer[]): T => {
  const o = offers.find((x) => x.name.trim().toLowerCase() === e.name.trim().toLowerCase());
  return o ? { ...e, sets: o.sets, weight: o.weight } : e;
};

// A program's lifts, block by block from the one it starts at, week by week within a block (a workout for every week
// counts as week 1).
type ProgramLift = Pick<Exercise, 'name' | 'sets' | 'weight'> & { id?: string };
type ProgramShape = { workouts: { week?: number | null; list: ProgramLift[] }[] }[];

const inOrder = (blocks: ProgramShape, startBlock: number) =>
  blocks
    .slice(startBlock)
    .flatMap((b, bi) => b.workouts.map((w) => ({ at: bi * 1000 + (w.week || 1), list: w.list })))
    .sort((a, b) => a.at - b.at);

/** Every lift a program would run, in the order it first comes up. */
export const programLifts = (blocks: ProgramShape, startBlock: number) =>
  inOrder(blocks, startBlock).flatMap((w) => w.list);

const pounds = (weight: string) => (/\d/.test(weight || '') ? parseFloat(numericOnly(weight)) : null);

/**
 * What "Use my last numbers" changes in a program, row by row: the first time a lift comes up (its first week in the
 * block it starts at, on every day it's on) takes the last numbers; every later week and block keeps its own sets and
 * reps, and its weight moves by as much as the first one's did, so a climb stays a climb.
 */
export const programChanges = (blocks: ProgramShape, startBlock: number, offers: LastOffer[]) => {
  const out: { id: string; sets: string; weight: string }[] = [];
  const first: Record<string, { at: number; by: number | null }> = {};
  for (const w of inOrder(blocks, startBlock))
    for (const e of w.list) {
      const key = e.name.trim().toLowerCase();
      const o = offers.find((x) => x.name.trim().toLowerCase() === key);
      if (!o || !e.id) continue;
      if (!first[key]) {
        const from = pounds(e.weight);
        const to = pounds(o.weight);
        first[key] = { at: w.at, by: from != null && to != null ? to - from : null };
      }
      const f = first[key];
      if (w.at === f.at) out.push({ id: e.id, sets: o.sets, weight: o.weight });
      else {
        const was = pounds(e.weight);
        if (f.by && was != null)
          out.push({
            id: e.id,
            sets: e.sets,
            weight: withLb(String(Math.max(0, Math.round((was + f.by) * 100) / 100))),
          });
      }
    }
  return out;
};
