import { planFromRows } from '../plan/build';
import type { PlanRows } from '../plan/reads';
import { RANK_LADDER } from '../constants';
import { bossesWon, profileSummary } from './summary';

// docs/specs/profile-and-settings.md, rules 2–4: the header card's rank, bar and line, and the rows' lines on Profile,
// worked out from the plan alone (for the phone's Profile).

const TODAY = '2027-01-06'; // a Wednesday; this week runs Sun Jan 3 to Sat Jan 9
const ALL = ['Lat Pulldown', 'Seated Row', 'Face Pull'];
const ex = (id: string, name: string) => ({ id, workout_id: 'w1', name, sets: 3, reps: 8, weight_value: 40, weight_unit: 'lb', rest_seconds: 60 });

function model(plan: unknown[], extra: Partial<Record<keyof PlanRows, unknown>> = {}) {
  const rows = {
    workouts: [{ id: 'w1', name: 'Pull day', kind: 'lift', duration_minutes: 45 }],
    exercises: [ex('e1', 'Lat Pulldown'), ex('e2', 'Seated Row'), ex('e3', 'Face Pull')],
    plan, diary: [], library: [], builtins: [], builtinWorkoutRows: [],
    repeatDaysProbe: { error: false }, weeksProbe: { error: false },
    programRows: [], blockRows: [], runRows: [], builtinProgramRows: [], profileRows: [], foundRows: null, charmRows: null,
    ...extra,
  } as unknown as PlanRows;
  return planFromRows(rows, new Date(2027, 0, 6), '#D63479').model;
}
const session = (id: string, date: string, x: Record<string, unknown> = {}) => ({ id, workout_id: 'w1', scheduled_date: date, status: 'planned', ...x });
const done = (id: string, date: string, x: Record<string, unknown> = {}) => session(id, date, { done_exercises: ALL, status: 'completed', ...x });

describe('the header card (rule 2)', () => {
  it('starts at the first rank, saying how to begin and where the first boss is', () => {
    const v = profileSummary(model([session('a', '2027-01-08')]), TODAY);
    expect(v.rank).toMatchObject({ index: 0, name: RANK_LADDER[0].name, count: RANK_LADDER.length });
    expect(v.barPct).toBe(0);
    expect(v.line).toBe('Finish your first exercise to start toward ' + RANK_LADDER[1].name + ' · next boss 4 ranks away');
    expect(v.xpLine).toMatch(/^0 XP so far\. [\d,]+ more to reach /);
  });

  it('counts 10 XP an exercise and 50 for a finished workout, and says how far to the next rank', () => {
    const v = profileSummary(model([done('a', '2027-01-04')]), TODAY);
    expect(v.xpLine.startsWith('80 XP so far.')).toBe(true);
    expect(v.line).toMatch(new RegExp('^\\d+% to ' + RANK_LADDER[v.rank.index + 1].name + ' · next boss \\d ranks? away$'));
  });

  it('says when they started training, when the account says', () => {
    expect(profileSummary(model([]), TODAY, '2026-03-14T10:00:00Z').since).toBe('Training since March 2026');
    expect(profileSummary(model([]), TODAY, null).since).toBe('');
  });
});

describe('This week (rule 3)', () => {
  it('counts quests by day: this week, then all time', () => {
    const v = profileSummary(model([done('a', '2027-01-04'), session('b', '2027-01-05'), session('c', '2027-01-08'), done('d', '2026-12-28')]), TODAY);
    // This week: Mon done, Tue missed, Fri ahead. All time, up to today: Dec 28 and Jan 4 done, Jan 5 not.
    expect(v.quests).toBe('1 of 3 cleared · 2 of 3 all time');
  });

  it('says None this week when nothing is planned this week', () => {
    expect(profileSummary(model([done('d', '2026-12-28')]), TODAY).quests).toBe('None this week · 1 of 1 all time');
    expect(profileSummary(model([]), TODAY).quests).toBe('None this week');
  });

  it('names the program running, where it is and what is next, and then the last one run', () => {
    const programs = {
      workouts: [
        { id: 'w1', name: 'Pull day', kind: 'lift', duration_minutes: 45 },
        { id: 'p1', name: 'Legs', kind: 'lift', duration_minutes: 40, program_block_id: 'b1', program_days: [1, 3] },
      ],
      programRows: [{ id: 'P', name: 'Build' }],
      blockRows: [{ id: 'b1', program_id: 'P', name: '', weeks: 2, position: 0 }],
      runRows: [{ id: 'r1', program_id: 'P', start_date: '2027-01-03', start_block: 0 }],
    };
    const plan = [
      session('s1', '2027-01-04', { workout_id: 'p1', program_run_id: 'r1', status: 'completed' }),
      session('s2', '2027-01-06', { workout_id: 'p1', program_run_id: 'r1' }),
      session('s3', '2027-01-11', { workout_id: 'p1', program_run_id: 'r1' }),
    ];
    const v = profileSummary(model(plan, programs), TODAY);
    expect(v.program).toMatchObject({ title: 'Build', meta: 'Week 1 of 2 · next: Legs, Wed Jan 6', running: true, runId: 'r1' });
    expect(v.programs).toBe('1 running');
    // Three weeks on, it has run out with one of its four sessions done.
    const later = profileSummary(model(plan, programs), '2027-01-27');
    expect(later.program).toMatchObject({ title: 'No program running', meta: 'Last: Build, ended Jan 16 (1 of 4 sessions).', running: false });
    expect(later.programs).toBe('1 program');
  });

  it('has no program rows before any program has run', () => {
    const v = profileSummary(model([]), TODAY);
    expect([v.program, v.programs]).toEqual([null, null]);
  });
});

describe('Collections (rule 4)', () => {
  it('says how many bosses are beaten and how many achievements are earned', () => {
    const v = profileSummary(model([done('a', '2027-01-04')]), TODAY);
    expect(v.bosses).toBe('0 of 40 beaten');
    expect(v.achievements).toMatch(/^\d+ of 2,000( · .+, .+)?$/);
  });

  it('shows Moonwalk only once it is set up, as one row while nothing is found', () => {
    expect(profileSummary(model([]), TODAY).moonwalk).toBeNull();
    const v = profileSummary(model([], { foundRows: [], charmRows: [] }), TODAY);
    expect(v.moonwalk).toEqual([{ key: 'moonwalk', title: 'Moonwalk', meta: 'Starbook 0 of 324 · 0 charms' }]);
  });
});

describe('boss loot (profile spec rule 7)', () => {
  it('lists no bosses beaten before the first fight is won', () => {
    expect(bossesWon(model([done('a', '2027-01-04')]), TODAY)).toEqual([]);
  });
});
