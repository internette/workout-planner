import { ceremoniesWait, ceremonyPlays, earnedRows } from './ceremonies';

// Ranks-and-rewards spec, rule 21b: a rank-up, a boss and new achievements wait for the workout to be over.
describe('ceremoniesWait', () => {
  const calm = { timerRunning: false, workoutLive: false, screen: 'day' };

  it('lets ceremonies play when no workout is under way', () => {
    expect(ceremoniesWait(calm)).toBe(false);
  });

  it('waits while the clock, a rest or a timed set is counting', () => {
    expect(ceremoniesWait({ ...calm, timerRunning: true, screen: 'detail' })).toBe(true);
  });

  it('waits while a workout is paused or its Finish sheet is open', () => {
    expect(ceremoniesWait({ ...calm, workoutLive: true, screen: 'detail' })).toBe(true);
    // Also from another screen: the workout is still under way.
    expect(ceremoniesWait({ ...calm, workoutLive: true, screen: 'progress' })).toBe(true);
  });

  it('waits on the writing page after Finish', () => {
    expect(ceremoniesWait({ ...calm, screen: 'newEntry' })).toBe(true);
  });

  it('plays on Workout sealed', () => {
    expect(ceremoniesWait({ ...calm, screen: 'saved' })).toBe(false);
  });
});

// Rule 21c: Workout sealed lists what the workout earned; only a new rank still plays.
describe('after a workout, on Workout sealed', () => {
  it('still plays a new rank', () => {
    expect(ceremonyPlays('rank', true)).toBe(true);
  });

  it('lists a boss and achievements instead of opening them', () => {
    expect(ceremonyPlays('boss', true)).toBe(false);
    expect(ceremonyPlays('achievements', true)).toBe(false);
  });

  it('plays everything anywhere else', () => {
    expect(ceremonyPlays('boss', false)).toBe(true);
    expect(ceremonyPlays('achievements', false)).toBe(true);
  });

  const names = { rank: 'Moonlit Adept', nextRank: 'Starlit Adept', boss: 'Hollow Moon' };

  it('lists the rank, the boss, then the achievements', () => {
    const rows = earnedRows({ rank: true, boss: 'won', achievements: [{ name: '50 workouts' }, { name: 'a' }, { name: 'b' }] }, names);
    expect(rows.map((r) => r.key)).toEqual(['rank', 'boss', 'achievements']);
    expect(rows[0]).toMatchObject({ title: 'New rank: Moonlit Adept', meta: 'On to Starlit Adept' });
    expect(rows[1].title).toBe('Hollow Moon beaten');
    expect(rows[2]).toMatchObject({ title: '3 achievements', meta: '50 workouts, and 2 more' });
  });

  it('says a boss appeared, and a single achievement by name', () => {
    const rows = earnedRows({ boss: 'appear', achievements: [{ name: 'First spark' }] }, names);
    expect(rows[0].title).toBe('Hollow Moon appears');
    expect(rows[1]).toMatchObject({ title: 'New achievement', meta: 'First spark' });
  });

  it('lists nothing when nothing was earned', () => {
    expect(earnedRows({}, names)).toEqual([]);
  });
});
