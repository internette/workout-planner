import type { Ctx } from '../planner/store/types';
import { idOf, isoOf, numericOnly } from '@/frontend/shared/helpers';
import { heaviest } from '@/frontend/features/session/setLog';
import { exerciseIdByName as exerciseIdOf } from '@/frontend/features/spellbook/exerciseId';
import { MUSCLES_BY_AREA, areaOfMuscle } from '@/shared/muscles';
import { CLIMBING_MUSCLES, LOW_PER_WEEK, countBalance, exercisesFor, isClimbing, perWeek, type BalanceSession } from '@/shared/muscleBalance';
import { parseSets } from '@/frontend/data/planner/convert';

// The Coach page (Progress → the check-in card → See the breakdown): the numbers the coach reads, counted here from
// what's already loaded, so they're always up to date and never use a coach request. Sets per muscle over the last
// four weeks (counted as the coach counts them, in shared/muscleBalance.ts), the main lifts from the start of those
// weeks to now, and how hard each week felt.

const isoPlus = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  return isoOf(new Date(y, m - 1, d + n));
};
const mondayOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return isoOf(new Date(y, m - 1, d - ((dt.getDay() + 6) % 7)));
};
const shortDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
const plural = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');

export function coachVals(ctx: Ctx) {
  const { logic, st, instList, isDoneEntry, ENTRIES, nowDate } = ctx;
  const isCoach = st.screen === 'coach';
  const base = {
    isCoach,
    goCoach: () => logic.nav({ screen: 'coach', monthOpen: false }),
  };
  if (!isCoach) return { ...base, coach: null };

  const today = isoOf(nowDate);
  const from = isoPlus(today, -28);
  const entries = logic.model.entries.filter((x) => x.iso >= from);
  const exercisesOf = (av: (typeof entries)[number]['av']) => instList(av.exKey, idOf(av));

  // Every session in the four weeks and the week ahead, as the shared counting reads them.
  const sessions: BalanceSession[] = entries
    .filter((x) => x.iso <= isoPlus(today, 7))
    .map((x) => {
      const id = idOf(x.av);
      const ticked = (st.done || {})[id] || [];
      const logged = (st.setLog || {})[id] || {};
      return {
        date: x.iso,
        workout: x.av.name,
        done: isDoneEntry(x.av),
        strength: !x.av.ride && !x.av.warmup && !x.av.stretch && !x.av.yoga,
        exercises: exercisesOf(x.av).map((e) => ({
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
    const hit = logic.model.entries.find(
      (x) =>
        x.iso >= today &&
        !isDoneEntry(x.av) &&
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
  const catalog = [...(logic.model.library || []), ...(logic.model.builtins || [])];

  const muscle = (name: string) => {
    const sets = b.sets[name] ?? 0;
    const climbing = b.climbs && CLIMBING_MUSCLES.includes(name);
    // Every muscle under the line is marked here, not only the three lowest the coach is told about.
    const low = b.strengthSessions > 0 && !climbing && (perWeek(sets) < LOW_PER_WEEK || !b.recent[name]);
    const fed = b.fedBy[name] || [];
    const target = low ? targetFor(name) : null;
    return {
      name,
      sets,
      perWeek: perWeek(sets),
      low,
      climbing,
      stretched: b.stretched[name] || 0,
      // What the sheet says about it, in a line.
      line: !sets
        ? 'No sets in 4 weeks.'
        : `${plural(sets, 'set')} in 4 weeks, about ${perWeek(sets)} a week${!b.recent[name] ? ', none in the last 2 weeks' : ''}.`,
      fedBy: fed.slice(0, 6).map((f) => ({ name: f.name, sets: plural(f.sets, 'set') })),
      // For a low one: a few to add, and where.
      ideas: low ? exercisesFor(name, catalog, b.done, 3).map((e) => ({ name: e.name, sets: e.sets, equipment: e.equipment })) : [],
      target,
    };
  };

  // The main lifts: each exercise with a weight, done in at least two sessions, from its first to its latest.
  const lifts: Record<string, { first: number; last: number; n: number }> = {};
  entries
    .filter((x) => x.iso <= today && !x.av.ride && isDoneEntry(x.av))
    .forEach((x) => {
      const id = idOf(x.av);
      const ticked = (st.done || {})[id] || [];
      const logged = (st.setLog || {})[id] || {};
      exercisesOf(x.av).forEach((e) => {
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
    .sort((a, b2) => Math.abs(b2[1].last - b2[1].first) - Math.abs(a[1].last - a[1].first) || b2[1].n - a[1].n || a[0].localeCompare(b2[0]))
    .slice(0, 6)
    .map(([name, l]) => {
      const diff = Math.round((l.last - l.first) * 10) / 10;
      const id = exerciseIdOf(logic.model, ctx.EX, name);
      return {
        name,
        span: l.first === l.last ? l.last + ' lb' : l.first + ' → ' + l.last + ' lb',
        change: diff > 0 ? '+' + diff : diff < 0 ? '−' + Math.abs(diff) : 'same',
        up: diff > 0,
        open: id ? () => logic.nav({ screen: 'exercise', exerciseId: id, historyAll: false }) : null,
      };
    });

  // How hard each of the last four weeks felt: the average effort written in the Chronicle.
  const isoOfEntry = new Map(logic.model.entries.map((x) => [idOf(x.av), x.iso]));
  const thisMonday = mondayOf(today);
  const weeks = [3, 2, 1, 0].map((k) => {
    const start = isoPlus(thisMonday, -7 * k);
    const end = isoPlus(start, 6);
    const rpes = Object.entries(ENTRIES as Record<string, { rpe?: number }>)
      .filter(([id, e]) => {
        const iso = isoOfEntry.get(id);
        return !!iso && iso >= start && iso <= end && !!e.rpe;
      })
      .map(([, e]) => e.rpe as number);
    const avg = rpes.length ? Math.round((rpes.reduce((a, n) => a + n, 0) / rpes.length) * 10) / 10 : null;
    return { label: k === 0 ? 'This week' : shortDate(start), avg, n: rpes.length };
  });

  return {
    ...base,
    coach: {
      hasSets: b.strengthSessions > 0,
      climbs: b.climbs,
      climbLine: b.climbs
        ? `Climbing counts for your lats, upper back, biceps and grip (${plural(b.climbDays, 'climbing day')} in 4 weeks), so they're never called low.`
        : '',
      low: b.low,
      areas: Object.entries(MUSCLES_BY_AREA).map(([area, ms]) => ({ area, muscles: ms.map(muscle) })),
      muscle,
      lifts: liftRows,
      effort: weeks,
      hasEffort: weeks.some((w) => w.avg != null),
    },
  };
}

export type CoachVals = ReturnType<typeof coachVals>;
export type CoachMuscle = ReturnType<NonNullable<CoachVals['coach']>['muscle']>;
