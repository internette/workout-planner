import type { Exercise } from '../types';
import { addNew, draftNeeds, draftProblem, equipmentGroups, equipmentKnown, equipmentSummary, inWorkout, newDraft, pickBand, sidedOf, toggleArea, toggleEquipment } from './create';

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

  it('asks for what its equipment needs: a weight, a band level, both or neither', () => {
    const d = newDraft('Row');
    expect(draftNeeds(d, false)).toEqual({ weighted: true, band: false });
    expect(draftNeeds(d, true)).toEqual({ weighted: false, band: false });
    expect(draftNeeds({ ...d, equipment: ['Resistance band'] }, true)).toEqual({ weighted: false, band: true });
    expect(draftNeeds({ ...d, equipment: ['Dumbbells', 'Resistance band'] }, true)).toEqual({ weighted: true, band: true });
  });

  it('lists the equipment in its groups, says what’s picked, and keeps the list’s order', () => {
    expect(equipmentSummary([])).toBe('Bodyweight');
    expect(equipmentSummary(['Barbell', 'Bench'])).toBe('Barbell, Bench');
    const groups = equipmentGroups(['Bench']);
    expect(groups.flatMap((g) => g.items).find((i) => i.name === 'Bench')?.on).toBe(true);
    expect(toggleEquipment(['Bench'], 'Barbell')).toEqual(toggleEquipment(toggleEquipment([], 'Barbell'), 'Bench'));
    expect(toggleEquipment(['Bench'], 'Bench')).toEqual([]);
    expect(equipmentKnown({ builtins: [{}] })).toBe(false);
    expect(equipmentKnown({ builtins: [{ equipment: [] }] })).toBe(true);
  });

  it('saves the equipment once the database can, with a band’s level and no weight for bodyweight or a band alone', () => {
    const d = { ...toggleArea(newDraft('Pull Apart'), 'Back'), weight: '20' };
    const band = pickBand({ ...d, equipment: ['Resistance band'] }, 'Medium');
    expect(addNew([], band, false, true)!.list[0]).toMatchObject({ equipment: ['Resistance band'], band: 'Medium band', weight: '—' });
    expect(addNew([], { ...d, equipment: [] }, false, true)!.list[0]).toMatchObject({ equipment: [], weight: '—' });
    expect(addNew([], { ...d, equipment: ['Dumbbells'] }, false, true)!.list[0]).toMatchObject({ weight: '20 lb' });
    expect(addNew([], d)!.list[0]).toMatchObject({ weight: '20 lb' });
    expect(addNew([], d)!.list[0].equipment).toBeUndefined();
    expect(pickBand(band, 'Medium').band).toBe('');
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
