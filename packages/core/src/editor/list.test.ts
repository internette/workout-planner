import type { Exercise } from '../types';
import { countBy, countProblem, moveTo, putBack, putChanged, removeWords, sheetNumbers, sidesSame, stepNumber, takeOut, typeNumber, withBand } from './list';

// docs/specs/workout-editor.md, rules 7–9, 11–13 and 16: the exercises in Edit and their sheet.

const ex = (name: string, over: Partial<Exercise> = {}): Exercise => ({ name, sets: '3 × 8', weight: '40 lb', rest: '90 sec', i: 'dumbbell', areas: [], ...over });

describe("an exercise's sheet (rules 7 and 9)", () => {
  it('shows its numbers as boxes', () => {
    expect(sheetNumbers(ex('Row'))).toMatchObject({ timed: false, weighted: true, step: 5, weight: '40', reps: '8', sets: '3', rest: '90' });
    expect(sheetNumbers(ex('Cable Row', { equipment: ['Cable machine'] })).step).toBe(10);
    expect(sheetNumbers(ex('Plank', { sets: '3 × 45 sec', weight: '' })).timed).toBe(true);
  });

  it('steps weight by 5 lb, reps and sets by 1, rest by 15 seconds', () => {
    expect(stepNumber(ex('Row'), 'weight', 1).weight).toBe('45 lb');
    expect(stepNumber(ex('Row'), 'reps', -1).sets).toBe('3 × 7');
    expect(stepNumber(ex('Row'), 'sets', 1).sets).toBe('4 × 8');
    expect(stepNumber(ex('Row'), 'rest', 1).rest).toBe('105 sec');
    expect(stepNumber(ex('Row', { sets: '1 × 8' }), 'sets', -1).sets).toBe('1 × 8');
  });

  it('keeps only numbers typed into a box', () => {
    expect(typeNumber(ex('Row'), 'weight', '42.5x').weight).toBe('42.5 lb');
    expect(typeNumber(ex('Row'), 'reps', '1a2').sets).toBe('3 × 12');
    expect(typeNumber(ex('Row'), 'rest', '60').rest).toBe('60 sec');
  });

  it('switches between reps and a time, from a usual amount (rule 11)', () => {
    expect(countBy(ex('Plank'), 'time').sets).toBe('3 × 30 sec');
    expect(countBy(ex('Plank', { sets: '3 × 45 sec' }), 'reps').sets).toBe('3 × 10');
    expect(countBy(ex('Row'), 'reps').sets).toBe('3 × 8');
  });

  it("sets a band's level", () => {
    expect(withBand(ex('Pull Apart', { equipment: ['Resistance band'] }), 'Medium').band).toBe('Medium band');
    expect(sheetNumbers(ex('Pull Apart', { equipment: ['Resistance band'], band: 'Heavy band' })).band).toBe('Heavy');
  });
});

describe('each side (rule 12)', () => {
  const left = ex('Split Squat · Left');
  const right = ex('Split Squat · Right');
  it('keeps the two sides the same while they match, unless switched off', () => {
    expect(sidesSame([left, right], left.name, undefined)).toBe(true);
    expect(sidesSame([left, { ...right, weight: '30 lb' }], left.name, undefined)).toBe(false);
    expect(sidesSame([left, right], left.name, true)).toBe(false);
  });
  it('gives the other side the same target areas and muscles too', () => {
    const now = putChanged([left, right], left.name, { ...left, areas: ['Legs', 'Core'], muscles: ['Glutes'] }, true);
    expect(now[1]).toMatchObject({ areas: ['Legs', 'Core'], muscles: ['Glutes'] });
    expect(putChanged([left, right], left.name, { ...left, areas: ['Core'] }, false)[1].areas).toEqual(right.areas);
  });
  it('gives the other side the same sets, weight and rest', () => {
    const now = putChanged([left, right], left.name, { ...left, weight: '45 lb', sets: '4 × 8' }, true);
    expect(now[1]).toMatchObject({ name: right.name, weight: '45 lb', sets: '4 × 8' });
    expect(putChanged([left, right], left.name, { ...left, weight: '45 lb' }, false)[1].weight).toBe('40 lb');
  });
  it('names Remove for both sides, or just this one', () => {
    expect(removeWords([left, right], left.name)).toMatchObject({ label: 'Remove both sides', sideLabel: 'Remove left side only', notice: 'Removed Split Squat, both sides.' });
    expect(removeWords([ex('Row')], 'Row')).toMatchObject({ label: 'Remove', sideLabel: '', notice: 'Removed Row.' });
  });
});

describe('taking out, Undo and moving (rules 13 and 16)', () => {
  const list = [ex('A'), ex('B'), ex('C')];
  it('puts exercises taken out back where they were', () => {
    const out = takeOut(list, ['A', 'C']);
    expect(out.list.map((e) => e.name)).toEqual(['B']);
    expect(putBack(out.list, out.taken).map((e) => e.name)).toEqual(['A', 'B', 'C']);
  });
  it('moves one and says where it went', () => {
    const m = moveTo(list, 'C', 0);
    expect(m.list.map((e) => e.name)).toEqual(['C', 'A', 'B']);
    expect(m.announce).toBe('C moved to 1 of 3.');
    expect(moveTo(list, 'A', -1).announce).toBe('');
  });
});

describe('what Save needs (rule 8)', () => {
  it('needs a set of at least one rep, or a time', () => {
    expect(countProblem([ex('Row')])).toBe('');
    expect(countProblem([ex('Row', { sets: '0 × 8' })])).toBe('“Row” needs at least 1 set and 1 rep.');
    expect(countProblem([ex('Plank', { sets: '3 × 0 sec' })])).toBe('“Plank” needs at least 1 set and a time.');
  });
});
