// The Quests page, from Profile's Quests row (docs/specs/profile-and-settings.md, rule 3; ranks-and-rewards spec):
// this week's quests, each opening its day, and the quests cleared all time with the five cleared most. A day with
// something planned has one quest, cleared once every session on it is done. The phone draws its page from this.

import { DOW3, DOWFULL } from "../constants";
import { fromIso, isoOf, questSeed } from "../helpers";
import { isDone } from "../streak/now";
import type { Model } from "../types";

/** The five most-cleared quests' pips, in order: each a color token's name. */
export const QUEST_TONES = [
  "accent",
  "periwinkle",
  "teal",
  "slate",
  "peach",
] as const;
export type QuestTone = (typeof QUEST_TONES)[number];

export interface WeekQuest {
  iso: string;
  day: string;
  name: string;
  done: boolean;
  aria: string;
}

export interface QuestsPage {
  /** "1 of 4 cleared", shown once the week has a quest. */
  weekLabel: string;
  week: WeekQuest[];
  /** "12 of 15" and its share, once there's been a quest. */
  clearedLabel: string;
  clearedPct: number;
  stats: { name: string; count: string; tone: QuestTone }[];
  hasQuests: boolean;
}

export const NO_WEEK_QUESTS =
  "No quests this week yet. Plan a session and its day gets one.";
export const NO_QUESTS =
  "Every day with a session gets a quest. The ones you clear gather here.";

export function questsPage(model: Model, todayIso: string): QuestsPage {
  // All time: each day up to today with something planned, and whether it's cleared.
  const byDay = new Map<string, { m: number; d: number; done: boolean }>();
  model.entries.forEach((x) => {
    if (x.iso > todayIso) return;
    const was = byDay.get(x.iso);
    byDay.set(x.iso, {
      m: x.m,
      d: x.d,
      done: (was ? was.done : true) && isDone(model, x.av),
    });
  });
  const counts: Record<string, number> = {};
  let cleared = 0;
  byDay.forEach((q) => {
    if (!q.done) return;
    cleared++;
    const t = questSeed(q.d, q.m).title;
    counts[t] = (counts[t] || 0) + 1;
  });
  const days = byDay.size;

  // This week, Sunday to Saturday, days ahead included.
  const today = fromIso(todayIso);
  const week: WeekQuest[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - today.getDay() + i,
    );
    const iso = isoOf(dt);
    const list = model.entries.filter((x) => x.iso === iso);
    if (!list.length) continue;
    const done = list.every((x) => isDone(model, x.av));
    const name = questSeed(list[0].d, list[0].m).title;
    week.push({
      iso,
      day: DOW3[dt.getDay()],
      name,
      done,
      aria: DOWFULL[dt.getDay()] + ": " + name + (done ? ", cleared" : ""),
    });
  }

  return {
    weekLabel:
      week.filter((q) => q.done).length + " of " + week.length + " cleared",
    week,
    clearedLabel: cleared + " of " + days,
    clearedPct: days ? Math.round((cleared / days) * 100) : 0,
    stats: Object.keys(counts)
      .sort((a, b) => counts[b] - counts[a])
      .slice(0, 5)
      .map((name, i) => ({
        name,
        count: String(counts[name]),
        tone: QUEST_TONES[i],
      })),
    hasQuests: days > 0,
  };
}
