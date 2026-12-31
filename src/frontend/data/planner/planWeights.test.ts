jest.mock('../supabase', () => ({ supabase: {} }));
import { setPatches, targetPatches, targetsFrom, weightPatches, weightStep } from './planWeights';
import { withSide } from '@/frontend/shared/sides';

// docs/specs/workout-editor.md rule 31: "This workout and later ones" moves every later workout in the plan
// with the same exercise by the same amount (a change with no "before" weight just sets the new one). Rows are as
// stored (weight_value + weight_unit), not as shown.

const row = (x: Record<string, unknown>): Record<string, any> => ({
  id: 'r1',
  name: 'Squat',
  sets: 3,
  reps: 8,
  weight_value: 90,
  weight_unit: 'lb',
  ...x,
});

describe('weightPatches', () => {
  it('gives the same exercise the new weight', () => {
    expect(
      weightPatches([row({})], [{ name: 'Squat', weight: '100 lb' }]),
    ).toEqual([{ id: 'r1', patch: { weight: '100 lb' } }]);
  });

  it('matches names whatever their case', () => {
    expect(
      weightPatches(
        [row({ name: 'squat ' })],
        [{ name: 'Squat', weight: '100 lb' }],
      ),
    ).toHaveLength(1);
  });

  it('leaves a row that already has the new weight', () => {
    expect(
      weightPatches([row({})], [{ name: 'Squat', weight: '90 lb' }]),
    ).toEqual([]);
  });

  it('leaves other exercises alone', () => {
    expect(
      weightPatches(
        [row({ name: 'Deadlift' })],
        [{ name: 'Squat', weight: '100 lb' }],
      ),
    ).toEqual([]);
  });

  it('keeps each side apart for one done a side at a time', () => {
    const rows = [
      row({ id: 'l', name: withSide('Lunge', 'Left') }),
      row({ id: 'r', name: withSide('Lunge', 'Right') }),
    ];
    expect(
      weightPatches(rows, [
        { name: withSide('Lunge', 'Left'), weight: '20 lb' },
      ]).map((p) => p.id),
    ).toEqual(['l']);
  });

  it('changes a row with no weight yet', () => {
    expect(
      weightPatches(
        [row({ weight_value: null, weight_unit: null })],
        [{ name: 'Squat', weight: '20 lb' }],
      ),
    ).toHaveLength(1);
  });
});

// docs/specs/live-workout.md rule 28b: Save set's "Use in later workouts too" moves each later workout's exercise by
// the same amount the set moved from its plan: every set's reps and the weight, the number of sets kept.
describe('setPatches', () => {
  const change = (to: { w: number | null; r: number | null }, from = { w: 90, r: 8 }, name = 'Squat') => [{ name, from, to }];

  it('gives a flat plan the new weight and reps, keeping the number of sets', () => {
    expect(setPatches([row({})], change({ w: 95, r: 6 }))).toEqual([{ id: 'r1', patch: { weight: '95 lb', sets: '3 × 6' } }]);
  });

  it('moves a week planned heavier by the same amount', () => {
    expect(setPatches([row({ weight_value: 100, reps: 10 })], change({ w: 95, r: 6 }))).toEqual([
      { id: 'r1', patch: { weight: '105 lb', sets: '3 × 8' } },
    ]);
  });

  it('changes only what moved', () => {
    expect(setPatches([row({})], change({ w: 95, r: 8 }))).toEqual([{ id: 'r1', patch: { weight: '95 lb' } }]);
    expect(setPatches([row({})], change({ w: 90, r: 10 }))).toEqual([{ id: 'r1', patch: { sets: '3 × 10' } }]);
  });

  it('leaves a workout already there alone', () => {
    expect(setPatches([row({ weight_value: 95, reps: 6 })], change({ w: 95, r: 6 }, { w: 95, r: 6 }))).toEqual([]);
  });

  it('never goes below 1 rep or below no weight', () => {
    expect(setPatches([row({ weight_value: 10, reps: 3 })], change({ w: 60, r: 2 }))).toEqual([
      { id: 'r1', patch: { weight: '0 lb', sets: '3 × 1' } },
    ]);
  });

  it('changes a weight only where the later workout has one in pounds', () => {
    expect(setPatches([row({ weight_value: null, weight_unit: 'body' })], change({ w: 95, r: 8 }))).toEqual([]);
    expect(setPatches([row({ weight_unit: 'kg' })], change({ w: 95, r: 8 }))).toEqual([]);
  });

  it('leaves a timed set\'s time alone', () => {
    expect(setPatches([row({ reps: null, hold_seconds: 45, weight_value: null, weight_unit: 'body' })], change({ w: null, r: 10 }))).toEqual([]);
  });

  it('takes the new numbers as they are when the plan had none', () => {
    expect(setPatches([row({})], change({ w: 100, r: 5 }, { w: null, r: null } as any))).toEqual([
      { id: 'r1', patch: { weight: '100 lb', sets: '3 × 5' } },
    ]);
  });

  it('leaves other exercises alone and keeps each side apart', () => {
    expect(setPatches([row({ name: 'Deadlift' })], change({ w: 95, r: 6 }))).toEqual([]);
    const rows = [row({ id: 'l', name: withSide('Lunge', 'Left') }), row({ id: 'r', name: withSide('Lunge', 'Right') })];
    expect(setPatches(rows, change({ w: 95, r: 8 }, { w: 90, r: 8 }, withSide('Lunge', 'Left'))).map((p) => p.id)).toEqual(['l']);
  });
});

// docs/specs/live-workout.md rule 28b: Undo on the notice moves the later workouts back by the same amount.
describe('setPatches, undone', () => {
  it('puts a week planned heavier back where it was', () => {
    // A later week at 100 × 10 moved by +5 lb and −2 reps, then moved back.
    const there = setPatches([row({ weight_value: 100, reps: 10 })], [{ name: 'Squat', from: { w: 90, r: 8 }, to: { w: 95, r: 6 } }]);
    expect(there).toEqual([{ id: 'r1', patch: { weight: '105 lb', sets: '3 × 8' } }]);
    const back = setPatches([row({ weight_value: 105, reps: 8 })], [{ name: 'Squat', from: { w: 95, r: 6 }, to: { w: 90, r: 8 } }]);
    expect(back).toEqual([{ id: 'r1', patch: { weight: '100 lb', sets: '3 × 10' } }]);
  });
});

describe('weightPatches, by the same amount (rule 31)', () => {
  it('keeps a week-by-week ramp: 40 to 45 lb adds 5 lb to each later week', () => {
    const rows = [row({ id: 'w3', weight_value: 45 }), row({ id: 'w4', weight_value: 50 })];
    expect(weightPatches(rows, [{ name: 'Squat', weight: '45 lb', from: '40 lb' }])).toEqual([
      { id: 'w3', patch: { weight: '50 lb' } },
      { id: 'w4', patch: { weight: '55 lb' } },
    ]);
  });

  it('never makes a heavier week lighter', () => {
    const [p] = weightPatches([row({ weight_value: 50 })], [{ name: 'Squat', weight: '45 lb', from: '40 lb' }]);
    expect(p.patch.weight).toBe('55 lb');
  });

  it('a flat plan simply takes the new weight', () => {
    expect(weightPatches([row({ weight_value: 40 })], [{ name: 'Squat', weight: '45 lb', from: '40 lb' }])).toEqual([
      { id: 'r1', patch: { weight: '45 lb' } },
    ]);
  });

  it('goes down by as much too, never below nothing', () => {
    expect(weightPatches([row({ weight_value: 50 })], [{ name: 'Squat', weight: '35 lb', from: '40 lb' }])[0].patch.weight).toBe('45 lb');
    expect(weightPatches([row({ weight_value: 5 })], [{ name: 'Squat', weight: '30 lb', from: '40 lb' }])[0].patch.weight).toBe('0 lb');
  });

  it('a later workout with no weight takes the new weight as it is', () => {
    expect(weightPatches([row({ weight_value: null, weight_unit: null })], [{ name: 'Squat', weight: '45 lb', from: '40 lb' }])).toEqual([
      { id: 'r1', patch: { weight: '45 lb' } },
    ]);
  });

  it('sets the new weight when there was none before', () => {
    expect(weightPatches([row({ weight_value: 50 })], [{ name: 'Squat', weight: '45 lb', from: '—' }])).toEqual([
      { id: 'r1', patch: { weight: '45 lb' } },
    ]);
  });
});

describe('weightStep', () => {
  it('measures the change between two weights in the same unit', () => {
    expect(weightStep({ name: 'Squat', weight: '45 lb', from: '40 lb' })).toEqual({ step: 5, unit: 'lb' });
    expect(weightStep({ name: 'Squat', weight: '35 lb', from: '40 lb' })).toEqual({ step: -5, unit: 'lb' });
  });

  it("can't measure without a weight before", () => {
    expect(weightStep({ name: 'Squat', weight: '45 lb' })).toBeNull();
    expect(weightStep({ name: 'Squat', weight: '45 lb', from: '—' })).toBeNull();
  });
});

// docs/specs/workout-editor.md rule 38 and live-workout.md rule 28b: a carry kept on the phone works out its numbers
// once, then gives them, so sending it again never moves a later workout twice.
describe('targetsFrom and targetPatches: a carry sent twice moves the plan once', () => {
  const later = [
    { id: 'wk2', workout_id: 'w2' },
    { id: 'wk3', workout_id: 'w3' },
  ];
  const exercises = [
    row({ id: 'a', workout_id: 'w2', weight_value: 90 }),
    row({ id: 'b', workout_id: 'w3', weight_value: 100 }),
    row({ id: 'c', workout_id: 'w3', name: 'Bench Press', weight_value: 60 }),
  ];
  const change = [{ name: 'Squat', from: { w: 90, r: 8 }, to: { w: 95, r: 8 } }];

  it('works out what each later session is to have, by the same amount as the set moved', () => {
    expect(targetsFrom(later, exercises, (rows) => setPatches(rows, change))).toEqual({
      wk2: { Squat: { weight: '95 lb' } },
      wk3: { Squat: { weight: '105 lb' } },
    });
  });

  it('changes rows not yet at those numbers, and nothing once they are', () => {
    const targets = targetsFrom(later, exercises, (rows) => setPatches(rows, change));
    const w3 = exercises.filter((x) => x.workout_id === 'w3');
    expect(targetPatches(w3, ['wk3'], targets)).toEqual([{ id: 'b', patch: { weight: '105 lb' } }]);
    // Sent again after the first try landed: already there, so nothing more.
    const landed = w3.map((x) => (x.id === 'b' ? { ...x, weight_value: 105 } : x));
    expect(targetPatches(landed, ['wk3'], targets)).toEqual([]);
  });

  it('leaves workouts of sessions it has no numbers for alone', () => {
    expect(targetPatches(exercises, ['other'], { wk2: { Squat: { weight: '95 lb' } } })).toEqual([]);
  });
});
