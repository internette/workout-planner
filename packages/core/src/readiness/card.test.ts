import type { Sign } from '../skills';
import type { Model } from '../types';
import { answerPatch, checkRows, checksFull, quickCheck, readyPatch } from './card';
import type { Check, DoneWorkout, ReadinessFacts } from './readiness';

// docs/specs/progress.md, Readiness (rules 19–25): each check's row and opened view, the day it turned Ready, and the
// weekend's quick check, for the phone's Progress.

const SAT = '2026-12-19';
const reps = (n: number, r: number) => Array.from({ length: n }, () => ({ w: null, r }));
const lift = (iso: string, exercises: DoneWorkout['exercises']): DoneWorkout => ({ iso, kind: 'lift', areas: ['Back'], exercises });
const facts = (workouts: DoneWorkout[], today = SAT): ReadinessFacts => ({ today, workouts, streak: 0 });
const empty = { entries: [], EXV: {} } as unknown as Model;
const wall: Sign = { kind: 'check', id: 'wall', title: 'Wall sit, 90 sec', question: 'How long can you hold a wall sit?', unit: 'sec', target: 90 };
const scap: Sign = { kind: 'did', id: 'scap', exercise: 'Scapular Pull-Up', sets: 3, reps: 8 };
const own = (signs: Sign[], more: Partial<Check> = {}): Check => ({ id: 'c', type: 'own', name: 'Ski season', signs, setOn: '2026-11-01', ...more });
const pullup = (step: number, more: Partial<Check> = {}): Check => ({ id: 'p', type: 'skill', name: 'Pull-up', skill: 'pullup', step, stepSince: '2026-11-01', setOn: '2026-11-01', ...more });

describe('a check’s row and opened view (rules 19 and 21)', () => {
  it('names a skill’s step and lists the steps, and what moving up changes', () => {
    const [row] = checkRows([pullup(1)], empty, facts([]));
    expect(row.stepLine).toBe('Step 2 of 5: scapular pull-ups');
    expect(row.steps).toHaveLength(5);
    expect(row.steps[0].state).toBe('met');
    expect(row.moveUp).not.toBe('');
    expect(row.getThere.length).toBeGreaterThan(0);
  });

  it('says nothing to get there once ready', () => {
    const f = facts([lift('2026-12-11', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } }), lift('2026-12-16', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } })]);
    const [row] = checkRows([own([scap])], empty, f);
    expect(row.pill).toBe('ready');
    expect(row.getThere).toEqual([]);
    expect(row.stepLine).toBe('');
  });

  it('has room for six checks', () => {
    expect(checksFull(Array.from({ length: 5 }, () => own([wall])))).toBe(false);
    expect(checksFull(Array.from({ length: 6 }, () => own([wall])))).toBe(true);
  });
});

describe('turning Ready (rule 23)', () => {
  it('keeps today as the day it turned ready', () => {
    expect(readyPatch(own([wall]), facts([]))).toEqual({ readyOn: SAT });
  });
});

describe('the weekend quick check (rule 25)', () => {
  it('asks a check’s quick check on the weekend, with the last answer', () => {
    const q = quickCheck([own([wall], { answers: { wall: [{ on: '2026-12-06', value: 50 }] } })], facts([]));
    expect(q).toMatchObject({ checkId: 'c', signId: 'wall', eyebrow: 'Ski season', question: 'How long can you hold a wall sit?', unit: 'sec', now: 50, lastOfCheck: true });
    expect(q?.last).toBe('Last time: 50 sec (Dec 6). Ready at 90 sec.');
  });

  it('asks nothing midweek', () => {
    expect(quickCheck([own([wall])], facts([], '2026-12-16'))).toBeNull();
  });

  it('saves an answer and marks the weekend asked after the check’s last one; Skip just marks it', () => {
    const c = own([wall]);
    expect(answerPatch(c, 'wall', 60, true, SAT)).toEqual({ answers: { wall: [{ on: SAT, value: 60 }] }, askedFor: SAT });
    expect(answerPatch(c, 'wall', 60, false, SAT)).toEqual({ answers: { wall: [{ on: SAT, value: 60 }] } });
    expect(answerPatch(c, 'wall', null, false, '2026-12-20')).toEqual({ askedFor: SAT });
    expect(answerPatch(c, 'wall', 60, true, '2026-12-16')).toBeNull();
  });
});
