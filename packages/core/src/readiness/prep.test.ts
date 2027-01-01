// docs/specs/coach.md, Readiness, rules 42 and 43.
import { daysText, prepDose, prepPlan, trainDays } from './prep';
import type { PlannedWorkout } from './moveUp';

const planned: PlannedWorkout[] = [
  { iso: '2026-12-22', entryId: 'tue1', name: 'Legs', exercises: ['Squat'] },
  { iso: '2026-12-24', entryId: 'thu1', name: 'Pull day', exercises: ['Wall Sit'] },
  { iso: '2026-12-29', entryId: 'tue2', name: 'Legs', exercises: [] },
  { iso: '2027-01-12', entryId: 'late', name: 'Legs', exercises: [] },
];

describe('Build my prep', () => {
  it('finds the weekdays already trained up to the date', () => {
    expect(trainDays(planned, '2026-12-19', '2027-01-10')).toEqual([2, 4]);
    expect(daysText([4, 2])).toBe('Tue and Thu');
  });
  it('puts each exercise into the planned workouts on its days through the date, not where it already is', () => {
    const plan = prepPlan([{ exercise: 'Wall Sit', sets: 3, seconds: 45, days: [2, 4] }], planned, '2026-12-19', '2027-01-10');
    expect(plan.items[0].entryIds).toEqual(['tue1', 'tue2']);
    expect(plan.workouts).toBe(2);
    expect(prepDose(plan.items[0])).toBe('Wall Sit 3 × 45 sec');
  });
});
