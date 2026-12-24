import type { Entry } from '@/frontend/data/plannerData';
import type { EntriesCtx } from '@/frontend/features/planner/store/types';
import { calendarStage } from './derive';

// docs/specs/calendar.md, Week view (rules 13–14) and Month view (rules 19–20). The markers are worked out from the
// plan each time, so these tests hand calendarStage a plan and read the week strip, week rows and month grid.

type Plan = { day: number; month?: number; done?: boolean; ticked?: number; exercises?: number };

/** A plan around December 2026, today being Friday 11 December. `month` is 11 (December) unless given. */
function ctxFor(plan: Plan[], selected = { month: 'December', day: 11 }) {
  const entries = plan.map((p, i) => {
    const av = { id: 'w' + i, exKey: 'w' + i, name: 'Workout ' + i } as Entry;
    return { m: p.month ?? 11, d: p.day, iso: '', av, p };
  });
  const byId = new Map(entries.map((e) => [e.av.id, e.p]));
  const at = (m: number, d: number) => entries.filter((e) => e.m === m && e.d === d).map((e) => e.av);
  return {
    logic: { model: { entries, charms: [] }, s: jest.fn(), nav: jest.fn(), openSession: jest.fn() },
    st: { month: selected.month, yOff: 0, day: selected.day, pickYOff: null },
    Y: 2026,
    TODAY_M: 11,
    TODAY_D: 11,
    TK: 11 * 100 + 11,
    relM: (d: Date) => d.getMonth() + 12 * (d.getFullYear() - 2026),
    entriesAt: at,
    seedAt: (m: number, d: number) => at(m, d)[0],
    isDoneEntry: (av: Entry) => !!byId.get(av.id)?.done,
    doneCountAt: (av: Entry) => byId.get(av.id)?.ticked ?? 0,
    instList: (exKey: string) => Array.from({ length: byId.get(exKey)?.exercises ?? 3 }),
    actualMinutes: () => 0,
    nameOf: (n: string) => n,
    metaFor: () => '3 exercises',
  } as unknown as EntriesCtx;
}

// The week of 6–12 December: Sun 6 rest, Mon 7 done, Tue 8 and Wed 9 missed, Thu 10 partly done, Fri 11 today
// (planned), Sat 12 rest.
const week = [
  { day: 7, done: true },
  { day: 8 },
  { day: 9 },
  { day: 10, ticked: 1 },
  { day: 11 },
];

describe('week strip', () => {
  const s = calendarStage(ctxFor(week));

  it('heads the week with its range (rule 13)', () => {
    expect(s.weekLabel).toBe('Dec 6 – 12');
  });

  it('names both months for a week across two (rule 13)', () => {
    expect(calendarStage(ctxFor([], { month: 'December', day: 3 })).weekLabel).toBe('Nov 29 – Dec 5');
  });

  it('marks each day: done, missed, partly done, planned, rest; the week’s shield goes on its first missed day', () => {
    expect(s.days.map((d) => [d.num, d.dot])).toEqual([
      [6, 'rest'],
      [7, 'done'],
      [8, 'shielded'],
      [9, 'missed'],
      [10, 'partly'],
      [11, 'planned'],
      [12, 'rest'],
    ]);
  });

  it('keeps today planned until it is over, even with nothing done yet (rule 19)', () => {
    expect(s.days.find((d) => d.num === 11)!.isToday).toBe('date');
    expect(s.days.find((d) => d.num === 11)!.dot).toBe('planned');
  });

  it('says what a day is in its name', () => {
    const aria = (n: number) => s.days.find((d) => d.num === n)!.aria;
    expect(aria(7)).toBe('Monday, December 7 — completed');
    expect(aria(8)).toBe('Tuesday, December 8 — missed, shielded');
    expect(aria(10)).toBe('Thursday, December 10 — partly done, 1 of 3 exercises done');
    expect(aria(12)).toBe('Saturday, December 12 — rest day');
  });
});

describe('week rows (rule 14)', () => {
  it('gives each workout a row and each rest day its own line, with Add only from today on', () => {
    const rows = calendarStage(ctxFor(week)).weekRows;
    expect(rows.map((r) => r.label)).toEqual(['SUN 6', 'MON 7', 'TUE 8', 'WED 9', 'THU 10', 'FRI 11 · TODAY', 'SAT 12']);
    expect(rows[0].add).toBeNull();
    expect(rows[6].add).toEqual(expect.any(Function));
  });

  it('shows a day with several workouts once, above the first', () => {
    const rows = calendarStage(ctxFor([{ day: 12 }, { day: 12 }])).weekRows.filter((r) => r.hasRow);
    expect(rows.map((r) => r.showLabel)).toEqual([true, false]);
  });

  it('names the other month on a shared line that crosses into it', () => {
    const rows = calendarStage(ctxFor([{ day: 2 }], { month: 'December', day: 3 })).weekRows;
    expect(rows.map((r) => r.label)).toEqual(['SUN NOV 29 – TUE 1', 'WED 2', 'THU 3 – SAT 5']);
  });

  it('puts rest days gone by, back to back, on one line; today and the days ahead keep their own', () => {
    const rows = calendarStage(ctxFor([{ day: 9 }])).weekRows;
    expect(rows.map((r) => r.label)).toEqual(['SUN 6 – TUE 8', 'WED 9', 'THU 10', 'FRI 11 · TODAY', 'SAT 12']);
  });

  it('marks a row by its own workout: done, missed, partly done or planned', () => {
    const rows = calendarStage(ctxFor(week)).weekRows.filter((r) => r.hasRow);
    expect(rows.map((r) => r.dot)).toEqual(['done', 'missed', 'missed', 'partly', 'planned']);
  });
});

describe('month grid (rules 19–20)', () => {
  const cell = (plan: Plan[], d: number) => calendarStage(ctxFor(plan)).monthCells.find((c) => c.day === d)!;

  it('starts the month on its weekday, with blank cells before the 1st', () => {
    const cells = calendarStage(ctxFor([])).monthCells;
    // 1 December 2026 is a Tuesday.
    expect(cells.slice(0, 3).map((c) => !!c.blank)).toEqual([true, true, false]);
    expect(cells[2].day).toBe(1);
  });

  it('marks a day done only once every workout on it is', () => {
    expect(cell([{ day: 3, done: true }, { day: 3, done: true }], 3).dot).toBe('done');
    expect(cell([{ day: 3, done: true }, { day: 3 }], 3).dot).toBe('partly');
  });

  it('marks a past day with nothing done as missed, and the week’s first one as shielded', () => {
    const plan = [{ day: 8 }, { day: 9 }];
    expect(cell(plan, 8).dot).toBe('shielded');
    expect(cell(plan, 9).dot).toBe('missed');
    expect(cell(plan, 9).tone).toBe('missed');
  });

  it('keeps today and the days ahead planned', () => {
    expect(cell([{ day: 11 }], 11).dot).toBe('planned');
    expect(cell([{ day: 11 }], 11).today).toBe(true);
    expect(cell([{ day: 20 }], 20).dot).toBe('planned');
  });

  it('makes the selected day the grid’s only tab stop (rule 21)', () => {
    const cells = calendarStage(ctxFor([])).monthCells.filter((c) => !c.blank);
    expect(cells.filter((c) => c.tabStop === 0).map((c) => c.day)).toEqual([11]);
  });
});

describe('week rows in words (rules 15–15a)', () => {
  it('say how each went: Done, Not done, Partly done, and nothing for one still to come', () => {
    const rows = calendarStage(ctxFor(week)).weekRows.filter((r) => r.hasRow);
    expect(rows.map((r) => r.status)).toEqual(['Done', 'Not done', 'Not done', 'Partly done', '']);
  });

  it('mark the week’s first missed day as covered by its shield, and only that one', () => {
    const rows = calendarStage(ctxFor(week)).weekRows.filter((r) => r.hasRow);
    expect(rows.map((r) => !!r.shielded)).toEqual([false, true, false, false, false]);
    expect(rows[1].aria).toContain('not done, shield used');
  });
});
