// Which ceremonies are due (ranks-and-rewards spec, rules 6–10 and 21): each plays once, where you are, the first time
// the app sees it. A "seen" marker per account remembers the last of each already shown: the rank, the boss that last
// appeared, the boss last beaten, and how many achievements. With nothing kept yet, the current ones are recorded
// quietly, so what was earned before doesn't all play at once. Markers only move forward, except the achievements'
// count, which follows the saved workouts.

import { achievementStage } from "./achievements/derive";
import { bossStage } from "./boss/derive";
import { replayFrom } from "./profile/summary";
import type { Model } from "./types";

/** Where the account stands now: its rank, the boss it's fighting, the boss it last beat, and achievements earned. */
export interface Standing {
  rank: number;
  fight: number | null;
  win: number | null;
  /** Each achievement reached, in the order they were, by where it is in ACHIEVEMENTS. */
  unlocks: number[];
}

/** What's kept per account: the last rank, boss appearing (a), boss beaten (w) and achievement count already shown. */
export interface Seen {
  rank: number;
  a: number;
  w: number;
  ach: number;
}

export function standingOf(model: Model, todayIso: string): Standing {
  const ctx = replayFrom(model, todayIso);
  const b = bossStage(ctx);
  const ach = achievementStage(ctx, { bossWins: b.bossWins, xpLog: b.xpLog });
  return {
    rank: b.derivedRank,
    fight: b.bossFight ? b.bossFight.k : null,
    win: b.bossWins.length ? b.bossWins[b.bossWins.length - 1].k : null,
    unlocks: ach.unlocks.map((u) => u.ix),
  };
}

/** A new rank plays when it's above the one kept; with none kept, it's recorded quietly. */
export function rankDue(seen: number | null, rank: number): { keep: number | null; play: boolean } {
  if (seen != null && rank <= seen) return { keep: null, play: false };
  return { keep: rank, play: seen != null };
}

/**
 * A boss's ceremonies: the win first, if it's new, then (once that's closed and this is asked again) the boss that
 * appears. With nothing kept yet, both are recorded quietly.
 */
export function bossDue(
  seen: { a: number; w: number } | null,
  appearKey: number | null,
  winKey: number | null,
): { keep: { a: number; w: number } | null; play: "won" | "appear" | null } {
  if (!seen) return { keep: { a: appearKey ?? -1, w: winKey ?? -1 }, play: null };
  if (winKey != null && winKey > seen.w) return { keep: { ...seen, w: winKey }, play: "won" };
  if (appearKey != null && appearKey > seen.a) return { keep: { ...seen, a: appearKey }, play: "appear" };
  return { keep: null, play: null };
}

/** Achievements earned since the count kept (`from` is where the new ones start); with none kept, recorded quietly. */
export function achDue(seen: number | null, count: number): { keep: number | null; from: number | null } {
  return {
    keep: seen == null || count !== seen ? count : null,
    from: seen != null && count > seen ? seen : null,
  };
}

/** The markers once everything in `s` has been shown, for a workout's own What you earned (it shows them there). */
export const seenOf = (s: Standing): Seen => ({ rank: s.rank, a: s.fight ?? -1, w: s.win ?? -1, ach: s.unlocks.length });

/**
 * Everything due at once, in the order it plays: a new rank, a boss beaten, a boss appearing, then the achievements
 * since the ones shown, with the markers to keep afterwards. With nothing kept (`seen` null), nothing plays and the
 * markers are the current ones.
 */
export function ceremoniesDue(
  seen: Seen | null,
  now: Standing,
): { seen: Seen; rank: boolean; boss: ("won" | "appear")[]; achievements: number[] } {
  if (!seen) return { seen: seenOf(now), rank: false, boss: [], achievements: [] };
  const r = rankDue(seen.rank, now.rank);
  const boss: ("won" | "appear")[] = [];
  let bs = { a: seen.a, w: seen.w };
  for (let i = 0; i < 2; i++) {
    const b = bossDue(bs, now.fight, now.win);
    if (!b.play || !b.keep) break;
    boss.push(b.play);
    bs = b.keep;
  }
  const a = achDue(seen.ach, now.unlocks.length);
  return {
    seen: { rank: r.keep ?? seen.rank, a: bs.a, w: bs.w, ach: a.keep ?? seen.ach },
    rank: r.play,
    boss,
    achievements: a.from != null ? now.unlocks.slice(a.from) : [],
  };
}
