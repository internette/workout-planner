// What you stuck with, on Progress: exercises and workouts you started after your first weeks and have kept up.
// See docs/specs/progress.md, What you stuck with. Pure: the sessions come in already counted.
import { weekOfDayNum } from '@/frontend/features/streak/shields';

/** A finished session on its day (days since 1 January 1970): its workout's name and the exercises done in it. */
export interface DoneSession {
  day: number;
  names: string[];
}

export interface Stuck {
  name: string;
  /** The day it was first done. */
  since: number;
  /** Weeks it was done in, and the weeks from its first through last week. */
  weeks: number;
  of: number;
}

/** Started at least this long after the first finished session, so it's a change, not the original routine. */
const AFTER_START = 14;
/** Done this recently, so it's still going. */
const RECENT = 14;
const MIN_WEEKS = 3;
const SHARE = 0.75;
const MAX = 5;

export function stuckWith(sessions: DoneSession[], today: number): Stuck[] {
  if (!sessions.length) return [];
  const first = Math.min(...sessions.map((s) => s.day));
  const thisWeek = weekOfDayNum(today);
  const seen = new Map<string, { since: number; last: number; weeks: Set<number> }>();
  sessions
    .filter((s) => s.day <= today)
    .forEach((s) =>
      new Set(s.names).forEach((name) => {
        const x = seen.get(name) ?? { since: s.day, last: s.day, weeks: new Set<number>() };
        x.since = Math.min(x.since, s.day);
        x.last = Math.max(x.last, s.day);
        if (weekOfDayNum(s.day) < thisWeek) x.weeks.add(weekOfDayNum(s.day));
        seen.set(name, x);
      }),
    );
  const out: Stuck[] = [];
  seen.forEach((x, name) => {
    const of = thisWeek - weekOfDayNum(x.since);
    if (x.since - first < AFTER_START || today - x.last > RECENT || of < MIN_WEEKS) return;
    if (x.weeks.size / of < SHARE) return;
    out.push({ name, since: x.since, weeks: x.weeks.size, of });
  });
  return out.sort((a, b) => b.of - a.of || b.weeks - a.weeks || a.name.localeCompare(b.name)).slice(0, MAX);
}
