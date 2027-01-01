import type { Exercise } from '../types';
import { choiceLine, swapChoices, swapList, swapPool, swapTarget, swapWords } from './swap';

// docs/specs/live-workout.md, rules 31–33: swapping an exercise for today only.

const ex = (name: string, o: Partial<Exercise> = {}): Exercise => ({ name, sets: '3 × 10', weight: '40 lb', rest: '60 sec', i: 'h', areas: ['Chest'], ...o }) as Exercise;
const bench = ex('Bench Press', { areas: ['Chest', 'Arms'], muscles: ['Chest', 'Triceps'], equipment: ['Barbell', 'Bench'] } as any);
const list = [bench, ex('Row', { areas: ['Back'], muscles: ['Lats'] } as any)];
const pool = [
  ex('Dumbbell Press', { areas: ['Chest', 'Arms'], muscles: ['Chest', 'Triceps'], equipment: ['Dumbbells', 'Bench'] } as any),
  ex('Push-up', { areas: ['Chest', 'Arms', 'Core'], muscles: ['Chest', 'Triceps', 'Abs'], equipment: [] } as any),
  ex('Machine Fly', { muscles: ['Chest'], equipment: ['Machine'] } as any),
  ex('Lat Pulldown', { areas: ['Back'], muscles: ['Lats'] } as any),
  ex('Row', { areas: ['Back'], muscles: ['Lats'] } as any),
];

describe('the swap sheet (rule 31)', () => {
  it('suggests the same muscles first, and nothing already in the workout or for other muscles', () => {
    const names = swapChoices({ first: bench, list, pool, q: '', doneBefore: () => false }).map((e) => e.name);
    expect(names[0]).toBe('Dumbbell Press');
    expect(names).not.toContain('Row');
    expect(names).not.toContain('Lat Pulldown');
  });
  it('searches everything by name', () => {
    expect(swapChoices({ first: bench, list, pool, q: 'pull', doneBefore: () => false }).map((e) => e.name)).toEqual(['Lat Pulldown']);
  });
  it('pools saved workouts, then the Spellbook, then built-ins, without sides', () => {
    const p = swapPool({ a: [ex('Curl · Left'), ex('Curl · Right')] }, [ex('Curl', { weight: '99 lb' })], []);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ name: 'Curl', weight: '40 lb' });
  });
  it('says what it is for and what the new one takes on', () => {
    const w = swapWords({ first: bench, pick: pool[0], left: 3, started: false, q: '', scanned: null, count: 3 });
    expect(w).toMatchObject({ title: 'Swap Bench Press', note: 'For today only. Same muscles: Chest and Triceps.', takes: 'Takes its 3 × 10.', listLabel: 'Suggested' });
    expect(swapWords({ first: bench, pick: null, left: 2, started: true, q: '', scanned: null, count: 1 }).takes).toBe('Takes the 2 sets left. The sets you did of Bench Press stay logged.');
    expect(swapWords({ first: bench, pick: null, left: 3, started: false, q: 'zz', scanned: null, count: 0 }).empty).toBe('No exercises match “zz”.');
  });
  it('lines up what each needs and what was lifted last time', () => {
    expect(choiceLine(pool[0], { top: 35 })).toBe('Dumbbells, Bench · Chest, Triceps · last time 35 lb');
  });
});

describe('the swap (rule 33)', () => {
  it('puts the new one in its place with its sets, at what was lifted on it last time', () => {
    const out = swapList({ list, name: 'Bench Press', pick: pool[0], done: [], setsDone: {}, lastTop: 35 })!;
    expect(out.list.map((e) => e.name)).toEqual(['Dumbbell Press', 'Row']);
    expect(out.list[0]).toMatchObject({ sets: '3 × 10', weight: '35 lb', rest: '60 sec' });
    expect(out.text).toBe('Swapped Bench Press for Dumbbell Press.');
  });
  it('keeps sets already done on the old one, cut to those and ticked; the new one takes the sets left', () => {
    const out = swapList({ list, name: 'Bench Press', pick: pool[0], done: [], setsDone: { 'Bench Press': 1 }, lastTop: null })!;
    expect(out.list.map((e) => [e.name, e.sets])).toEqual([['Bench Press', '1 × 10'], ['Dumbbell Press', '2 × 10'], ['Row', '3 × 10']]);
    expect(out.done).toEqual(['Bench Press']);
    expect(out.text).toBe('Swapped Bench Press for Dumbbell Press. The sets you did of Bench Press stay logged.');
  });
  it('swaps both sides as a pair', () => {
    const sides = [ex('Lunge · Left'), ex('Lunge · Right')];
    const out = swapList({ list: sides, name: 'Lunge · Right', pick: ex('Step-up · Left', { name: 'Step-up', side: true } as any), done: [], setsDone: {}, lastTop: null })!;
    expect(swapTarget(sides, 'Lunge · Left', [], {}).targets).toHaveLength(2);
    expect(out.list.every((e) => !e.name.startsWith('Lunge'))).toBe(true);
  });
  it('an exercise already done can’t be swapped', () => {
    expect(swapList({ list, name: 'Bench Press', pick: pool[0], done: ['Bench Press'], setsDone: {}, lastTop: null })).toBeNull();
  });
});
