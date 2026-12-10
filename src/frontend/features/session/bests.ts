import type { LoggedSet } from '@/frontend/data/plannerData';
import { setLabel } from './setLog';

// New bests, set by set: a set is one when it beats everything done on that exercise in the sessions before this one.
// Heavier: more weight than any set before. More reps: more reps than any set before at this weight or heavier.
// Without a weight (bodyweight, a band): more reps than any set before without one. The first time an exercise is done
// isn't a best, so a new exercise doesn't light up every set. Each side counts on its own, by its exact name.

export type Best = {
  /** Which set of the session it is, from 0. */
  set: number;
  s: LoggedSet;
  kind: 'heavier' | 'reps' | 'bodyweight';
  /** What it beat: "was 45 lb", "was 45 lb × 8", "was 10 reps". */
  was: string;
};

/** The best this one set is, against the sets done before this session, or null. */
export const bestOf = (s: LoggedSet, before: LoggedSet[] | undefined): Omit<Best, 'set'> | null => {
  if (!before || !before.length || s.r == null && s.w == null) return null;
  if (s.w != null) {
    const weighted = before.filter((b) => b.w != null);
    if (!weighted.length) return null;
    const most = Math.max(...weighted.map((b) => b.w as number));
    if (s.w > most) return { s, kind: 'heavier', was: 'was ' + most + ' lb' };
    if (s.r == null) return null;
    // The most reps at this weight or heavier: beating that at this weight is a best too.
    const atLeast = weighted.filter((b) => (b.w as number) >= (s.w as number) && b.r != null);
    if (!atLeast.length) return null;
    const top = atLeast.reduce((a, b) => ((b.r as number) > (a.r as number) || (b.r === a.r && (b.w as number) < (a.w as number)) ? b : a));
    return s.r > (top.r as number) ? { s, kind: 'reps', was: 'was ' + setLabel(top) } : null;
  }
  const bare = before.filter((b) => b.w == null && b.r != null);
  if (!bare.length) return null;
  const most = Math.max(...bare.map((b) => b.r as number));
  return (s.r as number) > most ? { s, kind: 'bodyweight', was: 'was ' + most + ' reps' } : null;
};

/** Which of two sets is bigger: heavier, else more reps at the same weight. */
const bigger = (a: LoggedSet, b: LoggedSet) => (a.w ?? 0) > (b.w ?? 0) || ((a.w ?? 0) === (b.w ?? 0) && (a.r ?? 0) > (b.r ?? 0));

/**
 * An exercise's best in this session: of its sets that are bests, the biggest (the first of equals), so one workout
 * has one moment per exercise and a later, bigger set takes it over. Null with none.
 */
export const bestIn = (sets: LoggedSet[] | undefined, before: LoggedSet[] | undefined): Best | null => {
  let top: Best | null = null;
  (sets || []).forEach((s, set) => {
    const b = bestOf(s, before);
    if (b && (!top || bigger(s, top.s))) top = { ...b, set };
  });
  return top;
};

/** Every exercise's best in a session, by name. */
export const bestsIn = (logged: Record<string, LoggedSet[]> | undefined, before: Record<string, LoggedSet[]>) => {
  const out: Record<string, Best> = {};
  Object.keys(logged || {}).forEach((name) => {
    const b = bestIn((logged || {})[name], before[name]);
    if (b) out[name] = b;
  });
  return out;
};

/** A best as said on the Finish sheet: "50 lb × 8", "45 lb × 10 reps", "12 reps". */
export const bestValue = (b: Best) => setLabel(b.s) + (b.kind === 'reps' && b.s.w != null ? ' reps' : '');

/** The same for a screen reader: "50 pounds for 8, was 45 lb". */
export const bestSpoken = (b: Best) =>
  'New best, ' + (b.s.w != null ? b.s.w + ' pounds' + (b.s.r != null ? ' for ' + b.s.r : '') : b.s.r + ' reps') + ', ' + b.was;
