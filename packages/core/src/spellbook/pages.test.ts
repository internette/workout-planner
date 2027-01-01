import { exercisePage, workoutPage } from './pages';
import type { Exercise, Model } from '../types';

// docs/specs/spellbook.md: an exercise's page (rules 7–8, 11) and a workout's page (rules 14, 17).

const TODAY = '2027-01-06';
const ex = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({ id, name, sets: '3 × 8', weight: '40 lb', rest: '60 sec', i: 'h', areas: ['Back'], equipment: ['Dumbbells'], ...extra }) as Exercise;
function model(extra: Partial<Model> = {}): Model {
  return {
    workouts: [{ id: 'w1', name: 'Pull day', kind: 'lift', exercises: ['Row'], time: '~45 min', areas: ['Back'], notes: 'Slow on the way down' }],
    builtinWorkouts: [{ id: 'b1', name: 'Pull day', kind: 'lift', exercises: ['Row'], time: '~40 min', areas: ['Back'], builtin: true, category: 'Strength', list: [ex('bx', 'Row')] }],
    EX: { 'Pull day': [ex('e1', 'Row')] },
    library: [ex('l1', 'Row', { equipment: [], weight: '—' })],
    builtins: [ex('c1', 'Push-up', { builtin: true, equipment: [] } as Partial<Exercise>)],
    entries: [
      { m: 0, d: 2, iso: '2027-01-02', av: { id: 's1' } },
      { m: 0, d: 5, iso: '2027-01-05', av: { id: 's2' } },
    ],
    setLog: { s1: { Row: [{ w: 40, r: 8 }, { w: 40, r: 8 }] }, s2: { Row: [{ w: 45, r: 8 }, { w: 40, r: 8 }] } },
    ...extra,
  } as unknown as Model;
}

describe("a workout's page (rules 14, 17)", () => {
  it('shows its exercises, what it needs, and its notes', () => {
    const v = workoutPage(model(), 'w1')!;
    expect(v).toMatchObject({ name: 'Pull day', eyebrow: 'Saved workout', needs: 'Dumbbells', notes: 'Slow on the way down', builtin: false });
    expect(v.exercises.map((e) => e.name)).toEqual(['Row']);
  });

  it('says a built-in one can’t be changed, and points to theirs by that name', () => {
    const v = workoutPage(model(), 'b1')!;
    expect(v.eyebrow).toBe('Built-in workout');
    expect(v.mine).toEqual({ id: 'w1', name: 'Pull day' });
    expect(v.builtinNote).toMatch(/^You have “Pull day” in your workouts/);
  });
});

describe("an exercise's page (rules 7–8, 11)", () => {
  it('shows its numbers, areas, equipment and the workout it is in; it is deleted in that workout', () => {
    const v = exercisePage(model(), 'e1', TODAY)!;
    expect(v.stats).toEqual([
      { label: 'SETS × REPS', value: '3 × 8' },
      { label: 'Weight', value: '40 lb' },
      { label: 'Rest', value: '60 sec' },
    ]);
    expect([v.equipment, v.usedIn, v.canDelete]).toEqual([['Dumbbells'], [{ id: 'w1', name: 'Pull day' }], false]);
  });

  it('lists the workouts holding a copy of one saved on its own, which can be deleted', () => {
    const v = exercisePage(model(), 'l1', TODAY)!;
    expect([v.equipment, v.usedIn.map((w) => w.name), v.canDelete]).toEqual([['Bodyweight'], ['Pull day'], true]);
    expect(v.usedInNote).toBe('Each workout has its own copy, so changing this one doesn’t change them.');
  });

  it('has History: each session newest first with its sets, and the best marked', () => {
    const h = exercisePage(model(), 'e1', TODAY)!.history!;
    expect(h.best).toBe('Best 45 lb');
    expect(h.rows).toEqual([
      { when: 'Jan 5', line: '45 × 8, 40 × 8', best: true },
      { when: 'Jan 2', line: '40 × 8, 40 × 8', best: false },
    ]);
    expect(h.points).toEqual([40, 45]);
  });
});
