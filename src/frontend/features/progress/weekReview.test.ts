import { newBestsIn, repeatDates, weekReview, xpIn } from './weekReview';

// docs/specs/progress.md, Week in review (rules 13–16) and Planning a week (rule 17).

// Day numbers for December 2026: the 6th is a Sunday, the 12th a Saturday.
const DEC = (d: number) => Math.round(Date.UTC(2026, 11, d) / 864e5);
const START = DEC(6),
  END = DEC(12);

describe('newBestsIn', () => {
  it('finds a lift heavier this week than in every earlier session, with what it beat', () => {
    const lifts = [
      { day: DEC(1), name: 'Lat Pulldown', weight: 50 },
      { day: DEC(3), name: 'Lat Pulldown', weight: 55 },
      { day: DEC(9), name: 'Lat Pulldown', weight: 60 },
    ];
    expect(newBestsIn(lifts, START, END)).toEqual([{ name: 'Lat Pulldown', weight: 60, was: 55 }]);
  });

  it('never counts the first time doing an exercise', () => {
    expect(newBestsIn([{ day: DEC(8), name: 'Leg Extension', weight: 40 }], START, END)).toEqual([]);
  });

  it('does not count matching an earlier best', () => {
    const lifts = [
      { day: DEC(2), name: 'Cable Row', weight: 60 },
      { day: DEC(8), name: 'Cable Row', weight: 60 },
    ];
    expect(newBestsIn(lifts, START, END)).toEqual([]);
  });

  it('keeps one per exercise, its heaviest of the week, biggest gain first', () => {
    const lifts = [
      { day: DEC(1), name: 'Lat Pulldown', weight: 55 },
      { day: DEC(1), name: 'Cable Goblet Squat', weight: 25 },
      { day: DEC(7), name: 'Lat Pulldown', weight: 57.5 },
      { day: DEC(11), name: 'Lat Pulldown', weight: 60 },
      { day: DEC(8), name: 'Cable Goblet Squat', weight: 40 },
    ];
    expect(newBestsIn(lifts, START, END)).toEqual([
      { name: 'Cable Goblet Squat', weight: 40, was: 25 },
      { name: 'Lat Pulldown', weight: 60, was: 55 },
    ]);
  });

  it('leaves out sessions after the week', () => {
    const lifts = [
      { day: DEC(1), name: 'Lat Pulldown', weight: 55 },
      { day: DEC(13), name: 'Lat Pulldown', weight: 65 },
    ];
    expect(newBestsIn(lifts, START, END)).toEqual([]);
  });
});

describe('xpIn', () => {
  it('is the running total at the week end less the total before it started', () => {
    const log = [
      { day: DEC(4), xp: 1000 },
      { day: DEC(7), xp: 1200 },
      { day: DEC(10), xp: 1340 },
      { day: DEC(14), xp: 1500 },
    ];
    expect(xpIn(log, START, END)).toBe(340);
  });

  it('is 0 with nothing logged that week', () => {
    expect(xpIn([{ day: DEC(2), xp: 500 }], START, END)).toBe(0);
  });
});

const base = {
  label: 'Your week',
  range: 'Dec 6 – 12',
  done: 6,
  planned: 7,
  bests: [],
  xp: 0,
  rankLine: '12% to Novice guardian',
  achievements: [],
  bosses: [],
  endsToday: true,
};

describe('weekReview', () => {
  it('names the week and counts its sessions', () => {
    const r = weekReview(base);
    expect(r?.eyebrow).toBe('Your week · Dec 6 – 12');
    expect(r?.title).toBe('6 of 7 sessions done');
  });

  it('has a tile for each kind of win', () => {
    const r = weekReview({
      ...base,
      bests: [
        { name: 'Lat Pulldown', weight: 60, was: 55 },
        { name: 'Cable Row', weight: 65, was: 60 },
      ],
      xp: 340,
      achievements: ['Iron Week', 'Hang Time', 'Steady Hands'],
      bosses: ['Hollow Moon'],
    });
    expect(r?.wins).toEqual([
      { label: 'New bests', value: '2 new bests', note: 'Lat Pulldown 60 lb, was 55 lb' },
      { label: 'XP', value: '+340 XP', note: '12% to Novice guardian' },
      { label: 'Achievements', value: '3 achievements', note: 'Iron Week and 2 more' },
      { label: 'Boss beaten', value: 'Hollow Moon', note: 'Boss beaten' },
    ]);
    expect(r?.note).toBe('');
  });

  it('says every session counts when there were no wins', () => {
    expect(weekReview(base)?.note).toBe('Every session counts. A new week starts tomorrow.');
    expect(weekReview({ ...base, label: 'Last week', endsToday: false })?.note).toBe('Every session counts.');
  });

  it('says one session, and one new best', () => {
    const r = weekReview({ ...base, done: 1, planned: 1, bests: [{ name: 'Dead Hang', weight: 10, was: 5 }] });
    expect(r?.title).toBe('1 of 1 session done');
    expect(r?.wins[0].value).toBe('1 new best');
  });

  it('has a Ready tile for a check that turned Ready or was reached that week (rules 13 and 23)', () => {
    const r = weekReview({ ...base, ready: ['Pull-up: slow lowers'] });
    expect(r?.wins).toEqual([{ label: 'Ready', value: 'Pull-up: slow lowers', note: '' }]);
    expect(r?.note).toBe('');
    expect(weekReview({ ...base, ready: ['Pull-up: slow lowers', 'Lat Pulldown 70 lb'] })?.wins[0]).toEqual({
      label: 'Ready',
      value: '2 checks',
      note: 'Pull-up: slow lowers and 1 more',
    });
  });

  it('shows nothing for a week with nothing planned', () => {
    expect(weekReview({ ...base, done: 0, planned: 0 })).toBeNull();
  });
});

describe('repeatDates', () => {
  it('moves last week seven days on, keeping the days from today on', () => {
    const last = [
      { day: DEC(1), id: 'a' },
      { day: DEC(3), id: 'b' },
      { day: DEC(5), id: 'c' },
    ];
    // Today is Wednesday the 9th: Monday the 8th has gone by.
    expect(repeatDates(last, DEC(9)).map((s) => [s.id, s.to])).toEqual([
      ['b', DEC(10)],
      ['c', DEC(12)],
    ]);
  });

  it('keeps today', () => {
    expect(repeatDates([{ day: DEC(2) }], DEC(9))).toHaveLength(1);
  });
});
