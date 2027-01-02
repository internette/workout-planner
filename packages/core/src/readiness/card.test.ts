import type { Sign } from '../skills';
import type { Model } from '../types';
import { answerPatch, checkRows, checksFull, dayOffers, finishReadiness, finishTrial, trialAnswersPatch, movedUpText, plannedNow, prepLook, quickCheck, readyPatch } from './card';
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

describe('Build my prep and Trials (coach spec, rules 42–43; progress spec, rule 27)', () => {
  const planned = [
    { entryId: 'e1', iso: '2026-12-22', exercises: ['Squat'], areas: ['Legs'] },
    { entryId: 'e2', iso: '2026-12-24', exercises: ['Squat'], areas: ['Legs'] },
    { entryId: 't1', iso: '2026-12-26', exercises: ['Wall Sit'], areas: ['Legs'] },
  ];
  const model = {
    entries: planned.map((p) => ({ iso: p.iso, m: 11, d: Number(p.iso.slice(8)), av: { id: p.entryId, name: 'Legs', exKey: 'k', s: 'p' } })),
    EXV: { k: [{ name: 'Squat', sets: '3 × 8', weight: '40 lb', areas: ['Legs'] }] },
  } as unknown as Model;

  it('offers prep for a dated check that isn’t ready, on the weekdays trained before it', () => {
    const [row] = checkRows([own([wall], { date: '2027-01-10' })], model, facts([]));
    expect(row.date).toBe('2027-01-10');
    expect(row.left).toEqual(['Wall sit, 90 sec']);
    expect(row.prepDays.length).toBeGreaterThan(0);
    expect(checkRows([own([wall])], model, facts([]))[0].prepDays).toEqual([]);
  });

  it('leaves a Trial’s own session out of the planned days, and names its day', () => {
    const c = own([wall], { trial: { entryId: 't1', iso: '2026-12-26' } });
    expect(plannedNow(model, [c], SAT).map((p) => p.entryId)).toEqual(['e1', 'e2']);
    expect(checkRows([c], model, facts([]))[0].trial?.iso).toBe('2026-12-26');
  });

  it('reads the coach’s block back as lines and what Add to my plan saves', () => {
    const look = prepLook([{ exercise: 'Wall Sit', sets: 3, seconds: 45, days: [2, 4] }], plannedNow(model, [], SAT), SAT, '2027-01-10');
    expect(look.lines[0].text).toBe('Wall Sit 3 × 45 sec');
    expect(look.summary).toMatch(/^Adds to your .+ workouts through Jan 10\.$/);
    expect(look.items[0]).toMatchObject({ exercise: 'Wall Sit', sets: '3 × 45 sec' });
  });
});

describe('Move up on the phone’s Day view and Finish sheet (rules 23 and 24)', () => {
  // On scapular pull-ups: done twice with the hollow hold once, and today's workout holds the last hollow hold.
  const entry = (id: string, iso: string, exKey: string, s: string, name = 'Pull day') => ({ iso, m: Number(iso.slice(5, 7)) - 1, d: Number(iso.slice(8)), av: { id, name, exKey, s } });
  const EXV = {
    pull: [
      { name: 'Scapular Pull-Up', sets: '3 × 8', weight: '', areas: ['Back'] },
      { name: 'Hollow Body Hold', sets: '3 × 30 sec', weight: '', areas: ['Core'] },
    ],
    legs: [{ name: 'Squat', sets: '3 × 8', weight: '40 lb', areas: ['Legs'] }],
  };
  const model = (todayDone: boolean) =>
    ({
      entries: [
        entry('a', '2026-12-11', 'pull', 'c'),
        entry('b', '2026-12-16', 'pull', 'c'),
        entry('t', SAT, 'pull', todayDone ? 'c' : 'p'),
        entry('l', '2026-12-21', 'legs', 'p', 'Legs'),
        entry('n', '2026-12-23', 'pull', 'p'),
      ],
      EXV,
      done: { a: ['Scapular Pull-Up', 'Hollow Body Hold'], b: ['Scapular Pull-Up'], t: ['Hollow Body Hold'] },
      setLog: {},
      rideDone: {},
      DIARY: {},
    }) as unknown as Model;
  const check = pullup(1, { stepSince: '2026-11-24' });

  it('says on the Finish sheet that this workout made the check ready, and offers the next pull day', () => {
    const news = finishReadiness([check], model(false), 't', SAT);
    expect(news?.ready).toMatchObject({ title: 'You’re ready for slow lowers', why: 'Hollow Body Hold 3 × 30 sec today. That was the last sign.' });
    expect(news?.ready?.offer).toMatchObject({ entryId: 'n', workout: 'Pull day', title: 'Move up to slow lowers?' });
  });

  it('says nothing on the Finish sheet when there are no checks, or nothing changed', () => {
    expect(finishReadiness([], model(false), 't', SAT)).toBeNull();
    expect(finishReadiness([check], model(false), 'l', SAT)).toBeNull();
  });

  it('offers Move up on the next planned workout that holds the step, from today on', () => {
    expect(dayOffers([check], model(false), SAT)).toEqual([]);
    const ready = dayOffers([check], model(true), SAT);
    expect(ready).toHaveLength(1);
    expect(ready[0]).toMatchObject({ checkId: 'p', entryId: 'n', iso: '2026-12-23', line: 'Scapular Pull-Up 3 × 5, Hollow Body Hold 3 × 20 sec → Negative Pull-Up 3 × 3' });
    expect(dayOffers([], model(true), '2026-12-20')).toEqual([]);
  });

  it('says what Move up did, for a step or a weight', () => {
    expect(movedUpText(check)).toBe('Moved up to slow lowers.');
    expect(movedUpText({ id: 'w', type: 'weight', name: 'Deadlift', target: 135, setOn: '2026-11-01' } as Check)).toBe('Deadlift is at 135 lb from now on.');
  });
});

describe('a Trial’s Finish sheet on the phone (rule 28)', () => {
  const entry = { iso: SAT, m: 11, d: 19, av: { id: 't', name: 'Trial of the Pull-up', exKey: 'trial', s: 'p' } };
  const model = {
    entries: [entry],
    EXV: {
      trial: [
        { name: 'Scapular Pull-Up', sets: '1 × 8', weight: '', areas: ['Back'] },
        { name: 'Hollow Body Hold', sets: '1 × 30 sec', weight: '', areas: ['Core'] },
      ],
    },
    done: { t: ['Scapular Pull-Up'] },
    setLog: {},
    rideDone: {},
    DIARY: {},
  } as unknown as Model;
  const check = pullup(1, { trial: { entryId: 't', iso: SAT } });

  it('counts the Trial with this workout as it is on the page', () => {
    const t = finishTrial([check], model, 't');
    expect(t?.name).toBe('Trial of the Pull-up');
    expect(t?.quick).toEqual([]);
    const r = t!.results({});
    expect(r.headline).toBe('So close! 1 of 2');
    expect(r.tests.map((x) => x.passed)).toEqual([true, false]);
  });

  it('asks its quick checks, starting from the last answer, and keeps what is given', () => {
    const c = own([wall], { trial: { entryId: 't', iso: SAT }, answers: { wall: [{ on: '2026-12-07', value: 50 }] } });
    const t = finishTrial([c], model, 't');
    expect(t?.quick).toEqual([{ id: 'wall', question: 'How long can you hold a wall sit?', unit: 'sec', now: 50 }]);
    expect(t!.results({ wall: 95 }).tests[0]).toMatchObject({ passed: true, line: '95 sec · needed 90' });
    expect(trialAnswersPatch(c, { wall: 95 }, SAT)).toEqual({ answers: { wall: [{ on: '2026-12-07', value: 50 }, { on: SAT, value: 95 }] } });
  });

  it('is nothing for a workout that isn’t a Trial', () => {
    expect(finishTrial([check], model, 'other')).toBeNull();
  });
});
