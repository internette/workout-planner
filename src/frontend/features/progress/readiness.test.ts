// docs/specs/progress.md, Readiness (rules 19 to 25) and Your goals, before readiness (rule 29).
import type { Sign } from '@/frontend/shared/skills';
import {
  checkFromGoal,
  checkTitle,
  checkView,
  daysText,
  moveUpLine,
  quickChecksDue,
  readyIn,
  stepMarks,
  toGetThere,
  signTitle,
  signView,
  startingStep,
  usualReps,
  weightProblem,
  type Check,
  type DoneWorkout,
  type ReadinessFacts,
} from './readiness';

const TODAY = '2026-12-19'; // a Saturday
const reps = (n: number, r: number, w: number | null = null) => Array.from({ length: n }, () => ({ w, r }));
const lift = (iso: string, exercises: DoneWorkout['exercises'], areas: string[] = ['Back']): DoneWorkout => ({ iso, kind: 'lift', areas, exercises });
const facts = (workouts: DoneWorkout[], more: Partial<ReadinessFacts> = {}): ReadinessFacts => ({ today: TODAY, workouts, streak: 0, ...more });
const own = (signs: Sign[], more: Partial<Check> = {}): Check => ({ id: 'c', type: 'own', name: 'Mine', signs, setOn: '2026-11-01', ...more });
const scap: Sign = { kind: 'did', id: 'scap', exercise: 'Scapular Pull-Up', sets: 3, reps: 8 };
const hang: Sign = { kind: 'did', id: 'hang', exercise: 'Dead Hang', sets: 3, seconds: 30 };
const view = (s: Sign, f: ReadinessFacts, c: Check = own([s])) => signView(s, c, f);

describe('a workout target from your logs (rule 20)', () => {
  it('is met by two workouts in the last 14 days, and says when', () => {
    const f = facts([lift('2026-12-11', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } }), lift('2026-12-16', { 'Scapular Pull-Up': { sets: reps(3, 9), seconds: null } })]);
    expect(view(scap, f)).toMatchObject({ met: true, where: 'Dec 11 and Dec 16', from: 'From your logs' });
  });
  it('is not met by one great day', () => {
    const f = facts([lift('2026-12-11', { 'Scapular Pull-Up': { sets: reps(3, 10), seconds: null } })]);
    expect(view(scap, f)).toMatchObject({ met: false, where: 'Once so far (Dec 11)' });
  });
  it('counts only the last 14 days', () => {
    const f = facts([lift('2026-12-05', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } }), lift('2026-12-16', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } })]);
    expect(view(scap, f).met).toBe(false);
  });
  it('needs that many sets at the reps', () => {
    const f = facts([lift('2026-12-16', { 'Scapular Pull-Up': { sets: [...reps(2, 8), { w: null, r: 6 }], seconds: null } })]);
    expect(view(scap, f)).toMatchObject({ met: false, where: '2 of 3 sets at 8 (Dec 16)' });
  });
  it('says the best reps when no set reached them', () => {
    const f = facts([lift('2026-12-16', { 'Scapular Pull-Up': { sets: reps(3, 6), seconds: null } })]);
    expect(view(scap, f).where).toBe('Best 6 reps (Dec 16). 2 to go.');
  });
  it('counts a timed exercise by its planned time, and says the best hold', () => {
    const f = facts([lift('2026-12-16', { 'Dead Hang': { sets: reps(3, null as any), seconds: 22 } })]);
    expect(view(hang, f).where).toBe('Best 22 sec (Dec 16). 8 sec to go.');
    const g = facts([lift('2026-12-10', { 'Dead Hang': { sets: reps(3, null as any), seconds: 30 } }), lift('2026-12-17', { 'Dead Hang': { sets: reps(3, null as any), seconds: 35 } })]);
    expect(view(hang, g).met).toBe(true);
  });
  it('counts sets at the weight for a weight target', () => {
    const s: Sign = { kind: 'did', id: 'w', exercise: 'Lat Pulldown', sets: 1, reps: 8, weight: 65 };
    expect(signTitle(s)).toBe('Lat Pulldown 65 lb × 8, twice in 2 weeks');
    const light = facts([lift('2026-12-11', { 'Lat Pulldown': { sets: reps(3, 8, 60), seconds: null } }), lift('2026-12-16', { 'Lat Pulldown': { sets: reps(3, 8, 60), seconds: null } })]);
    expect(view(s, light)).toMatchObject({ met: false, where: 'Best 60 lb × 8 (Dec 16)' });
    const heavy = facts([lift('2026-12-11', { 'Lat Pulldown': { sets: reps(3, 8, 65), seconds: null } }), lift('2026-12-16', { 'Lat Pulldown': { sets: reps(1, 8, 70), seconds: null } })]);
    expect(view(s, heavy).met).toBe(true);
  });
  it('says when it was never done, or not lately', () => {
    expect(view(scap, facts([])).where).toBe('Not done yet');
    expect(view(scap, facts([lift('2026-11-01', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } })])).where).toBe('Not in the last 2 weeks');
  });
});

describe('how often, from your logs (rule 20)', () => {
  const legs: Sign = { kind: 'often', id: 'legs', label: 'Legs', noun: 'leg day', perWeek: 2, weeks: 4, areas: ['Legs'] };
  const legDay = (iso: string) => lift(iso, {}, ['Legs']);
  it('reads "Legs twice a week for 4 weeks"', () => {
    expect(signTitle(legs)).toBe('Legs twice a week for 4 weeks');
  });
  it('counts Sunday-to-Saturday weeks in a row, ending last week', () => {
    // Weeks starting Nov 22, Nov 29, Dec 6 have two leg days each; this week (Dec 13) has one.
    const f = facts(['2026-11-23', '2026-11-26', '2026-11-30', '2026-12-03', '2026-12-07', '2026-12-10', '2026-12-14'].map(legDay));
    expect(view(legs, f)).toMatchObject({ met: false, where: '3 of 4 weeks' });
  });
  it('counts this week once it has reached it', () => {
    const f = facts(['2026-11-23', '2026-11-26', '2026-11-30', '2026-12-03', '2026-12-07', '2026-12-10', '2026-12-14', '2026-12-17'].map(legDay));
    expect(view(legs, f)).toMatchObject({ met: true, where: '4 of 4 weeks' });
  });
  it('says how often now when no week reached it', () => {
    expect(view(legs, facts(['2026-12-08'].map(legDay))).where).toBe('Once a week now');
  });
});

describe('time on this step and quick checks (rule 20)', () => {
  it('counts weeks since the step began', () => {
    const t: Sign = { kind: 'time', id: 'time', weeks: 3 };
    expect(signView(t, own([t], { stepSince: '2026-11-24' }), facts([]), 'Scapular pull-ups')).toMatchObject({ met: true, where: 'Since Nov 24', title: '3 weeks on scapular pull-ups', from: 'Time' });
    expect(signView(t, own([t], { stepSince: '2026-12-10' }), facts([]))).toMatchObject({ met: false, where: '2 more weeks' });
  });
  it('meets a quick check at its target, either way', () => {
    const wall: Sign = { kind: 'check', id: 'wall', title: 'Wall sit, 90 sec', question: 'How long can you hold a wall sit?', unit: 'sec', target: 90 };
    expect(signView(wall, own([wall]), facts([])).where).toBe('Not asked yet');
    expect(signView(wall, own([wall], { answers: { wall: [{ on: '2026-12-07', value: 50 }] } }), facts([]))).toMatchObject({ met: false, where: 'Last: 50 sec (Dec 7)', from: 'Quick check' });
    const low: Sign = { kind: 'check', id: 'low', title: 'Front hip 10 cm', question: '?', unit: 'cm', target: 10, lower: true };
    expect(signView(low, own([low], { answers: { low: [{ on: '2026-12-14', value: 8 }] } }), facts([])).met).toBe(true);
  });
  it('counts a streak sign from the streak', () => {
    const s: Sign = { kind: 'streak', id: 's', days: 30 };
    expect(signView(s, own([s]), facts([], { streak: 12 }))).toMatchObject({ met: false, where: '12 of 30 days', title: 'A 30 day streak' });
  });
});

describe('a check: Ready, Almost, Not yet (rules 19 and 21)', () => {
  const scapDay = (iso: string, r = 8) => lift(iso, { 'Scapular Pull-Up': { sets: reps(3, r), seconds: null }, 'Hollow Body Hold': { sets: reps(3, null as any), seconds: 22 } });
  const pull = (more: Partial<Check> = {}): Check => ({ id: 'p', type: 'skill', name: 'Pull-up', skill: 'pullup', step: 1, stepSince: '2026-11-24', setOn: '2026-11-24', ...more });
  it('names the step you are getting ready for', () => {
    expect(checkTitle(pull())).toBe('Pull-up: slow lowers');
    expect(checkTitle(pull({ step: 4 }))).toBe('Pull-up');
  });
  it('is Almost with every sign met but one', () => {
    const v = checkView(pull(), facts([scapDay('2026-12-11'), scapDay('2026-12-16')]));
    expect(v).toMatchObject({ pill: 'almost', pillText: 'Almost', met: 2, total: 3, ready: false });
    expect(v.line).toBe('One sign to go: Hollow Body Hold 3 × 30 sec, twice in 2 weeks.');
  });
  it('is Not yet with more to go', () => {
    expect(checkView(pull({ stepSince: '2026-12-15' }), facts([scapDay('2026-12-16', 6)]))).toMatchObject({ pill: 'not', line: '0 of 3 signs met.' });
  });
  it('is Ready with every sign met, and asks to save the day once', () => {
    const hollow = (iso: string) => lift(iso, { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null }, 'Hollow Body Hold': { sets: reps(3, null as any), seconds: 30 } });
    const f = facts([hollow('2026-12-11'), hollow('2026-12-16')]);
    expect(checkView(pull(), f)).toMatchObject({ pill: 'ready', pillText: 'Ready', ready: true, newlyReady: true, line: 'Every sign is met. You’re ready for slow lowers!' });
    expect(checkView(pull({ readyOn: '2026-12-16' }), f).newlyReady).toBe(false);
  });
  it('reaches a skill on its last step', () => {
    const f = facts([lift('2026-12-12', { 'Pull-Up': { sets: reps(1, 1), seconds: null } }), lift('2026-12-18', { 'Pull-Up': { sets: reps(1, 1), seconds: null } })]);
    expect(checkView(pull({ step: 4 }), f)).toMatchObject({ pill: 'reached', pillText: 'Reached Dec 19', newlyReady: true });
    expect(checkView(pull({ step: 4, reachedOn: '2026-12-18' }), facts([])).pillText).toBe('Reached Dec 18');
  });
  it('makes a weight check Ready, and Reached only once moved up', () => {
    const c: Check = { id: 'w', type: 'weight', name: 'Lat Pulldown', target: 70, weightStep: 5, reps: 8, setOn: '2026-12-01' };
    expect(checkTitle(c)).toBe('Lat Pulldown 70 lb');
    const f = facts([lift('2026-12-11', { 'Lat Pulldown': { sets: reps(3, 8, 65), seconds: null } }), lift('2026-12-16', { 'Lat Pulldown': { sets: reps(3, 8, 65), seconds: null } })]);
    expect(checkView(c, f).pill).toBe('ready');
    expect(checkView({ ...c, reachedOn: '2026-12-17' }, f).pill).toBe('reached');
  });
});

describe('a check with a date (rule 24)', () => {
  const legs: Sign = { kind: 'often', id: 'legs', label: 'Legs', noun: 'leg day', perWeek: 2, weeks: 4, areas: ['Legs'] };
  const wall: Sign = { kind: 'check', id: 'wall', title: 'Wall sit, 90 sec', question: 'How long can you hold a wall sit?', unit: 'sec', target: 90 };
  const ski = (date: string): Check => own([legs, wall], { type: 'event', name: 'Ski season', date });
  const once = facts([lift('2026-12-08', {}, ['Legs']), lift('2026-12-15', {}, ['Legs'])]);
  it('counts down to it', () => {
    expect(checkView(ski('2027-01-10'), once).when).toBe('Jan 10 · 3 weeks to go');
  });
  it('is On track while the weeks still needed fit, and says what to add', () => {
    expect(checkView(ski('2027-02-20'), once)).toMatchObject({ pill: 'on-track', pillText: 'On track', line: 'On track if you add one leg day a week.' });
  });
  it('is Behind when they no longer fit', () => {
    expect(checkView(ski('2027-01-02'), once)).toMatchObject({ pill: 'behind', pillText: 'Behind', line: 'Add one leg day a week.' });
  });
  it('says when the date has passed', () => {
    expect(checkView(ski('2026-12-01'), once)).toMatchObject({ pill: 'passed', when: 'Dec 1 has passed' });
  });
});

describe('starting a check (rule 22)', () => {
  it('starts a skill on the first step your logs do not already meet', () => {
    const f = facts([lift('2026-12-10', { 'Dead Hang': { sets: reps(3, null as any), seconds: 30 } }), lift('2026-12-17', { 'Dead Hang': { sets: reps(3, null as any), seconds: 30 } })]);
    expect(startingStep('pullup', f)).toBe(1);
    expect(startingStep('pullup', facts([]))).toBe(0);
  });
  it('uses the reps you log most for a heavier weight, 8 with none', () => {
    const f = facts([lift('2026-12-10', { Row: { sets: [...reps(3, 10, 50), ...reps(1, 8, 55)], seconds: null } })]);
    expect(usualReps('Row', f)).toBe(10);
    expect(usualReps('Squat', f)).toBe(8);
  });
  it('wants a weight above your best', () => {
    expect(weightProblem(60, 60)).toBe('Pick a weight above your best, 60 lb.');
    expect(weightProblem(70, 60)).toBeNull();
  });
});

describe('the weekend quick checks (rule 25)', () => {
  const wall: Sign = { kind: 'check', id: 'wall', title: 'Wall sit, 90 sec', question: 'How long can you hold a wall sit?', unit: 'sec', target: 90 };
  const bal: Sign = { kind: 'check', id: 'bal', title: 'Balance', question: 'One leg, how long?', unit: 'sec', target: 30 };
  const c = own([wall, bal, scap], { answers: { wall: [{ on: '2026-12-07', value: 50 }], bal: [{ on: '2026-12-14', value: 30 }] } });
  it('asks the quick checks not met yet, never what the logs can see', () => {
    const due = quickChecksDue([c], facts([]));
    expect(due.map((d) => d.sign.id)).toEqual(['wall']);
    expect(due[0].last).toBe('Last time: 50 sec (Dec 7). Ready at 90 sec.');
  });
  it('asks only on a weekend, once, and not for a check added that weekend', () => {
    expect(quickChecksDue([c], facts([], { today: '2026-12-17' }))).toEqual([]);
    expect(quickChecksDue([{ ...c, askedFor: '2026-12-19' }], facts([], { today: '2026-12-20' }))).toEqual([]);
    expect(quickChecksDue([{ ...c, setOn: '2026-12-19' }], facts([]))).toEqual([]);
  });
  it('asks a check with two quick checks one at a time, leaving out one answered this weekend', () => {
    const two = own([wall, { ...bal, target: 60 }], { answers: { bal: [{ on: '2026-12-14', value: 30 }] } });
    expect(quickChecksDue([two], facts([])).map((d) => d.sign.id)).toEqual(['wall', 'bal']);
    const answered = { ...two, answers: { ...two.answers, wall: [{ on: TODAY, value: 60 }] } };
    expect(quickChecksDue([answered], facts([], { today: '2026-12-20' })).map((d) => d.sign.id)).toEqual(['bal']);
  });
});

describe('opening a check (rule 21)', () => {
  const pull: Check = { id: 'p', type: 'skill', name: 'Pull-up', skill: 'pullup', step: 1, stepSince: '2026-11-24', setOn: '2026-11-24' };
  it('says what to do for each sign left, naming the planned days that hold its exercise', () => {
    const f = facts([
      lift('2026-12-11', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } }),
      lift('2026-12-16', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } }),
    ]);
    const v = checkView(pull, f);
    const planned = (ex: string) => (ex === 'Hollow Body Hold' ? ['2026-12-23', '2026-12-25'] : []);
    expect(toGetThere(pull, v, planned, TODAY)).toEqual(['Hollow Body Hold is on Wed and Fri.']);
    expect(toGetThere(pull, v, () => [], TODAY)).toEqual(['Add Hollow Body Hold to a workout to start on it.']);
    const fresh = { ...pull, stepSince: '2026-12-12' };
    expect(toGetThere(fresh, checkView(fresh, f), planned, TODAY)).toContain('Time does this one: 2 more weeks.');
  });
  it('names days in the next week by weekday and later ones by date', () => {
    expect(daysText(['2026-12-21', '2027-01-02', '2026-12-23', '2027-01-05'], TODAY)).toBe('Mon, Wed and Jan 2');
  });
  it('says what changes when you move up, and ticks the steps done', () => {
    expect(moveUpLine(pull)).toBe('Scapular Pull-Up 3 × 5, Hollow Body Hold 3 × 20 sec → Negative Pull-Up 3 × 3');
    expect(stepMarks(pull, false).map((x) => x.state)).toEqual(['met', 'part', 'open', 'open', 'open']);
    expect(moveUpLine({ ...pull, step: 4 })).toBe('');
    expect(stepMarks({ ...pull, step: 4 }, true).map((x) => x.state)).toEqual(['met', 'met', 'met', 'met', 'met']);
  });
});

describe('the week in review (rule 23)', () => {
  it('names checks that turned Ready or were reached that week', () => {
    const a: Check = { id: 'a', type: 'weight', name: 'Lat Pulldown', target: 70, setOn: '2026-11-01', readyOn: '2026-12-16' };
    const b: Check = { id: 'b', type: 'own', name: 'Mine', setOn: '2026-11-01', reachedOn: '2026-12-01' };
    expect(readyIn([a, b], '2026-12-13', '2026-12-19')).toEqual(['Lat Pulldown 70 lb']);
  });
});

describe('goals turned into checks (rule 29)', () => {
  it('turns a lift goal into a heavier weight', () => {
    expect(checkFromGoal({ id: 'g', kind: 'lift', exercise: 'Lat Pulldown', target: 70, setOn: '2026-12-01' }, TODAY)).toMatchObject({ type: 'weight', name: 'Lat Pulldown', target: 70, setOn: '2026-12-01' });
  });
  it('turns a hold goal into a workout target', () => {
    const c = checkFromGoal({ id: 'g', kind: 'hold', exercise: 'Dead Hang', target: 60 }, TODAY);
    expect(c.signs).toEqual([{ kind: 'did', id: 'hold', exercise: 'Dead Hang', sets: 3, seconds: 60 }]);
    expect(c.name).toBe('Dead Hang 60 sec');
  });
  it('turns a streak goal into a streak sign, and keeps it reached', () => {
    const c = checkFromGoal({ id: 'g', kind: 'streak', target: 30, reachedOn: '2026-12-09' }, TODAY);
    expect(c).toMatchObject({ signs: [{ kind: 'streak', days: 30 }], reachedOn: '2026-12-09' });
  });
  it('turns an own number into a quick check, keeping its answers and which way is better', () => {
    const c = checkFromGoal({ id: 'g', kind: 'own', name: 'Front splits', measure: 'number', unit: 'cm', start: 30, target: 0, checks: [{ on: '2026-11-29', value: 15 }] }, TODAY);
    expect(c.signs![0]).toMatchObject({ kind: 'check', lower: true, target: 0, unit: 'cm' });
    expect(c.answers).toEqual({ own: [{ on: '2026-11-29', value: 15 }] });
  });
  it('turns own steps into a quick check of steps done', () => {
    const c = checkFromGoal({ id: 'g', kind: 'own', name: 'Splits', measure: 'steps', steps: ['A', 'B', 'C'], target: 3 }, TODAY);
    expect(c.signs![0]).toMatchObject({ kind: 'check', unit: 'steps', target: 3 });
  });
  it('turns sessions a week into a how-often sign', () => {
    expect(checkFromGoal({ id: 'g', kind: 'sessions', target: 4 }, TODAY).signs![0]).toMatchObject({ kind: 'often', perWeek: 4, weeks: 4 });
  });
});
