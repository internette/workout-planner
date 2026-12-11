import { dayNames, pickedDays, planDays, toggleDay } from './schedule';

// docs/specs/workout-editor.md and calendar.md: putting a workout on several days, once or repeated weekly.

const d = (day: number) => new Date(2026, 11, day); // December 2026; the 13th is a Sunday.

describe('planDays', () => {
  const base = { start: d(14), days: [1, 3], repeat: false, weeks: 12, today: d(14), has: () => false };

  it('puts it on the picked weekdays in the week from the start', () => {
    expect(planDays(base).dates.map((x) => x.getDate())).toEqual([14, 16]);
  });

  it('repeats weekly for the weeks chosen', () => {
    expect(planDays({ ...base, repeat: true, weeks: 2 }).dates.map((x) => x.getDate())).toEqual([14, 16, 21, 23]);
  });

  it('skips days that already have it, and says how many', () => {
    const r = planDays({ ...base, repeat: true, weeks: 2, has: (x) => x.getDate() === 21 });
    expect(r.dates.map((x) => x.getDate())).toEqual([14, 16, 23]);
    expect(r.skipped).toBe(1);
  });

  it('keeps the start even when it already has it or has gone by', () => {
    expect(planDays({ ...base, has: () => true }).dates.map((x) => x.getDate())).toEqual([14]);
    expect(planDays({ ...base, start: d(7), days: [1], repeat: true, weeks: 2, today: d(14) }).dates.map((x) => x.getDate())).toEqual([7, 14]);
  });
});

describe('picking weekdays', () => {
  it("uses the start's own weekday when none are picked, or for a day gone by", () => {
    expect(pickedDays(null, d(14), false)).toEqual([1]);
    expect(pickedDays([3, 1], d(14), false)).toEqual([1, 3]);
    expect(pickedDays([3, 1], d(14), true)).toEqual([1]);
  });

  it('turns a day on or off, keeping the last one on', () => {
    expect(toggleDay([1], 3)).toEqual([1, 3]);
    expect(toggleDay([1, 3], 1)).toEqual([3]);
    expect(toggleDay([3], 3)).toEqual([3]);
  });

  it('names the days', () => {
    expect(dayNames([2])).toBe('Tuesday');
    expect(dayNames([4, 2])).toBe('Tuesday and Thursday');
    expect(dayNames([2, 4, 6])).toBe('Tuesday, Thursday and Saturday');
    expect(dayNames([])).toBe('');
  });
});
