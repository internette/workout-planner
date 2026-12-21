jest.mock('../../data/supabase', () => ({ supabase: {} }));
import type { Ctx } from '@/frontend/features/planner/store/types';
import { calendarVals } from './model';

// docs/specs/calendar.md, Week view (rules 16–18) and Month view (rule 22). calendarVals reads what calendarStage
// worked out (see derive.test.ts), so these tests hand it week rows and read what the screen shows.

type Row = { hasRow: boolean; done?: boolean; dot?: string };

function ctxFor({ rows = [] as Row[], mi = 11, selDay = 11, shownYOff = 0, weekStart = new Date(2026, 11, 6), workouts = 1, programsReady = true } = {}) {
  const entries = rows.filter((r) => r.hasRow).map((r, i) => ({ m: mi, d: 6 + i, av: { id: 'w' + i } }));
  return {
    logic: { model: { workouts: Array(workouts), entries, programsReady }, s: jest.fn(), nav: jest.fn(), saveOnce: jest.fn(), busy: () => false },
    weekRows: rows,
    monthCells: [],
    narrow: false,
    st: { seg: 'Week', monthOpen: false },
    monthDays: [],
    actFor: () => undefined,
    selDay,
    Y: 2026,
    mi,
    months: [],
    days: [],
    selDate: new Date(2026, mi, selDay),
    weekLabel: 'Dec 6 – 12',
    weekStart,
    todayDate: new Date(2026, 11, 11),
    TODAY_D: 11,
    TODAY_M: 11,
    isCurMonth: mi === 11,
    todayActs: [],
    nameOf: (n: string) => n,
    isDoneEntry: () => false,
    metaFor: () => '',
    relM: (d: Date) => d.getMonth() + 12 * (d.getFullYear() - 2026),
    shownYOff,
    pickYOff: 0,
  } as unknown as Ctx;
}

describe('Week sealed (rule 17)', () => {
  it('seals a week once every workout in it is done', () => {
    const v = calendarVals(ctxFor({ rows: [{ hasRow: true, done: true }, { hasRow: false }, { hasRow: true, done: true }] }));
    expect(v.weekAllDone).toBe(true);
    expect(v.weekDoneNote).toBe('All 2 sessions done. Every quest this week is cleared.');
  });

  it('does not seal a week with a workout still to do', () => {
    expect(calendarVals(ctxFor({ rows: [{ hasRow: true, done: true }, { hasRow: true }] })).weekAllDone).toBe(false);
  });

  it('offers See your week only for the week today is in', () => {
    const rows = [{ hasRow: true, done: true }];
    expect(calendarVals(ctxFor({ rows })).sealedIsThisWeek).toBe(true);
    expect(calendarVals(ctxFor({ rows, weekStart: new Date(2026, 10, 29) })).sealedIsThisWeek).toBe(false);
  });
});

describe('an empty week (rule 18)', () => {
  it('shows its empty state alone, without the rest-day lines', () => {
    const v = calendarVals(ctxFor({ rows: [{ hasRow: false }, { hasRow: false }] }));
    expect(v.noRows).toBe(true);
    expect(v.weekRows).toEqual([]);
  });
});

describe('Save as program (rule 16)', () => {
  it('is there once programs can be saved', () => {
    expect(calendarVals(ctxFor()).saveWeek).toEqual(expect.any(Function));
    expect(calendarVals(ctxFor({ programsReady: false })).saveWeek).toBeNull();
  });
});

describe('Push this week back (rules 16a–16e)', () => {
  // Week of Sun Dec 6, today Fri Dec 11: a missed one-off Tue, a weekly repeat Thu, a program workout Sat, one done Wed.
  const week = [
    { m: 11, d: 8, iso: '2026-12-08', av: { id: 'a', name: 'Legs', s: 'p' } },
    { m: 11, d: 9, iso: '2026-12-09', av: { id: 'b', name: 'Pull', s: 'c' } },
    { m: 11, d: 10, iso: '2026-12-10', av: { id: 'c', name: 'Yoga', s: 'p', series: 'w1' } },
    { m: 11, d: 12, iso: '2026-12-12', av: { id: 'd', name: 'Push', s: 'p', program: { runId: 'r1' } } },
  ];
  const withWeek = (st: object, weekStart = new Date(2026, 11, 6)) => {
    const ctx = ctxFor({ rows: [{ hasRow: true }], weekStart }) as any;
    ctx.logic.model.entries = week;
    ctx.logic.model.programRuns = [{ id: 'r1', name: 'Splits', end: '2026-12-26' }];
    ctx.isDoneEntry = (av: { s: string }) => av.s === 'c';
    ctx.st = { ...ctx.st, ...st };
    return calendarVals(ctx as Ctx);
  };

  it('is offered on this week when something is still to do, not on a week gone by', () => {
    expect(withWeek({}).pushWeek).toEqual(expect.any(Function));
    expect(withWeek({}, new Date(2026, 10, 29)).pushWeek).toBeNull();
  });

  it('lists what moves with its new day, the program’s new end and the skipped repeat', () => {
    const m = withWeek({ weekPush: { weeks: 1 } }).weekPushSheet!;
    expect(m.moves.map((x) => [x.name, x.from, x.to])).toEqual([
      ['Legs', 'Tue, Dec 8', 'Tue, Dec 15'],
      ['Push', 'Sat, Dec 12', 'Sat, Dec 19'],
    ]);
    expect(m.summary).toBe('2 workouts move a week later.');
    expect(m.programs).toEqual(['“Splits” moves its later weeks too, so it ends Sat, Jan 2 instead of Dec 26.']);
    expect(m.skips).toBe('Yoga on Thu, Dec 10 repeats every week, so this week’s is skipped.');
    expect(m.saveLabel).toBe('Push back a week');
  });

  it('says how far on its button, 1 to 4 weeks', () => {
    expect(withWeek({ weekPush: { weeks: 2 } }).weekPushSheet!.saveLabel).toBe('Push back 2 weeks');
    expect(withWeek({ weekPush: { weeks: 9 } }).weekPushSheet!.weeks).toBe('4');
  });
});

describe('another year (rule 22)', () => {
  it('names the year in the heading and on the month arrows when it isn’t this one', () => {
    const v = calendarVals(ctxFor({ mi: 12, shownYOff: 1 }));
    expect(v.monthName).toBe('January 2027');
    expect(v.prevMonthShort).toBe('Dec 2026');
    expect(v.nextMonthShort).toBe('Feb');
  });

  it('leaves this year unnamed', () => {
    const v = calendarVals(ctxFor());
    expect(v.monthName).toBe('December');
    expect(v.nextMonthShort).toBe('Jan 2027');
  });
});

describe('a brand-new account (Day view rule 11)', () => {
  it('gets the welcome instead of a rest day', () => {
    const ctx = ctxFor({ workouts: 0 });
    (ctx.st as { seg: string }).seg = 'Day';
    const v = calendarVals(ctx);
    expect(v.firstRun).toBe(true);
    expect(v.isRest).toBe(false);
  });
});
