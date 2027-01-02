import { planFromRows } from '../plan/build';
import type { PlanRows } from '../plan/reads';
import { widgetToday } from './today';
import { streakNow } from '../streak/now';

// docs/specs/phone-app.md rule 28 (widget option B, before a workout) and docs/specs/progress.md rules 1 and 4 (the
// streak): what the home screen widget says.

const TODAY = '2027-01-06'; // a Wednesday
const ex = (id: string, workout_id: string, name: string) => ({ id, workout_id, name, sets: 3, reps: 8, weight_value: 40, weight_unit: 'lb', rest_seconds: 60 });
const ALL = ['Lat Pulldown', 'Seated Row', 'Face Pull'];

function model(plan: unknown[]) {
  const rows = {
    workouts: [
      { id: 'w1', name: 'Pull day', kind: 'lift', duration_minutes: 45 },
      { id: 'w2', name: 'Easy spin', kind: 'ride', duration_minutes: 60, ride_distance_miles: 14 },
    ],
    exercises: [ex('e1', 'w1', 'Lat Pulldown'), ex('e2', 'w1', 'Seated Row'), ex('e3', 'w1', 'Face Pull')],
    plan, diary: [], library: [], builtins: [], builtinWorkoutRows: [],
    repeatDaysProbe: { error: false }, weeksProbe: { error: false },
    programRows: [], blockRows: [], runRows: [], builtinProgramRows: [], profileRows: [], foundRows: [], charmRows: [],
  } as unknown as PlanRows;
  return planFromRows(rows, new Date(2027, 0, 6), '#D63479').model;
}
const session = (id: string, date: string, extra: Record<string, unknown> = {}) => ({ id, workout_id: 'w1', scheduled_date: date, status: 'planned', ...extra });
const done = (id: string, date: string) => session(id, date, { done_exercises: ALL, status: 'completed' });

describe('before a workout', () => {
  it('says the day, the workout with its exercises and time, and Start', () => {
    const w = widgetToday(model([session('p1', TODAY)]), TODAY);
    expect(w).toMatchObject({ date: 'Today · Wed, Jan 6', title: 'Pull day', detail: '3 exercises · ~45 min', id: 'p1', button: 'Start', more: '' });
  });

  it('once something is ticked, says how far along and Keep going', () => {
    const w = widgetToday(model([session('p1', TODAY, { done_exercises: ['Lat Pulldown'] })]), TODAY);
    expect(w).toMatchObject({ detail: '1 of 3 done · ~45 min', button: 'Keep going' });
  });

  it('with two today, shows the one not done yet and how many more', () => {
    const w = widgetToday(model([done('p1', TODAY), session('p2', TODAY)]), TODAY);
    expect(w).toMatchObject({ id: 'p2', button: 'Start', more: '+ 1 more today' });
  });

  it('on a rest day, says so and has no button', () => {
    expect(widgetToday(model([]), TODAY)).toMatchObject({ title: 'Rest day', id: null, button: '' });
  });

  it('shows the week Sunday to Saturday, with today marked and each day as it stands', () => {
    const w = widgetToday(model([done('a', '2027-01-04'), session('b', '2027-01-05'), session('c', TODAY), session('d', '2027-01-08')]), TODAY);
    expect(w.week.map((d) => d.letter).join('')).toBe('SMTWTFS');
    // The week's shield covers Tuesday's miss; the widget draws a shielded day as a dash, as it does a missed one.
    expect(w.week.map((d) => d.status)).toEqual(['rest', 'done', 'shielded', 'planned', 'rest', 'planned', 'rest']);
    expect(w.week.findIndex((d) => d.today)).toBe(3);
  });
});

describe('the streak (progress rules 1 and 4)', () => {
  it('counts planned days all done in a row; rest days neither add nor break; today counts once done', () => {
    const plan = [done('a', '2027-01-01'), done('b', '2027-01-03'), done('c', '2027-01-05'), session('d', TODAY)];
    expect(streakNow(model(plan), TODAY)).toBe(3);
    expect(widgetToday(model(plan), TODAY).streak).toBe('3 day streak');
    expect(streakNow(model([...plan.slice(0, 3), done('d', TODAY)]), TODAY)).toBe(4);
  });

  it('the week’s free shield covers the first missed day, so it neither adds nor breaks', () => {
    // Sun 3rd done, Mon 4th missed (shielded), Tue 5th done.
    expect(streakNow(model([done('a', '2027-01-03'), session('b', '2027-01-04'), done('c', '2027-01-05')]), TODAY)).toBe(2);
  });

  it('a second missed day in the week breaks it, and none running says nothing', () => {
    const plan = [done('a', '2027-01-03'), session('b', '2027-01-04'), session('c', '2027-01-05')];
    expect(streakNow(model(plan), TODAY)).toBe(0);
    expect(widgetToday(model(plan), TODAY).streak).toBe('');
  });
});
