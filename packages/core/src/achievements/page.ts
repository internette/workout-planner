// The Achievements page, from Profile's Achievements row (docs/specs/profile-and-settings.md, rule 4; ranks-and-rewards
// spec): a group at a time (Workouts, Sets, Streaks…), and in each of its families the tier last earned with when, and
// the next one with how close it is. The web and the phone both build it from here.

import { MON3 } from "../constants";
import { bossStage } from "../boss/derive";
import { replayFrom } from "../profile/summary";
import type { Model } from "../types";
import {
  ACHIEVEMENTS,
  FAMILIES,
  GROUPS,
  tierColor,
  type Achievement,
  type Group,
} from "./catalog";
import { achievementStage, type Unlock } from "./derive";

const fmt = (n: number) => Math.floor(n).toLocaleString("en-US");

/** When one was earned: "Today", "Yesterday", "Dec 9" ("Dec 9, 2025" in another year), or "From the start". */
export function earnedWhen(day: number | null, today: number): string {
  if (day == null) return "From the start";
  if (day === today) return "Today";
  if (day === today - 1) return "Yesterday";
  const d = new Date(day * 864e5);
  const thisYear =
    d.getUTCFullYear() === new Date(today * 864e5).getUTCFullYear();
  return (
    MON3[d.getUTCMonth()] +
    " " +
    d.getUTCDate() +
    (thisYear ? "" : ", " + d.getUTCFullYear())
  );
}

export type TierColor = ReturnType<typeof tierColor>;

export interface AchievementFamily {
  key: string;
  group: Group;
  title: string;
  earned: number;
  of: number;
  /** "3 of 8". */
  label: string;
  last: { name: string; how: string; when: string; color: TierColor } | null;
  next: {
    name: string;
    how: string;
    have: number;
    pct: number;
    /** "12 of 25". */
    label: string;
    color: TierColor;
    need: number;
  } | null;
}

export interface AchievementsPage {
  /** "188 of 2,000". */
  label: string;
  pct: number;
  groups: { key: Group; label: string; earned: number; of: number }[];
  families: AchievementFamily[];
}

/** The page from what's earned (`unlocks`, in order), the counts each family climbs by, and today's day number. */
export function achievementsOf(
  unlocks: Unlock[],
  counts: Record<string, number>,
  total: number,
  today: number,
): AchievementsPage {
  const dayOf = new Map<number, number | null>();
  unlocks.forEach((u) => dayOf.set(u.ix, u.day));
  const progressOf = (a: Achievement) => {
    const v = counts[a.family.stat] || 0;
    return {
      have: v,
      pct: Math.min(99, Math.floor((v / a.need) * 100)),
      label: fmt(v) + " of " + fmt(a.need),
    };
  };
  let ix = 0;
  const families = FAMILIES.map((f): AchievementFamily => {
    const first = ix;
    ix += f.ladder.length;
    let earned = 0;
    while (earned < f.ladder.length && dayOf.has(first + earned)) earned++;
    const last = earned ? ACHIEVEMENTS[first + earned - 1] : null;
    const nextA =
      earned < f.ladder.length ? ACHIEVEMENTS[first + earned] : null;
    return {
      key: f.key,
      group: f.group,
      title: f.title,
      earned,
      of: f.ladder.length,
      label: earned + " of " + f.ladder.length,
      last: last
        ? {
            name: last.name,
            how: last.how,
            when: earnedWhen(dayOf.get(first + earned - 1) ?? null, today),
            color: tierColor(last),
          }
        : null,
      next: nextA
        ? {
            name: nextA.name,
            how: nextA.how,
            ...progressOf(nextA),
            color: tierColor(nextA),
            need: nextA.need,
          }
        : null,
    };
  });
  return {
    label:
      unlocks.length.toLocaleString("en-US") +
      " of " +
      total.toLocaleString("en-US"),
    pct: (unlocks.length / total) * 100,
    groups: GROUPS.map((g) => {
      const fs = families.filter((f) => f.group === g.key);
      return {
        key: g.key,
        label: g.label,
        earned: fs.reduce((n, f) => n + f.earned, 0),
        of: fs.reduce((n, f) => n + f.of, 0),
      };
    }),
    families,
  };
}

/** The page from the plan alone, for the phone. */
export function achievementsPage(
  model: Model,
  todayIso: string,
): AchievementsPage {
  const ctx = replayFrom(model, todayIso);
  const { bossWins, xpLog } = bossStage(ctx);
  const a = achievementStage(ctx, { bossWins, xpLog });
  const [y, m, d] = todayIso.split("-").map(Number);
  return achievementsOf(
    a.unlocks,
    a.counts,
    a.total,
    Math.round(Date.UTC(y, m - 1, d) / 864e5),
  );
}

export const ALL_EARNED = "Every one earned.";
export const ACHIEVEMENTS_INTRO = (label: string) =>
  label + " earned. Every workout you’ve done counts.";

/** What a session just earned, as the web's "Achievement unlocked" card has it (ranks-and-rewards spec, rule 21c): the
 * newest up top, up to four more under it, and how many more beyond those. `ixs` are places in ACHIEVEMENTS, oldest
 * first. */
export function unlockedCard(ixs: number[]) {
  const list = ixs
    .map((ix) => ACHIEVEMENTS[ix])
    .filter(Boolean)
    .reverse()
    .map((a) => ({
      key: a.id,
      name: a.name,
      how: a.how,
      color: tierColor(a) as TierColor,
    }));
  const [top, ...rest] = list;
  const shown = rest.slice(0, 4);
  return {
    title:
      list.length === 1
        ? "Achievement unlocked"
        : list.length.toLocaleString("en-US") + " achievements unlocked",
    top: top ?? null,
    rest: shown,
    more:
      rest.length > shown.length
        ? "And " +
          (rest.length - shown.length).toLocaleString("en-US") +
          " more."
        : "",
  };
}
