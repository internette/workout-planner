import { CHANGE_PICKS, changeAsk, checkProgram, cleanAnswers, describeAnswers, type CatalogExercise, type ProgramAnswers } from './programDraft';

// docs/specs/coach.md, "The program wizard": rules 22 to 26 (what the answers can be) and rule 28 (what the app holds
// the coach's program to before anyone sees it).

const catalog: CatalogExercise[] = [
  { name: 'Goblet Squat', areas: ['Legs'], equipment: ['Dumbbells'] },
  { name: 'Lat Pulldown', areas: ['Back'], equipment: ['Lat pulldown / row'] },
  { name: 'Push-up', areas: ['Chest'], equipment: [] },
  { name: 'Dead Hang', areas: ['Arms', 'Back'], equipment: ['Pull-up bar'] },
  { name: 'Hip Circles', areas: ['Legs'], equipment: [] },
  { name: 'Hamstring Stretch', areas: ['Legs'], equipment: [] },
];

const answers = (x: Partial<ProgramAnswers> = {}): ProgramAnswers => ({
  goals: ['strength'],
  experience: 'months',
  days: [0, 1, 3, 5],
  minutes: 45,
  weeks: 8,
  equipment: ['Dumbbells', 'Lat pulldown / row', 'Pull-up bar', 'Bench'],
  heaviestLb: 35,
  cross: [{ what: 'climbing', days: [2, 4], hard: true, onCalendar: false }],
  warmup: true,
  stretching: 'after',
  easyOn: [],
  note: '',
  progressGoals: [],
  fromTraining: '',
  ...x,
});

const ex = (name: string, x: Record<string, unknown> = {}) => ({
  name, sets: 3, reps: 10, hold_seconds: null, weight_lb: null, rest_seconds: 60, each_side: false, equipment: [], areas: [], ...x,
});
const wo = (name: string, exercises: unknown[], x: Record<string, unknown> = {}) => ({
  name, kind: 'lift', warmup: false, stretch: false, yoga: false, cross: false, minutes: 25, notes: '', exercises, ...x,
});
const warm = wo('Warm-up', [ex('Hip Circles')], { warmup: true, minutes: 6 });
const stretch = wo('Cool-down', [ex('Hamstring Stretch', { sets: 2, reps: null, hold_seconds: 30 })], { stretch: true, minutes: 8 });
const legs = wo('Legs', [ex('goblet squat', { weight_lb: 30 })]);
const push = wo('Push', [ex('Push-up')]);
const pull = wo('Pull', [ex('Lat Pulldown', { weight_lb: 60 })]);
const day = (d: number, main: string) => ({ day: d, workouts: ['Warm-up', main, 'Cool-down'] });

/** A program that keeps every rule: Sun legs, Mon push, Wed legs, Fri pull (never the day before Tuesday or Thursday climbing). */
const program = (x: Record<string, unknown> = {}) => ({
  name: 'Strength Base',
  summary: 'Pulling on Friday keeps your back fresh for climbing.',
  workouts: [warm, stretch, legs, push, pull],
  blocks: [{ name: 'Base', weeks: 8, by_week: true, climb_lb: 5, climb_every: 2, days: [day(0, 'Legs'), day(1, 'Push'), day(3, 'Legs'), day(5, 'Pull')] }],
  ...x,
});

const problems = (raw: unknown, a = answers()) => {
  const r = checkProgram(raw, a, catalog);
  return 'problems' in r ? r.problems : [];
};

describe('cleanAnswers: only the choices the wizard offers', () => {
  it('keeps at most two known goals and drops the rest', () => {
    expect(cleanAnswers({ goals: ['strength', 'nap', 'muscle', 'mobility'] }).goals).toEqual(['strength', 'muscle']);
  });

  it('keeps only listed equipment; an empty list is bodyweight only', () => {
    expect(cleanAnswers({ equipment: ['Dumbbells', 'Rocket'] }).equipment).toEqual(['Dumbbells']);
    expect(cleanAnswers({ equipment: [] }).equipment).toEqual([]);
  });

  it('keeps minutes and weeks to the choices on screen, with defaults otherwise', () => {
    const a = cleanAnswers({ minutes: 999, weeks: 5 });
    expect([a.minutes, a.weeks]).toEqual([45, 4]);
    expect(cleanAnswers({ minutes: 75, weeks: 12 })).toMatchObject({ minutes: 75, weeks: 12 });
  });

  it('keeps the listed go-easy areas and up to three of their own', () => {
    const a = cleanAnswers({ easyOn: ['Knees', 'not ready for pull-ups', 'a', 'b', 'c'] });
    expect(a.easyOn).toEqual(['Knees', 'not ready for pull-ups', 'a', 'b']);
  });

  it('keeps cross training with its days, and a sport its name', () => {
    const a = cleanAnswers({ cross: [{ what: 'sport', sport: 'Tennis', days: [6, 6, 9], hard: true, onCalendar: true }, { what: 'darts' }] });
    expect(a.cross).toEqual([{ what: 'sport', sport: 'Tennis', days: [6], hard: true, onCalendar: true }]);
  });
});

describe('checkProgram: rule 28', () => {
  it('passes a program that keeps every rule, with Spellbook spellings', () => {
    const r = checkProgram(program(), answers(), catalog);
    expect('draft' in r).toBe(true);
    if (!('draft' in r)) return;
    const squat = r.draft.workouts.find((w) => w.name === 'Legs')!.exercises[0];
    expect(squat).toMatchObject({ name: 'Goblet Squat', new: false, equipment: ['Dumbbells'] });
  });

  it('marks an exercise not in the Spellbook as new, with the equipment it needs', () => {
    const p = program({ workouts: [warm, stretch, wo('Legs', [ex('Dumbbell Step-up', { weight_lb: 20, equipment: ['Dumbbells', 'Bench'], areas: ['Legs'] })]), push, pull] });
    const r = checkProgram(p, answers(), catalog);
    expect('draft' in r && r.draft.workouts[2].exercises[0]).toMatchObject({ name: 'Dumbbell Step-up', new: true, equipment: ['Dumbbells', 'Bench'] });
  });

  it('turns down an exercise that needs equipment they lack', () => {
    const p = program({ workouts: [warm, stretch, wo('Legs', [ex('Leg Press', { equipment: ['Leg press'] })]), push, pull] });
    expect(problems(p)).toEqual([expect.stringContaining('needs Leg press')]);
  });

  it('allows no weights at all with Just me', () => {
    const just = answers({ equipment: [], heaviestLb: null });
    const p = program({ workouts: [warm, stretch, wo('Legs', [ex('Push-up', { weight_lb: 10 })]), push, wo('Pull', [ex('Push-up')])] });
    expect(problems(p, just)).toEqual([expect.stringContaining('no weights')]);
  });

  it('keeps dumbbell work at or under the heaviest dumbbell', () => {
    const p = program({ workouts: [warm, stretch, wo('Legs', [ex('Goblet Squat', { weight_lb: 40 })]), push, pull] });
    expect(problems(p)).toEqual([expect.stringContaining('over their heaviest dumbbell (35 lb)')]);
    expect(problems(program({ workouts: [warm, stretch, wo('Legs', [ex('Goblet Squat', { weight_lb: 35 })]), push, pull] }))).toEqual([]);
  });

  it('needs blocks that add up to the weeks asked for', () => {
    const p = program();
    p.blocks[0].weeks = 6;
    expect(problems(p)).toEqual(['The blocks add up to 6 weeks; they asked for 8.']);
  });

  it('puts workouts only on their training days, and no more days than they gave', () => {
    const p = program();
    p.blocks[0].days.push(day(6, 'Push'));
    expect(problems(p)).toEqual(expect.arrayContaining([
      expect.stringContaining('trains 5 days a week; they asked for 4'),
      expect.stringContaining("Saturday isn't one of their training days"),
    ]));
  });

  it('needs a warm-up on each training day when asked, and none when not', () => {
    const noWarm = program();
    noWarm.blocks[0].days[0] = { day: 0, workouts: ['Legs', 'Cool-down'] };
    expect(problems(noWarm)).toEqual([expect.stringContaining('Sunday needs a warm-up')]);
    expect(problems(program(), answers({ warmup: false }))).toEqual([expect.stringContaining('they asked for no warm-ups')]);
  });

  it('needs a cool-down after each training day when asked for stretching after', () => {
    const p = program();
    p.blocks[0].days[1] = { day: 1, workouts: ['Warm-up', 'Push'] };
    expect(problems(p)).toEqual([expect.stringContaining('Monday needs a stretch workout')]);
  });

  it('needs a day of its own for stretching when asked for that', () => {
    const own = answers({ stretching: 'own_days' });
    expect(problems(program(), own)).toEqual([expect.stringContaining('day of its own for stretching')]);
    const p = program();
    p.blocks[0].days[2] = { day: 3, workouts: ['Cool-down'] };
    expect(problems(p, own)).toEqual([]);
  });

  it("keeps each day within 15 minutes of the length asked for", () => {
    const p = program({ workouts: [warm, stretch, wo('Legs', [ex('Goblet Squat')], { minutes: 50 }), push, pull] });
    expect(problems(p)).toEqual(expect.arrayContaining([expect.stringContaining('Sunday adds up to 64 minutes')]));
  });

  it('keeps back, biceps and grip work off climbing days and the day before hard climbing', () => {
    const before = program();
    before.blocks[0].days[1] = day(1, 'Pull'); // Monday, before Tuesday's hard climbing
    before.blocks[0].days[3] = day(5, 'Push');
    expect(problems(before)).toEqual([expect.stringContaining('Monday, Lat Pulldown: no back, biceps or grip work')]);
    // Easy climbing only rules out the climbing day itself.
    expect(problems(before, answers({ cross: [{ what: 'climbing', days: [2, 4], hard: false, onCalendar: false }] }))).toEqual([]);
  });

  it('lets a warm-up hold a dead hang on a climbing day', () => {
    const a = answers({ days: [0, 1, 2, 5], cross: [{ what: 'climbing', days: [2], hard: true, onCalendar: false }] });
    const hangWarm = wo('Climb Warm-up', [ex('Dead Hang', { reps: null, hold_seconds: 20 })], { warmup: true, minutes: 6 });
    const p = program({ workouts: [warm, hangWarm, stretch, legs, push, pull] });
    p.blocks[0].days[2] = { day: 2, workouts: ['Climb Warm-up', 'Legs', 'Cool-down'] };
    expect(problems(p, a)).toEqual([]);
  });

  it('keeps weighted leg work off the day before a hard run', () => {
    const a = answers({ cross: [{ what: 'running', days: [1], hard: true, onCalendar: false }] });
    expect(problems(program(), a)).toEqual([expect.stringContaining('Sunday, Goblet Squat: no heavy leg work the day before a hard run or ride')]);
  });

  it('puts cross training on the calendar only when asked, on its own days', () => {
    const climbing = wo('Climbing', [], { cross: true, minutes: 90 });
    const p = program({ workouts: [warm, stretch, legs, push, pull, climbing] });
    p.blocks[0].days.push({ day: 2, workouts: ['Climbing'] });
    expect(problems(p)).toEqual([expect.stringContaining('only goes on its own days when they asked for it on the calendar')]);
    const onCal = answers({ cross: [{ what: 'climbing', days: [2, 4], hard: true, onCalendar: true }] });
    expect(problems(p, onCal)).toEqual([]);
  });

  it('needs either reps or a time for each set, not both', () => {
    const p = program({ workouts: [warm, stretch, wo('Legs', [ex('Goblet Squat', { hold_seconds: 30 })]), push, pull] });
    expect(problems(p)).toEqual([expect.stringContaining('give either reps')]);
  });

  it('turns down a workout that is on no day, or a day naming no workout', () => {
    const p = program({ workouts: [warm, stretch, legs, push, pull, wo('Arms', [ex('Push-up')])] });
    p.blocks[0].days[0] = { day: 0, workouts: ['Warm-up', 'Glutes', 'Cool-down'] };
    expect(problems(p)).toEqual(expect.arrayContaining([
      expect.stringContaining('"Glutes" isn\'t one of the workouts'),
      'Workout "Arms" isn\'t on any day.',
    ]));
  });
});

describe('describeAnswers', () => {
  it('says plainly when there is no equipment', () => {
    expect(describeAnswers(answers({ equipment: [] }))).toContain('Bodyweight only, no weights.');
  });

  it('names the cross training, its days and whether it goes on the calendar', () => {
    expect(describeAnswers(answers())).toContain('Climbing on Tuesday, Thursday, hard (not on the calendar)');
  });
});

describe('changeAsk: Change something (rule 33)', () => {
  it('offers the four quick picks from the spec', () => {
    expect(CHANGE_PICKS.map((c) => c.label)).toEqual(['Shorter workouts', 'One day fewer', 'Easier to start', 'More splits work']);
  });
  it('is empty with nothing picked or written, so Ask the coach stays off', () => {
    expect(changeAsk([], '   ')).toBe('');
  });
  it('sends the picked quick picks, then the person’s own words', () => {
    const ask = changeAsk(['One day fewer', 'Shorter workouts'], ' Keep Leg Extension ');
    expect(ask.indexOf('shorter')).toBeLessThan(ask.indexOf('one day fewer'));
    expect(ask.endsWith('Keep Leg Extension')).toBe(true);
  });
  it('sends own words alone', () => {
    expect(changeAsk([], 'No Mondays')).toBe('No Mondays');
  });
  it('stays within the note limit the server keeps', () => {
    expect(changeAsk(CHANGE_PICKS.map((c) => c.label), 'x'.repeat(500)).length).toBeLessThanOrEqual(300);
  });
});

// docs/specs/coach.md, "Your goals in the program": rules 46 and 47.
describe('goals from Progress (rules 45 to 47)', () => {
  // Loose on purpose: some tests feed it values the wizard never sends.
  const goal = (x: Record<string, unknown> = {}): any => ({
    id: 'c1', kind: 'skill', name: 'Pull-up: slow lowers', exercises: ['Dead Hang'], perWeek: 2, detail: 'On dead hang.', ...x,
  });

  it('cleans the picked goals: known kinds, a few exercises each, no repeats', () => {
    const a = cleanAnswers({
      progressGoals: [
        goal({ exercises: ['A', 'B', 'C', 'D', 'E', 'A'], perWeek: 7, date: '2027-01-10' }),
        goal(),
        goal({ id: 'c2', kind: 'nap' }),
        goal({ id: 'c3', name: '' }),
        goal({ id: 'c4', kind: 'own', date: 'soon' }),
      ],
    });
    expect(a.progressGoals).toEqual([
      { id: 'c1', kind: 'skill', name: 'Pull-up: slow lowers', exercises: ['A', 'B', 'C', 'D'], perWeek: 1, detail: 'On dead hang.', date: '2027-01-10' },
      { id: 'c4', kind: 'own', name: 'Pull-up: slow lowers', exercises: ['Dead Hang'], perWeek: 2, detail: 'On dead hang.' },
    ]);
    expect(cleanAnswers({}).progressGoals).toEqual([]);
  });

  it('needs a skill’s exercises in the first block on at least two days a week', () => {
    // No climbing here, so Dead Hang can sit on Monday.
    const a = answers({ cross: [], progressGoals: cleanAnswers({ progressGoals: [goal()] }).progressGoals });
    expect(problems(program(), a)).toEqual([expect.stringContaining('Goal "Pull-up: slow lowers": Dead Hang must be in block "Base" on at least 2 days a week (it\'s on 0)')]);
    const once = program({ workouts: [warm, stretch, legs, push, wo('Pull', [ex('Lat Pulldown', { weight_lb: 60 }), ex('dead hang', { reps: null, hold_seconds: 20 })])] });
    expect(problems(once, a)).toEqual([expect.stringContaining('(it\'s on 1)')]);
    const twice = program({ workouts: [warm, stretch, legs, wo('Push', [ex('Push-up'), ex('Dead Hang', { reps: null, hold_seconds: 20 })]), wo('Pull', [ex('Lat Pulldown', { weight_lb: 60 }), ex('Dead Hang', { reps: null, hold_seconds: 20 })])] });
    expect(problems(twice, a)).toEqual([]);
  });

  it('needs a heavier weight’s lift at least once a week', () => {
    const a = answers({ progressGoals: [{ id: 'w', kind: 'weight', name: 'Lat Pulldown 70 lb', exercises: ['Lat Pulldown'], perWeek: 1, detail: '' }] });
    expect(problems(program(), a)).toEqual([]);
    const none = program({ workouts: [warm, stretch, legs, push, wo('Pull', [ex('Push-up')])] });
    expect(problems(none, a)).toEqual([expect.stringContaining('Lat Pulldown must be in block "Base" on at least one day a week')]);
  });

  it('only tells the coach about an exercise the equipment picked doesn’t allow', () => {
    const a = answers({ equipment: ['Dumbbells'], progressGoals: [goal()] });
    const p = program({ workouts: [warm, stretch, legs, push, wo('Pull', [ex('Push-up')])] });
    expect(problems(p, a)).toEqual([]);
  });

  it('asks no more days than the block trains, and checks only the first block', () => {
    const a = answers({ days: [1], progressGoals: [goal({ exercises: ['Push-up'] })] });
    const p = program({ blocks: [{ name: 'Base', weeks: 4, by_week: false, climb_lb: 0, climb_every: 1, days: [day(1, 'Push')] }, { name: 'Build', weeks: 4, by_week: false, climb_lb: 0, climb_every: 1, days: [day(1, 'Legs')] }], workouts: [warm, stretch, legs, push] });
    expect(problems(p, a)).toEqual([]);
  });

  it('tells the coach each goal, its date, and what to put in', () => {
    const text = describeAnswers(answers({ progressGoals: [goal(), { id: 's', kind: 'event', name: 'Ski season', exercises: [], perWeek: 1, detail: 'Still to go: Legs twice a week for 4 weeks.', date: '2027-01-10' }] }));
    expect(text).toContain('Goals from their Progress page to build in:');
    expect(text).toContain('- Pull-up: slow lowers: On dead hang. Put Dead Hang in the first block on at least 2 training days a week.');
    expect(text).toContain('- Ski season (by 2027-01-10): Still to go: Legs twice a week for 4 weeks.');
    expect(describeAnswers(answers())).not.toContain('Goals from their Progress page');
  });
});

// docs/specs/assistant-plans.md rule 45: a program from an outside assistant is checked for its shape only.
describe('checkProgram for a program an assistant sent', () => {
  const free = (raw: unknown) => checkProgram(raw, cleanAnswers({}), catalog, { assistant: true });
  const freeProblems = (raw: unknown) => {
    const r = free(raw);
    return 'problems' in r ? r.problems : [];
  };
  const simple = (x: Record<string, unknown> = {}) => ({
    name: 'Ski Season Strong',
    summary: 'Legs and balance for your ski trip.',
    workouts: [wo('Ski Legs', [ex('goblet squat', { weight_lb: 80 }), ex('Barbell Back Squat', { weight_lb: 95 })], { minutes: 70 })],
    blocks: [
      { name: 'Build', weeks: 3, by_week: true, climb_lb: 5, climb_every: 1, days: [{ day: 2, workouts: ['Ski Legs'] }, { day: 6, workouts: ['Ski Legs'] }] },
      { name: 'Peak', weeks: 2, by_week: false, climb_lb: 0, climb_every: 1, days: [{ day: 2, workouts: ['Ski Legs'] }] },
    ],
    ...x,
  });

  it('keeps a program with no wizard answers to hold it to: any days, weeks, length and weights', () => {
    const r = free(simple());
    expect('draft' in r).toBe(true);
    if (!('draft' in r)) return;
    expect(r.draft.blocks.map((b) => b.weeks)).toEqual([3, 2]);
    expect(r.draft.workouts[0].exercises.map((e) => [e.name, e.weight_lb, e.new])).toEqual([
      ['Goblet Squat', 80, false],
      ['Barbell Back Squat', 95, true],
    ]);
  });

  it('needs no warm-up or stretch, and allows them', () => {
    expect(freeProblems(simple({ workouts: [...simple().workouts, warm], blocks: [{ name: 'B', weeks: 4, by_week: false, climb_lb: 0, climb_every: 1, days: [{ day: 1, workouts: ['Warm-up', 'Ski Legs'] }] }] }))).toEqual([]);
  });

  it('still checks its shape', () => {
    expect(freeProblems(simple({ name: '' }))).toContain('name is missing.');
    expect(freeProblems(simple({ blocks: [] }))).toContain('blocks must be a list of 1 to 4 blocks.');
    expect(freeProblems(simple({ workouts: [wo('Ski Legs', [])] }))).toContain('Workout "Ski Legs" has no exercises.');
    expect(freeProblems(simple({ blocks: [{ name: 'Build', weeks: 3, days: [{ day: 2, workouts: ['Yoga'] }] }] }))).toEqual(
      expect.arrayContaining(['Block "Build", Tuesday: "Yoga" isn\'t one of the workouts.', 'Workout "Ski Legs" isn\'t on any day.']),
    );
    expect(freeProblems(simple({ workouts: [wo('Ski Legs', [ex('Push-up', { reps: null, hold_seconds: null })])] }))).toContain(
      'Workout "Ski Legs", Push-up: give either reps (1 to 50) or hold_seconds (5 to 600), not both.',
    );
  });

  it("doesn't take cross training: a workout marked as cross training is an ordinary workout", () => {
    const r = free(simple({ workouts: [wo('Ski Legs', [ex('Push-up')], { cross: true })] }));
    expect('draft' in r && r.draft.workouts[0].cross).toBe(false);
  });
});
