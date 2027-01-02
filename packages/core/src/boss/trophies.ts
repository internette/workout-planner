// The Bosses page, from Profile's Bosses row (docs/specs/profile-and-settings.md, rule 4; ranks-and-rewards spec):
// the trophies (the bosses beaten, the one being fought, and the next few still ahead), the line about wearing a
// crest, and the next boss or the one being fought. The web and the phone word it from here; the phone draws its page
// from bossesPage.

import { RANK_LADDER, type RankColor } from "../constants";
import { plural } from "../helpers";
import { replayFrom } from "../profile/summary";
import type { Model } from "../types";
import { BOSS_COUNT, bossName, bossRank } from "./bosses";
import { bossStage, type BossFight } from "./derive";

export interface BossTrophy {
  k: number;
  won: boolean;
  fighting: boolean;
  /** Its name once beaten ("Storm Wyrm"), else the rank it guards ("Rank 10"). */
  label: string;
  /** The color of the rank it guards, or 'gold' for the last boss. */
  color: RankColor | "gold";
}

export interface BossesPage {
  /** "2 of 40 beaten", beside the title. */
  count: string;
  trophies: BossTrophy[];
  /** The bosses beaten, for the crest worn. */
  won: number[];
  next: { label: string; value: string; aside: string } | null;
}

export const bossColor = (k: number): RankColor | "gold" =>
  bossRank(k) >= RANK_LADDER.length - 1
    ? "gold"
    : RANK_LADDER[bossRank(k)].color;

/** The page's words from the fight and the wins; `rank` is the rank held now. */
export function bossTrophies(
  fight: BossFight | null,
  won: number[],
  rank: number,
): Omit<BossesPage, "won"> {
  const nextK = won.length;
  return {
    count: won.length + " of " + BOSS_COUNT + " beaten",
    // Enough rows of four to show what's beaten, the fight and the next one or two.
    trophies: Array.from({ length: BOSS_COUNT }, (_, k) => {
      const w = won.includes(k);
      return {
        k,
        won: w,
        fighting: !!fight && fight.k === k,
        label: w
          ? bossName(k).replace(/^The /, "")
          : "Rank " + (bossRank(k) + 1),
        color: bossColor(k),
      };
    }).slice(
      0,
      Math.min(BOSS_COUNT, Math.max(8, Math.ceil((nextK + 2) / 4) * 4)),
    ),
    next: fight
      ? {
          label: "Fighting now",
          value: bossName(fight.k),
          aside:
            fight.daysLeft === 1 ? "Last day" : fight.daysLeft + " days left",
        }
      : nextK < BOSS_COUNT
        ? {
            label: "Next boss",
            value:
              "Rank " +
              (bossRank(nextK) + 1) +
              " · " +
              RANK_LADDER[bossRank(nextK)].name,
            aside: plural(bossRank(nextK) - rank, "rank") + " away",
          }
        : null,
  };
}

/** The line under the trophies, once a boss is beaten: how to wear a crest, or which one is worn. */
export function crestLine(worn: number | null): string {
  return worn == null
    ? "Tap a boss you’ve beaten to wear its crest on your profile picture."
    : "Wearing the " +
        bossName(worn).replace(/^The /, "") +
        " crest on your profile picture. Tap it again to take it off.";
}

/** A crest kept as worn counts only while its boss is beaten (another account's crest doesn't show). */
export const wornCrest = (kept: unknown, won: readonly number[]) =>
  typeof kept === "number" && Number.isInteger(kept) && won.includes(kept)
    ? kept
    : null;

export function bossesPage(model: Model, todayIso: string): BossesPage {
  const s = bossStage(replayFrom(model, todayIso));
  const won = s.bossWins.map((w) => w.k);
  return { ...bossTrophies(s.bossFight, won, s.derivedRank), won };
}
