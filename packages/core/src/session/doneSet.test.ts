import type { Exercise } from '../types';
import { doneSet, type LiveSession } from './doneSet';

// docs/specs/live-workout.md: Done set (rules 10–11, 15), the rest after it (18) and the set's log (27). The step the
// web app and the phone app share.

const ex = (name: string, sets = '3 × 8', rest = '60 sec', weight = '40 lb'): Exercise => ({ name, sets, weight, rest, i: 'h', areas: [] }) as Exercise;
const fresh = (over: Partial<LiveSession> = {}): LiveSession => ({ done: [], setsDone: {}, setLog: {}, clock: null, rest: null, hold: null, justDone: null, ...over });
const NOW = 1_000_000;
const opts = { logged: { w: 40, r: 8 }, finished: false, setLogReady: true } as any;

describe('a set that does not finish its exercise', () => {
  const list = [ex('Squat'), ex('Lunge')];
  const step = doneSet(fresh(), 'p1', list, 'Squat', NOW, opts)!;

  it('counts the set, logs what it was and says which set it was', () => {
    expect(step.session.setsDone).toEqual({ Squat: 1 });
    expect(step.session.setLog).toEqual({ Squat: [{ w: 40, r: 8 }] });
    expect(step.session.justDone).toEqual({ id: 'p1', name: 'Squat', set: 1 });
    expect(step.session.done).toEqual([]);
  });

  it('starts the clock when it is not going (rule 11)', () => {
    expect(step.session.clock).toEqual({ elapsed: 0, runningSince: NOW });
  });

  it('starts the exercise’s rest (rule 18)', () => {
    expect(step.session.rest).toEqual({ id: 'p1', after: 'Squat', endsAt: NOW + 60_000, total: 60 });
    expect(step.announce).toBe('Set 1 of 3 done. Rest 60 seconds.');
  });

  it('saves the set once the set log can be, and not before', () => {
    expect(step.ticks).toEqual({ names: [], completed: false, log: { Squat: [{ w: 40, r: 8 }] } });
    expect(doneSet(fresh(), 'p1', list, 'Squat', NOW, { ...opts, setLogReady: false })!.ticks).toBeNull();
  });
});

describe('the last set of an exercise', () => {
  const list = [ex('Squat'), ex('Lunge')];
  const s = fresh({ setsDone: { Squat: 2 }, setLog: { Squat: [{ w: 40, r: 8 }, { w: 40, r: 8 }] }, clock: { elapsed: 30, runningSince: NOW - 5000 } });
  const step = doneSet(s, 'p1', list, 'Squat', NOW, { ...opts, logged: { w: 45, r: 6 } })!;

  it('ticks it off and saves the ticks', () => {
    expect(step.session.done).toEqual(['Squat']);
    expect(step.ticks).toMatchObject({ names: ['Squat'], completed: false });
    expect(step.announce).toBe('Squat done. 1 of 2 exercises done. Rest 60 seconds.');
  });

  it('keeps a running clock as it is, and adds the set to the log', () => {
    expect(step.session.clock).toBe(s.clock);
    expect(step.session.setLog.Squat).toEqual([{ w: 40, r: 8 }, { w: 40, r: 8 }, { w: 45, r: 6 }]);
  });

  it('completes the session with the last exercise, and has no rest with nothing left', () => {
    const last = doneSet(fresh({ done: ['Squat'], setsDone: { Squat: 3, Lunge: 2 } }), 'p1', list, 'Lunge', NOW, opts)!;
    expect(last.ticks).toMatchObject({ names: ['Squat', 'Lunge'], completed: true });
    expect(last.session.rest).toBeNull();
  });
});

describe('one side at a time (rule 15)', () => {
  it('goes straight on to the other side with no rest', () => {
    const list = [ex('Pallof Press · Left', '2 × 10'), ex('Pallof Press · Right', '2 × 10')];
    const step = doneSet(fresh({ setsDone: { 'Pallof Press · Left': 1 } }), 'p1', list, 'Pallof Press · Left', NOW, opts)!;
    expect(step.session.done).toEqual(['Pallof Press · Left']);
    expect(step.session.rest).toBeNull();
  });
});

describe('a timed set', () => {
  it('logs nothing, and saves only when it ticks the exercise off', () => {
    const list = [ex('Plank', '2 × 45 sec', '30 sec', '—'), ex('Dead Hang', '2 × 30 sec', '30 sec', '—')];
    const first = doneSet(fresh(), 'p1', list, 'Plank', NOW, { ...opts, logged: null })!;
    expect(first.session.setLog).toEqual({});
    expect(first.ticks).toBeNull();
    const second = doneSet(first.session, 'p1', list, 'Plank', NOW + 1000, { ...opts, logged: null })!;
    expect(second.ticks).toEqual({ names: ['Plank'], completed: false });
  });
});

it('does nothing for an exercise already ticked off', () => {
  expect(doneSet(fresh({ done: ['Squat'] }), 'p1', [ex('Squat')], 'Squat', NOW, opts)).toBeNull();
});

it('a session finished with Finish stays complete', () => {
  expect(doneSet(fresh(), 'p1', [ex('Squat', '1 × 8'), ex('Lunge')], 'Squat', NOW, { ...opts, finished: true })!.ticks).toMatchObject({ completed: true });
});
