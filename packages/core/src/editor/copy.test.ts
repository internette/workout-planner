import { copiedText, copyDays, copyList, copySaveLabel, copyWeek, toggleDay } from './copy';

// docs/specs/workout-editor.md, rule 24: Copy to other days.

const onDay = (iso: string) => (iso === '2027-01-06' ? [{ name: 'Push Day' }, { name: 'Evening Stretch', stretch: true }] : iso === '2027-01-08' ? [{ name: 'Leg Day' }] : []);
const base = { ownIso: '2027-01-05', week: 0, picked: [] as string[], todayIso: '2027-01-04', workoutName: 'push day', onDay };

describe('Copy to other days', () => {
  it("shows the session's week, Sunday first, with its own day not pickable and a dot per workout already on a day", () => {
    const w = copyWeek(base);
    expect(w.range).toBe('Jan 3 – 9');
    expect(w.days.map((d) => d.num)).toEqual([3, 4, 5, 6, 7, 8, 9]);
    expect(w.days[2]).toMatchObject({ own: true, disabled: true, on: false });
    expect(w.days[1].today).toBe(true);
    expect(w.days[3].dots).toEqual(['work', 'calm']);
    expect(w.days[3].aria).toContain('2 workouts on it');
    expect(w.days[2].aria).toContain('this session');
  });

  it('goes week by week and keeps picks made in other weeks, saying how many', () => {
    const w = copyWeek({ ...base, week: 1, picked: ['2027-01-08', '2027-01-12'] });
    expect(w.range).toBe('Jan 10 – 16');
    expect(w.pickedNote).toBe('2 days picked · 1 in other week');
    expect(w.days.find((d) => d.iso === '2027-01-12')?.on).toBe(true);
  });

  it('says what else is on each day picked, and when it would be there twice', () => {
    const w = copyWeek({ ...base, picked: ['2027-01-08', '2027-01-06', '2027-01-07'] });
    expect(w.picks.map((p) => p.detail)).toEqual(['It’s already on that day, so it would be there twice.', 'Nothing else on it', 'With Leg Day']);
  });

  it("never copies to the session's own day, and lists each day once in order", () => {
    expect(copyDays(['2027-01-08', '2027-01-05', '2027-01-06', '2027-01-08'], '2027-01-05')).toEqual(['2027-01-06', '2027-01-08']);
    expect(toggleDay(['2027-01-06'], '2027-01-06')).toEqual([]);
    expect(toggleDay([], '2027-01-06')).toEqual(['2027-01-06']);
  });

  it("uses the web's words for Save and the notice", () => {
    expect(copyList(['2027-01-06', '2027-01-08', '2027-01-09'])).toBe('Wed, Jan 6, Fri, Jan 8 and Sat, Jan 9');
    expect(copySaveLabel(['2027-01-06'])).toBe('Save and copy to 1 day');
    expect(copiedText(['2027-01-06', '2027-01-08'], true)).toBe(' Copied to Wed, Jan 6 and Fri, Jan 8 with what you did.');
    expect(copiedText([], false)).toBe('');
  });
});
