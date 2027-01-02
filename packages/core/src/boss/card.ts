// The boss fight's card, in words: what the Day view (today only) and the session page show while a boss is being
// fought (docs/specs/ranks-and-rewards.md, rules 7–11). Shared by the web and the phone; each draws it in the boss's
// own rank colors. No screen code here.

import { RANK_LADDER, type RankColor } from "../constants";
import { replayFrom } from "../profile/summary";
import type { Model } from "../types";
import { bossName, bossRank } from "./bosses";
import { bossStage, type BossFight } from "./derive";

export interface BossCardWords {
  /** Which boss (an index in BOSS_NAMES), for its drawing. */
  k: number;
  name: string;
  /** The color of the rank it guards, or 'gold' for the last boss. */
  color: RankColor | "gold";
  /** "Boss battle", or "Rematch" for one that got away and hasn't been hit since. */
  eyebrow: string;
  hpLeft: number;
  hp: number;
  /** "480 / 600 HP" */
  hpLabel: string;
  /** HP left, out of 100. */
  pct: number;
  /** "4 days left", or "Last day". */
  daysLabel: string;
  note: string;
  /** What beating it opens: "Beat it to reach Prism guardian." */
  blocked: string;
}

const n = (x: number) => x.toLocaleString("en-US");

/** The card's words for a fight, or null with no fight on. `blocks`: the XP for the next rank is already there. */
export function bossCardWords(
  f: BossFight | null,
  blocks: boolean,
  todayPlan: number,
): BossCardWords | null {
  if (!f) return null;
  const rank = bossRank(f.k);
  const unlocks = RANK_LADDER[rank + 1]?.name ?? "";
  const rematch = f.escapes > 0 && f.dealt === 0;
  return {
    k: f.k,
    name: bossName(f.k),
    color: rank >= RANK_LADDER.length - 1 ? "gold" : RANK_LADDER[rank].color,
    eyebrow: rematch ? "Rematch" : "Boss battle",
    hpLeft: f.hp - f.dealt,
    hp: f.hp,
    hpLabel: n(f.hp - f.dealt) + " / " + n(f.hp) + " HP",
    pct: Math.round(((f.hp - f.dealt) / f.hp) * 100),
    daysLabel: f.daysLeft === 1 ? "Last day" : f.daysLeft + " days left",
    // A boss that got away says so until the rematch has been hit.
    note: rematch
      ? "It slipped away at " +
        f.lastLeft +
        " HP. The rematch is on, and every set you tick still hits it."
      : todayPlan > 0
        ? "Today’s plan deals about " + todayPlan + "."
        : "Every set you tick hits it for 10.",
    blocked: blocks
      ? "Beat it to reach " + unlocks + "."
      : unlocks
        ? "Beat it to unlock " + unlocks + "."
        : "The last boss.",
  };
}

/** Today's boss card from the plan alone, for screens without the web's derive stages (the phone). */
export function bossCardOf(
  model: Model,
  todayIso: string,
): BossCardWords | null {
  const s = bossStage(replayFrom(model, todayIso));
  return bossCardWords(s.bossFight, s.bossBlocks, s.bossTodayPlan);
}

/** On the session page, a tick that takes HP off shows that hit for a moment (rule 11): how much it took, or null
 * when nothing was taken (the first look, a tick undone, or no boss). */
export const bossHit = (
  before: number | null,
  now: number | null,
): number | null =>
  before == null || now == null || now >= before ? null : before - now;

/** What a screen reader hears for that hit: "40 damage. 440 / 600 HP" */
export const bossHitText = (hit: number, hpLabel: string) =>
  hit + " damage. " + hpLabel;
