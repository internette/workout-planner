import { blockDays, blockOnDays, blockSessions, dayMap, inWeek, programOfWorkout, programPlace, runBlockDates, runEnd, runPlace, runSessions, runWeeks } from './programs';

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
