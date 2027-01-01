import { planFromRows } from '../plan/build';
import type { PlanRows } from '../plan/reads';
import { numbersPage } from './numbers';

// docs/specs/progress.md, How it works and rules 36–38: The numbers' Personal bests, All time with Sessions per week
// and this month, What you stuck with and How it feels, from the plan alone (for the phone).

const ALL = ['Lat Pulldown', 'Seated Row', 'Dead Hang'];
const ex = (id: string, name: string, x: Record<string, unknown> = {}) => ({ id, workout_id: 'w1', name, sets: 3, reps: 8, weight_value: 40, weight_unit: 'lb', rest_seconds: 60, ...x });

function model(plan: unknown[], today: string, extra: Partial<Record<keyof PlanRows, unknown>> = {}) {
  const rows = {
    workouts: [
      { id: 'w1', name: 'Pull day', kind: 'lift', duration_minutes: 45 },
      { id: 'r1', name: 'Easy ride', kind: 'ride', duration_minutes: 45, ride_distance_miles: 12 },
    ],
    exercises: [ex('e1', 'Lat Pulldown', { weight_value: 60 }), ex('e2', 'Seated Row'), ex('e3', 'Dead Hang', { weight_value: null, reps: null, hold_seconds: 45 })],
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

const WED = '2027-01-06';

describe('Personal bests (rule 38)', () => {
  it('lists the heaviest lifts, the longest holds, then the longest ride', () => {
    const v = numbersPage(
      model([done('a', '2027-01-04', { set_log: { 'Lat Pulldown': [{ w: 65, r: 8 }] } }), session('r', '2027-01-05', { workout_id: 'r1', status: 'completed' })], WED),
      WED,
    );
    expect(v.records.map((r) => [r.name, r.value])).toEqual([
      ['Lat Pulldown', '65 lb'],
      ['Seated Row', '40 lb'],
      ['Dead Hang', '45 sec'],
      ['Longest ride', '12 mi'],
    ]);
    expect(v.records[0].exerciseId).toBe('e1');
    expect(v.records[3].exerciseId).toBeNull();
  });

  it('is empty before anything is ticked', () => {
    expect(numbersPage(model([session('a', '2027-01-08')], WED), WED).records).toEqual([]);
  });

  it('leaves out sessions still ahead', () => {
    expect(numbersPage(model([done('a', '2027-01-08')], WED), WED).records).toEqual([]);
  });
});

describe('All time (rule 37)', () => {
  it('counts sessions done, the longest streak and the average a week since the first week', () => {
    const v = numbersPage(model([done('a', '2026-12-28'), done('b', '2026-12-29'), session('c', '2026-12-30'), done('d', '2027-01-04')], WED), WED);
    expect(v.allTime).toEqual([
      { label: 'Sessions', value: '3', unit: 'done' },
      { label: 'Longest streak', value: '3', unit: 'days' },
      { label: 'Average', value: '1.5', unit: 'a week' },
    ]);
  });

  it('shows a dash for the average before anything is done', () => {
    expect(numbersPage(model([], WED), WED).allTime[2].value).toBe('—');
  });

  it('says how this month is going', () => {
    const v = numbersPage(model([done('a', '2027-01-04'), session('b', '2027-01-20')], WED), WED);
    expect(v.month).toEqual({ label: 'January', meta: '1 of 2 done' });
    expect(numbersPage(model([], WED), WED).month.meta).toBe('nothing planned yet');
  });
});

describe('Sessions per week (rule 36)', () => {
  const plan = [done('a', '2026-12-28'), session('b', '2026-12-30', { done_exercises: ['Seated Row'] }), done('c', '2027-01-04')];

  it('draws the last eight weeks, this one last as Now, the busiest full height', () => {
    const v = numbersPage(model(plan, WED), WED);
    expect(v.chartRange).toBe('Last 8 weeks');
    expect(v.bars).toHaveLength(8);
    expect(v.bars[7]).toMatchObject({ week: 'Now', count: 1, height: 96, on: true });
    expect(v.bars[6]).toMatchObject({ week: 'Dec\n27', count: 1, aria: 'Last week, Dec 27 – Jan 2: 1 session done' });
    expect(v.bars[0]).toMatchObject({ count: 0, height: 4 });
    expect(v.caption).toBe('');
    expect(v.picked).toBeNull();
  });

  it('names a picked week and lists its sessions with how each stands', () => {
    const v = numbersPage(model(plan, WED), WED, 6);
    expect(v.caption).toBe('Last week · Dec 27 – Jan 2 · 1 of 2 sessions done');
    expect(v.picked?.sessions.map((s) => [s.day, s.status, s.tone])).toEqual([
      ['MON 28', 'Done', 'accent'],
      ['WED 30', 'Partly done', 'neutral'],
    ]);
  });

  it('says a picked week with nothing planned was a rest week', () => {
    const v = numbersPage(model(plan, WED), WED, 2);
    expect(v.picked?.empty).toBe(true);
    expect(v.caption).toMatch(/ · nothing planned$/);
  });
});

describe('How it feels', () => {
  it('splits the Chronicle moods, all time', () => {
    const v = numbersPage(
      model([done('a', '2027-01-04'), done('b', '2027-01-05'), done('c', '2027-01-06')], WED, {
        diary: [
          { id: 'x', plan_entry_id: 'a', mood: 'happy', body: '' },
          { id: 'y', plan_entry_id: 'b', mood: 'happy', body: '' },
          { id: 'z', plan_entry_id: 'c', mood: 'sad', body: '' },
        ],
      }),
      WED,
    );
    expect(v.moods).toEqual([
      { name: 'Happy', pct: 67 },
      { name: 'Neutral', pct: 0 },
      { name: 'Sad', pct: 33 },
      { name: 'Mad', pct: 0 },
    ]);
  });

  it('is empty with no moods yet', () => {
    expect(numbersPage(model([], WED), WED).moods).toEqual([]);
  });
});
