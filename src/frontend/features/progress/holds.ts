// The longest holds among Personal bests: each timed exercise's longest hold in a finished session, as planned (holds
// aren't logged). See docs/specs/progress.md, All time and personal bests.

export interface Hold {
  name: string;
  seconds: number;
}

/** The longest hold of each exercise, longest first, up to `n`. */
export function longestHolds(holds: Hold[], n = 2): Hold[] {
  const best = new Map<string, number>();
  holds.forEach((h) => {
    if (h.seconds > 0 && h.seconds > (best.get(h.name) ?? 0)) best.set(h.name, h.seconds);
  });
  return [...best]
    .map(([name, seconds]) => ({ name, seconds }))
    .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name))
    .slice(0, n);
}
