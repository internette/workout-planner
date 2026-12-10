import { MUSCLES_BY_AREA, musclesOf } from './muscles';

// Muscle balance: sets per muscle over the last four weeks of done strength work, and which muscles are low. The coach
// (on the server) and the Coach page (in the app) both count with this, so they always agree.
// A set counts for every muscle its exercise works. A logged set counts as itself; an exercise ticked without its sets
// logged counts its planned sets; a skipped one counts nothing. Warm-ups and stretches don't count as sets: the muscles
// they reach are noted as stretched. Climbing isn't logged as sets but trains the back, biceps and grip, so on a
// calendar with climbing those muscles are never called low.

export const BALANCE_WEEKS = 4;
/** Under this many sets a week on average is low. */
export const LOW_PER_WEEK = 3;
export const CLIMBING_MUSCLES = ['Lats', 'Upper back', 'Biceps', 'Forearms'];
/** Harder than a beginner should be handed unless they already do it. */
export const ADVANCED = /negative|pull-?up|chin-?up|muscle-?up|pistol|handstand|nordic|dragon flag|front lever|weighted/i;

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY = 86_400_000;
const isoPlus = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const weekday = (iso: string) => DOW[new Date(iso + 'T00:00:00Z').getUTCDay()];

export const isClimbing = (workoutName: string) => /climb|boulder/i.test(workoutName || '');

export type BalanceExercise = {
  name: string;
  areas: string[];
  muscles?: string[] | null;
  /** Planned sets. */
  sets: number;
  /** Sets logged. */
  logged: number;
  ticked: boolean;
};

export type BalanceSession = {
  date: string;
  workout: string;
  done: boolean;
  /** Lifting and bodyweight work; not a warm-up, stretch, yoga, ride or run. */
  strength: boolean;
  exercises: BalanceExercise[];
};

export type Balance = {
  /** Sets per muscle over the four weeks. */
  sets: Record<string, number>;
  /** Sets per muscle over the last two weeks. */
  recent: Record<string, number>;
  /** Sessions of warm-ups and stretches that reached each muscle. */
  stretched: Record<string, number>;
  /** Which exercises fed each muscle, with their sets, most first. */
  fedBy: Record<string, { name: string; sets: number }[]>;
  climbDays: number;
  /** Weekdays with climbing coming up ("Mon", "Wed"). */
  climbAhead: string[];
  climbs: boolean;
  /** Exercises done in strength sessions, by name. */
  done: Set<string>;
  strengthSessions: number;
  /** Low muscles, lowest first, at most three. */
  low: string[];
};

export const ALL_MUSCLES = Object.values(MUSCLES_BY_AREA).flat();
export const perWeek = (sets: number) => Math.round((sets / BALANCE_WEEKS) * 10) / 10;

/** Counts sessions from four weeks before `today` up to it; sessions after it only show climbing ahead. */
export function countBalance(sessions: BalanceSession[], today: string): Balance {
  const from = isoPlus(today, -BALANCE_WEEKS * 7);
  const recentFrom = isoPlus(today, -14);
  const zero = () => Object.fromEntries(ALL_MUSCLES.map((m) => [m, 0])) as Record<string, number>;
  const sets = zero();
  const recent = zero();
  const stretched = zero();
  const fed: Record<string, Record<string, number>> = {};
  const climbDays = new Set<string>();
  const climbAhead = new Set<string>();
  const done = new Set<string>();
  let strengthSessions = 0;

  for (const s of sessions) {
    if (s.date < from) continue;
    if (isClimbing(s.workout)) {
      if (s.date > today) climbAhead.add(weekday(s.date));
      else climbDays.add(s.date);
      continue;
    }
    if (!s.done || s.date > today) continue;
    if (s.strength) strengthSessions++;
    const reached = new Set<string>();
    for (const x of s.exercises) {
      if (!x.logged && !x.ticked) continue;
      const muscles = musclesOf(x);
      if (!s.strength) {
        muscles.forEach((m) => reached.add(m));
        continue;
      }
      done.add(x.name);
      const n = x.logged || x.sets || 1;
      for (const m of muscles) {
        sets[m] = (sets[m] ?? 0) + n;
        if (s.date >= recentFrom) recent[m] = (recent[m] ?? 0) + n;
        (fed[m] ??= {})[x.name] = (fed[m][x.name] ?? 0) + n;
      }
    }
    reached.forEach((m) => (stretched[m] = (stretched[m] ?? 0) + 1));
  }

  // Climbing counts as on the calendar: it happens whether or not its warm-up gets ticked.
  const climbs = climbDays.size > 0 || climbAhead.size > 0;
  const low = strengthSessions
    ? ALL_MUSCLES.filter((m) => !(climbs && CLIMBING_MUSCLES.includes(m)))
        .filter((m) => perWeek(sets[m]) < LOW_PER_WEEK || recent[m] === 0)
        .sort((a, b) => sets[a] - sets[b])
        .slice(0, 3)
    : [];
  const fedBy = Object.fromEntries(
    ALL_MUSCLES.map((m) => [
      m,
      Object.entries(fed[m] ?? {})
        .map(([name, n]) => ({ name, sets: n }))
        .sort((a, b) => b.sets - a.sets),
    ]),
  );
  return {
    sets,
    recent,
    stretched,
    fedBy,
    climbDays: climbDays.size,
    climbAhead: [...climbAhead],
    climbs,
    done,
    strengthSessions,
    low,
  };
}

/**
 * Exercises from the catalog that work this muscle: ones already done first, nothing advanced that hasn't been done.
 */
export function exercisesFor<T extends { name: string; areas?: string[]; muscles?: string[] | null }>(
  muscle: string,
  catalog: T[],
  done: Set<string>,
  limit = 8,
): T[] {
  const doneKeys = new Set([...done].map((n) => n.toLowerCase()));
  const did = (x: T) => doneKeys.has(x.name.toLowerCase());
  const seen = new Set<string>();
  return catalog
    .filter((x) => {
      const k = x.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .filter((x) => musclesOf(x).includes(muscle))
    .filter((x) => did(x) || !ADVANCED.test(x.name))
    .sort((a, b) => Number(did(b)) - Number(did(a)))
    .slice(0, limit);
}
