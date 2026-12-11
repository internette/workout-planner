import type { Entry, Exercise } from '@/frontend/data/plannerData';
import type { CalendarCtx } from '@/frontend/features/planner/store/types';
import { RANK_XP } from '@/frontend/shared/constants';
import { bossStage } from './derive';
import { BOSS_COUNT, BOSS_XP, bossHp, bossName, bossRank } from './bosses';

// docs/specs/ranks-and-rewards.md, XP and ranks (rule 1) and Boss battles (rules 6–10). Nothing is stored (rule 22):
// it's all replayed from the plan, so these tests hand bossStage a plan and read what it works out.

const exercises = (n: number, sets = '3 × 8'): Exercise[] =>
  Array.from({ length: n }, (_, i) => ({ name: 'Ex ' + i, sets, weight: '40 lb', rest: '60 sec', i: '', areas: [] }));

type Session = { day: number; exercises: number; ticked?: number; finished?: boolean; ride?: boolean };

/** A plan in November and December 2026 (months 10 and 11), today being 11 December. `day` counts from 1 November. */
function ctxFor(sessions: Session[], today = 41) {
  const list: Record<string, Exercise[]> = {};
  const done: Record<string, string[]> = {};
  const finished = new Set<string>();
  const entries = sessions.map((s, i) => {
    const id = 's' + i;
    const date = new Date(2026, 10, s.day);
    list[id] = exercises(s.exercises);
    done[id] = list[id].slice(0, s.ticked ?? s.exercises).map((e) => e.name);
    if (s.finished ?? true) finished.add(id);
    const av = { id, exKey: id, name: 'Workout', ride: s.ride ? { dist: '5', hrs: '', mins: '', elev: '', zone: '' } : undefined } as Entry;
    return { m: date.getMonth(), d: date.getDate(), iso: '', av };
  });
  const todayDate = new Date(2026, 10, today);
  return {
    logic: { model: { entries, charms: [] } },
    st: { done, fields: {} },
    Y: 2026,
    TODAY_M: todayDate.getMonth(),
    TODAY_D: todayDate.getDate(),
    instList: (exKey: string) => list[exKey] || [],
    isDoneEntry: (av: Entry) => finished.has(av.id),
    doneCountAt: (av: Entry) => (done[av.id] || []).length,
  } as unknown as CalendarCtx;
}

describe('XP (rule 1)', () => {
  it('gives 10 XP per exercise ticked off and 50 per finished workout', () => {
    expect(bossStage(ctxFor([{ day: 1, exercises: 4 }])).xpTotal).toBe(4 * 10 + 50);
  });

  it('gives no finishing XP to a workout not finished', () => {
    expect(bossStage(ctxFor([{ day: 1, exercises: 4, ticked: 2, finished: false }])).xpTotal).toBe(20);
  });

  it('gives a ride its finishing XP only', () => {
    expect(bossStage(ctxFor([{ day: 1, exercises: 0, ride: true }])).xpTotal).toBe(50);
  });

  it('reaches a rank at its XP', () => {
    // 300 XP is the first step: five workouts of five exercises (100 XP each) take three of them.
    const s = bossStage(ctxFor([1, 2, 3].map((day) => ({ day, exercises: 5 }))));
    expect(s.xpTotal).toBe(300);
    expect(s.derivedRank).toBe(1);
  });
});

describe('boss battles', () => {
  it('stands a boss at every fifth rank: 40 bosses with names (rule 6)', () => {
    expect(BOSS_COUNT).toBe(40);
    expect(bossRank(0)).toBe(4); // rank 5, counted from 0
    expect(bossRank(39)).toBe(199);
    expect(bossName(0)).toBe('The Hollow Moon');
    for (let k = 0; k < BOSS_COUNT; k++) expect(bossName(k)).not.toBe('The Nameless One');
  });

  it('has 600 HP plus 25 per boss (rule 8)', () => {
    expect(bossHp(0)).toBe(600);
    expect(bossHp(1)).toBe(625);
  });

  // 150 XP a workout (10 exercises): eleven workouts reach the 1,600 XP the first boss stands at.
  const reachBoss = Array.from({ length: 11 }, (_, i) => ({ day: 1 + i, exercises: 10 }));
  it('appears once the XP reaches its rank', () => {
    expect(RANK_XP[3]).toBe(1600);
    const s = bossStage(ctxFor(reachBoss, 12));
    expect(s.bossFight?.k).toBe(0);
    expect(s.bossFight?.hp).toBe(600);
    expect(s.bossFight?.dealt).toBe(0);
    expect(s.bossFight?.daysLeft).toBe(7 - 1);
    expect(s.derivedRank).toBe(4);
  });

  it('blocks ranking up while XP keeps counting (rule 7)', () => {
    // Five small workouts, each hitting for 3 sets × 10 + 50 = 80: 400 in all, short of its 600 HP.
    const more = [12, 13, 14, 15, 16].map((day) => ({ day, exercises: 1 }));
    const s = bossStage(ctxFor([...reachBoss, ...more], 17));
    expect(s.bossFight?.dealt).toBe(5 * 80);
    expect(s.xpTotal).toBe(1650 + 5 * 60);
    expect(s.derivedRank).toBe(4);
    expect(s.bossBlocks).toBe(false);
  });

  it('says the boss blocks once the XP for the next rank is there', () => {
    // Workouts still ahead count toward XP but don't hit the boss: four of them take XP past rank 6's 2,250.
    const ahead = [20, 21, 22, 23].map((day) => ({ day, exercises: 10 }));
    const s = bossStage(ctxFor([...reachBoss, ...ahead], 12));
    expect(s.xpTotal).toBeGreaterThanOrEqual(RANK_XP[4]);
    expect(s.bossFight?.dealt).toBe(0);
    expect(s.derivedRank).toBe(4);
    expect(s.bossBlocks).toBe(true);
  });

  it('is beaten by 10 per set ticked plus a 50 finishing blow, for +250 XP (rules 8 and 10)', () => {
    // It appears on day 11. 600 HP: 2 workouts of 10 exercises × 3 sets (300 each) plus the finishing blows (50 each)
    // = 700, won on day 13, its third day.
    const s = bossStage(ctxFor([...reachBoss, { day: 12, exercises: 10 }, { day: 13, exercises: 10 }], 14));
    expect(s.bossFight).toBeNull();
    expect(s.bossWins).toEqual([{ k: 0, days: 3, escapes: 0, day: expect.any(Number), entryId: 's12', banner: false }]);
    expect(s.xpTotal).toBe(1650 + 2 * 150 + BOSS_XP);
    expect(s.derivedRank).toBe(4);
  });

  it('jumps to the rank the XP has reached once won', () => {
    // With 600 XP more on the way (four workouts still ahead), the win lands on rank 6's 2,250 and past it.
    const ahead = [20, 21, 22, 23].map((day) => ({ day, exercises: 10 }));
    const s = bossStage(ctxFor([...reachBoss, { day: 12, exercises: 10 }, { day: 13, exercises: 10 }, ...ahead], 14));
    expect(s.xpTotal).toBe(1650 + 2 * 150 + BOSS_XP + 600);
    expect(s.derivedRank).toBe(5);
  });

  it('gets away after seven days and comes back at full health (rule 9)', () => {
    // It appears on day 11 and is hit for 80 on day 12; on day 18 it got away, and a new week began.
    const s = bossStage(ctxFor([...reachBoss, { day: 12, exercises: 1 }], 19));
    expect(s.bossFight?.escapes).toBe(1);
    expect(s.bossFight?.dealt).toBe(0);
    expect(s.bossFight?.lastLeft).toBe(600 - 80);
    expect(s.bossFight?.daysLeft).toBe(6);
  });

  it("doesn't fight sessions still ahead, though their XP counts", () => {
    const s = bossStage(ctxFor([...reachBoss, { day: 20, exercises: 10 }, { day: 21, exercises: 10 }], 12));
    expect(s.bossWins).toEqual([]);
    expect(s.bossFight?.dealt).toBe(0);
  });
});
