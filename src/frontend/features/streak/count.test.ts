import { currentStreak, longestStreak, type StreakDay } from './count';

// docs/specs/progress.md, Streak and Streak shields. Only planned days are listed, oldest first, so rest days
// (rule 1) are simply absent and can't break anything.

const done: StreakDay = { complete: true, covered: false, today: false };
const missed: StreakDay = { complete: false, covered: false, today: false };
const shielded: StreakDay = { complete: false, covered: true, today: false };
const todayOpen: StreakDay = { complete: false, covered: false, today: true };

describe('currentStreak', () => {
  it('is 0 with nothing planned', () => {
    expect(currentStreak([])).toBe(0);
  });

  it('counts the planned days in a row where everything was done', () => {
    expect(currentStreak([done, done, done])).toBe(3);
  });

  it('stops at the last day not all done', () => {
    expect(currentStreak([done, done, missed, done, done])).toBe(2);
    expect(currentStreak([done, done, missed])).toBe(0);
  });

  it("doesn't break on today while it's still open (rule 2: \"Clear it to reach 4\")", () => {
    expect(currentStreak([done, done, done, todayOpen])).toBe(3);
  });

  it('lets a shielded or charm-covered day keep the streak without adding to it (rules 4 and 7)', () => {
    expect(currentStreak([done, done, shielded, done])).toBe(3);
    expect(currentStreak([done, shielded])).toBe(1);
  });

  // Spec rule 2 says "Today's quest is still open. Clear it to reach 4.", so clearing today should make a 3 day
  // streak a 4 day one. The code leaves today out even once it's cleared, so the card says "3 day streak · Today is
  // cleared." Raised in the PR rather than tested in.
  it.todo('counts today once it is cleared (spec rule 2; the code leaves today out)');
});

describe('longestStreak', () => {
  it('is the longest run of complete days', () => {
    expect(longestStreak([done, done, missed, done, done, done, missed, done])).toBe(3);
  });

  it('carries a run across a shielded day without counting it', () => {
    expect(longestStreak([done, shielded, done, done])).toBe(3);
  });

  it('counts today when it is cleared', () => {
    expect(longestStreak([done, { ...done, today: true }])).toBe(2);
  });

  it('is 0 when nothing was ever all done', () => {
    expect(longestStreak([missed, todayOpen])).toBe(0);
  });
});
