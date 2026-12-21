import { checkRowLine, numbersMeta, streakTitle } from './progressParts';

describe('Look back: The numbers row', () => {
  it('names bests, all time and the coach numbers when the coach is on', () => {
    expect(numbersMeta(true)).toBe('Bests, all time, lifts, muscles, effort');
  });
  it('names bests, all time and what you stuck with when the coach numbers are not there', () => {
    expect(numbersMeta(false)).toBe('Bests, all time, what you stuck with');
  });
});

describe('Readiness rows take one line under the name (rule 19)', () => {
  it('a check with a date shows its date line', () => {
    expect(checkRowLine({ when: 'Jan 10 · 3 weeks to go', line: 'Add one leg day a week' })).toBe('Jan 10 · 3 weeks to go');
  });
  it('any other check shows what is next', () => {
    expect(checkRowLine({ when: null, line: 'Move up next pull day' })).toBe('Move up next pull day');
    expect(checkRowLine({ line: '65 lb × 8 once so far (Dec 16)' })).toBe('65 lb × 8 once so far (Dec 16)');
  });
});

describe('The streak title (rule 2)', () => {
  it('reads as plain words', () => {
    expect(streakTitle(18, 'day')).toBe('18 day streak');
    expect(streakTitle(0, 'day')).toBe('0 day streak');
  });
});
