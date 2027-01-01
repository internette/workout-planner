import type { Exercise } from '../types';
import { sessionFrom } from './live';
import { didItAll, pastRows, pastSets, plannedMinutes, savePast, stepPast, typePast } from './past';

// docs/specs/live-workout.md rules 43–44: a day gone by, Log sets and I did it.

const row = { name: 'Row', sets: '3 × 10', weight: '40 lb', rest: 60 } as unknown as Exercise;
const plank = { name: 'Plank', sets: '2 × 30 sec', weight: '', rest: 30 } as unknown as Exercise;

it('opens an exercise with each set as the plan has it, or as logged', () => {
  expect(pastRows(row, [])).toEqual([{ w: '40', r: '10' }, { w: '40', r: '10' }, { w: '40', r: '10' }]);
  expect(pastRows(row, [{ w: 45, r: 8 }])).toEqual([{ w: '45', r: '8' }, { w: '45', r: '8' }, { w: '45', r: '8' }]);
});

it('typing and − / + keep to numbers', () => {
  expect(typePast('w', '4a5.5')).toBe('45.5');
  expect(typePast('r', '1.2')).toBe('12');
  expect(stepPast(row, '40', 'w', 1)).toBe('45');
  expect(stepPast(row, '1', 'r', -1)).toBe('');
});

it('saving logs the sets as typed and ticks the exercise off', () => {
  const list = [row, plank];
  const out = savePast(sessionFrom(list, [], {}), list, 'Row', [{ w: '45', r: '8' }, { w: '45', r: '8' }, { w: '', r: '6' }], false)!;
  expect(pastSets(row, [{ w: '45', r: '8' }])).toEqual([{ w: 45, r: 8 }]);
  expect(out.s.done).toEqual(['Row']);
  expect(out.s.setLog.Row).toHaveLength(3);
  expect(out.ticks).toMatchObject({ names: ['Row'], completed: false });
  expect(out.announce).toBe('3 sets of Row saved.');
});

it('I did it logs every set still to do as planned, in one save', () => {
  const list = [row, plank];
  const out = didItAll(sessionFrom(list, [], {}), list, false);
  expect(out.s.done).toEqual(['Row', 'Plank']);
  expect(out.s.setLog.Row).toEqual([{ w: 40, r: 10 }, { w: 40, r: 10 }, { w: 40, r: 10 }]);
  expect(out.ticks.completed).toBe(true);
  expect(out.notice).toBe('Logged 5 sets as planned.');
});

it('reads the planned length for the Finish sheet', () => {
  expect(plannedMinutes('~45 min')).toBe(45);
  expect(plannedMinutes('1 h 15 min')).toBe(75);
  expect(plannedMinutes('')).toBe(0);
});
