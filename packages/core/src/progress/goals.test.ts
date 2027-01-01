// Goals set before readiness (docs/specs/progress.md, rule 29): the title a goal gives the check it turns into.
import { goalTitle } from './goals';

describe('goal titles (rule 29)', () => {
  it('names a lift and a hold goal with its target', () => {
    expect(goalTitle({ kind: 'lift', exercise: 'Lat Pulldown', target: 70 })).toBe('Lat Pulldown 70 lb');
    expect(goalTitle({ kind: 'hold', exercise: 'Dead Hang', target: 60 })).toBe('Dead Hang 60 sec');
  });
  it('names sessions a week and a streak goal', () => {
    expect(goalTitle({ kind: 'sessions', target: 4 })).toBe('4 sessions a week');
    expect(goalTitle({ kind: 'sessions', target: 1 })).toBe('1 session a week');
    expect(goalTitle({ kind: 'streak', target: 30 })).toBe('30 day streak');
  });
  it('uses an own goal’s name', () => {
    expect(goalTitle({ kind: 'own', name: 'Touch my toes', target: 1 })).toBe('Touch my toes');
  });
});
