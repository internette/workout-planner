import type { CharmRow, Entry, Model } from '@/frontend/data/plannerData';
import { shieldedDays, shieldsFromPlan, weekOfDayNum } from './shields';

// docs/specs/progress.md, Streak shields (rules 4–7): one free shield a week, Sunday to Saturday, on the first
// planned day that went unfinished and that no charm covers. Today never needs one.

// Day numbers (days since 1 January 1970) for December 2026: the 6th is a Sunday, the 12th a Saturday.
const DEC = (d: number) => Math.round(Date.UTC(2026, 11, d) / 864e5);
const SUN = DEC(6),
  MON = DEC(7),
  TUE = DEC(8),
  WED = DEC(9),
  THU = DEC(10),
  FRI = DEC(11),
  SAT = DEC(12),
  NEXT_SUN = DEC(13);

describe('weekOfDayNum', () => {
  it('puts Sunday to Saturday in one week', () => {
    const w = weekOfDayNum(SUN);
    [MON, TUE, WED, THU, FRI, SAT].forEach((n) => expect(weekOfDayNum(n)).toBe(w));
  });

  it('starts a new week on Sunday', () => {
    expect(weekOfDayNum(NEXT_SUN)).toBe(weekOfDayNum(SAT) + 1);
    expect(weekOfDayNum(SUN)).toBe(weekOfDayNum(SUN - 1) + 1);
  });
});

describe('shieldedDays', () => {
  it('shields the first missed day of the week, and only that one', () => {
    expect([...shieldedDays([THU, TUE, WED], SAT)]).toEqual([TUE]);
  });

  it('gives each week its own shield', () => {
    expect(new Set(shieldedDays([TUE, THU, NEXT_SUN + 1], NEXT_SUN + 3))).toEqual(new Set([TUE, NEXT_SUN + 1]));
  });

  it("never shields today or a day still ahead: it isn't over", () => {
    expect(shieldedDays([FRI, SAT], FRI).size).toBe(0);
  });

  it('shields an earlier day this week even though today is open', () => {
    expect([...shieldedDays([MON, FRI], FRI)]).toEqual([MON]);
  });
});

describe('shieldsFromPlan', () => {
  const entry = (id: string): Entry =>
    ({ id, workoutId: 'w', name: 'Legs', exKey: 'Legs', s: 'p', time: '', icon: null, iconColor: null, areas: [], repeat: false, actual: null, notes: '', warmup: false, stretch: false, yoga: false }) as Entry;
  // Plan entries in December 2026 (month 11 of the model's year).
  const model = (days: [number, string][], charms: Partial<CharmRow>[] = []) =>
    ({
      entries: days.map(([d, id]) => ({ m: 11, d, iso: '', av: entry(id) })),
      charms: charms.map((c, i) => ({ id: 'c' + i, kind: 'charm', charm: '', at: '', used: true, usedDay: null, usedEntry: null, usedFor: null, ...c })),
    }) as unknown as Model;
  const doneIds = (...ids: string[]) => (av: Entry) => ids.includes(av.id);

  it('shields the first planned day this week that went unfinished', () => {
    const m = model([
      [7, 'mon'],
      [8, 'tue'],
      [9, 'wed'],
    ]);
    expect([...shieldsFromPlan(m, 2026, FRI, doneIds('mon'))]).toEqual([TUE]);
  });

  it('treats a day with one unfinished workout as unfinished', () => {
    const m = model([
      [8, 'a'],
      [8, 'b'],
    ]);
    expect([...shieldsFromPlan(m, 2026, FRI, doneIds('a'))]).toEqual([TUE]);
  });

  it('needs none when every planned day was done', () => {
    const m = model([
      [7, 'mon'],
      [9, 'wed'],
    ]);
    expect(shieldsFromPlan(m, 2026, FRI, doneIds('mon', 'wed')).size).toBe(0);
  });

  it("doesn't use the shield on today", () => {
    const m = model([[11, 'fri']]);
    expect(shieldsFromPlan(m, 2026, FRI, doneIds()).size).toBe(0);
  });

  it('skips a day a Streak Ward already covers and shields the next miss', () => {
    const m = model(
      [
        [8, 'tue'],
        [10, 'thu'],
      ],
      [{ charm: 'streak-ward', usedDay: '2026-12-09', usedFor: '2026-12-08' }],
    );
    expect([...shieldsFromPlan(m, 2026, SAT, doneIds())]).toEqual([THU]);
  });

  it('works with no plan loaded yet', () => {
    expect(shieldsFromPlan(null, 2026, FRI, doneIds()).size).toBe(0);
  });
});
