import type { Entry, Exercise } from '@/frontend/data/plannerData';
import type { CalendarCtx } from '@/frontend/features/planner/store/types';
import type { BossWin } from '@/frontend/features/boss/derive';
import { achievementStage } from './derive';
import { ACHIEVEMENTS } from './catalog';

// docs/specs/ranks-and-rewards.md, Achievements (rules 19–20) and Nothing is stored (rule 22): every count is replayed
// from the saved sessions, so these tests hand achievementStage a plan and read the counts and unlocks it works out.
// Family names come from the catalog ("Finish 1 workout", "Finish two or more workouts in a day"...).

type Session = {
  day: number;
  done?: boolean;
  exercises?: Partial<Exercise>[];
  ticked?: number;
  ride?: { dist: string; run?: boolean };
  yoga?: boolean;
  time?: string;
};

const DAY = (m: number, d: number) => Math.round(Date.UTC(2026, m, d) / 864e5);
/** Today: Friday 11 December 2026. Days below count from 1 December. */
const TODAY = DAY(11, 11);
const dec = (d: number) => DAY(11, d);

function stage(
  sessions: Session[],
  opts: { shielded?: number[]; diary?: { day: number; mood?: string; rpe?: number }[]; wins?: Partial<BossWin>[]; runs?: unknown[] } = {},
) {
  const lists: Record<string, Exercise[]> = {};
  const done: Record<string, string[]> = {};
  const finished = new Set<string>();
  const entries = sessions.map((s, i) => {
    const id = 's' + i;
    const list = (s.exercises ?? [{ name: 'Squat' }]).map((e) => ({ sets: '3 × 8', weight: '40 lb', rest: '60 sec', i: '', areas: [], name: 'Squat', ...e })) as Exercise[];
    lists[id] = list;
    done[id] = list.slice(0, s.ticked ?? (s.done === false ? 0 : list.length)).map((e) => e.name);
    if (s.done !== false) finished.add(id);
    const av = {
      id,
      exKey: id,
      name: 'Workout',
      time: s.time ?? '~40 min',
      yoga: s.yoga,
      ride: s.ride ? { dist: s.ride.dist, run: s.ride.run, hrs: '', mins: '30', elev: '0', zone: '' } : undefined,
    } as Entry;
    return { m: 11, d: s.day, iso: '', av };
  });
  const ENTRIES: Record<string, unknown> = {};
  (opts.diary || []).forEach((e, i) => (ENTRIES['d' + i] = { m: 11, d: e.day, mood: e.mood ?? null, rpe: e.rpe ?? 0 }));
  const ctx = {
    logic: { model: { entries, programRuns: opts.runs || [] } },
    st: { done, fields: {} },
    Y: 2026,
    TODAY_M: 11,
    TODAY_D: 11,
    instList: (k: string) => lists[k] || [],
    isDoneEntry: (av: Entry) => finished.has(av.id),
    distOf: (av: Entry) => av.ride?.dist ?? '',
    actualMinutes: () => 0,
    ENTRIES,
    nameOf: (n: string) => n,
    shieldedDays: new Set((opts.shielded || []).map(dec)),
  } as unknown as CalendarCtx;
  const wins = (opts.wins || []).map((w) => ({ day: TODAY, escapes: 0, days: 5, ...w })) as BossWin[];
  return achievementStage(ctx, { bossWins: wins, xpLog: [] });
}

const counts = (...a: Parameters<typeof stage>) => stage(...a).counts;

describe('workouts finished', () => {
  it('counts finished workouts, by kind', () => {
    const c = counts([{ day: 1 }, { day: 2, ride: { dist: '10' } }, { day: 3, ride: { dist: '3', run: true } }, { day: 4, yoga: true }, { day: 5, done: false }]);
    expect(c.done).toBe(4);
    expect([c.lift, c.ride, c.run, c.yoga]).toEqual([1, 1, 1, 1]);
  });

  it('counts a double day when two or more are finished on it', () => {
    expect(counts([{ day: 1 }, { day: 1 }, { day: 2 }]).doubles).toBe(1);
  });

  it('counts a comeback after a week or more off', () => {
    expect(counts([{ day: 1 }, { day: 8 }]).comebacks).toBe(1);
    expect(counts([{ day: 1 }, { day: 7 }]).comebacks).toBeUndefined();
  });

  it('leaves out days still ahead', () => {
    expect(counts([{ day: 1 }, { day: 20 }]).done).toBe(1);
  });
});

describe('sets and exercises', () => {
  it('counts the sets and exercises ticked, even in a workout not finished', () => {
    const c = counts([{ day: 1, exercises: [{ name: 'Squat' }, { name: 'Lunge', sets: '2 × 10' }], ticked: 2, done: false }]);
    expect(c.ticks).toBe(2);
    expect(c.sets).toBe(5);
    expect(c.maxSets).toBe(5);
  });

  it('keeps the heaviest weight ticked', () => {
    expect(counts([{ day: 1, exercises: [{ name: 'Squat', weight: '95 lb' }, { name: 'Curl', weight: '20 lb' }] }]).heaviest).toBe(95);
  });

  it('counts an exercise done on each side once for Variety', () => {
    const c = counts([{ day: 1, exercises: [{ name: 'Pallof Press · Left' }, { name: 'Pallof Press · Right' }, { name: 'Squat' }] }]);
    expect(c.distinct).toBe(2);
  });
});

describe('streaks and quests', () => {
  it('counts cleared days in a row; a missed one starts it again', () => {
    const c = counts([{ day: 1 }, { day: 2 }, { day: 3, done: false }, { day: 4 }]);
    expect(c.quests).toBe(3);
    expect(c.streak).toBe(2);
  });

  it('lets the week’s shielded day keep the streak going without adding to it', () => {
    expect(counts([{ day: 7 }, { day: 8, done: false }, { day: 9 }, { day: 10 }], { shielded: [8] }).streak).toBe(3);
  });

  it('doesn’t break the streak on today while it’s still open', () => {
    expect(counts([{ day: 9 }, { day: 10 }, { day: 11, done: false }]).streak).toBe(2);
  });
});

describe('perfect weeks', () => {
  it('counts a week once it’s over with everything in it done', () => {
    // 29 November – 5 December.
    expect(counts([{ day: 1 }, { day: 3 }]).perfectWeeks).toBe(1);
  });

  it('doesn’t count a week with anything missed', () => {
    expect(counts([{ day: 1 }, { day: 3, done: false }]).perfectWeeks).toBeUndefined();
  });

  it('waits for the week today is in to end', () => {
    expect(counts([{ day: 7 }, { day: 9 }]).perfectWeeks).toBeUndefined();
  });
});

describe('time and distance', () => {
  it('adds up minutes as planned, and miles by kind', () => {
    const c = counts([{ day: 1, time: '~50 min' }, { day: 2, ride: { dist: '12.5' } }, { day: 3, ride: { dist: '3', run: true } }]);
    expect(c.minutes).toBe(50 + 30 + 30);
    expect(c.rideMi).toBe(12.5);
    expect(c.runMi).toBe(3);
  });
});

describe('Chronicle, bosses and programs', () => {
  it('counts entries by mood and effort', () => {
    const c = counts([{ day: 1 }], { diary: [{ day: 1, mood: 'Happy', rpe: 7 }, { day: 2, rpe: 5 }] });
    expect(c.notes).toBe(1);
    expect(c.moodHappy).toBe(1);
    expect([c.rpe7, c.rpe5]).toEqual([1, 1]);
  });

  it('counts bosses beaten, clean (none got away) and swift (within 3 days)', () => {
    const c = counts([], { wins: [{ escapes: 0, days: 2 }, { escapes: 1, days: 6 }] });
    expect([c.bosses, c.clean, c.swift]).toEqual([2, 1, 1]);
  });

  it('counts a program seen through, not one ended early', () => {
    const runs = [
      { end: '2026-12-05', ended: false },
      { end: '2026-12-06', ended: true },
      { end: '2026-12-20', ended: false },
    ];
    expect(counts([], { runs }).programs).toBe(1);
  });
});

describe('unlocks', () => {
  it('gives everyone rank 1 from the start', () => {
    const first = stage([]).unlocks[0];
    expect(first.day).toBeNull();
    expect(ACHIEVEMENTS[first.ix].family.stat).toBe('rank');
  });

  it('dates each tier by the day it was reached', () => {
    const { unlocks } = stage([{ day: 1 }, { day: 2 }]);
    const firstWorkout = unlocks.find((u) => ACHIEVEMENTS[u.ix].how === 'Finish 1 workout')!;
    expect(firstWorkout.day).toBe(dec(1));
    const firstDouble = unlocks.find((u) => ACHIEVEMENTS[u.ix].family.stat === 'doubles');
    expect(firstDouble).toBeUndefined();
  });

  it('counts 2000 in all (rule 19)', () => {
    expect(stage([]).total).toBe(2000);
  });
});
