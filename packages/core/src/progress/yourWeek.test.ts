import { planFromRows } from '../plan/build';
import type { PlanRows } from '../plan/reads';
import { calendarRowOf, yourWeek } from './yourWeek';

// docs/specs/progress.md: the streak (rules 1–3), its shield (rules 4–5), the week in review (13–16), a week with
// nothing planned (17) and This week's line (35), worked out from the plan alone for the phone's Progress.

const ALL = ['Lat Pulldown', 'Seated Row', 'Face Pull'];
const ex = (id: string, name: string, weight = 40) => ({ id, workout_id: 'w1', name, sets: 3, reps: 8, weight_value: weight, weight_unit: 'lb', rest_seconds: 60 });

function model(plan: unknown[], today: string, extra: Partial<Record<keyof PlanRows, unknown>> = {}) {
  const rows = {
    workouts: [{ id: 'w1', name: 'Pull day', kind: 'lift', duration_minutes: 45 }],
    exercises: [ex('e1', 'Lat Pulldown'), ex('e2', 'Seated Row'), ex('e3', 'Face Pull')],
    plan, diary: [], library: [], builtins: [], builtinWorkoutRows: [],
    repeatDaysProbe: { error: false }, weeksProbe: { error: false },
    programRows: [], blockRows: [], runRows: [], builtinProgramRows: [], profileRows: [], foundRows: null, charmRows: null,
    ...extra,
  } as unknown as PlanRows;
  const [y, m, d] = today.split('-').map(Number);
  return planFromRows(rows, new Date(y, m - 1, d), '#D63479').model;
}
const session = (id: string, date: string, x: Record<string, unknown> = {}) => ({ id, workout_id: 'w1', scheduled_date: date, status: 'planned', ...x });
const done = (id: string, date: string, x: Record<string, unknown> = {}) => session(id, date, { done_exercises: ALL, status: 'completed', ...x });

// Wednesday Jan 6 2027: this week runs Sunday Jan 3 to Saturday Jan 9.
const WED = '2027-01-06';

describe('the streak (rules 1–3)', () => {
  it('counts days with everything done, and says today is done', () => {
    const v = yourWeek(model([done('a', '2027-01-04'), done('b', '2027-01-06')], WED), WED);
    expect(v.streak.title).toBe('2 day streak');
    expect(v.streak.note).toBe('Today is done. Shield ready this week.');
  });

  it('asks for today’s quest, and holds on a rest day', () => {
    const waiting = yourWeek(model([done('a', '2027-01-04'), session('b', '2027-01-06')], WED), WED);
    expect(waiting.streak.note).toBe('Today’s quest is waiting. Finish it to reach 2. Shield ready this week.');
    const rest = yourWeek(model([done('a', '2027-01-04')], WED), WED);
    expect(rest.streak.note).toBe('Rest day — the streak holds. Shield ready this week.');
  });

  it('says how to start one, with no shield line, when there is no streak', () => {
    const v = yourWeek(model([session('a', '2027-01-08')], WED), WED);
    expect(v.streak.title).toBe('0 day streak');
    expect(v.streak.note).toBe('Finish everything planned for a day to start one.');
    expect(v.streak.empty).toBe(true);
  });

  it('draws a dot for each recent training day: done, partly, missed, shielded, and today still to do', () => {
    const v = yourWeek(
      model(
        [
          session('m1', '2026-12-28'), // missed, Monday last week: that week's shield
          session('m2', '2026-12-29'), // missed, no shield left that week
          session('p', '2027-01-04', { done_exercises: ['Lat Pulldown'] }), // partly done: this week's shield covers it
          done('d', '2027-01-05'),
          session('t', '2027-01-06'),
        ],
        WED,
      ),
      WED,
    );
    expect(v.streak.ticks.map((x) => x.dot)).toEqual(['shielded', 'missed', 'partly', 'done', 'planned']);
    expect(v.streak.ticks[4]).toMatchObject({ day: 'Wed', num: 6, today: true, aria: 'Wednesday 6: today, still to do' });
    expect(v.streak.ticks[0].aria).toBe('Monday 28: missed, shielded');
    expect(v.streak.ticksLabel).toBe('Last 5 training days');
  });
});

describe('the shield (rules 4–5)', () => {
  it('says which day this week’s shield kept', () => {
    const v = yourWeek(model([done('a', '2027-01-01'), session('b', '2027-01-04'), done('c', '2027-01-05')], WED), WED);
    expect(v.streak.title).toBe('2 day streak');
    expect(v.streak.note).toBe('Rest day — the streak holds. Shield used on Monday.');
  });
});

describe('This week (rules 17 and 35)', () => {
  it('counts done, partly, not done and to go, with a bar of the first three', () => {
    const v = yourWeek(
      model([done('a', '2027-01-03'), session('b', '2027-01-04', { done_exercises: ['Face Pull'] }), session('c', '2027-01-05'), session('d', '2027-01-06')], WED),
      WED,
    );
    expect(v.streakIn).toBe('week');
    expect(v.thisWeek?.eyebrow).toBe('This week · Jan 3–9');
    expect(v.thisWeek?.parts).toEqual([
      { n: 1, label: 'done' },
      { n: 1, label: 'partly' },
      { n: 1, label: 'not done' },
      { n: 1, label: 'to go' },
    ]);
    expect(v.thisWeek?.segments).toEqual([
      { kind: 'done', pct: 25 },
      { kind: 'partly', pct: 25 },
      { kind: 'missed', pct: 25 },
    ]);
  });

  it('shows nothing about a week with nothing planned, and the streak stands alone', () => {
    const v = yourWeek(model([done('a', '2026-12-30')], WED), WED);
    expect(v.thisWeek).toBeNull();
    expect(v.streakIn).toBe('alone');
  });

  it('spans two months in the eyebrow', () => {
    const v = yourWeek(model([session('a', '2026-12-31')], '2026-12-30'), '2026-12-30');
    expect(v.thisWeek?.eyebrow).toBe('This week · Dec 27 – Jan 2');
  });
});

describe('the week in review (rules 13–16)', () => {
  it('sums up this week on Saturday, in This week’s place', () => {
    const SAT = '2027-01-09';
    const v = yourWeek(model([done('a', '2027-01-04'), session('b', '2027-01-06')], SAT), SAT);
    expect(v.review?.eyebrow).toBe('Your week · Jan 3–9');
    expect(v.review?.title).toBe('1 of 2 sessions done');
    expect(v.review?.wins.map((w) => w.label)).toContain('XP');
    expect(v.streakIn).toBe('review');
    expect(v.thisWeek).toBeNull();
  });

  it('sums up last week on Sunday, and This week still follows', () => {
    const SUN = '2027-01-10';
    const v = yourWeek(model([session('a', '2027-01-06'), session('b', '2027-01-11')], SUN), SUN);
    expect(v.review?.eyebrow).toBe('Last week · Jan 3–9');
    expect(v.review?.note).toBe('Every session counts.');
    expect(v.thisWeek?.eyebrow).toBe('This week · Jan 10–16');
  });

  it('names a new best: a heavier weight than every earlier session', () => {
    const SAT = '2027-01-09';
    const heavier = [ex('e1', 'Lat Pulldown', 40), ex('e2', 'Seated Row'), ex('e3', 'Face Pull')];
    const v = yourWeek(
      model([done('a', '2027-01-01'), done('b', '2027-01-05')], SAT, {
        exercises: heavier,
        plan: [done('a', '2027-01-01'), done('b', '2027-01-05', { set_log: { 'Lat Pulldown': [{ w: 45, r: 8 }] } })],
      }),
      SAT,
    );
    const best = v.review?.wins.find((w) => w.label === 'New bests');
    expect(best?.note).toBe('Lat Pulldown 45 lb, was 40 lb');
  });

  it('gives a check that turned Ready that week its own tile', () => {
    const SAT = '2027-01-09';
    const check = { id: 'c', type: 'own' as const, name: 'Ski season', setOn: '2026-12-01', readyOn: '2027-01-07' };
    const v = yourWeek(model([done('a', '2027-01-04')], SAT), SAT, [check]);
    expect(v.review?.wins.find((w) => w.label === 'Ready')?.value).toBe('Ski season');
  });

  it('isn’t shown midweek, or for a week with nothing planned', () => {
    expect(yourWeek(model([done('a', '2027-01-04')], WED), WED).review).toBeNull();
    const SUN = '2027-01-10';
    expect(yourWeek(model([session('a', '2027-01-11')], SUN), SUN).review).toBeNull();
  });
});

describe('Look back', () => {
  it('counts Chronicle entries', () => {
    const one = yourWeek(model([done('a', '2027-01-04')], WED, { diary: [{ id: 'x', plan_entry_id: 'a', mood: 'great', body: 'Good' }] }), WED);
    expect(one.chronicle).toBe('1 entry');
    const v = yourWeek(model([done('a', '2027-01-04')], WED), WED);
    expect(v.chronicle).toBe('0 entries');
    expect(v.dateLine).toBe('Wed, Jan 6');
  });
});

describe('the Calendar row (rules 8–12)', () => {
  it('shows the streak and a ready shield on other days', () => {
    expect(calendarRowOf(model([done('a', '2027-01-04'), done('b', '2027-01-05')], WED), WED)).toEqual({ title: '2 day streak', meta: 'Shield ready this week' });
  });

  it('names the day this week’s shield covered', () => {
    const r = calendarRowOf(model([done('a', '2027-01-04'), session('m', '2027-01-05'), done('b', '2027-01-06')], WED), WED);
    expect(r).toEqual({ title: '2 day streak', meta: 'Shield used on Tuesday' });
  });

  it('has no row with no streak', () => {
    expect(calendarRowOf(model([session('a', '2027-01-08')], WED), WED)).toBeNull();
  });

  it('sums up this week on Saturday and last week on Sunday', () => {
    const plan = [done('a', '2027-01-04'), session('m', '2027-01-05'), done('b', '2027-01-06'), done('c', '2027-01-09')];
    expect(calendarRowOf(model(plan, '2027-01-09'), '2027-01-09')).toEqual({ eyebrow: 'Your week in review', title: '3 of 4 sessions done', meta: '3 day streak' });
    const sun = calendarRowOf(model(plan, '2027-01-10'), '2027-01-10');
    expect(sun).toEqual({ eyebrow: 'Your week in review', title: 'Last week: 3 of 4 sessions done', meta: '3 day streak' });
  });

  it('asks to start a streak on a weekend without one', () => {
    const r = calendarRowOf(model([session('m', '2027-01-05')], '2027-01-09'), '2027-01-09');
    expect(r).toEqual({ eyebrow: 'Your week in review', title: '0 of 1 session done', meta: 'Finish everything planned for a day to start a streak.' });
  });
});
