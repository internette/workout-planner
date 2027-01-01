import type { Exercise } from '../types';
import { liveView, sessionFrom, doneSetLive } from './live';
import { fixOneSet, openSheet, saveLogFix, saveSheet, sheetView, stepIn, toggleFix, typeIn, withLive } from './sheet';

// docs/specs/live-workout.md, rules 21, 28–30: the exercise's sheet, fixing done sets, and Change on the set just done.

const ex = (name: string, sets = '3 × 8', weight = '40 lb', rest = '60 sec'): Exercise => ({ name, sets, weight, rest, i: 'h', areas: [] }) as Exercise;
const list = [ex('Bench Press'), ex('Row'), ex('Pallof Press · Left', '2 × 10', '20 lb'), ex('Pallof Press · Right', '2 × 10', '20 lb')];
const T = 1_000_000;

describe('the sheet (rule 28)', () => {
  const s0 = doneSetLive(sessionFrom(list, [], {}), 'p', list, 'Bench Press', T, false, true)!.s;
  const d0 = openSheet(s0, list, 'Bench Press')!;
  it('opens where the next set starts, and says which sets it reaches', () => {
    expect(d0).toMatchObject({ w: '40', r: '8', sets: '3', rest: '60' });
    expect(sheetView(s0, list, d0)).toMatchObject({ sub: 'Sets 2–3 still to do', moreLine: 'Sets and rest · 3 sets, 60 sec rest', fixLabel: 'Fix sets already done (1)', both: false });
  });
  it('steps the weight by 5 lb and never takes sets below those done', () => {
    const e = list[0];
    expect(stepIn(d0, e, 1, 'w', 1).w).toBe('45');
    expect(stepIn({ ...d0, sets: '1' }, e, 1, 'sets', -1).sets).toBe('1');
    expect(typeIn(d0, 'r', '10x').r).toBe('10');
  });
  it('Save changes every set still to do, never one set, and says so', () => {
    const step = saveSheet(s0, list, { ...d0, w: '45' }, false, true)!;
    expect(step.notice).toBe('Bench Press: sets 2–3 now 45 lb × 8.');
    const v = liveView({ id: 'p', list: withLive(list, step.s), s: step.s, finished: false, now: T });
    expect(v.setCard).toMatchObject({ name: 'Bench Press', label: 'Set 2 of 3', logged: '45 lb × 8' });
    expect(step.s.setLog['Bench Press']).toEqual([{ w: 40, r: 8 }]);
  });
  it('as many sets as are done finishes the exercise', () => {
    const step = saveSheet(s0, list, { ...d0, sets: '1' }, false, true)!;
    expect(step.notice).toBe('Bench Press finished at 1 set.');
    expect(step.s.done).toEqual(['Bench Press']);
    expect(step.ticks).toMatchObject({ names: ['Bench Press'] });
  });
  it('a new rest is used for today', () => {
    const step = saveSheet(s0, list, { ...d0, rest: '90' }, false, true)!;
    expect(withLive(list, step.s)[0].rest).toBe('90 sec');
    expect(step.notice).toBe('Bench Press: sets 2–3 now 40 lb × 8, 90 sec rest.');
  });
  it('Same for both sides changes the other side too', () => {
    const s = sessionFrom(list, [], {});
    const d = openSheet(s, list, 'Pallof Press · Left')!;
    expect(sheetView(s, list, d)!.both).toBe(true);
    const step = saveSheet(s, list, { ...d, w: '25' }, false, true)!;
    expect(step.notice).toBe('Pallof Press: sets 1–2 now 25 lb × 10, both sides.');
    expect(step.s.saved!['Pallof Press · Right']).toMatchObject({ w: 25 });
  });
  it('fixes sets already done with it', () => {
    const d = toggleFix(s0, d0);
    expect(d.fix).toEqual([{ w: '40', r: '8' }]);
    const step = saveSheet(s0, list, { ...d, fix: [{ w: '40', r: '7' }] }, false, true)!;
    expect(step.notice).toBe('Bench Press: sets 2–3 now 40 lb × 8. Set 1 fixed.');
    expect(step.s.setLog['Bench Press']).toEqual([{ w: 40, r: 7 }]);
  });
});

it('Save sets fixes a finished exercise’s done sets (rule 30)', () => {
  const s = sessionFrom(list, ['Row'], { Row: [{ w: 40, r: 8 }, { w: 40, r: 8 }, { w: 40, r: 8 }] } as any);
  const step = saveLogFix(s, list, 'Row', [{ w: '40', r: '8' }, { w: '40', r: '7' }, { w: '40', r: '8' }], false, true)!;
  expect(step.notice).toBe('Row set 2 fixed: 40 lb × 7.');
  expect(saveLogFix(s, list, 'Row', [{ w: '40', r: '8' }, { w: '40', r: '8' }, { w: '40', r: '8' }], false, true)).toBeNull();
});

it('Change on the set just done fixes that one set (rule 21)', () => {
  const s = doneSetLive(sessionFrom(list, [], {}), 'p', list, 'Row', T, false, true)!.s;
  const step = fixOneSet(s, list, 'Row', 0, '35', '8', false, true)!;
  expect(step.announce).toBe('Set 1 changed to 35 lb × 8.');
  expect(step.s.setLog.Row).toEqual([{ w: 35, r: 8 }]);
});

it('the list has a pencil on each exercise but the set card’s (rule 30)', () => {
  const s = sessionFrom(list, ['Row'], { Row: [{ w: 40, r: 8 }] } as any);
  const v = liveView({ id: 'p', list, s, finished: false, now: T });
  expect(v.rows.map((r) => r.edit)).toEqual([null, 'fix', 'change', 'change']);
});

it('the set just done offers Change, except a timed set (rule 21)', () => {
  const s = doneSetLive(sessionFrom(list, [], {}), 'p', list, 'Row', T, false, true)!.s;
  const v = liveView({ id: 'p', list, s, finished: false, now: T });
  expect(v.justDone!.change).toEqual({ name: 'Row', index: 0, aria: 'Change set 1 of Row: 40 lb × 8' });
});

it('Use in later workouts too hands back each change from the plan, and the notice says how many (rule 28b)', () => {
  const s = sessionFrom(list, [], {});
  const d = { ...openSheet(s, list, 'Bench Press')!, w: '45', later: true };
  const step = saveSheet(s, list, d, false, true, 3)!;
  expect(step.later).toEqual([{ name: 'Bench Press', from: { w: 40, r: 8 }, to: { w: 45, r: 8 } }]);
  expect(step.notice).toBe('Bench Press: sets 1–3 now 45 lb × 8. Also in 3 later workouts.');
  expect(saveSheet(s, list, { ...d, later: false }, false, true, 3)!.later).toBeNull();
});
