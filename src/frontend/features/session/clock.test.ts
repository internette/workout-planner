import { clockPatch, countAt } from './clock';

// docs/specs/live-workout.md rule 3: pausing the clock also pauses a rest or timed set where it stands; resuming
// carries them on from there.

const T0 = 1_800_000_000_000;

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
});
afterEach(() => jest.useRealTimers());

const rest = { id: 's1', after: 'Squat', endsAt: T0 + 60_000, total: 60 };
const hold = { id: 's1', name: 'Plank', startsAt: T0 + 5_000, endsAt: T0 + 50_000, total: 45 };

describe('clockPatch', () => {
  it('sets the clock for that session only', () => {
    const p = clockPatch({ workoutTimer: { other: { elapsed: 5, runningSince: null } }, rest: null, hold: null }, 's1', { elapsed: 0, runningSince: T0 });
    expect(p.workoutTimer).toEqual({ other: { elapsed: 5, runningSince: null }, s1: { elapsed: 0, runningSince: T0 } });
    expect(p.rest).toBeUndefined();
  });

  it('pauses the rest and timed set with the clock', () => {
    const p = clockPatch({ workoutTimer: {}, rest, hold }, 's1', { elapsed: 30, runningSince: null });
    expect(p.rest?.pausedAt).toBe(T0);
    expect(p.hold?.pausedAt).toBe(T0);
  });

  it('carries them on from where they stood when resumed', () => {
    const paused = { workoutTimer: {}, rest: { ...rest, pausedAt: T0 }, hold: { ...hold, pausedAt: T0 } };
    jest.setSystemTime(T0 + 20_000);
    const p = clockPatch(paused, 's1', { elapsed: 30, runningSince: T0 + 20_000 });
    expect(p.rest).toEqual({ ...rest, pausedAt: null, endsAt: rest.endsAt + 20_000 });
    expect(p.hold).toEqual({ ...hold, pausedAt: null, endsAt: hold.endsAt + 20_000, startsAt: hold.startsAt + 20_000 });
  });

  it("doesn't move a pause already under way", () => {
    const paused = { workoutTimer: {}, rest: { ...rest, pausedAt: T0 - 1000 }, hold: null };
    expect(clockPatch(paused, 's1', { elapsed: 30, runningSince: null }).rest?.pausedAt).toBe(T0 - 1000);
  });

  it("leaves another session's rest alone", () => {
    const p = clockPatch({ workoutTimer: {}, rest: { ...rest, id: 'other' }, hold: null }, 's1', { elapsed: 0, runningSince: null });
    expect(p.rest).toBeUndefined();
  });
});

describe('countAt', () => {
  it('counts from the pause, else now', () => {
    expect(countAt({ pausedAt: T0 - 5 })).toBe(T0 - 5);
    expect(countAt({})).toBe(T0);
  });
});
