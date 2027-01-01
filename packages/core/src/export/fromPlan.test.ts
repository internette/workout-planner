import { planFromRows } from '../plan/build';
import type { PlanRows } from '../plan/reads';
import { workoutsCsv } from './exportData';
import { exportInputFrom, exportSummary } from './fromPlan';

// docs/specs/profile-and-settings.md rule 11, Your data, made from the plan alone (the phone's Settings).

const TODAY = '2027-01-06';
const ALL = ['Lat Pulldown', 'Seated Row'];
const ex = (id: string, name: string) => ({ id, workout_id: 'w1', name, sets: 2, reps: 8, weight_value: 40, weight_unit: 'lb', rest_seconds: 60 });
function model(plan: unknown[]) {
  const rows = {
    workouts: [{ id: 'w1', name: 'Pull day', kind: 'lift', duration_minutes: 45 }],
    exercises: [ex('e1', 'Lat Pulldown'), ex('e2', 'Seated Row')],
    plan, diary: [], library: [], builtins: [], builtinWorkoutRows: [],
    repeatDaysProbe: { error: false }, weeksProbe: { error: false },
    programRows: [], blockRows: [], runRows: [], builtinProgramRows: [], profileRows: [], foundRows: null, charmRows: null,
  } as unknown as PlanRows;
  return planFromRows(rows, new Date(2027, 0, 6), '#D63479').model;
}
const done = (id: string, date: string) => ({ id, workout_id: 'w1', scheduled_date: date, status: 'completed', done_exercises: ALL });

describe('Your data from the plan (rule 11)', () => {
  it('says how many workouts are done and since when', () => {
    expect(exportSummary(model([done('a', '2026-09-14'), done('b', '2027-01-04'), { id: 'c', workout_id: 'w1', scheduled_date: '2027-01-08', status: 'planned' }]), TODAY)).toBe('2 workouts since Sep 2026');
    expect(exportSummary(model([]), TODAY)).toBe('No workouts done yet');
  });

  it('makes the spreadsheet with a row per set of each workout done, and counts the bests', () => {
    const input = exportInputFrom(model([done('a', '2027-01-04')]), TODAY);
    expect(input.bests).toEqual({ 'Lat Pulldown': 40, 'Seated Row': 40 });
    const lines = workoutsCsv(input).trim().split('\n');
    // A header, then two sets each of two exercises.
    expect(lines).toHaveLength(5);
  });
});
