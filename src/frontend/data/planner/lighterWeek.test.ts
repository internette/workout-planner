jest.mock('../supabase', () => ({ supabase: {} }));
import { lighterExercise, lighterPatches, lighterUndo, type LighterPlan } from './lighterWeek';

// docs/specs/coach.md rule 18: lifts drop one set (never under 2) and go to about two-thirds the weight, rounded to
// 5 lb; holds keep what they had.

const row = (x: Record<string, unknown>) => ({ id: 'x', name: 'Squat', sets: 3, reps: 8, weight_value: 90, weight_unit: 'lb', rest_seconds: 90, ...x });

describe('lighterExercise', () => {
  it('drops a set and takes the weight to about two-thirds', () => {
    expect(lighterExercise(row({}), 'full')).toEqual({
      name: 'Squat',
      before: '3 × 8 · 90 lb',
      after: '2 × 8 · 60 lb',
      patch: { sets: '2 × 8', weight: '60 lb' },
      undo: { sets: '3 × 8', weight: '90 lb' },
    });
  });

  it('rounds the weight to 5 lb (2.5 kg)', () => {
    expect(lighterExercise(row({ weight_value: 100 }), 'full')?.patch.weight).toBe('65 lb');
    expect(lighterExercise(row({ weight_value: 40, weight_unit: 'kg' }), 'full')?.patch.weight).toBe('27.5 kg');
  });

  it('never goes under 2 sets', () => {
    expect(lighterExercise(row({ sets: 2 }), 'full')?.patch).toEqual({ weight: '60 lb' });
    expect(lighterExercise(row({ sets: 2 }), 'sets')).toBeNull();
  });

  it('only drops a set when the weight stays', () => {
    expect(lighterExercise(row({}), 'sets')?.patch).toEqual({ sets: '2 × 8' });
  });

  it('never goes under one step of weight', () => {
    expect(lighterExercise(row({ sets: 2, weight_value: 5 }), 'full')).toBeNull();
  });

  it('leaves bodyweight weight alone', () => {
    expect(lighterExercise(row({ weight_value: null, weight_unit: 'body' }), 'full')?.patch).toEqual({ sets: '2 × 8' });
  });

  it('leaves a timed hold as it is', () => {
    expect(lighterExercise(row({ name: 'Dead Hang', reps: null, hold_seconds: 30, weight_value: null, weight_unit: 'body' }), 'full')).toBeNull();
  });
});

describe('patches and undo', () => {
  const change = lighterExercise(row({}), 'full')!;
  const plan: LighterPlan = { from: '2026-12-14', to: '2026-12-20', mode: 'full', same: [], sessions: [{ entryId: 'e1', date: '2026-12-14', workout: 'Legs', changes: [change] }] };

  it('saves each session its changes, and undoes them back', () => {
    expect(lighterPatches(plan)).toEqual([{ entryId: 'e1', patches: { Squat: { sets: '2 × 8', weight: '60 lb' } } }]);
    expect(lighterUndo(plan)).toEqual([{ entryId: 'e1', patches: { Squat: { sets: '3 × 8', weight: '90 lb' } } }]);
  });
});
