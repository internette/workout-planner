// The week in review on Progress: what a week (Sunday to Saturday) added up to. Pure, from data the app already has.
// See docs/specs/progress.md, Week in review.

/** A lift's heaviest weight in one session, on its day (days since 1 January 1970). */
export interface LiftDay {
  day: number;
  name: string;
  weight: number;
}

export interface WeekBest {
  name: string;
  weight: number;
  was: number;
}

/**
 * The new bests in a week: an exercise whose heaviest weight that week beats its heaviest in every session before
 * the week. The first time doing an exercise is never a best. One per exercise, biggest gain first.
 */
export function newBestsIn(lifts: LiftDay[], start: number, end: number): WeekBest[] {
  const before = new Map<string, number>();
  const during = new Map<string, number>();
  lifts.forEach((l) => {
    const into = l.day < start ? before : l.day <= end ? during : null;
    if (into && l.weight > (into.get(l.name) ?? -Infinity)) into.set(l.name, l.weight);
  });
  const out: WeekBest[] = [];
  during.forEach((weight, name) => {
    const was = before.get(name);
    if (was != null && weight > was) out.push({ name, weight, was });
  });
  return out.sort((a, b) => b.weight - b.was - (a.weight - a.was) || a.name.localeCompare(b.name));
}

/** XP earned in a week, from the running total logged day by day (oldest first). */
export function xpIn(log: { day: number; xp: number }[], start: number, end: number): number {
  let atStart = 0;
  let atEnd = 0;
  log.forEach((x) => {
    if (x.day < start) atStart = x.xp;
    if (x.day <= end) atEnd = x.xp;
  });
  return Math.max(0, atEnd - atStart);
}

export interface WeekReviewInput {
  /** "Your week" on Saturday, "Last week" on Sunday. */
  label: string;
  /** The week's range, e.g. "Dec 6 – 12". */
  range: string;
  done: number;
  planned: number;
  bests: WeekBest[];
  xp: number;
  /** How far to the next rank now, e.g. "12% to Novice guardian". */
  rankLine: string;
  /** Names of achievements earned that week, in order. */
  achievements: string[];
  /** Names of bosses beaten that week. */
  bosses: string[];
  /** Readiness checks that turned Ready or were reached that week, by name ("Pull-up: slow lowers"). */
  ready?: string[];
  /** Saturday: the new week starts tomorrow. */
  endsToday: boolean;
}

export interface WeekReview {
  eyebrow: string;
  title: string;
  /** Said when the week had no wins to show. */
  note: string;
  wins: { label: string; value: string; note: string }[];
}

const plural = (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many);

/** What the week-in-review card says, or null for a week with nothing planned. */
export function weekReview(x: WeekReviewInput): WeekReview | null {
  if (x.planned <= 0) return null;
  const wins: WeekReview['wins'] = [];
  if (x.bests.length) {
    const b = x.bests[0];
    wins.push({ label: 'New bests', value: plural(x.bests.length, 'new best'), note: b.name + ' ' + b.weight + ' lb, was ' + b.was + ' lb' });
  }
  if (x.xp > 0) wins.push({ label: 'XP', value: '+' + x.xp + ' XP', note: x.rankLine });
  if (x.achievements.length) {
    const more = x.achievements.length - 1;
    wins.push({
      label: 'Achievements',
      value: plural(x.achievements.length, 'achievement'),
      note: x.achievements[0] + (more ? ' and ' + more + ' more' : ''),
    });
  }
  if (x.bosses.length) wins.push({ label: 'Boss beaten', value: x.bosses.join(', '), note: x.bosses.length > 1 ? 'Bosses beaten' : 'Boss beaten' });
  const ready = x.ready ?? [];
  if (ready.length === 1) wins.push({ label: 'Ready', value: ready[0], note: '' });
  if (ready.length > 1) wins.push({ label: 'Ready', value: plural(ready.length, 'check'), note: ready[0] + ' and ' + (ready.length - 1) + ' more' });
  return {
    eyebrow: x.label + ' · ' + x.range,
    title: x.done + ' of ' + plural(x.planned, 'session') + ' done',
    note: wins.length ? '' : x.endsToday ? 'Every session counts. A new week starts tomorrow.' : 'Every session counts.',
    wins,
  };
}

/** Repeat last week: last week's sessions moved seven days on, keeping only those from today on. */
export function repeatDates<T extends { day: number }>(lastWeek: T[], today: number): (T & { to: number })[] {
  return lastWeek.map((s) => ({ ...s, to: s.day + 7 })).filter((s) => s.to >= today);
}
