// docs/specs/progress.md, Trials (rules 26 to 28).
import { checkView, signView, type Check, type DoneWorkout, type ReadinessFacts } from './readiness';
import { canMoveTrialTo, closeTrial, trialDue, trialExercises, trialLine, trialMoved, trialName, trialResults, trialTakenOff } from './trials';
import type { PlannedWorkout } from './moveUp';

const TODAY = '2026-12-19';
const reps = (n: number, r: number) => Array.from({ length: n }, () => ({ w: null, r }));
const hold = (n: number, sec: number) => ({ sets: Array.from({ length: n }, () => ({ w: null, r: null })), seconds: sec });
const lift = (iso: string, exercises: DoneWorkout['exercises']): DoneWorkout => ({ iso, kind: 'lift', areas: ['Back'], exercises });
const facts = (workouts: DoneWorkout[]): ReadinessFacts => ({ today: TODAY, workouts, streak: 0 });
// On scapular pull-ups since Nov 24: scap pull-ups done twice, the hollow hold not yet. Almost.
const pull: Check = { id: 'p', type: 'skill', name: 'Pull-up', skill: 'pullup', step: 1, stepSince: '2026-11-24', setOn: '2026-11-24' };
const almost = facts([lift('2026-12-11', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } }), lift('2026-12-16', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } })]);
const planned: PlannedWorkout[] = [
  { iso: '2026-12-23', entryId: 'b', name: 'Legs', exercises: [] },
  { iso: '2026-12-20', entryId: 'a', name: 'Pull day', exercises: [] },
];

describe('a Trial (rule 26)', () => {
  it('tests each workout target as one all-out set', () => {
    expect(trialExercises(pull)).toEqual([
      { name: 'Scapular Pull-Up', sets: '1 × 8', weight: 'body' },
      { name: 'Hollow Body Hold', sets: '1 × 30 sec', weight: 'body' },
    ]);
    expect(trialName(pull)).toBe('Trial of the Pull-up');
  });
});

describe('when a Trial comes (rule 27)', () => {
  it('goes on the next day you train, for a check that is Almost', () => {
    expect(checkView(pull, almost).pill).toBe('almost');
    expect(trialDue([pull], almost, planned)).toEqual({ checkId: 'p', iso: '2026-12-20' });
    expect(trialLine('2026-12-20')).toBe('Trial on Sun, Dec 20');
  });
  it('waits two weeks after the last one, and only one waits at a time', () => {
    expect(trialDue([{ ...pull, lastTrial: '2026-12-10' }], almost, planned)).toBeNull();
    expect(trialDue([{ ...pull, lastTrial: '2026-12-05' }], almost, planned)).not.toBeNull();
    const waiting: Check = { id: 'o', type: 'own', name: 'Mine', setOn: TODAY, trial: { entryId: 'x', iso: '2026-12-21' } };
    expect(trialDue([waiting, pull], almost, planned)).toBeNull();
  });
  it('isn’t given to a check that isn’t Almost', () => {
    expect(trialDue([pull], facts([]), planned)).toBeNull();
  });
});

describe('finishing a Trial (rule 28)', () => {
  const trial = lift('2026-12-20', { 'Scapular Pull-Up': { sets: reps(1, 9), seconds: null }, 'Hollow Body Hold': hold(1, 30) });
  it('shows each test as passed or not, with what was needed', () => {
    const r = trialResults(pull, trial, {});
    expect(r.tests.map((t) => [t.passed, t.line])).toEqual([
      [true, '9 reps · needed 8'],
      [true, '30 sec · needed 30'],
    ]);
    expect(r.headline).toBe('Trial passed!');
    const short = trialResults(pull, lift('2026-12-20', { 'Scapular Pull-Up': { sets: reps(1, 6), seconds: null } }), {});
    expect(short.headline).toBe('So close! 0 of 2');
    expect(short.tests[1].line).toBe('Not done · needed 30');
  });
  it('counts a passed test as met from that day, so the check turns Ready', () => {
    const c = { ...pull, trial: { entryId: 'a', iso: '2026-12-20' } };
    const saved = closeTrial(c, trial);
    expect(saved).toEqual({ trial: undefined, lastTrial: '2026-12-20', passes: { scap: '2026-12-20', hollow: '2026-12-20' } });
    const after = { ...facts([]), today: '2026-12-21' };
    expect(checkView({ ...c, ...saved }, after).ready).toBe(true);
    const hollow = { kind: 'did' as const, id: 'hollow', exercise: 'Hollow Body Hold', sets: 3, seconds: 30 };
    expect(signView(hollow, { ...c, ...saved }, after).where).toBe('Passed in your Trial (Dec 20)');
    expect(signView(hollow, { ...c, ...saved }, { ...after, today: '2027-01-05' }).met).toBe(false);
  });
  it('answers quick checks at the end', () => {
    const own: Check = { id: 'o', type: 'own', name: 'Wall sit', setOn: TODAY, signs: [{ kind: 'check', id: 'w', title: 'Wall sit 90 sec', question: 'How long?', unit: 'sec', target: 90 }] };
    expect(trialResults(own, null, { w: 95 }).tests[0]).toMatchObject({ passed: true, line: '95 sec · needed 90' });
  });
});

describe('a waiting Trial moved or taken off (rule 27)', () => {
  const waiting: Check = { ...pull, trial: { entryId: 't1', iso: '2026-12-20' } };
  it('moves to another day, keeping its session', () => {
    expect(trialMoved(waiting, '2026-12-22')).toEqual({ trial: { entryId: 't1', iso: '2026-12-22' } });
    expect(trialMoved(pull, '2026-12-22')).toEqual({});
  });
  it('moves only to today or later', () => {
    expect(canMoveTrialTo(TODAY, TODAY)).toBe(true);
    expect(canMoveTrialTo('2026-12-25', TODAY)).toBe(true);
    expect(canMoveTrialTo('2026-12-18', TODAY)).toBe(false);
    expect(canMoveTrialTo('', TODAY)).toBe(false);
  });
  it('taken off, the next comes two weeks on', () => {
    const off = { ...waiting, ...trialTakenOff(TODAY) };
    expect(off.trial).toBeUndefined();
    expect(off.lastTrial).toBe(TODAY);
    // Almost again right away: no Trial is put on until two weeks have passed.
    expect(trialDue([off], almost, planned)).toBeNull();
  });
});
