// An exercise done on each side is in a workout twice, as "<name> · Left" and "<name> · Right". The side is part of
// its name, so everything that tells exercises apart by name (their order, ticks, sets done, edits, and what's saved)
// treats the two as the separate exercises they are; screens show the side as a chip under the name.
export type Side = 'Left' | 'Right';

const SEP = ' · ';
const SIDES: Side[] = ['Left', 'Right'];

/** "Single-Arm Press · Left" → the name and its side; a name with no side comes back as it is. */
export function splitSide(name: string): { base: string; side: Side | null } {
  const at = name.lastIndexOf(SEP);
  const side = at > 0 ? (name.slice(at + SEP.length) as Side) : null;
  return side && SIDES.includes(side) ? { base: name.slice(0, at), side } : { base: name, side: null };
}

export const withSide = (base: string, side: Side) => base + SEP + side;

/** Whether two names are the same exercise, whatever their case, on the same side when both have one. */
export function sameExercise(a: string, b: string) {
  const x = splitSide(a);
  const y = splitSide(b);
  const key = (n: string) => n.trim().toLowerCase();
  return key(x.base) === key(y.base) && (x.side === y.side || !x.side || !y.side);
}

export const otherSide = (side: Side): Side => (side === 'Left' ? 'Right' : 'Left');

// Exercises done one side at a time, going by the name: one-arm and single-leg moves, lunges, kickbacks, side-lying
// leg raises, the anti-rotation presses and chops, and the like. Only these offer a second copy for the other side once they're in
// a workout; a Push-up is in it once.
const ONE_SIDED = /\b(single|one)[- ](arm|leg)\b|\blunges?\b|kickbacks?\b|abductions?\b|\bstep-?ups?\b|split squat|bulgarian|side-lying|pistol|side plank|suitcase|unilateral|pallof|woodchop/i;

/** Whether an exercise is done a side at a time: already labeled with a side, or named like it. */
export const oneSided = (name: string) => !!splitSide(name).side || ONE_SIDED.test(name);

/** The other side's name of a sided exercise ("Row · Left" → "Row · Right"), or null for one with no side. */
export function pairName(name: string): string | null {
  const { base, side } = splitSide(name);
  return side ? withSide(base, otherSide(side)) : null;
}

/**
 * An exercise as it goes into a workout: one done a side at a time goes in twice, "· Left" then "· Right" (the second
 * a copy without the first's id, as its own exercise), so a Pallof Press arrives for both sides in one tap. Anything
 * else, or one already labeled with a side, goes in as it is. `sided` overrides the guess from the name, for a new
 * exercise whose "Each side" switch was set by hand.
 */
export function forWorkout<T extends { name: string; id?: string }>(e: T, sided = oneSided(e.name)): T[] {
  if (!sided || splitSide(e.name).side) return [e];
  return [Object.assign({}, e, { name: withSide(e.name, 'Left') }), Object.assign({}, e, { name: withSide(e.name, 'Right'), id: undefined })];
}

/**
 * A workout saved before its sides were labeled can hold an exercise done on each side twice under one plain name
 * ("Pallof Press", "Pallof Press"), and the two tick together. Which of `names` those are, by position, and the side
 * each one is: the first Left, the second Right. A name held once, or more than twice, is left alone, as is a pair
 * whose sided names are already taken.
 */
export function unlabeledPairs(names: string[]): Map<number, Side> {
  const at: Record<string, number[]> = {};
  names.forEach((n, i) => (at[n] = (at[n] || []).concat(i)));
  const sides = new Map<number, Side>();
  Object.entries(at).forEach(([n, ix]) => {
    if (ix.length !== 2 || splitSide(n).side || !ONE_SIDED.test(n)) return;
    if (names.includes(withSide(n, 'Left')) || names.includes(withSide(n, 'Right'))) return;
    sides.set(ix[0], 'Left').set(ix[1], 'Right');
  });
  return sides;
}
