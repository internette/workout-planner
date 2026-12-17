jest.mock('../supabase', () => ({ supabase: {} }));
import { weightPatches } from './planWeights';
import { withSide } from '@/frontend/shared/sides';

// docs/specs/workout-editor.md rule 31: "This session and the rest of the plan" gives every later workout in the
// plan with the same exercise the new weight. Rows are as stored (weight_value + weight_unit), not as shown.

const row = (x: Record<string, unknown>) => ({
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
