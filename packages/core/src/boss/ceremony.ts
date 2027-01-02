// The boss battle's two ceremonies, in words (docs/specs/ranks-and-rewards.md, rules 6–10 and 21c): a boss appearing
// at its rank, and a boss beaten, with its loot. Shared by the web and the phone; each draws them in the boss's own
// rank colors. No screen code here.

import { RANK_LADDER, type RankColor } from "../constants";
import { plural } from "../helpers";
import { FINDS, PER_SET, SETS } from "../moonwalk/catalog";
import { replayFrom } from "../profile/summary";
import type { Model } from "../types";
import { BOSS_COUNT, BOSS_DAYS, BOSS_XP, bossName, bossRank } from "./bosses";
import { bossStage, type BossFight, type BossWin } from "./derive";
import { THEME_LOOT } from "./loot";

/** The color a boss is drawn in: its rank's, or gold for the last boss. */
export const bossColor = (k: number): RankColor | "gold" =>
  bossRank(k) === RANK_LADDER.length - 1
    ? "gold"
    : RANK_LADDER[bossRank(k)].color;

const unlocks = (k: number) => RANK_LADDER[bossRank(k) + 1]?.name ?? "";

export interface BossAppearWords {
  k: number;
  name: string;
  color: RankColor | "gold";
  /** "Boss battle · Rank 5" */
  eyebrow: string;
  line: string;
  hp: string;
  days: string;
  rewardLabel: string;
  reward: string;
  /** What each set ticked does. */
  eachSet: string;
  action: string;
}

/** A boss appearing: its name, what it stands between, its HP, the days to beat it and what beating it opens. */
export function bossAppearWords(f: BossFight): BossAppearWords {
  const next = unlocks(f.k);
  return {
    k: f.k,
    name: bossName(f.k),
    color: bossColor(f.k),
    eyebrow: "Boss battle · Rank " + (bossRank(f.k) + 1),
    line: next
      ? "stands between you and " + next + ". Every set you tick strikes it."
      : "guards the top of the ladder. Every set you tick strikes it.",
    hp: f.hp.toLocaleString("en-US"),
    days: plural(BOSS_DAYS, "day"),
    rewardLabel: next ? "Unlocks" : "Reward",
    reward: next ? "Rank " + (bossRank(f.k) + 2) : "+" + BOSS_XP + " XP",
    eachSet: "10 damage",
    action: "Begin the battle",
  };
}

export type BossLoot =
  | { kind: "crest"; title: string; note: string }
  | { kind: "theme"; accent: "gold" | "peach"; title: string; note: string }
  | { kind: "lunar"; title: string; note: string };

export interface BossWonWords {
  k: number;
  name: string;
  color: RankColor | "gold";
  eyebrow: string;
  /** "Hollow Moon is defeated" */
  title: string;
  line: string;
  bonus: string;
  count: string;
  loot: BossLoot[];
  next: string;
  action: string;
}

/** A boss beaten: how long it took (and how often it got away), the bonus, the count, its loot and where next.
 * `themeLabel` names a color theme as the app's Settings does; `lunarReady` is whether Moonwalk's charms are set up,
 * so the Lunar Find it drops can be named. */
export function bossWonWords(
  win: BossWin,
  o: {
    wins: number;
    rank: number;
    lunarReady: boolean;
    themeLabel: (accent: "gold" | "peach") => string | undefined;
  },
): BossWonWords {
  const theme = THEME_LOOT.find((x) => x.k === win.k);
  const themeLabel = theme ? o.themeLabel(theme.accent) : undefined;
  const lunar = FINDS[(win.k % SETS.length) * PER_SET + PER_SET - 1];
  const loot: BossLoot[] = [
    {
      kind: "crest",
      title: bossName(win.k).replace(/^The /, "") + " crest",
      note: "Wear it on your profile picture, from the Bosses card.",
    },
    ...(theme && themeLabel
      ? [
          {
            kind: "theme" as const,
            accent: theme.accent,
            title: themeLabel + " color theme",
            note: "In Settings, under Color.",
          },
        ]
      : []),
    ...(o.lunarReady && lunar
      ? [
          {
            kind: "lunar" as const,
            title: lunar.name,
            note: "A Lunar Find, stamped in your Starbook.",
          },
        ]
      : []),
  ];
  const nextK = o.wins;
  return {
    k: win.k,
    name: bossName(win.k),
    color: bossColor(win.k),
    eyebrow: "Victory",
    title: bossName(win.k) + " is defeated",
    line:
      "Beaten in " +
      plural(win.days, "day") +
      (win.escapes
        ? ", after it got away " +
          (win.escapes === 1 ? "once" : win.escapes + " times")
        : "") +
      ".",
    bonus: "+" + BOSS_XP + " XP",
    count: o.wins + " of " + BOSS_COUNT,
    loot,
    next:
      nextK < BOSS_COUNT
        ? "You’re now " +
          RANK_LADDER[o.rank].name +
          ". The next boss waits at Rank " +
          (bossRank(nextK) + 1) +
          "."
        : "Every boss is beaten.",
    action: "Continue",
  };
}

/** Both ceremonies from a plan, for screens that don't keep the planner's state, such as the phone's Workout sealed:
 * the boss being fought (to appear) and the last one beaten. */
export function bossCeremoniesOf(
  model: Model,
  todayIso: string,
  themeLabel: (accent: "gold" | "peach") => string | undefined,
): { appear: BossAppearWords | null; won: BossWonWords | null } {
  const s = bossStage(replayFrom(model, todayIso));
  const last = s.bossWins.length ? s.bossWins[s.bossWins.length - 1] : null;
  return {
    appear: s.bossFight ? bossAppearWords(s.bossFight) : null,
    won: last
      ? bossWonWords(last, {
          wins: s.bossWins.length,
          rank: s.derivedRank,
          lunarReady: !!(model.charmsReady && model.moonwalkReady),
          themeLabel,
        })
      : null,
  };
}
