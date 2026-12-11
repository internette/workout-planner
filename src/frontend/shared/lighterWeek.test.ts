import { isoAdd, nextWeek, rangeText, restOfWeek, weeksSince } from './lighterWeek';

// docs/specs/coach.md rule 18: which week a lighter week covers (next week by default, Monday to Sunday).

describe('lighter week dates', () => {
  it('adds days across months and years', () => {
    expect(isoAdd('2026-12-30', 3)).toBe('2027-01-02');
    expect(isoAdd('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('takes next week as Monday to Sunday', () => {
    expect(nextWeek('2026-12-11')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(nextWeek('2026-12-13')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(nextWeek('2026-12-14')).toEqual({ from: '2026-12-21', to: '2026-12-27' });
  });

  it('takes the rest of this week as today to Sunday', () => {
    expect(restOfWeek('2026-12-11')).toEqual({ from: '2026-12-11', to: '2026-12-13' });
  });

  it('says a range briefly', () => {
    expect(rangeText('2026-12-14', '2026-12-20')).toBe('Dec 14–20');
    expect(rangeText('2026-12-28', '2027-01-03')).toBe('Dec 28 – Jan 3');
    expect(rangeText('2026-12-12', '2026-12-12')).toBe('Dec 12');
  });

  it('counts whole weeks since the last lighter week', () => {
    const mark = (from: string, to: string) => ({ id: from, from, to, mode: 'full' as const });
    expect(weeksSince([], '2026-12-11')).toBeNull();
    expect(weeksSince([mark('2026-11-02', '2026-11-08')], '2026-12-11')).toBe(4);
    expect(weeksSince([mark('2026-11-02', '2026-11-08'), mark('2026-11-30', '2026-12-06')], '2026-12-11')).toBe(0);
    expect(weeksSince([mark('2026-12-14', '2026-12-20')], '2026-12-11')).toBeNull();
  });
});
