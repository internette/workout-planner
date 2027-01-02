import type { Earned } from '@moonshot/core/ceremonies';

// What the last finished workout earned, kept in memory from Finish to its Workout sealed (ranks-and-rewards spec,
// rule 21c). Worked out from the plan before and after Finish, so it needs no "seen" markers; leaving the app forgets it.

type Kept = { id: string; earned: Earned; names: { rank: string; nextRank: string; boss: string } };
let kept: Kept | null = null;

export const keepEarned = (k: Kept) => {
  kept = k;
};
export const earnedFor = (id: string): Kept | null => (kept && kept.id === id ? kept : null);
