import { mondayOf, resultOf, toCheck, toGoal } from './rows';

// docs/specs/progress.md, Readiness: a check is saved as a coach_checkins row whose result has kind "readiness"; a goal
// set before readiness has kind "goal" and is turned into a check when read.

describe('readiness rows', () => {
  it('reads a saved check, keeping only what it knows', () => {
    const c = toCheck({ id: 7, result: { kind: 'readiness', type: 'skill', name: 'Pull-up', setOn: '2027-01-01', skill: 'pullup', step: 2, junk: 1, answers: { q: [{ on: '2027-01-02', value: 30 }, { bad: true }] } } });
    expect(c).toEqual({ id: '7', type: 'skill', name: 'Pull-up', setOn: '2027-01-01', skill: 'pullup', step: 2, answers: { q: [{ on: '2027-01-02', value: 30 }] } });
  });

  it('isn’t a check for another kind of row, or a broken one', () => {
    expect(toCheck({ id: 1, result: { kind: 'checkin' } })).toBeNull();
    expect(toCheck({ id: 1, result: { kind: 'readiness', type: 'nope', name: 'x', setOn: '2027-01-01' } })).toBeNull();
  });

  it('reads an old goal row', () => {
    expect(toGoal({ id: 3, result: { kind: 'goal', type: 'lift', target: 70, exercise: 'Lat Pulldown' } })).toEqual({ id: '3', kind: 'lift', target: 70, exercise: 'Lat Pulldown' });
    expect(toGoal({ id: 3, result: { kind: 'goal', type: 'lift' } })).toBeNull();
  });

  it('saves a check without its id, marked as readiness', () => {
    expect(resultOf({ id: '9', type: 'own', name: 'Ski season', setOn: '2027-01-01' })).toEqual({ kind: 'readiness', type: 'own', name: 'Ski season', setOn: '2027-01-01' });
  });

  it('files a check under the Monday of its week', () => {
    expect(mondayOf('2027-01-01')).toBe('2026-12-28');
    expect(mondayOf('2027-01-04')).toBe('2027-01-04');
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
  });
});
