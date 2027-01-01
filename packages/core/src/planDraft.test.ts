import { checkPlan, DEFAULT_ZONE, PLAN_LIMITS, shortDate } from './planDraft';

// docs/specs/assistant-plans.md: a plan Claude or ChatGPT sends is checked before it's saved as a draft; problems go
// back worded for the assistant to fix.

const TODAY = '2026-12-11';
const lift = (over: Record<string, unknown> = {}) => ({ date: '2026-12-14', name: 'Legs', kind: 'lift', exercises: [{ name: 'Squat', sets: 3, reps: 8, weight_lb: 95 }], ...over });

describe('checkPlan', () => {
  it('returns a clean plan, sorted by date', () => {
    const r = checkPlan({ workouts: [lift({ date: '2026-12-16', name: 'Push' }), lift()] }, TODAY);
    expect('plan' in r && r.plan.workouts.map((w) => w.name)).toEqual(['Legs', 'Push']);
  });

  it('needs at least one workout', () => {
    expect(checkPlan({ workouts: [] }, TODAY)).toEqual({ problems: ['workouts must be a list with at least one workout.'] });
    expect(checkPlan(null, TODAY)).toHaveProperty('problems');
  });

  it('says what is wrong, by where it is', () => {
    const r = checkPlan({ workouts: [lift({ name: '', date: '14/12/2026', kind: 'swim' })] }, TODAY);
    expect(r).toEqual({
      problems: ['workouts[0].name is missing.', 'workouts[0].date must be a real date written YYYY-MM-DD.', 'workouts[0].kind must be "lift", "ride" or "run".'],
    });
  });

  it('allows yesterday (time zones) but not earlier, and up to about a year ahead', () => {
    expect(checkPlan({ workouts: [lift({ date: '2026-12-10' })] }, TODAY)).toHaveProperty('plan');
    expect(checkPlan({ workouts: [lift({ date: '2026-12-09' })] }, TODAY)).toEqual({ problems: ['workouts[0].date 2026-12-09 has already gone by (today is 2026-12-11).'] });
    expect(checkPlan({ workouts: [lift({ date: '2028-01-20' })] }, TODAY)).toEqual({ problems: ['workouts[0].date 2028-01-20 is more than a year away.'] });
  });

  it('needs exercises for a lift, with whole sets and reps', () => {
    expect(checkPlan({ workouts: [lift({ exercises: [] })] }, TODAY)).toEqual({ problems: ['workouts[0].exercises must list at least one exercise for a lift.'] });
    const r = checkPlan({ workouts: [lift({ exercises: [{ name: 'Squat', sets: 2.5, reps: 0 }] })] }, TODAY);
    expect(r).toEqual({
      problems: ['workouts[0].exercises[0].sets must be a whole number from 1 to 20.', 'workouts[0].exercises[0].reps must be a whole number from 1 to 200 (for a timed hold, the seconds).'],
    });
  });

  it('leaves the weight out for bodyweight', () => {
    const r = checkPlan({ workouts: [lift({ exercises: [{ name: 'Push-up', sets: 3, reps: 10, weight_lb: 0 }] })] }, TODAY);
    expect('plan' in r && r.plan.workouts[0].exercises).toEqual([{ name: 'Push-up', sets: 3, reps: 10 }]);
  });

  it('needs minutes for a ride or run, and gives it the default effort', () => {
    expect(checkPlan({ workouts: [{ date: '2026-12-14', name: 'Ride', kind: 'ride' }] }, TODAY)).toEqual({ problems: ['workouts[0].minutes is needed for a ride.'] });
    const r = checkPlan({ workouts: [{ date: '2026-12-14', name: 'Ride', kind: 'ride', minutes: 45, ride: { miles: 12 } }] }, TODAY);
    expect('plan' in r && r.plan.workouts[0].ride).toEqual({ miles: 12, zone: DEFAULT_ZONE });
  });

  it('keeps a stretch over yoga when both are said', () => {
    const r = checkPlan({ workouts: [lift({ stretch: true, yoga: true })] }, TODAY);
    expect('plan' in r && r.plan.workouts[0]).toMatchObject({ stretch: true });
    expect('plan' in r && r.plan.workouts[0].yoga).toBeUndefined();
  });

  it('holds to the limits', () => {
    const many = Array.from({ length: PLAN_LIMITS.workouts + 1 }, () => lift());
    expect((checkPlan({ workouts: many }, TODAY) as { problems: string[] }).problems[0]).toBe('A plan can have at most 120 workouts; this one has 121.');
    const r = checkPlan({ workouts: [lift({ name: 'x'.repeat(100) })] }, TODAY);
    expect('plan' in r && r.plan.workouts[0].name).toHaveLength(PLAN_LIMITS.name);
  });
});

describe('shortDate', () => {
  it('says a date as "Mon, Dec 14"', () => {
    expect(shortDate('2026-12-14')).toBe('Mon, Dec 14');
  });
});
