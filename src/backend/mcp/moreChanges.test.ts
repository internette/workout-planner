jest.mock('server-only', () => ({}));
jest.mock('../../frontend/data/supabase', () => ({ supabase: {} }));
import { lighterText, planAddCheck, planAnswer, planLighter, planProgramPush, planRemoveCheck, planWeekPush, rangeName } from './moreChanges';
import { picture } from './picture';
import { rows, TODAY } from './testRows';

// docs/specs/assistant-plans.md, rules 32–37. Today is Thu Dec 31; the week is Sun Dec 27 to Sat Jan 2. "Base Builder"
// (4 weeks from Mon Dec 21, Upper A on Mondays) is running, and Stretch repeats every Friday.

function more(opts: { missedMonday?: boolean } = {}) {
  const r: any = rows();
  r.workouts.push({ id: 'wS', name: 'Stretch', kind: 'lift', repeat_enabled: true, repeat_days: [5] });
  r.plan = r.plan.map((p: any) => (opts.missedMonday && p.id === 'p28' ? { ...p, status: 'planned', done_exercises: [] } : p));
  r.plan.push(
    { id: 'p04', workout_id: 'wU', scheduled_date: '2027-01-04', status: 'planned', done_exercises: [], program_run_id: 'r1', set_log: {} },
    { id: 'p11', workout_id: 'wU', scheduled_date: '2027-01-11', status: 'planned', done_exercises: [], program_run_id: 'r1', set_log: {} },
    { id: 'pS1', workout_id: 'wS', scheduled_date: '2027-01-01', status: 'planned', done_exercises: [], set_log: {} },
    { id: 'pS8', workout_id: 'wS', scheduled_date: '2027-01-08', status: 'planned', done_exercises: [], set_log: {} },
  );
  return r;
}

const check = (id: string, result: Record<string, unknown>) => ({ id, result: { kind: 'readiness', setOn: '2026-12-01', ...result } });
const checkRows = [
  check('c1', { type: 'skill', name: 'Pull-up', skill: 'pullup', step: 2, stepSince: '2026-12-01' }),
  check('c2', {
    type: 'own',
    name: 'Ski season',
    signs: [
      { kind: 'check', id: 's1', title: 'Wall sit: 90 sec', question: 'How long can you hold a wall sit?', unit: 'sec', target: 90 },
      { kind: 'check', id: 's2', title: 'Toe touch: down to 0 in', question: 'How far are your fingers from your toes?', unit: 'in', target: 0, lower: true },
    ],
    answers: { s1: [{ on: '2026-12-19', value: 50 }] },
  }),
];

describe('pushing a program back (rule 32)', () => {
  it('pushes from the workout missed this week when there is one, as the app picks first', () => {
    const p: any = planProgramPush(picture(more({ missedMonday: true }), TODAY), { program: 'base builder' });
    expect(p).toMatchObject({ runId: 'r1', from: '2026-12-28', weeks: 1 });
    expect(p.textFor(['p28', 'p04', 'p11'], '2027-01-04')).toMatch(/^“Base Builder” is a week later now, and ends .+\. Next up: Upper A on Mon, Jan 4\.$/);
  });

  it('pushes from today, or from its next week, and 1 to 4 weeks', () => {
    const pic = picture(more(), TODAY);
    expect(planProgramPush(pic, { program: 'Base Builder' })).toMatchObject({ from: TODAY });
    // Its weeks start on Mondays, as it started on one.
    expect(planProgramPush(pic, { program: 'Base Builder', from: 'next_week', weeks: 2 })).toMatchObject({ from: '2027-01-04', weeks: 2 });
    expect((planProgramPush(pic, { program: 'Base Builder', weeks: 2 }) as any).textFor(['p04'], '2027-01-18')).toContain('2 weeks later now');
    expect(planProgramPush(pic, { program: 'Base Builder', weeks: 5 })).toBe('weeks must be 1 to 4.');
  });

  it('says so when nothing was missed, the program is not running, or nothing is left', () => {
    const pic = picture(more(), TODAY);
    expect(planProgramPush(pic, { program: 'Base Builder', from: 'missed' })).toMatch(/None of "Base Builder" was missed/);
    expect(planProgramPush(pic, { program: 'Leg Day' })).toBe('No running program is called "Leg Day". Running: Base Builder.');
    expect(planProgramPush(picture(rows(), TODAY), { program: 'Base Builder' })).toMatch(/^Nothing of "Base Builder" is left to push from Thu, Dec 31/);
  });
});

describe('pushing a week back (rule 33)', () => {
  it('moves what is still to do, takes programs along, and skips a weekly repeat', () => {
    const p: any = planWeekPush(picture(more({ missedMonday: true }), TODAY), { week: '2026-12-29' });
    // Leg Day missed on Tuesday moves too; the ones done stay.
    expect(p.plan.moves.map((m: any) => [m.id, m.to])).toEqual([
      ['p28', '2027-01-04'],
      ['p29', '2027-01-05'],
      ['p31a', '2027-01-07'],
      ['p31b', '2027-01-07'],
    ]);
    expect(p.plan.runs).toEqual([{ runId: 'r1', from: '2026-12-28' }]);
    expect(p.plan.skips.map((x: any) => x.id)).toEqual(['pS1']);
    expect(p.textFor('2027-01-04')).toBe('This week is a week later now. Next up: Upper A on Mon, Jan 4.');
  });

  it('names a week ahead, and never pushes a week gone by', () => {
    const pic = picture(more(), TODAY);
    expect((planWeekPush(pic, { week: '2027-01-06', weeks: 2 }) as any).textFor(null)).toBe('The week of Jan 3–9 is 2 weeks later now.');
    expect(planWeekPush(pic, { week: '2026-12-22' })).toBe('The week of Dec 20–26 has gone by. A week can be pushed back from this week on.');
  });
});

describe('a lighter week (rule 34)', () => {
  it('is next week, Monday to Sunday, unless the rest of this week is asked for', () => {
    expect(planLighter(TODAY, {}, [])).toEqual({ from: '2027-01-04', to: '2027-01-10', mode: 'full' });
    expect(planLighter(TODAY, { week: 'this', how: 'sets' }, [])).toEqual({ from: TODAY, to: '2027-01-03', mode: 'sets' });
  });

  it("won't make a lighter week lighter again", () => {
    expect(planLighter(TODAY, {}, [{ from: '2027-01-04', to: '2027-01-10' }])).toBe('Jan 4–10 is already a lighter week.');
  });

  it('says what changed in plain words', () => {
    expect(lighterText({ from: '2027-01-04', to: '2027-01-10', mode: 'full' }, 3)).toBe(
      'Made Jan 4–10 a lighter week: 3 workouts, lifts one set fewer at about two-thirds the weight. The week after is back to the plan.',
    );
    expect(rangeName('2026-12-28', '2027-01-03')).toBe('Dec 28 – Jan 3');
  });
});

describe('readiness checks (rules 35–37)', () => {
  const pic = picture(more(), TODAY, checkRows);

  it('adds a skill on the step the logs work out', () => {
    const p: any = planAddCheck(pic, { kind: 'skill', skill: 'Push-up' });
    expect(p.check).toMatchObject({ type: 'skill', name: 'Push-up', skill: 'pushup', step: 0, stepSince: TODAY, setOn: TODAY });
    expect(p.text).toBe("Added Push-up to Readiness. They're on step 1 of 4: wall push-ups, worked out from their logs.");
    expect(planAddCheck(pic, { kind: 'skill', skill: 'Pull-up' })).toBe('Pull-up is already on Progress.');
  });

  it('adds a heavier weight above the best, with the usual reps', () => {
    const p: any = planAddCheck(pic, { kind: 'weight', exercise: 'squat', weight_lb: 60 });
    expect(p.check).toMatchObject({ type: 'weight', name: 'Squat', target: 60, weightStep: 5, reps: 8 });
    expect(planAddCheck(pic, { kind: 'weight', exercise: 'Squat', weight_lb: 50 })).toBe('Pick a weight above your best, 50 lb.');
  });

  it('adds an event with its date and quick checks', () => {
    const p: any = planAddCheck(pic, { kind: 'event', name: 'Hike', date: '2027-03-01', quick_checks: [{ question: 'How many flights of stairs without a break', target: 10, unit: 'flights' }] });
    expect(p.check.signs).toEqual([
      { kind: 'check', id: 's1', title: 'How many flights of stairs without a break: 10 flights', question: 'How many flights of stairs without a break?', unit: 'flights', target: 10 },
    ]);
    expect(p.check.date).toBe('2027-03-01');
    expect(p.text).toBe('Added Hike to Readiness for Mon, Mar 1, with 1 quick check.');
    expect(planAddCheck(pic, { kind: 'event', name: 'Hike', date: '2026-12-01', quick_checks: [{ question: 'x', target: 1 }] })).toBe('An event needs its date, today or later.');
    expect(planAddCheck(pic, { kind: 'own', name: 'Balance' })).toBe('Give it one to four quick checks.');
  });

  it('holds six at most, as Progress does', () => {
    const six = Array.from({ length: 6 }, (_, i) => check('x' + i, { type: 'own', name: 'Own ' + i, signs: [] }));
    expect(planAddCheck(picture(more(), TODAY, six), { kind: 'skill', skill: 'Handstand' })).toMatch(/already 6 readiness checks/);
  });

  it('answers a quick check, asking which when there are two', () => {
    const p: any = planAnswer(pic, { check: 'ski season', question: 'wall sit', value: 60 });
    expect(p).toMatchObject({ checkId: 'c2', signId: 's1', answer: { on: TODAY, value: 60 }, before: { s1: [{ on: '2026-12-19', value: 50 }] } });
    expect(p.text).toBe('Saved 60 sec for "How long can you hold a wall sit?" on Ski season (ready at 90 sec).');
    expect(planAnswer(pic, { check: 'Ski season', value: 60 })).toMatch(/^Which quick check of Ski season\?/);
    expect(planAnswer(pic, { check: 'Pull-up', value: 3 })).toBe('Pull-up: assisted pull-ups has no quick checks: its signs come from the logs.');
  });

  it('removes a check by its name or its title on Progress', () => {
    expect(planRemoveCheck(pic, { check: 'Ski season' })).toEqual({ checkId: 'c2', text: 'Took Ski season off Readiness.' });
    expect(planRemoveCheck(pic, { check: 'Pull-up: assisted pull-ups' })).toMatchObject({ checkId: 'c1' });
    expect(planRemoveCheck(pic, { check: 'Yoga' })).toBe('No readiness check is called "Yoga". On Progress: Pull-up: assisted pull-ups, Ski season.');
  });
});
