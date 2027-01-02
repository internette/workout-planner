import type { Exercise } from '../types';
import { addNew, draftProblem, inWorkout, newDraft, sidedOf, toggleArea } from './create';

// docs/specs/workout-editor.md, rule 19: Add exercise's Create new.

const ex = (name: string): Exercise => ({ name, sets: '3 × 8', weight: '', rest: '60 sec', i: 'h', areas: ['Back'] });

describe('Create new', () => {
  it('starts at 3 × 10 with 60 sec rest and no weight', () => {
    expect(newDraft()).toMatchObject({ sets: '3', reps: '10', rest: '60', weight: '', time: undefined });
    expect(newDraft('Face Pull').name).toBe('Face Pull');
  });

  it('says what it needs, in order', () => {
    expect(draftProblem(newDraft())).toBe('Name it to save it.');
    expect(draftProblem({ ...newDraft('Fly'), reps: '0' })).toBe('Sets and reps need to be at least 1.');
    expect(draftProblem({ ...newDraft('Plank'), time: '0' })).toBe('Sets and time need to be at least 1.');
    expect(draftProblem(newDraft('Fly'))).toBe('Pick at least one target area.');
    expect(draftProblem(toggleArea(newDraft('Fly'), 'Chest'))).toBe('');
  });

  it("won't take a name already in the workout", () => {
    expect(inWorkout(newDraft('row'), [ex('Row')])).toBe('“Row” is already in this workout.');
    expect(inWorkout(newDraft('Pallof Press'), [ex('Pallof Press · Left')])).toBe('“Pallof Press” is already in this workout.');
    expect(addNew([ex('Row')], toggleArea(newDraft('Row'), 'Back'))).toBeNull();
  });

  it('adds it at the end, with the numbers typed', () => {
    const r = addNew([ex('Row')], { ...toggleArea(newDraft('Fly'), 'Chest'), weight: '20' })!;
    expect(r.list[1]).toMatchObject({ name: 'Fly', sets: '3 × 10', weight: '20 lb', rest: '60 sec', areas: ['Chest'] });
    expect(r.text).toBe('Fly added.');
    expect(addNew([], { ...toggleArea(newDraft('Plank'), 'Core'), time: '45' })!.list[0].sets).toBe('3 × 45 sec');
  });

  it('keeps the icon picked, else the dumbbell', () => {
    const d = toggleArea(newDraft('Curl'), 'Arms');
    expect(addNew([], d)!.list[0].i).toBe('h');
    expect(addNew([], { ...d, icon: 'd' })!.list[0].i).toBe('d');
  });

  it('keeps the muscles picked once the database can, and none picked as none', () => {
    const d = toggleArea(newDraft('Curl'), 'Arms');
    expect(addNew([], { ...d, muscles: ['Biceps'] }, true)!.list[0].muscles).toEqual(['Biceps']);
    expect(addNew([], d, true)!.list[0].muscles).toBeNull();
    expect(addNew([], { ...d, muscles: ['Biceps'] })!.list[0].muscles).toBeUndefined();
  });

  it('goes in for both sides when done a side at a time, guessed from the name until switched', () => {
    const d = toggleArea(newDraft('Single-Arm Row'), 'Back');
    expect(sidedOf(d)).toBe(true);
    expect(addNew([], d)!.list.map((e) => e.name)).toEqual(['Single-Arm Row · Left', 'Single-Arm Row · Right']);
    expect(addNew([], { ...d, sided: false })!.list).toHaveLength(1);
  });
});
