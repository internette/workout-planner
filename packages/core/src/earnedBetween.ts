import { RANK_LADDER, type RankColor } from "./constants";
import { bossStage } from "./boss/derive";
import { bossName } from "./boss/bosses";
import { achievementStage } from "./achievements/derive";
import { ACHIEVEMENTS } from "./achievements/catalog";
import { replayFrom } from "./profile/summary";
import type { Earned } from "./ceremonies";
import type { Seen } from "./ceremonySeen";
import type { Model } from "./types";

// What a workout earned (ranks-and-rewards spec, rule 21c), worked out by comparing the plan just before it was
// finished with the plan just after: a new rank, a boss beaten or appearing, and achievements reached. For screens
// that don't keep "seen" markers, such as the phone's Workout sealed. Nothing is stored.

const stage = (model: Model, todayIso: string) => {
  const ctx = replayFrom(model, todayIso);
  const b = bossStage(ctx);
  const ach = achievementStage(ctx, { bossWins: b.bossWins, xpLog: b.xpLog });
  return {
    rank: b.derivedRank,
    fight: b.bossFight ? b.bossFight.k : null,
    wins: b.bossWins,
    unlocks: ach.unlocks,
  };
};

/** What changed from `before` to `after`, with the names What you earned's rows need. */
export function earnedBetween(
  before: Model,
  after: Model,
  todayIso: string,
): {
  earned: Earned;
  names: { rank: string; nextRank: string; boss: string };
  /** The rank after, for the transformation's words (rankUpWords). */
  rankIx: number;
  /** The ceremony markers once these are shown here, so they don't play again elsewhere (ceremonySeen). */
  seen: Seen;
} {
  const a = stage(before, todayIso);
  const b = stage(after, todayIso);
  const earned: Earned = {};
  if (b.rank > a.rank) earned.rank = true;
  const won = b.wins.length > a.wins.length ? b.wins[b.wins.length - 1] : null;
  if (won) earned.boss = "won";
  else if (b.fight != null && b.fight !== a.fight) earned.boss = "appear";
  const had = new Set(a.unlocks.map((u) => u.ix));
  const fresh = b.unlocks
    .filter((u) => !had.has(u.ix))
    .map((u) => ({ name: ACHIEVEMENTS[u.ix].name, ix: u.ix }));
  if (fresh.length) earned.achievements = fresh;
  return {
    earned,
    names: {
      rank: RANK_LADDER[b.rank] ? RANK_LADDER[b.rank].name : "",
      nextRank: RANK_LADDER[b.rank + 1] ? RANK_LADDER[b.rank + 1].name : "",
      boss: won
        ? bossName(won.k)
        : earned.boss === "appear" && b.fight != null
          ? bossName(b.fight)
          : "",
    },
    rankIx: b.rank,
    seen: {
      rank: b.rank,
      a: b.fight ?? -1,
      w: b.wins.length ? b.wins[b.wins.length - 1].k : -1,
      ach: b.unlocks.length,
    },
  };
}

/** The new rank's transformation (rule 5), in words, as the web's: "New rank", its name, "Rank 2 of 200 · On to
 * Moonlit apprentice.", and the rank's color for its gem. */
export function rankUpWords(rankIx: number): {
  eyebrow: string;
  title: string;
  detail: string;
  color: RankColor;
} | null {
  const r = RANK_LADDER[rankIx];
  if (!r) return null;
  const next = RANK_LADDER[rankIx + 1] ? RANK_LADDER[rankIx + 1].name : r.next;
  return {
    eyebrow: "New rank",
    title: r.name,
    detail:
      "Rank " +
      (rankIx + 1) +
      " of " +
      RANK_LADDER.length +
      " · On to " +
      next +
      ".",
    color: r.color,
  };
}
