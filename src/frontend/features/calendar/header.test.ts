import { datesTitle, statusWord, stepUnit, weekPrograms, weekRange } from './header';

// docs/specs/calendar.md: Where you find it (the dates row), rules 13, 15, 18a.
describe('the dates row', () => {
  const thu = new Date(2026, 11, 24);
  it('names the day, the week or the month shown', () => {
    expect(datesTitle('Day', thu, 2026)).toBe('Thursday, Dec 24');
    expect(datesTitle('Week', thu, 2026)).toBe('Dec 20 – 26');
    expect(datesTitle('Month', thu, 2026)).toBe('December');
  });
  it('names both months for a week across two', () => {
    expect(datesTitle('Week', new Date(2026, 11, 29), 2026)).toBe('Dec 27 – Jan 2');
    expect(weekRange(new Date(2026, 8, 27))).toBe('Sep 27 – Oct 3');
  });
  it('names another year than this one', () => {
    expect(datesTitle('Day', new Date(2027, 0, 1), 2026)).toBe('Friday, Jan 1, 2027');
    expect(datesTitle('Month', new Date(2027, 0, 1), 2026)).toBe('January 2027');
    expect(datesTitle('Week', new Date(2027, 0, 5), 2026)).toBe('Jan 3 – 9, 2027');
    // A week is named by the year it starts in.
    expect(datesTitle('Week', new Date(2027, 0, 1), 2026)).toBe('Dec 27 – Jan 2');
  });
  it('steps a day, a week or a month', () => {
    expect(['Day', 'Week', 'Month'].map((v) => stepUnit(v as 'Day'))).toEqual(['day', 'week', 'month']);
  });
});

describe('the Week view rows', () => {
  it('say how each went in words, and nothing for one still to come (rule 15)', () => {
    expect(statusWord('done')).toBe('Done');
    expect(statusWord('partly')).toBe('Partly done');
    expect(statusWord('missed')).toBe('Not done');
    expect(statusWord('shielded')).toBe('Not done');
    expect(statusWord('planned')).toBe('');
  });
  it('name each program once, in order, with where the week falls in it (rule 15)', () => {
    const rows = [
      { program: '' },
      { program: 'Beginner Lifting 2', place: 'Week 4 of 4' },
      { program: 'Splits', place: 'Build, week 2 of 3' },
      { program: 'Beginner Lifting 2', place: 'Week 4 of 4' },
    ];
    expect(weekPrograms(rows)).toEqual(['Beginner Lifting 2 · Week 4 of 4', 'Splits · Build, week 2 of 3']);
    expect(weekPrograms([{ program: '' }])).toEqual([]);
  });
});
