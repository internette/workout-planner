import { planFromRows } from '../plan/build';
import type { PlanRows } from '../plan/reads';
import { monthView, weekView } from './week';

// docs/specs/calendar.md, Week view (rules 13–18) and Month view (rules 18a–22), as the phone draws them.

const TODAY = '2027-01-06'; // a Wednesday
const ex = (id: string, workout_id: string, name: string) => ({ id, workout_id, name, sets: 3, reps: 8, weight_value: 40, weight_unit: 'lb', rest_seconds: 60 });

function model(over: Partial<PlanRows> = {}) {
  const rows = {
    workouts: [
      { id: 'w1', name: 'Pull day', kind: 'lift', duration_minutes: 45 },
      { id: 'w2', name: 'Easy spin', kind: 'ride', duration_minutes: 60, ride_distance_miles: 14, ride_elevation_ft: 600 },
      { id: 'w3', name: 'Big day', kind: 'lift' },
    ],
    exercises: [
      ex('e1', 'w1', 'Lat Pulldown'), ex('e2', 'w1', 'Seated Row'), ex('e3', 'w1', 'Face Pull'),
      ...['A', 'B', 'C', 'D', 'E', 'F'].map((n, i) => ex('b' + i, 'w3', 'Move ' + n)),
    ],
    plan: [], diary: [], library: [], builtins: [], builtinWorkoutRows: [],
    repeatDaysProbe: { error: false }, weeksProbe: { error: false },
    programRows: [], blockRows: [], runRows: [], builtinProgramRows: [], profileRows: [], foundRows: [], charmRows: [],
    ...over,
  } as PlanRows;
  return planFromRows(rows, new Date(2027, 0, 6), '#D63479').model;
}
const session = (id: string, workout_id: string, scheduled_date: string, extra: Record<string, unknown> = {}) => ({ id, workout_id, scheduled_date, status: 'planned', ...extra });

const ALL = { done_exercises: ['Lat Pulldown', 'Seated Row', 'Face Pull'] };

describe('the Week view (rules 14–18)', () => {
  it('has a row per workout, says how each went, and folds rest days gone by into one line', () => {
    // Sun Jan 3 – Sat Jan 9; today is Wed Jan 6.
    const v = weekView(
      model({ plan: [session('p1', 'w1', '2027-01-03', ALL), session('p2', 'w1', '2027-01-06'), session('p3', 'w1', '2027-01-08')] }),
      TODAY,
      TODAY,
    );
    const labels = v.rows.map((r) => r.label);
    expect(labels).toEqual(['SUN 3', 'MON 4 – TUE 5', 'WED 6 · TODAY', 'THU 7', 'FRI 8', 'SAT 9']);
    const rest = v.rows[1];
    expect(rest).toMatchObject({ kind: 'rest', days: 2, addIso: null });
    // Today and days ahead keep their own line, with Add.
    expect(v.rows[3]).toMatchObject({ kind: 'rest', days: 1, addIso: '2027-01-07' });
    expect(v.rows[0]).toMatchObject({ kind: 'workout', status: 'Done', meta: '3 exercises' });
    expect(v.rows[2]).toMatchObject({ kind: 'workout', status: '', today: true });
  });

  it('says Partly done or Not done for a day gone by, and nothing for one to come', () => {
    const v = weekView(
      model({ plan: [session('p1', 'w1', '2027-01-04', { done_exercises: ['Lat Pulldown'] }), session('p2', 'w1', '2027-01-05'), session('p3', 'w1', '2027-01-09')] }),
      TODAY,
      TODAY,
    );
    const words = v.rows.filter((r) => r.kind === 'workout').map((r) => (r.kind === 'workout' ? r.status : ''));
    expect(words).toEqual(['Partly done', 'Not done', '']);
  });

  it('says Shield used by a miss the week’s free shield covers, and the workout still says Not done (rule 15a)', () => {
    const v = weekView(model({ plan: [session('p1', 'w1', '2027-01-04'), session('p2', 'w1', '2027-01-05')] }), TODAY, TODAY);
    const rows = v.rows.filter((r) => r.kind === 'workout');
    expect(rows.map((r) => (r.kind === 'workout' ? [r.status, r.shielded] : null))).toEqual([['Not done', true], ['Not done', false]]);
  });

  it('shows a day with several workouts once, on its first row', () => {
    const v = weekView(model({ plan: [session('p1', 'w1', TODAY), session('p2', 'w2', TODAY)] }), TODAY, TODAY);
    const rows = v.rows.filter((r) => r.kind === 'workout');
    expect(rows.map((r) => (r.kind === 'workout' ? r.showLabel : null))).toEqual([true, false]);
  });

  it('is sealed once every workout is done, with See your week only for the week today is in', () => {
    const plan = [session('p1', 'w1', '2027-01-04', ALL), session('p2', 'w1', '2027-01-05', ALL)];
    expect(weekView(model({ plan }), TODAY, TODAY).sealed).toEqual({ note: 'All 2 sessions done. Every quest this week is cleared.', thisWeek: true });
    expect(weekView(model({ plan }), TODAY, '2027-01-12').sealed).toMatchObject({ thisWeek: false });
  });

  it('is empty with nothing planned, and can be pushed back only with something still to do', () => {
    const none = weekView(model(), TODAY, TODAY);
    expect(none.empty).toBe(true);
    expect(none.canPush).toBe(false);
    // A week gone by can't be pushed back.
    expect(weekView(model({ plan: [session('p1', 'w1', '2027-01-04')] }), '2027-01-04', '2027-01-12').canPush).toBe(false);
  });

  it('names another month beside its day', () => {
    const v = weekView(model(), '2027-01-01', TODAY);
    expect(v.rows[0].label).toBe('SUN DEC 27 – SAT 2');
  });
});

describe('the Month view (rules 19–20a)', () => {
  it('marks each day: done, partly, missed, planned or rest; today stays planned', () => {
    const v = monthView(
      model({ plan: [session('p1', 'w1', '2027-01-04', ALL), session('p2', 'w1', '2027-01-05', { done_exercises: ['Lat Pulldown'] }), session('p3', 'w1', '2027-01-02'), session('p4', 'w1', TODAY), session('p5', 'w1', '2027-01-20')] }),
      TODAY,
      TODAY,
    );
    const dot = (day: number) => v.cells.find((c) => c.day === day)!.dot;
    // The miss on Jan 2 is the week's one free streak shield, so it shows a shield (rule 20).
    expect([dot(4), dot(5), dot(2), dot(6), dot(20), dot(7)]).toEqual(['done', 'partly', 'shielded', 'planned', 'planned', 'rest']);
    expect(v.cells.find((c) => c.day === 2)!.words).toBe('missed, shielded');
    expect(v.cells.find((c) => c.day === 5)!.words).toBe('partly done, 1 of 3 exercises done');
    expect(v.cells.find((c) => c.day === 6)!.words).toBe('planned, today');
    // January 2027 starts on a Friday: five blanks first.
    expect(v.cells.slice(0, 5).every((c) => c.blank)).toBe(true);
    expect([v.done, v.doneUnit]).toEqual(['1', 'of 5 done in January']);
    expect(v.key.map(([, n]) => n)).toEqual(['Planned', 'Done', 'Partly', 'Not done', 'Shield used', 'Rest']);
    expect(monthView(model({ plan: [session('p1', 'w1', TODAY)] }), TODAY, TODAY).key.map(([, n]) => n)).not.toContain('Shield used');
  });

  it('says nothing planned yet for an empty month', () => {
    const v = monthView(model(), TODAY, TODAY);
    expect([v.empty, v.done, v.doneUnit]).toEqual([true, '—', 'nothing planned yet']);
  });
});
