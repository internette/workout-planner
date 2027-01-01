import type { DiaryEntry, Entry, Exercise, Model } from './types';

/**
 * What XP, the bosses and the achievements are replayed from: the plan, the ticks and edits, today, and a few ways of
 * reading a session. The web app passes its planner context; the phone app will pass its own.
 */
export type ReplayInput = {
  logic: { model: Model };
  st: { done?: Record<string, string[]> | null; fields?: Record<string, Record<string, string>> | null };
  /** This year, and today's month (from 0) and day. */
  Y: number;
  TODAY_M: number;
  TODAY_D: number;
  /** A session's exercises, as planned. */
  instList: (exKey: string, key: string) => Exercise[];
  /** A session is done: ride marked, every exercise ticked, or finished. */
  isDoneEntry: (av: Entry) => boolean;
  /** How many of a session's exercises are ticked. */
  doneCountAt: (av: Entry) => number;
};

/** The achievements also read Chronicle entries, distances, times, renamed exercises and shielded days. */
export type AchievementInput = ReplayInput & {
  ENTRIES: Record<string, DiaryEntry>;
  distOf: (av: Entry) => string;
  actualMinutes: (av: Entry) => number;
  nameOf: (name: string) => string;
  shieldedDays: Set<number>;
};
