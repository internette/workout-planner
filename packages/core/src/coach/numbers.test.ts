// docs/specs/coach.md, rules 13–17: the coach's numbers, counted from what's loaded.
import type { Entry, Exercise } from '../types';
import { coachNumbers, effortTrend, lighterLine, type CoachNumbersInput } from './numbers';

const TODAY = '2026-12-31'; // a Thursday
const ex = (name: string, sets: string, weight: string, areas: string[], muscles: string[] | null = null): Exercise => ({ name, sets, weight, areas, muscles, rest: '', i: '' }) as Exercise;
const entry = (id: string, name: string, areas: string[]): Entry => ({ id, name, exKey: id, areas }) as unknown as Entry;

function input(more: Partial<CoachNumbersInput> = {}): CoachNumbersInput {
  const lists: Record<string, Exercise[]> = {
    a: [ex('Squat', '3 × 8', '40 lb', ['Legs'], ['Quads', 'Glutes'])],
    b: [ex('Squat', '3 × 8', '50 lb', ['Legs'], ['Quads', 'Glutes'])],
    c: [ex('Squat', '3 × 8', '50 lb', ['Legs'], ['Quads', 'Glutes'])],
  };
  return {
    entries: [
      { iso: '2026-12-15', av: entry('a', 'Legs', ['Legs']) },
      { iso: '2026-12-22', av: entry('b', 'Legs', ['Legs']) },
      { iso: '2027-01-05', av: entry('c', 'Legs', ['Legs']) },
    ],
    exercisesOf: (av) => lists[av.exKey] || [],
    isDone: (av) => av.id === 'a' || av.id === 'b',
    done: { a: ['Squat'], b: ['Squat'] },
    setLog: { b: { Squat: [{ w: 55, r: 8 }] } },
    diary: { a: { rpe: 2 }, b: { rpe: 4 } },
    catalog: [ex('Calf Raise', '3 × 15', '', ['Legs'], ['Calves'])],
    today: TODAY,
    ...more,
  };
}

describe('the coach’s numbers', () => {
  it('lists each weighted lift done twice, from its first weight to its latest as logged (rule 16)', () => {
    const c = coachNumbers(input());
    expect(c.lifts).toEqual([{ name: 'Squat', span: '40 → 55 lb', change: '+15', up: true }]);
  });

  it('marks a muscle under the line, with ideas to add and the next workout that fits (rule 15)', () => {
    const c = coachNumbers(input());
    expect(c.hasSets).toBe(true);
    const calves = c.muscle('Calves');
    expect(calves.low).toBe(true);
    expect(calves.line).toBe('No sets in 4 weeks.');
    expect(calves.ideas.map((x) => x.name)).toEqual(['Calf Raise']);
    expect(calves.target).toEqual({ workout: 'Legs', date: '2027-01-05' });
    // 3 sets ticked, then 1 set as logged: what was done, not what was planned.
    expect(c.muscle('Quads').fedBy[0]).toEqual({ name: 'Squat', sets: '4 sets' });
  });

  it('averages each week’s effort from the Chronicle, and says which way it’s heading (rule 17)', () => {
    const c = coachNumbers(input());
    expect(c.effort.map((w) => w.avg)).toEqual([null, 2, 4, null]);
    expect(c.effort[3].label).toBe('This week');
    expect(effortTrend(c.effort)).toBe('Up a little from last week.');
    expect(effortTrend([{ label: '', avg: 2, n: 1 }, { label: '', avg: 3, n: 1 }, { label: '', avg: 4, n: 1 }, { label: '', avg: 5, n: 1 }])).toBe('Up 3 weeks running.');
    expect(effortTrend([{ label: '', avg: 2, n: 1 }])).toBe('');
  });

  it('shows nothing to count before a lifting workout is done', () => {
    const c = coachNumbers(input({ isDone: () => false, done: {}, setLog: {}, diary: {} }));
    expect(c.hasSets).toBe(false);
    expect(c.lifts).toEqual([]);
    expect(c.hasEffort).toBe(false);
  });
});

describe('the line under Effort about lighter weeks (rule 18)', () => {
  const range = (a: string, b: string) => a + '..' + b;
  it('names one coming up, or says how long since the last', () => {
    expect(lighterLine([{ from: '2027-01-04', to: '2027-01-10' }], TODAY, range)).toEqual({ line: '2027-01-04..2027-01-10 is a lighter week.', ahead: true });
    expect(lighterLine([{ from: '2026-12-07', to: '2026-12-13' }], TODAY, range).line).toBe('Your last lighter week was 2 weeks ago.');
    expect(lighterLine([{ from: '2026-12-21', to: '2026-12-27' }], TODAY, range).line).toBe('Your last lighter week just ended.');
    expect(lighterLine([], TODAY, range).line).toBe('You haven’t had a lighter week yet.');
  });
});
