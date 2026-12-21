import { shieldText, weekRow } from './weekRow';

// docs/specs/progress.md, On the Calendar (rules 8–12): the streak row most days, "Your week in review" on Saturday
// (this week) and Sunday (last week).

const SUN = 0,
  TUE = 2,
  SAT = 6;
const none = { done: 0, planned: 0 };

describe('weekRow', () => {
  it('sums up this week on Saturday, with the streak under it', () => {
    expect(weekRow({ weekday: SAT, streak: 18, shieldUsedOn: null, thisWeek: { done: 5, planned: 6 }, lastWeek: none })).toEqual({
      eyebrow: 'Your week in review',
      title: '5 of 6 sessions done',
      meta: '18 day streak',
    });
  });

  it('sums up last week on Sunday, when the new week starts', () => {
    expect(weekRow({ weekday: SUN, streak: 3, shieldUsedOn: null, thisWeek: { done: 0, planned: 4 }, lastWeek: { done: 6, planned: 7 } })).toEqual({
      eyebrow: 'Your week in review',
      title: 'Last week: 6 of 7 sessions done',
      meta: '3 day streak',
    });
  });

  it('says one session, not one sessions', () => {
    expect(weekRow({ weekday: SAT, streak: 1, shieldUsedOn: null, thisWeek: { done: 1, planned: 1 }, lastWeek: none })?.title).toBe('1 of 1 session done');
  });

  it('asks for a full day under the review when there is no streak', () => {
    expect(weekRow({ weekday: SAT, streak: 0, shieldUsedOn: null, thisWeek: { done: 0, planned: 3 }, lastWeek: none })?.meta).toBe(
      'Finish everything planned for a day to start a streak.',
    );
  });

  it('shows the streak and a ready shield on other days', () => {
    expect(weekRow({ weekday: TUE, streak: 18, shieldUsedOn: null, thisWeek: { done: 2, planned: 6 }, lastWeek: { done: 6, planned: 7 } })).toEqual({
      title: '18 day streak',
      meta: 'Shield ready this week',
    });
  });

  it('names the day the shield was used', () => {
    expect(weekRow({ weekday: TUE, streak: 4, shieldUsedOn: 1, thisWeek: none, lastWeek: none })?.meta).toBe('Shield used on Monday');
  });

  it('falls back to the streak on a Saturday or Sunday with nothing to sum up', () => {
    expect(weekRow({ weekday: SAT, streak: 5, shieldUsedOn: null, thisWeek: none, lastWeek: none })?.title).toBe('5 day streak');
    expect(weekRow({ weekday: SUN, streak: 5, shieldUsedOn: null, thisWeek: { done: 0, planned: 3 }, lastWeek: none })?.title).toBe('5 day streak');
  });

  it('shows no row with no streak on other days, or with nothing at all', () => {
    expect(weekRow({ weekday: TUE, streak: 0, shieldUsedOn: null, thisWeek: { done: 0, planned: 3 }, lastWeek: none })).toBeNull();
    expect(weekRow({ weekday: SAT, streak: 0, shieldUsedOn: null, thisWeek: none, lastWeek: none })).toBeNull();
  });
});

describe('shieldText: the same shield words on the Calendar row and the Progress streak (rule 5)', () => {
  it('says the shield is ready while it is unused', () => {
    expect(shieldText(null)).toBe('Shield ready this week');
  });
  it('names the day it covered once used', () => {
    expect(shieldText(2)).toBe('Shield used on Tuesday');
  });
});
