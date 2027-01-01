// The coach's numbers on The numbers page (docs/specs/coach.md, rules 13–17): sets per muscle over the last four weeks
// (counted as the coach counts them, in muscleBalance.ts), the main lifts from the start of those weeks to now, and how
// hard each week felt. Counted from what's already loaded, so they're always current and never use a coach request.
// The web passes its derive helpers; the phone passes its plan (`coachNumbersIn`). No screen code here.

import { idOf, isoDay, isoOf, numericOnly, plural } from '../helpers';
import { MUSCLES_BY_AREA, areaOfMuscle } from '../muscles';
import { CLIMBING_MUSCLES, LOW_PER_WEEK, countBalance, exercisesFor, isClimbing, perWeek, type BalanceSession } from '../muscleBalance';
import { parseSets } from '../plan/convert';
import { heaviest } from '../session/setLog';
import { isDone } from '../streak/now';
import type { Entry, Exercise, Model, SetLog } from '../types';

const isoPlus = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  return isoOf(new Date(y, m - 1, d + n));
};
const mondayOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return isoOf(new Date(y, m - 1, d - ((dt.getDay() + 6) % 7)));
};

export interface CoachNumbersInput {
  /** Every session, by date. */
  entries: { iso: string; av: Entry }[];
  /** A session's exercises as planned (with any added or taken out on the day). */
  exercisesOf: (av: Entry) => Exercise[];
  isDone: (av: Entry) => boolean;
  done: Record<string, string[]>;
  setLog: Record<string, SetLog>;
  /** Chronicle entries by session id, for how hard each felt. */
  diary: Record<string, { rpe?: number | null }>;
  /** Your exercises and the built-ins: where a low muscle's ideas come from. */
  catalog: Exercise[];
  today: string;
}

export interface CoachMuscle {
  name: string;
  sets: number;
  perWeek: number;
  low: boolean;
  climbing: boolean;
  stretched: number;
  /** "8 sets in 4 weeks, about 2 a week, none in the last 2 weeks." */
  line: string;
  fedBy: { name: string; sets: string }[];
  /** For a low one: a few to add, and the next workout they'd go in. */
  ideas: { name: string; sets: string; equipment?: string[] | null }[];
  target: { workout: string; date: string } | null;
}

export interface CoachLift {
  name: string;
  /** "40 → 50 lb", or "45 lb" when it didn't move. */
  span: string;
  /** "+10", "−5", "same" */
  change: string;
  up: boolean;
}

export interface CoachNumbers {
  hasSets: boolean;
  climbs: boolean;
  climbLine: string;
  low: string[];
  areas: { area: string; muscles: CoachMuscle[] }[];
  muscle: (name: string) => CoachMuscle;
  lifts: CoachLift[];
  effort: { label: string; avg: number | null; n: number }[];
  hasEffort: boolean;
}

export function coachNumbers(i: CoachNumbersInput): CoachNumbers {
  const { today } = i;
  const from = isoPlus(today, -28);
  const entries = i.entries.filter((x) => x.iso >= from);

  // Every session in the four weeks and the week ahead, as the shared counting reads them.
  const sessions: BalanceSession[] = entries
    .filter((x) => x.iso <= isoPlus(today, 7))
    .map((x) => {
      const id = idOf(x.av);
      const ticked = i.done[id] || [];
      const logged = i.setLog[id] || {};
      return {
        date: x.iso,
        workout: x.av.name,
        done: i.isDone(x.av),
        strength: !x.av.ride && !x.av.warmup && !x.av.stretch && !x.av.yoga,
        exercises: i.exercisesOf(x.av).map((e) => ({
          name: e.name,
          areas: e.areas || [],
          muscles: e.muscles,
          sets: parseSets(e.sets)?.sets ?? 0,
          logged: (logged[e.name] || []).length,
          ticked: ticked.includes(e.name),
        })),
      };
    });
  const b = countBalance(sessions, today);

  const climbingDates = new Set(entries.filter((x) => isClimbing(x.av.name)).map((x) => x.iso));
  // Where an exercise for this muscle would go: the next workout ahead that already works its area, not a climbing
  // day for back, biceps or grip work, nor a warm-up or stretch.
  const targetFor = (muscle: string) => {
    const area = areaOfMuscle(muscle);
    const hit = i.entries.find(
      (x) =>
        x.iso >= today &&
        !i.isDone(x.av) &&
        !x.av.ride &&
        !x.av.warmup &&
        !x.av.stretch &&
        !x.av.yoga &&
        !isClimbing(x.av.name) &&
        (x.av.areas || []).includes(area) &&
        !(CLIMBING_MUSCLES.includes(muscle) && climbingDates.has(x.iso)),
    );
    return hit ? { workout: hit.av.name, date: hit.iso } : null;
  };

  const muscle = (name: string): CoachMuscle => {
    const sets = b.sets[name] ?? 0;
    const climbing = b.climbs && CLIMBING_MUSCLES.includes(name);
    // Every muscle under the line is marked here, not only the three lowest the coach is told about.
    const low = b.strengthSessions > 0 && !climbing && (perWeek(sets) < LOW_PER_WEEK || !b.recent[name]);
    const fed = b.fedBy[name] || [];
    return {
      name,
      sets,
      perWeek: perWeek(sets),
      low,
      climbing,
      stretched: b.stretched[name] || 0,
      line: !sets ? 'No sets in 4 weeks.' : `${plural(sets, 'set')} in 4 weeks, about ${perWeek(sets)} a week${!b.recent[name] ? ', none in the last 2 weeks' : ''}.`,
      fedBy: fed.slice(0, 6).map((f) => ({ name: f.name, sets: plural(f.sets, 'set') })),
      ideas: low ? exercisesFor(name, i.catalog, b.done, 3).map((e) => ({ name: e.name, sets: e.sets, equipment: e.equipment })) : [],
      target: low ? targetFor(name) : null,
    };
  };

  // The main lifts: each exercise with a weight, done in at least two sessions, from its first to its latest.
  const lifts: Record<string, { first: number; last: number; n: number }> = {};
  entries
    .filter((x) => x.iso <= today && !x.av.ride && i.isDone(x.av))
    .forEach((x) => {
      const id = idOf(x.av);
      const ticked = i.done[id] || [];
      const logged = i.setLog[id] || {};
      i.exercisesOf(x.av).forEach((e) => {
        const most = heaviest(logged[e.name]);
        const w = most != null ? most : ticked.includes(e.name) ? parseFloat(numericOnly(String(e.weight))) : NaN;
        if (isNaN(w) || w <= 0) return;
        const l = lifts[e.name];
        if (l) {
          l.last = w;
          l.n++;
        } else lifts[e.name] = { first: w, last: w, n: 1 };
      });
    });
  const liftRows = Object.entries(lifts)
    .filter(([, l]) => l.n >= 2)
    // The ones that moved first, the most-done first.
    .sort((a, c) => Math.abs(c[1].last - c[1].first) - Math.abs(a[1].last - a[1].first) || c[1].n - a[1].n || a[0].localeCompare(c[0]))
    .slice(0, 6)
    .map(([name, l]) => {
      const diff = Math.round((l.last - l.first) * 10) / 10;
      return {
        name,
        span: l.first === l.last ? l.last + ' lb' : l.first + ' → ' + l.last + ' lb',
        change: diff > 0 ? '+' + diff : diff < 0 ? '−' + Math.abs(diff) : 'same',
        up: diff > 0,
      };
    });

  // How hard each of the last four weeks felt: the average effort written in the Chronicle.
  const isoOfEntry = new Map(i.entries.map((x) => [idOf(x.av), x.iso]));
  const thisMonday = mondayOf(today);
  const effort = [3, 2, 1, 0].map((k) => {
    const start = isoPlus(thisMonday, -7 * k);
    const end = isoPlus(start, 6);
    const rpes = Object.entries(i.diary)
      .filter(([id, e]) => {
        const iso = isoOfEntry.get(id);
        return !!iso && iso >= start && iso <= end && !!e.rpe;
      })
      .map(([, e]) => e.rpe as number);
    const avg = rpes.length ? Math.round((rpes.reduce((a, n) => a + n, 0) / rpes.length) * 10) / 10 : null;
    return { label: k === 0 ? 'This week' : isoDay(start), avg, n: rpes.length };
  });

  return {
    hasSets: b.strengthSessions > 0,
    climbs: b.climbs,
    climbLine: b.climbs ? `Climbing counts for your lats, upper back, biceps and grip (${plural(b.climbDays, 'climbing day')} in 4 weeks), so they're never called low.` : '',
    low: b.low,
    areas: Object.entries(MUSCLES_BY_AREA).map(([area, ms]) => ({ area, muscles: ms.map(muscle) })),
    muscle,
    lifts: liftRows,
    effort,
    hasEffort: effort.some((w) => w.avg != null),
  };
}

/** The coach's numbers from a plan already loaded (the phone's). */
export function coachNumbersIn(model: Model, today: string): CoachNumbers {
  return coachNumbers({
    entries: model.entries,
    exercisesOf: (av) => model.EXV[av.exKey] || [],
    isDone: (av) => isDone(model, av),
    done: model.done,
    setLog: model.setLog,
    diary: model.DIARY as Record<string, { rpe?: number | null }>,
    catalog: [...(model.library || []), ...(model.builtins || [])],
    today,
  });
}

/** Which way effort is heading, in a line ("Up 2 weeks running."), or '' with fewer than two weeks to go on. */
export function effortTrend(effort: CoachNumbers['effort']): string {
  const known = effort.filter((w) => w.avg != null).map((w) => w.avg as number);
  let climbing = 0;
  for (let k = effort.length - 1; k > 0; k--) {
    const a = effort[k].avg;
    const b = effort[k - 1].avg;
    if (a == null || b == null || a <= b) break;
    climbing++;
  }
  if (known.length < 2) return '';
  if (climbing >= 2) return `Up ${climbing} weeks running.`;
  const [prev, last] = known.slice(-2);
  return last > prev ? 'Up a little from last week.' : last < prev ? 'Down from last week.' : 'Steady.';
}

/** Under Effort: the lighter week coming up, or how long since the last one. `range` writes a week ("Jan 4–10"). */
export function lighterLine(marks: { from: string; to: string }[], today: string, range: (from: string, to: string) => string): { line: string; ahead: boolean } {
  const ahead = marks.find((m) => m.to >= today);
  if (ahead) return { line: `${range(ahead.from, ahead.to)} is a lighter week.`, ahead: true };
  const past = marks.filter((m) => m.from <= today).sort((x, y) => (x.to < y.to ? 1 : -1))[0];
  if (!past) return { line: 'You haven’t had a lighter week yet.', ahead: false };
  const days = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  const since = Math.max(0, Math.floor((days(today) - days(past.to)) / (7 * 86_400_000)));
  return { line: since === 0 ? 'Your last lighter week just ended.' : `Your last lighter week was ${plural(since, 'week')} ago.`, ahead: false };
}
