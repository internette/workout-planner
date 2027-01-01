// docs/specs/coach.md, "Your goals in the program": rule 45 (which goals are offered), rule 46 (what the coach is asked
// to build in for each kind) and rule 48 (where each goal sits in the draft).
import type { Sign } from '@/frontend/shared/skills';
import { checkView, type Check, type DoneWorkout, type ReadinessFacts } from '@/frontend/features/progress/readiness';
import type { ProgramDraft } from '@moonshot/core/programDraft';
import { goalChoices, goalFromCheck, goalPlaces } from './programGoals';

const TODAY = '2026-12-19';
const facts = (workouts: DoneWorkout[] = []): ReadinessFacts => ({ today: TODAY, workouts, streak: 0 });
const goalOf = (c: Check, f = facts()) => goalFromCheck(c, checkView(c, f));

const pull: Check = { id: 'p', type: 'skill', name: 'Pull-up', skill: 'pullup', step: 1, stepSince: '2026-12-01', setOn: '2026-12-01' };
const lat: Check = { id: 'w', type: 'weight', name: 'Lat Pulldown', target: 70, weightStep: 65, reps: 8, setOn: '2026-12-01' };
const legs: Sign = { kind: 'often', id: 'legs', label: 'Legs', noun: 'leg day', perWeek: 2, weeks: 4, areas: ['Legs'] };
const wallSit: Sign = { kind: 'did', id: 'wallsit', exercise: 'Wall Sit', sets: 3, seconds: 60 };
const wall: Sign = { kind: 'check', id: 'wall', title: 'Wall sit, 90 sec', question: 'How long can you hold a wall sit?', unit: 'sec', target: 90 };
const ski = (date: string): Check => ({ id: 's', type: 'event', name: 'Ski season', date, signs: [legs, wallSit, wall], setOn: '2026-12-01' });

describe('goalFromCheck: what the coach builds in (rule 46)', () => {
  it('asks for the exercises of the step a skill is on, on two days a week', () => {
    expect(goalOf(pull)).toEqual({
      id: 'p',
      kind: 'skill',
      name: 'Pull-up: slow lowers',
      exercises: ['Scapular Pull-Up', 'Hollow Body Hold'],
      perWeek: 2,
      detail: expect.stringMatching(/^On scapular pull-ups: Scapular Pull-Up 3 × \d+, Hollow Body Hold 3 × \d+ sec\. Getting ready for slow lowers\.$/),
    });
  });

  it('asks for a heavier weight’s lift once a week, with the weight wanted', () => {
    expect(goalOf(lat)).toEqual({ id: 'w', kind: 'weight', name: 'Lat Pulldown 70 lb', exercises: ['Lat Pulldown'], perWeek: 1, detail: 'Getting to 70 lb for 8 reps, working at 65 lb first.' });
  });

  it('asks for a season’s workout targets still left, with its date and every sign left in words', () => {
    expect(goalOf(ski('2027-01-10'))).toEqual({
      id: 's',
      kind: 'event',
      name: 'Ski season',
      date: '2027-01-10',
      exercises: ['Wall Sit'],
      perWeek: 1,
      detail: 'Still to go: Legs twice a week for 4 weeks; Wall Sit 3 × 60 sec, twice in 2 weeks; How long can you hold a wall sit?',
    });
  });

  it('leaves out a workout target already met', () => {
    const sat = (iso: string): DoneWorkout => ({ iso, kind: 'lift', areas: ['Legs'], exercises: { 'Wall Sit': { sets: [{ w: null, r: null as any }, { w: null, r: null as any }, { w: null, r: null as any }], seconds: 60 } } });
    expect(goalOf(ski('2027-01-10'), facts([sat('2026-12-10'), sat('2026-12-17')]))?.exercises).toEqual([]);
  });

  it('has nothing to look for in a check of their own with only quick checks', () => {
    const mine: Check = { id: 'o', type: 'own', name: 'Wall sit', signs: [wall], setOn: '2026-12-01' };
    expect(goalOf(mine)).toMatchObject({ kind: 'own', exercises: [], perWeek: 1, detail: 'Still to go: How long can you hold a wall sit?' });
  });

  it('offers nothing for a reached check or a date that has passed (rule 45)', () => {
    expect(goalOf({ ...lat, reachedOn: '2026-12-10' })).toBeNull();
    expect(goalOf(ski('2026-12-01'))).toBeNull();
  });
});

describe('goalChoices: the step’s cards (rule 45)', () => {
  it('lists the checks with goals, as Progress shows them, and skips the rest', () => {
    const rows = [pull, { ...lat, reachedOn: '2026-12-10' }, ski('2027-01-10')].map((c) => {
      const v = checkView(c, facts());
      return { ...v, programGoal: goalFromCheck(c, v) };
    });
    const out = goalChoices(rows);
    expect(out.map((c) => [c.title, c.pillText, c.line])).toEqual([
      ['Pull-up: slow lowers', 'Not yet', expect.any(String)],
      ['Ski season', expect.any(String), 'Jan 10 · 3 weeks to go'],
    ]);
  });
});

describe('goalPlaces: Your goals on the look-over (rule 48)', () => {
  const ex = (name: string, weight_lb: number | null = null) => ({ name, sets: 3, reps: 5, hold_seconds: null, weight_lb, rest_seconds: 60, each_side: false, new: false, equipment: [], areas: [] });
  const wo = (name: string, exercises: ReturnType<typeof ex>[]) => ({ name, kind: 'lift' as const, warmup: false, stretch: false, yoga: false, cross: false, minutes: 40, notes: '', exercises });
  const draft: ProgramDraft = {
    name: 'Moonrise Strength',
    summary: '',
    workouts: [wo('Lower and pull', [ex('Negative Pull-Up')]), wo('Upper', [ex('Lat Pulldown', 65), ex('negative pull-up')])],
    blocks: [
      { name: 'Base', weeks: 4, by_week: false, climb_lb: 0, climb_every: 1, days: [{ day: 1, workouts: ['Lower and pull'] }, { day: 3, workouts: ['Upper'] }, { day: 5, workouts: ['Lower and pull'] }] },
      { name: 'Build', weeks: 4, by_week: false, climb_lb: 0, climb_every: 1, days: [{ day: 2, workouts: ['Upper'] }] },
    ],
  };
  const g = (x: object) => ({ id: 'x', kind: 'skill' as const, name: 'X', exercises: [], perWeek: 1, detail: '', ...x });

  it('says which days of the first block hold each goal’s exercises', () => {
    expect(goalPlaces(draft, [g({ id: 'p', name: 'Pull-up: slow lowers', exercises: ['Negative Pull-Up'] })])).toEqual([
      { id: 'p', name: 'Pull-up: slow lowers', line: 'Negative Pull-Up on Mon, Wed and Fri' },
    ]);
  });

  it('gives a heavier weight’s starting weight', () => {
    expect(goalPlaces(draft, [g({ kind: 'weight', exercises: ['Lat Pulldown'] })])[0].line).toBe('Lat Pulldown 65 lb on Wed');
  });

  it('says Told to the coach when there is nothing to look for, or it isn’t there', () => {
    expect(goalPlaces(draft, [g({}), g({ exercises: ['Wall Sit'] })]).map((r) => r.line)).toEqual(['Told to the coach', 'Told to the coach']);
  });
});
