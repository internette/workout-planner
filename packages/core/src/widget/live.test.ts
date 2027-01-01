import { planFromRows } from '../plan/build';
import type { PlanRows } from '../plan/reads';
import { sessionFrom, type LiveState } from '../session/live';
import { applyPresses, widgetLive, widgetPresses } from './live';

// docs/specs/phone-app.md rule 29 (widget option B, during a workout): the current set with Done set, the sets it
// leads to, and Done set pressed on the widget done for real in the app, at the time it was pressed.

const ex = (id: string, name: string, extra: Record<string, unknown> = {}) => ({ id, workout_id: 'w1', name, sets: 2, reps: 10, weight_value: 40, weight_unit: 'lb', rest_seconds: 60, ...extra });
function list() {
  const rows = {
    workouts: [{ id: 'w1', name: 'Pull day', kind: 'lift', duration_minutes: 45 }],
    exercises: [ex('e1', 'Lat Pulldown'), ex('e2', 'Seated Row', { weight_value: 50, reps: 8 })],
    plan: [{ id: 'p1', workout_id: 'w1', scheduled_date: '2027-01-06', status: 'planned' }],
    diary: [], library: [], builtins: [], builtinWorkoutRows: [], repeatDaysProbe: { error: false }, weeksProbe: { error: false },
    programRows: [], blockRows: [], runRows: [], builtinProgramRows: [], profileRows: [], foundRows: [], charmRows: [],
  } as unknown as PlanRows;
  const m = planFromRows(rows, new Date(2027, 0, 6), '#D63479').model;
  return m.EXV[m.entries[0].av.exKey];
}
const T = Date.UTC(2027, 0, 6, 18, 0, 0);
const started = (l = list()): LiveState => ({ ...sessionFrom(l, [], {}), clock: { elapsed: 0, runningSince: T } });

it('shows nothing before the workout clock starts', () => {
  expect(widgetLive('p1', 'Pull day', list(), sessionFrom(list(), [], {}), T, true)).toBeNull();
});

it('lists the current set and each one Done set leads to, with the rest after each', () => {
  const w = widgetLive('p1', 'Pull day', list(), started(), T + 18 * 60000, true)!;
  expect(w.minutes).toBe(18);
  expect(w.startedAt).toBe(T);
  expect(w.sets.map((x) => [x.name, x.label, x.logged.replace(/\u00a0/g, ' ')])).toEqual([
    ['Lat Pulldown', 'Set 1 of 2', '40 lb × 10'],
    ['Lat Pulldown', 'Set 2 of 2', '40 lb × 10'],
    ['Seated Row', 'Set 1 of 2', '50 lb × 8'],
    ['Seated Row', 'Set 2 of 2', '50 lb × 8'],
  ]);
  expect(w.sets[0].rest).toBe(60);
  expect(w.sets[3].rest).toBe(0);
});

it('reads back only presses for this workout', () => {
  expect(widgetPresses({ live: { id: 'p1', pressed: [T, 'x', T + 1] } }, 'p1')).toEqual([T, T + 1]);
  expect(widgetPresses({ live: { id: 'p2', pressed: [T] } }, 'p1')).toEqual([]);
  expect(widgetPresses(null, 'p1')).toEqual([]);
});

it('does each press for real at its time: sets logged, the exercise ticked once its sets are done, rest from the last press', () => {
  const l = list();
  const out = applyPresses(started(l), 'p1', l, [T + 60000, T + 150000], T + 160000, true);
  expect(out.done).toBe(2);
  expect(out.s.done).toEqual(['Lat Pulldown']);
  expect(out.ticks?.names).toEqual(['Lat Pulldown']);
  expect(out.s.setLog['Lat Pulldown']).toHaveLength(2);
  // Rest after the second press: 60 seconds from when it was pressed.
  expect(out.s.rest?.endsAt).toBe(T + 150000 + 60000);
});

it('a rest that ran out before the app opened is over', () => {
  const l = list();
  expect(applyPresses(started(l), 'p1', l, [T + 60000], T + 10 * 60000, true).s.rest).toBeNull();
});
