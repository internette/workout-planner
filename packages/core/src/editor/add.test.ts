import type { Exercise } from '../types';
import { addable, addRow, addTo, allIn, areasOf, browsedText, pickList } from './add';

// docs/specs/workout-editor.md, rules 14 and 18: Add exercise's From Spellbook.

const ex = (name: string, areas: string[] = ['Chest'], over: Partial<Exercise> = {}): Exercise => ({ name, sets: '3 × 10', weight: '', rest: '60 sec', i: 'h', areas, ...over });

describe('what could go in', () => {
  const model = {
    EX: { 'Push day': [ex('Bench Press'), ex('Pallof Press · Left', ['Core']), ex('Pallof Press · Right', ['Core'])] },
    library: [ex('Cable Fly', ['Chest'], { id: 'mine' })],
    builtins: [ex('Cable Fly', ['Chest'], { builtin: true }), ex('Squat', ['Legs'], { builtin: true })],
  };
  it('lists each once by its name without a side, less what the workout already has, your own first', () => {
    const all = addable(model, [ex('Bench Press')]);
    expect(all.map((e) => e.name).sort()).toEqual(['Cable Fly', 'Pallof Press', 'Squat']);
    expect(all.find((e) => e.name === 'Cable Fly')!.id).toBe('mine');
  });
  it('still offers one done a side at a time when only one side is in', () => {
    expect(addable(model, [ex('Pallof Press · Left', ['Core'])]).some((e) => e.name === 'Pallof Press')).toBe(true);
    expect(addable(model, [ex('Pallof Press · Left', ['Core']), ex('Pallof Press · Right', ['Core'])]).some((e) => e.name === 'Pallof Press')).toBe(false);
  });
  it("takes the workout's areas from its exercises (rule 14)", () => {
    expect(areasOf([ex('A', ['Chest']), ex('B', ['Arms', 'Chest'])])).toEqual(['Chest', 'Arms']);
  });
});

describe('the list (rule 18)', () => {
  const all = [ex('Squat', ['Legs']), ex('Cable Fly', ['Chest']), ex('Curl', ['Arms'])];
  it("starts narrowed to the workout's areas, and says so", () => {
    const p = pickList(all, { areas: ['Chest', 'Arms'], everything: false, q: '' });
    expect(p.items.map((e) => e.name)).toEqual(['Cable Fly', 'Curl']);
    expect(p.filterNote).toBe('Showing exercises for Chest and Arms.');
    expect(pickList(all, { areas: ['Chest', 'Arms'], everything: true, q: '' }).narrowLabel).toBe('Only Chest and Arms');
  });
  it('searches by name, and says when nothing matches', () => {
    expect(pickList(all, { areas: [], everything: false, q: 'sq' }).items.map((e) => e.name)).toEqual(['Squat']);
    const none = pickList(all, { areas: ['Chest'], everything: false, q: 'zzz' });
    expect(none.emptyNote).toBe('No exercises match “zzz” for Chest.');
    expect(none.announce).toBe('No exercises match “zzz” for Chest.');
  });
  it('shows 25, then says how many more', () => {
    const many = Array.from({ length: 30 }, (_, i) => ex('Lift ' + String(i).padStart(2, '0')));
    const p = pickList(many, { areas: [], everything: false, q: '' });
    expect(p.items).toHaveLength(25);
    expect(p.more).toBe('5 more exercises — search to find one.');
  });
});

describe('adding one', () => {
  it('adds it at the end, without its id', () => {
    const r = addTo([ex('Bench Press')], ex('Cable Fly', ['Chest'], { id: 'mine' }))!;
    expect(r.list.map((e) => e.name)).toEqual(['Bench Press', 'Cable Fly']);
    expect(r.list[1].id).toBeUndefined();
    expect(r.text).toBe('Cable Fly added.');
  });
  it('adds both sides of one done a side at a time', () => {
    const r = addTo([], ex('Pallof Press', ['Core']))!;
    expect(r.list.map((e) => e.name)).toEqual(['Pallof Press · Left', 'Pallof Press · Right']);
    expect(r.text).toBe('Pallof Press added for the left and right sides.');
  });
  it('adds the missing side right after the one there, with its numbers', () => {
    const list = [ex('Pallof Press · Left', ['Core'], { id: 'p', sets: '2 × 12' }), ex('Row')];
    expect(addRow(list, ex('Pallof Press', ['Core'])).detail).toBe('In this workout · right side missing');
    const r = addTo(list, ex('Pallof Press', ['Core']))!;
    expect(r.list.map((e) => e.name)).toEqual(['Pallof Press · Left', 'Pallof Press · Right', 'Row']);
    expect(r.list[1]).toMatchObject({ sets: '2 × 12', id: undefined });
    expect(r.text).toBe('Pallof Press added for the right side.');
  });
  it("won't add one twice", () => {
    expect(addTo([ex('Row')], ex('Row'))).toBeNull();
  });
});

describe('Browse the full Spellbook', () => {
  it('marks an exercise "In workout" only when all of it is there', () => {
    expect(allIn(['Row'], 'Row')).toBe(true);
    expect(allIn(['Row'], 'Fly')).toBe(false);
    expect(allIn(['Single-Arm Row · Left'], 'Single-Arm Row')).toBe(false);
    expect(allIn(['Single-Arm Row · Left', 'Single-Arm Row · Right'], 'Single-Arm Row')).toBe(true);
    expect(allIn(['Single-Arm Row'], 'Single-Arm Row')).toBe(true);
  });

  it('says what came back', () => {
    expect(browsedText('Row', 1)).toBe('“Row” added. Save to keep it.');
    expect(browsedText('Single-Arm Row', 2)).toBe('“Single-Arm Row” added (left and right sides). Save to keep it.');
  });
});
