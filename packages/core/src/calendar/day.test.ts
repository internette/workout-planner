import { planFromRows } from '../plan/build';
import type { PlanRows } from '../plan/reads';
import { dayView, weekStrip } from './day';

// docs/specs/calendar.md, Day view, rules 1–8: the day's quest and a card for each workout, as the phone draws them.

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

describe('a workout on today (rule 6)', () => {
  it('starts with Start workout, and says only its time while open', () => {
    const v = dayView(model({ plan: [session('p1', 'w1', TODAY)] }), TODAY, TODAY);
    const c = v.groups[0].cards[0];
    expect(c).toMatchObject({ open: true, button: 'Start workout', meta: '~45 min', status: '', doToday: false, progress: null });
    // Each part keeps to one line (no-break spaces inside it).
    expect(c.exercises.map((e) => e.detail.replace(/\u00a0/g, ' '))).toEqual(['3 × 8 · 40 lb', '3 × 8 · 40 lb', '3 × 8 · 40 lb']);
  });

  it('once something is ticked, says Keep going with Start over, shows the bar, and puts what is left first', () => {
    const v = dayView(model({ plan: [session('p1', 'w1', TODAY, { done_exercises: ['Lat Pulldown'] })] }), TODAY, TODAY);
    const c = v.groups[0].cards[0];
    expect(c).toMatchObject({ button: 'Keep going', startOver: true, meta: '1 of 3 done · ~45 min', progress: { done: 1, total: 3, pct: 33 } });
    expect(c.exercises.map((e) => e.name)).toEqual(['Seated Row', 'Face Pull', 'Lat Pulldown']);
  });

  it('with every exercise ticked, says Write about it; with its entry written, View Chronicle entry', () => {
    const all = { done_exercises: ['Lat Pulldown', 'Seated Row', 'Face Pull'] };
    expect(dayView(model({ plan: [session('p1', 'w1', TODAY, all)] }), TODAY, TODAY).groups[0].cards[0]).toMatchObject({
      button: 'Write about it', status: 'Done', meta: 'Completed · 3 exercises',
    });
    const written = model({ plan: [session('p1', 'w1', TODAY, all)], diary: [{ plan_entry_id: 'p1', mood: 'happy', rpe: 5, notes: '' }] });
    expect(dayView(written, TODAY, TODAY).groups[0].cards[0].button).toBe('View Chronicle entry');
  });

  it('says Start ride for a ride, with its figures', () => {
    const c = dayView(model({ plan: [session('p1', 'w2', TODAY)] }), TODAY, TODAY).groups[0].cards[0];
    expect(c).toMatchObject({ button: 'Start ride', isRide: true, ridePlan: '14 mi · 1 h · 600 ft climb', exercises: [] });
  });
});

describe('a day ahead or gone by (rules 6, 7)', () => {
  it('a day ahead opens its workout, with Do it today instead', () => {
    const c = dayView(model({ plan: [session('p1', 'w1', '2027-01-08')] }), '2027-01-08', TODAY).groups[0].cards[0];
    expect(c).toMatchObject({ button: 'Open workout', doToday: true, startOver: false });
  });

  it('a missed one is Not done, with Do it today instead', () => {
    const c = dayView(model({ plan: [session('p1', 'w1', '2027-01-04')] }), '2027-01-04', TODAY).groups[0].cards[0];
    expect(c).toMatchObject({ dot: 'missed', status: 'Not done', button: 'Open workout', doToday: true });
  });

  it('a past one with something done is not offered for today', () => {
    const c = dayView(model({ plan: [session('p1', 'w1', '2027-01-04', { done_exercises: ['Face Pull'] })] }), '2027-01-04', TODAY).groups[0].cards[0];
    expect(c).toMatchObject({ dot: 'partly', status: 'Partly done', doToday: false });
  });
});

describe('several workouts on a day (rule 4)', () => {
  it('opens the first not done, and folds the rest', () => {
    const v = dayView(model({ plan: [session('p1', 'w1', TODAY, { done_exercises: ['Lat Pulldown', 'Seated Row', 'Face Pull'] }), session('p2', 'w2', TODAY)] }), TODAY, TODAY);
    expect(v.groups[0].cards.map((c) => c.open)).toEqual([false, true]);
  });

  it('opens the one under way before one not started', () => {
    const v = dayView(model({ plan: [session('p1', 'w2', TODAY), session('p2', 'w1', TODAY, { done_exercises: ['Face Pull'] })] }), TODAY, TODAY);
    expect(v.groups[0].cards.find((c) => c.open)!.id).toBe('p2');
  });

  it('says Under way on a folded row started today', () => {
    const v = dayView(model({ plan: [session('p1', 'w1', TODAY, { done_exercises: ['Face Pull'] }), session('p2', 'w2', TODAY)] }), TODAY, TODAY, 'p2');
    expect(v.groups[0].cards[0]).toMatchObject({ open: false, status: 'Under way' });
  });

  it('opens the one tapped last', () => {
    const v = dayView(model({ plan: [session('p1', 'w1', TODAY), session('p2', 'w2', TODAY)] }), TODAY, TODAY, 'p2');
    expect(v.groups[0].cards.find((c) => c.open)!.id).toBe('p2');
  });
});

describe('exercises (rule 8)', () => {
  it('folds a long list to three with "+ N more" when that hides two or more', () => {
    expect(dayView(model({ plan: [session('p1', 'w3', TODAY)] }), TODAY, TODAY).groups[0].cards[0].hiddenCount).toBe(3);
    expect(dayView(model({ plan: [session('p1', 'w1', TODAY)] }), TODAY, TODAY).groups[0].cards[0].hiddenCount).toBe(0);
  });
});

describe('the quest (rules 1, 2)', () => {
  it("is today's quest until every workout on the day is done", () => {
    const open = dayView(model({ plan: [session('p1', 'w1', TODAY)] }), TODAY, TODAY).quest!;
    expect(open).toMatchObject({ eyebrow: "Today's quest", cleared: false });
    const done = dayView(model({ plan: [session('p1', 'w2', TODAY, { status: 'completed' })] }), TODAY, TODAY).quest!;
    expect(done).toMatchObject({ eyebrow: 'Quest cleared', cleared: true });
  });

  it('is picked by the date, the same on every device', () => {
    const a = dayView(model({ plan: [session('p1', 'w1', TODAY)] }), TODAY, TODAY).quest!.title;
    expect(dayView(model({ plan: [session('p9', 'w2', TODAY)] }), TODAY, TODAY).quest!.title).toBe(a);
  });

  it('a rest day has none', () => {
    expect(dayView(model(), TODAY, TODAY)).toEqual({ quest: null, groups: [], rest: true });
  });
});

describe('the week strip', () => {
  it('runs Sunday to Saturday, marks the day picked and today, and how each day stands', () => {
    const m = model({ plan: [session('p1', 'w1', '2027-01-04'), session('p2', 'w2', '2027-01-05', { status: 'completed' }), session('p3', 'w1', TODAY)] });
    const week = weekStrip(m, TODAY, TODAY);
    expect(week.map((d) => d.date)).toEqual([3, 4, 5, 6, 7, 8, 9]);
    expect(week.map((d) => d.status)).toEqual(['rest', 'shielded', 'done', 'planned', 'rest', 'rest', 'rest']);
    expect(week[3]).toMatchObject({ picked: true, today: true });
  });

  it('shows a shield, not a miss, on the missed day the week’s streak shield covers (calendar spec, rule 20)', () => {
    const m = model({ plan: [session('p1', 'w1', '2027-01-04'), session('p2', 'w1', '2027-01-05'), session('p3', 'w1', TODAY)] });
    expect(weekStrip(m, TODAY, TODAY).map((d) => d.status)).toEqual(['rest', 'shielded', 'missed', 'planned', 'rest', 'rest', 'rest']);
  });
});
