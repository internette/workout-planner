import { draftBlocks, draftExercises, draftNewExercises, draftShape } from './programFromDraft';
import type { DraftExercise, DraftWorkout, ProgramDraft } from '@moonshot/core/programDraft';

// docs/specs/coach.md rules 28, 31 and 32: a kept program is an ordinary one. Its blocks hold each workout on its days;
// a week-by-week block has a copy for each week with weights climbing; its new exercises go to the Spellbook.

const ex = (x: Partial<DraftExercise> = {}): DraftExercise => ({
  name: 'Goblet Squat', sets: 3, reps: 10, hold_seconds: null, weight_lb: 30, rest_seconds: 90, each_side: false, new: false,
  equipment: ['Dumbbells'], areas: ['Legs'], ...x,
});
const wo = (name: string, exercises: DraftExercise[], x: Partial<DraftWorkout> = {}): DraftWorkout => ({
  name, kind: 'lift', warmup: false, stretch: false, yoga: false, cross: false, minutes: 30, notes: '', exercises, ...x,
});
const draft: ProgramDraft = {
  name: 'Strength Base',
  summary: 'Why.',
  workouts: [
    wo('Warm-up', [ex({ name: 'Hip Circles', weight_lb: null, equipment: [] })], { warmup: true, minutes: 6 }),
    wo('Legs', [ex(), ex({ name: 'Step-up', new: true, each_side: true, weight_lb: 15, equipment: ['Dumbbells', 'Bench'] })]),
    wo('Splits', [ex({ name: 'Half Splits', reps: null, hold_seconds: 45, weight_lb: null, equipment: [] })], { stretch: true, minutes: 25 }),
    wo('Climbing', [], { cross: true, minutes: 90 }),
  ],
  blocks: [
    { name: 'Base', weeks: 2, by_week: false, climb_lb: 0, climb_every: 1, days: [{ day: 1, workouts: ['Warm-up', 'Legs'] }, { day: 4, workouts: ['Warm-up', 'Legs'] }, { day: 0, workouts: ['Splits'] }, { day: 2, workouts: ['Climbing'] }] },
    { name: 'Build', weeks: 4, by_week: true, climb_lb: 5, climb_every: 2, days: [{ day: 1, workouts: ['Warm-up', 'Legs'] }] },
  ],
};

describe('draftExercises', () => {
  it('writes sets, weight and rest the way a workout holds them', () => {
    expect(draftExercises(ex())).toEqual([{ name: 'Goblet Squat', sets: '3 × 10', weight: '30 lb', rest: '90 sec', i: 'h', areas: ['Legs'], equipment: ['Dumbbells'] }]);
  });

  it('writes a timed set in seconds, and bodyweight as body', () => {
    expect(draftExercises(ex({ reps: null, hold_seconds: 45, weight_lb: null, equipment: [] }))[0]).toMatchObject({ sets: '3 × 45 sec', weight: 'body' });
  });

  it('leaves a weight it can not know blank for equipment work', () => {
    expect(draftExercises(ex({ weight_lb: null }))[0].weight).toBe('—');
  });

  it('puts an each-side exercise in twice, Left then Right', () => {
    expect(draftExercises(ex({ name: 'Step-up', each_side: true })).map((e) => e.name)).toEqual(['Step-up · Left', 'Step-up · Right']);
  });
});

describe('draftBlocks', () => {
  it('puts each workout in a block once, on every day it falls on', () => {
    const [base] = draftBlocks(draft);
    expect(base).toMatchObject({ name: 'Base', weeks: 2 });
    expect(base.byWeek).toBeUndefined();
    expect(base.workouts.map((w) => [w.workout.name, w.days, w.week])).toEqual([
      ['Warm-up', [1, 4], null],
      ['Legs', [1, 4], null],
      ['Splits', [0], null],
      ['Climbing', [2], null],
    ]);
  });

  it('keeps warm-up, stretch and cross training as they were written', () => {
    const [base] = draftBlocks(draft);
    expect(base.workouts[0].workout.warmup).toBe(true);
    expect(base.workouts[2].workout).toMatchObject({ stretch: true, minutes: 25 });
    expect(base.workouts[3].workout).toMatchObject({ name: 'Climbing', exercises: [], isRide: false });
  });

  it('gives a week-by-week block a copy for each week, weights climbing every other week', () => {
    const build = draftBlocks(draft)[1];
    expect(build.byWeek).toBe(true);
    const legs = build.workouts.filter((w) => w.workout.name === 'Legs');
    expect(legs.map((w) => [w.week, w.workout.exercises[0].weight])).toEqual([
      [1, '30 lb'],
      [2, '30 lb'],
      [3, '35 lb'],
      [4, '35 lb'],
    ]);
    // Bodyweight work doesn't climb.
    expect(build.workouts.find((w) => w.week === 4 && w.workout.name === 'Warm-up')!.workout.exercises[0].weight).toBe('body');
  });

  it('plans a run as a run, by distance', () => {
    const run = { ...draft, workouts: [wo('Running', [], { cross: true, kind: 'run' })], blocks: [{ ...draft.blocks[0], days: [{ day: 3, workouts: ['Running'] }] }] };
    expect(draftBlocks(run)[0].workouts[0].workout).toMatchObject({ isRide: true, ride: { run: true, zone: 'Endurance' } });
  });
});

describe('draftNewExercises', () => {
  it('lists each new exercise once, without its sides', () => {
    expect(draftNewExercises(draft)).toEqual([expect.objectContaining({ name: 'Step-up', sets: '3 × 10', weight: '15 lb', equipment: ['Dumbbells', 'Bench'] })]);
  });
});

describe('draftShape', () => {
  it('counts weeks, training days in the busiest block, and about how long a training day is', () => {
    expect(draftShape(draft)).toEqual({ weeks: 6, days: 3, minutes: 35 });
  });
});
