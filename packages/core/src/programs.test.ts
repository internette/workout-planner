import { blockDays, blockOnDays, blockSessions, dayMap, inWeek, programOfWorkout, programPlace, pushesByRun, pushMoves, pushStarts, runBlockDates, runEnd, runPlace, runSessions, runWeeks, unpushed } from './programs';

// docs/specs/programs.md: blocks run in order; week 1 is the seven days from the start; each workout falls on its
// weekdays within each week (rules 1–4); on days another program has, the new one moves to free days (rule 12).

// 2026-12-13 is a Sunday.
const blocks = [
  { name: 'Base', weeks: 2, workouts: [{ id: 'legs', days: [1, 4] }] },
  { name: 'Build', weeks: 1, workouts: [{ id: 'push', days: [2] }] },
];

describe('a run of blocks', () => {
  it('lasts the weeks of its blocks from the one it starts at', () => {
    expect(runWeeks(blocks, 0)).toBe(3);
    expect(runWeeks(blocks, 1)).toBe(1);
  });

  it('ends on the last day of its last week', () => {
    expect(runEnd(blocks, '2026-12-13', 0)).toBe('2027-01-02');
    expect(runEnd(blocks, '2026-12-13', 1)).toBe('2026-12-19');
  });

  it('says where a date falls: block and week', () => {
    expect(runPlace(blocks, '2026-12-13', 0, '2026-12-13')).toEqual({ block: 0, name: 'Base', week: 1, weeks: 2 });
    expect(runPlace(blocks, '2026-12-13', 0, '2026-12-20')).toEqual({ block: 0, name: 'Base', week: 2, weeks: 2 });
    expect(runPlace(blocks, '2026-12-13', 0, '2026-12-27')).toEqual({ block: 1, name: 'Build', week: 1, weeks: 1 });
    expect(runPlace(blocks, '2026-12-13', 0, '2026-12-12')).toBeNull();
    expect(runPlace(blocks, '2026-12-13', 0, '2027-01-03')).toBeNull();
  });

  it("gives each block's dates", () => {
    const d = runBlockDates(blocks, '2026-12-13', 0);
    expect(d.map((b) => [b.name, b.from.getDate(), b.to.getDate()])).toEqual([
      ['Base', 13, 26],
      ['Build', 27, 2],
    ]);
  });

  it('puts each workout on its weekdays in each week, in date order', () => {
    expect(runSessions(blocks, '2026-12-13', 0)).toEqual([
      { workoutId: 'legs', date: '2026-12-14' },
      { workoutId: 'legs', date: '2026-12-17' },
      { workoutId: 'legs', date: '2026-12-21' },
      { workoutId: 'legs', date: '2026-12-24' },
      { workoutId: 'push', date: '2026-12-29' },
    ]);
  });

  it('counts week 1 as the seven days from the start, whatever weekday it is (rule 3)', () => {
    // Starting on a Wednesday: Thursday is in week 1, the Monday after too, Thursday after that in week 2.
    expect(runSessions([{ name: '', weeks: 2, workouts: [{ id: 'legs', days: [1, 4] }] }], '2026-12-16', 0).map((s) => s.date)).toEqual([
      '2026-12-17',
      '2026-12-21',
      '2026-12-24',
      '2026-12-28',
    ]);
  });

  it("puts a week-by-week block's copies in their own week only (rule 2)", () => {
    const byWeek = [{ name: 'Build', weeks: 2, workouts: [{ id: 'w1', days: [1], week: 1 }, { id: 'w2', days: [1], week: 2 }] }];
    expect(runSessions(byWeek, '2026-12-13', 0)).toEqual([
      { workoutId: 'w1', date: '2026-12-14' },
      { workoutId: 'w2', date: '2026-12-21' },
    ]);
    expect(inWeek({ week: null }, 3)).toBe(true);
    expect(inWeek({ week: 2 }, 3)).toBe(false);
  });

  it('counts the sessions and days of a block', () => {
    expect(blockSessions({ weeks: 4, workouts: [{ days: [1, 3] }, { days: [5], week: 2 }] })).toBe(9);
    expect(blockDays({ workouts: [{ days: [1, 3] }, { days: [3, 5] }] })).toBe(3);
  });
});

describe('moving to free days (rule 12)', () => {
  it('maps its days in order onto the chosen ones', () => {
    expect([...dayMap([1, 3], [2, 4])!]).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it('spreads them out when more days are chosen than needed', () => {
    expect([...dayMap([1, 3], [0, 2, 4, 6])!]).toEqual([
      [1, 0],
      [3, 6],
    ]);
  });

  it("keeps its own days when there aren't enough free ones", () => {
    expect(dayMap([1, 3, 5], [2, 4])).toBeNull();
    const w = [{ id: 'a', days: [1, 3, 5] }];
    expect(blockOnDays(w, [2, 4])).toBe(w);
  });

  it('moves the workouts', () => {
    expect(blockOnDays([{ id: 'a', days: [3] }, { id: 'b', days: [1] }], [2, 6])).toEqual([
      { id: 'a', days: [6] },
      { id: 'b', days: [2] },
    ]);
  });
});

describe('labels', () => {
  it('says where a session falls (rule 4)', () => {
    expect(programPlace({ block: 'Build', week: 2, weeks: 3 })).toBe('Build, week 2 of 3');
    expect(programPlace({ block: '', week: 2, weeks: 8 })).toBe('Week 2 of 8');
  });

  it("finds a program's workout", () => {
    const model = { workouts: [], programs: [{ id: 'p', blocks: [{ id: 'b', workouts: [{ id: 'w' }] }] }] };
    expect(programOfWorkout(model, 'w')).toMatchObject({ program: { id: 'p' }, block: { id: 'b' }, workout: { id: 'w' } });
    expect(programOfWorkout(model, 'x')).toBeNull();
  });
});

// docs/specs/programs.md, Pushing it back (rules 15–22). The run below starts Sunday 2026-12-13: Base is
// Dec 13–26 (legs on Mondays and Thursdays), Build Dec 27 – Jan 2.
const wk = (from: string, weeks = 1) => ({ from, weeks });

describe('pushing a run back', () => {
  it('moves only what is still to do, from the day it starts from, by whole weeks (rule 17)', () => {
    const open = [
      { id: 'thu', iso: '2026-12-17' },
      { id: 'mon-missed', iso: '2026-12-14' },
      { id: 'next-mon', iso: '2026-12-21' },
    ];
    expect(pushMoves(open, '2026-12-17')).toEqual([
      { id: 'thu', from: '2026-12-17', to: '2026-12-24' },
      { id: 'next-mon', from: '2026-12-21', to: '2026-12-28' },
    ]);
  });

  it('moves a missed workout too when the push starts from it (rules 16 and 19)', () => {
    expect(pushMoves([{ id: 'mon-missed', iso: '2026-12-14' }], '2026-12-14')).toEqual([{ id: 'mon-missed', from: '2026-12-14', to: '2026-12-21' }]);
  });

  it('moves across a month and year end and keeps the weekday', () => {
    const [m] = pushMoves([{ id: 'a', iso: '2026-12-29' }], '2026-12-29');
    expect(m.to).toBe('2027-01-05');
    expect(new Date(2027, 0, 5).getDay()).toBe(new Date(2026, 11, 29).getDay());
  });

  it('keeps a pushed workout in its week of the program (rule 18)', () => {
    const pushes = [{ from: '2026-12-17', weeks: 1 }];
    // Thursday of week 1, now a week later.
    expect(runPlace(blocks, '2026-12-13', 0, '2026-12-24', pushes)).toMatchObject({ name: 'Base', week: 1 });
    // Monday of week 2, now a week later.
    expect(runPlace(blocks, '2026-12-13', 0, '2026-12-28', pushes)).toMatchObject({ name: 'Base', week: 2 });
    // Build's Tuesday, now Jan 5.
    expect(runPlace(blocks, '2026-12-13', 0, '2027-01-05', pushes)).toMatchObject({ name: 'Build', week: 1 });
  });

  it('leaves done workouts before the push where they were in the program (rule 17)', () => {
    expect(runPlace(blocks, '2026-12-13', 0, '2026-12-14', [wk('2026-12-17')])).toMatchObject({ name: 'Base', week: 1 });
  });

  it('maps the freed week to itself, and later days back a week per push', () => {
    expect(unpushed('2026-12-20', [wk('2026-12-17')])).toBe('2026-12-20');
    expect(unpushed('2026-12-24', [wk('2026-12-17')])).toBe('2026-12-17');
    // Pushed twice: Thursday of week 1 is now two weeks later.
    expect(unpushed('2026-12-31', [wk('2026-12-17'), wk('2026-12-24')])).toBe('2026-12-17');
    expect(runPlace(blocks, '2026-12-13', 0, '2026-12-31', [wk('2026-12-17'), wk('2026-12-24')])).toMatchObject({ name: 'Base', week: 1 });
  });

  it('moves them as many weeks as picked, 1 to 4 (rule 15)', () => {
    expect(pushMoves([{ id: 'thu', iso: '2026-12-17' }], '2026-12-17', 3)).toEqual([{ id: 'thu', from: '2026-12-17', to: '2027-01-07' }]);
    // Thursday of week 1, pushed 3 weeks: still Base, week 1; the run ends 3 weeks later.
    expect(runPlace(blocks, '2026-12-13', 0, '2027-01-07', [wk('2026-12-17', 3)])).toMatchObject({ name: 'Base', week: 1 });
    expect(unpushed('2027-01-06', [wk('2026-12-17', 3)])).toBe('2027-01-06');
    expect(runEnd(blocks, '2026-12-13', 0, [wk('2026-12-17', 3)])).toBe('2027-01-23');
  });

  it('ends a week later for each push (rules 18 and 22)', () => {
    expect(runEnd(blocks, '2026-12-13', 0, [wk('2026-12-17')])).toBe('2027-01-09');
    expect(runEnd(blocks, '2026-12-13', 0, [wk('2026-12-17'), wk('2026-12-24')])).toBe('2027-01-16');
  });

  it('offers what was missed in the last six days, today, and the next week of the run (rule 16)', () => {
    // Friday Dec 18: Monday's was missed.
    expect(pushStarts('2026-12-13', '2026-12-18', ['2026-12-14'])).toEqual({ missed: '2026-12-14', today: '2026-12-18', next: '2026-12-20' });
    // Nothing missed in the last six days: no "What I missed".
    expect(pushStarts('2026-12-13', '2026-12-18', ['2026-12-10'])).toMatchObject({ missed: null });
    // On the first day of a run week, next week is a week on.
    expect(pushStarts('2026-12-13', '2026-12-20', [])).toMatchObject({ next: '2026-12-27' });
  });

  it('reads each run’s pushes, oldest first, and skips notes that aren’t pushes', () => {
    expect(
      pushesByRun([
        { result: { kind: 'push_back', runId: 'r', from: '2026-12-24', weeks: 1 }, created_at: '2026-12-24T10:00:00Z' },
        { result: { kind: 'push_back', runId: 'r', from: '2026-12-17' }, created_at: '2026-12-17T10:00:00Z' },
        { result: { kind: 'push_back', runId: 's', from: 'not a date' }, created_at: '2026-12-17T10:00:00Z' },
        { result: { kind: 'push_back', runId: 's', from: '2026-12-17', weeks: 9 }, created_at: '2026-12-17T10:00:00Z' },
        { result: null },
      ]),
    ).toEqual({ r: [wk('2026-12-17'), wk('2026-12-24')] });
  });
});
