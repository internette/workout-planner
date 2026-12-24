import { checkRowLine, numbersMeta, streakTitle, weekCards, weekLine } from './progressParts';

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

describe('Your week: This week and where the streak goes (rules 16 and 17)', () => {
  it('a weekday with workouts this week: This week, with the streak on it', () => {
    expect(weekCards({ review: false, showThisWeek: true, plannedThisWeek: true })).toEqual({ thisWeek: true, streakIn: 'week' });
  });
  it('nothing planned this week: no This week, the streak alone', () => {
    expect(weekCards({ review: false, showThisWeek: true, plannedThisWeek: false })).toEqual({ thisWeek: false, streakIn: 'alone' });
  });
  it('Saturday: the review takes This week’s place and holds the streak', () => {
    expect(weekCards({ review: true, showThisWeek: false, plannedThisWeek: true })).toEqual({ thisWeek: false, streakIn: 'review' });
  });
  it('Sunday with nothing planned this week: last week’s review with the streak, no This week', () => {
    expect(weekCards({ review: true, showThisWeek: true, plannedThisWeek: false })).toEqual({ thisWeek: false, streakIn: 'review' });
  });
});

describe('this week in one line (rule 35)', () => {
  it('says done, not done and to go, in the Calendar’s words', () => {
    expect(weekLine(2, 0, 2, 1).map((p) => p.n + ' ' + p.label)).toEqual(['2 done', '2 not done', '1 to go']);
  });
  it('leaves out partly and not done when there are none', () => {
    expect(weekLine(1, 1, 0, 3).map((p) => p.label)).toEqual(['done', 'partly', 'to go']);
  });
});
