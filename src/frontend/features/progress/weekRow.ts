// The row at the top of today's Calendar that opens Progress: the streak most days, and "Your week in review" at the
// week's edges (Saturday sums up this week, Sunday last week). See docs/specs/progress.md, On the Calendar.

export interface WeekCount {
  /** Sessions done in the week. */
  done: number;
  /** Sessions planned in the week, done or not. */
  planned: number;
}

export interface WeekRowInput {
  /** Today's day of the week: 0 is Sunday, 6 is Saturday. */
  weekday: number;
  streak: number;
  /** The day of the week this week's shield covered (0–6), or null while it's still ready. */
  shieldUsedOn: number | null;
  thisWeek: WeekCount;
  lastWeek: WeekCount;
}

export interface WeekRow {
  eyebrow?: string;
  title: string;
  meta: string;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** This week's shield in one short line, as the Calendar row and the Progress streak card both say it. */
export function shieldText(shieldUsedOn: number | null): string {
  return shieldUsedOn == null ? 'Shield ready this week' : 'Shield used on ' + DAYS[shieldUsedOn];
}

const sessions = (w: WeekCount) => w.done + ' of ' + w.planned + ' ' + (w.planned === 1 ? 'session' : 'sessions') + ' done';
const streakLine = (n: number) => (n > 0 ? n + ' day streak' : 'Finish everything planned for a day to start a streak.');

/** What the Calendar row says today, or null for no row. */
export function weekRow({ weekday, streak, shieldUsedOn, thisWeek, lastWeek }: WeekRowInput): WeekRow | null {
  if (weekday === 6 && thisWeek.planned > 0) {
    return { eyebrow: 'Your week in review', title: sessions(thisWeek), meta: streakLine(streak) };
  }
  if (weekday === 0 && lastWeek.planned > 0) {
    return { eyebrow: 'Your week in review', title: 'Last week: ' + sessions(lastWeek), meta: streakLine(streak) };
  }
  if (streak <= 0) return null;
  return {
    title: streak + ' day streak',
    meta: shieldText(shieldUsedOn),
  };
}
