import { ceremoniesWait } from './ceremonies';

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
