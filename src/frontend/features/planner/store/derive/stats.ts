import { typeIcon } from '@/frontend/shared/icons';
import { MON3, RANK_XP } from '@/frontend/shared/constants';
import { idOf, isTimed, numericOnly, questSeed, shortDay } from '@/frontend/shared/helpers';
import type { CalendarCtx } from '../types';
import type { Entry, LoggedSet } from '@/frontend/data/plannerData';
import { bossStage } from '@/frontend/features/boss/derive';
import { achievementStage } from '@/frontend/features/achievements/derive';
import { coveredDays, usesByDay } from '@/frontend/features/moonwalk/effects';
import { heaviest, planSet } from '@/frontend/features/session/setLog';
import { parseSets } from '@/frontend/data/planner/convert';
import { currentStreak, longestStreak } from '@/frontend/features/streak/count';

// Streaks, weekly buckets, XP and rank, records and quest counts, derived from every entry.
/** One session in a week of the Progress chart. */
type WeekSession = { date: Date; av: Entry; done: boolean };

export function statsStage(ctx: CalendarCtx) {
  const { logic, Y, TODAY_M, TODAY_D, listForDate, TK, relM, entriesAt, isDoneEntry, ENTRIES, st, EXV, distOf, shieldedDays } = ctx;
  const todayDate = new Date(Y, TODAY_M, TODAY_D);
  const todayWkStart = new Date(Y, TODAY_M, TODAY_D - todayDate.getDay());
  const weekAll: Entry[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(todayWkStart.getFullYear(), todayWkStart.getMonth(), todayWkStart.getDate() + i);
    weekAll.push(...listForDate(d));
  }
  let nextUp: { name: string; m: number; d: number; id: string; meta2: string; icon: string; iconColor?: string } | null = null;
  // The next session not yet done, today's included.
  const upcoming = logic.model.entries.find((x) => x.m * 100 + x.d >= TK && !isDoneEntry(x.av));
  if (upcoming) {
    const nd = new Date(Y, upcoming.m, upcoming.d);
    nextUp = {
      name: upcoming.av.name,
      m: upcoming.m,
      d: upcoming.d,
      id: upcoming.av.id,
      icon: upcoming.av.icon || typeIcon(upcoming.av.ride),
      iconColor: upcoming.av.iconColor || undefined,
      meta2: upcoming.m * 100 + upcoming.d === TK ? 'Today · ' + upcoming.av.time :
        shortDay(nd) + ' · ' + upcoming.av.time,
    };
  }
  // Every session up to and including today, whatever its month or year. The all-time stats (totals, streaks,
  // quests, bests) count these; sessions still ahead don't count toward anything yet.
  const allDays = logic.model.entries.map((x) => ({ m: x.m, d: x.d, av: x.av, done: isDoneEntry(x.av) }));
  const pastDays = allDays.filter((x) => x.m * 100 + x.d <= TK);
  // This month's, for the month tiles and the Chronicle's list of sessions still to write about.
  const monthDays = allDays.filter((x) => x.m === TODAY_M);
  // Sessions still to write about: the last 60 days up to today, newest first, so the start of a month can still
  // reach the end of the one before.
  const since = new Date(Y, TODAY_M, TODAY_D - 60);
  const sinceK = relM(since) * 100 + since.getDate();
  const unloggedDays = pastDays
    .filter((x) => !ENTRIES[idOf(x.av)] && x.m * 100 + x.d >= sinceK)
    .sort((a, b) => b.m * 100 + b.d - (a.m * 100 + a.d));
  const totalSessions = pastDays.length;
  const completedSessions = pastDays.filter((x) => x.done).length;
  // Keyed "month|day". Not "-": last December is month -1.
  const plannedByDay = {},
    dayComplete = {};
  pastDays.forEach((x) => {
    const k = x.m + '|' + x.d;
    plannedByDay[k] = (plannedByDay[k] || 0) + 1;
    dayComplete[k] = (dayComplete[k] === undefined ? true : dayComplete[k]) && x.done;
  });
  const todayKey = TODAY_M + '|' + TODAY_D;
  const todayLogged = !!plannedByDay[todayKey] && !!dayComplete[todayKey];
  // Streaks run back as far as the first session.
  const first = pastDays.length ? new Date(Y, pastDays[0].m, pastDays[0].d) : todayDate;
  // Only days with something planned count toward a streak, so walk those, oldest first, rather than every day since.
  const firstK = relM(first) * 100 + first.getDate();
  const streakDays = Object.keys(plannedByDay)
    .map((k) => {
      const [m, d] = k.split('|').map(Number);
      return { k, at: m * 100 + d };
    })
    .filter((x) => x.at >= firstK)
    .sort((a, b) => a.at - b.at);
  // Days a charm covers (a Streak Ward, Second Wind, Moon Shift or Bookmark Ribbon), and each week's streak shield:
  // missed, they neither add to the streak nor break it.
  const dayNumOf = (k: string) => {
    const [m, d] = k.split('|').map(Number);
    return Math.round(Date.UTC(Y, m, d) / 864e5);
  };
  const finishedOn = new Set(Object.keys(plannedByDay).filter((k) => dayComplete[k]).map(dayNumOf));
  const covered = coveredDays(usesByDay(logic.model), (n) => finishedOn.has(n));
  const isCovered = (k: string) => !dayComplete[k] && (covered.has(dayNumOf(k)) || shieldedDays.has(dayNumOf(k)));
  // This week's shield: the day it covered, or null while it's still ready.
  const todayN = Math.round(Date.UTC(Y, TODAY_M, TODAY_D) / 864e5);
  const weekStartN = todayN - todayDate.getDay();
  const shieldUsedOn = [...shieldedDays].find((n) => n >= weekStartN && n < todayN) ?? null;
  const counted = streakDays.map(({ k, at }) => ({ complete: !!dayComplete[k], covered: isCovered(k), today: at === TK }));
  const streak = currentStreak(counted);
  const longest = longestStreak(counted);
  // "This week" is one thing everywhere: the Sunday-to-Saturday week today is in. The chart shows the last few of
  // those real weeks, this one last.
  const WEEKS = 8;
  const weekBuckets: { start: Date; end: Date; sessions: WeekSession[]; planned: number; done: number }[] = [];
  for (let w = WEEKS - 1; w >= 0; w--) {
    const start = new Date(Y, TODAY_M, TODAY_D - todayDate.getDay() - w * 7);
    const sessions: WeekSession[] = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      listForDate(date).forEach((av) => sessions.push({ date, av, done: isDoneEntry(av) }));
    }
    weekBuckets.push({
      start,
      end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6),
      sessions,
      planned: sessions.length,
      done: sessions.filter((x) => x.done).length,
    });
  }
  const thisWeekIx = WEEKS - 1;
  const barSel = st.barSel == null || st.barSel >= WEEKS ? thisWeekIx : st.barSel;
  // Sessions done per week over the chart's weeks (fewer, for an account younger than that).
  const firstWkStart = new Date(first.getFullYear(), first.getMonth(), first.getDate() - first.getDay());
  const weeksKnown = Math.min(WEEKS, Math.round((todayWkStart.getTime() - firstWkStart.getTime()) / 604800000) + 1);
  const weeklyAvg = (weekBuckets.reduce((n, b) => n + b.done, 0) / weeksKnown).toFixed(1);
  // Says which weeks it's over: the chart's six, or, for a newer account, since its first week.
  // All time: sessions done a week since the week of the first one.
  const allTimeWeeks = Math.max(1, Math.round((todayWkStart.getTime() - firstWkStart.getTime()) / 604800000) + 1);
  const allTimeAvg = (completedSessions / allTimeWeeks).toFixed(1);
  const weeklyAvgSpan =
    weeksKnown < WEEKS ? 'Since ' + MON3[firstWkStart.getMonth()] + ' ' + firstWkStart.getDate() : 'Last ' + WEEKS + ' weeks';
  const moodCounts = {};
  Object.keys(ENTRIES).forEach((k) => {
    const m = ENTRIES[k].mood;
    // An entry with only an effort has no mood to count.
    if (m) moodCounts[m] = (moodCounts[m] || 0) + 1;
  });
  const moodTotal: number = (Object.values(moodCounts) as number[]).reduce((n, c) => n + c, 0) || 1;
  // A quest belongs to a day, and is cleared when every session that day is done. So these count days, not sessions.
  const questCounts = {};
  const questDays = Object.keys(plannedByDay);
  const questsCleared = questDays.filter((k) => dayComplete[k]);
  questsCleared.forEach((k) => {
    const [m, d] = k.split('|').map(Number);
    const t = questSeed(d, m).title;
    questCounts[t] = (questCounts[t] || 0) + 1;
  });
  // Personal bests come from what was actually done: the heaviest set logged in a session up to today, else, for an
  // exercise ticked off without its sets logged (ticked by hand, or from before sets were logged), the weight that
  // session had (its own version of the workout), not whatever a plan says now.
  // `skip` leaves one session out: what the bests were before it, to tell whether it set a new one.
  const bestsExcept = (skip?: string): Record<string, number> => {
    const bestByEx = {};
    pastDays.forEach((x) => {
      if (x.av.ride || idOf(x.av) === skip) return;
      const ticked = (st.done || {})[idOf(x.av)] || [];
      const logged = (st.setLog || {})[idOf(x.av)] || {};
      (EXV[x.av.exKey] || []).forEach((e) => {
        const most = heaviest(logged[e.name]);
        if (!ticked.includes(e.name) && most == null) return;
        const w = most != null ? most : parseFloat(numericOnly(String(e.weight)));
        if (!isNaN(w) && w > (bestByEx[e.name] || 0)) bestByEx[e.name] = w;
      });
    });
    return bestByEx;
  };
  const bestByEx = bestsExcept();
  // Finished sessions as their workout's name and the exercises done in them, for What you stuck with
  // (progress/stuckWith.ts); and each timed exercise's hold in them, as planned, for the longest holds.
  const doneSessions: { day: number; names: string[] }[] = [];
  const holds: { name: string; seconds: number }[] = [];
  pastDays.forEach((x) => {
    if (!x.done) return;
    const ticked = (st.done || {})[idOf(x.av)] || [];
    const logged = (st.setLog || {})[idOf(x.av)] || {};
    const names: string[] = [x.av.name];
    (EXV[x.av.exKey] || []).forEach((e) => {
      if (!ticked.includes(e.name) && !(logged[e.name] || []).length) return;
      names.push(e.name);
      const hold = isTimed(e.sets) ? parseSets(String(e.sets))?.hold : null;
      if (hold) holds.push({ name: e.name, seconds: hold });
    });
    doneSessions.push({ day: Math.round(Date.UTC(Y, x.m, x.d) / 864e5), names });
  });
  // Each lift's heaviest weight in each session up to today, on its day, for the week in review's new bests
  // (progress/weekReview.ts). Counted the same way as the bests above.
  const liftDays: { day: number; name: string; weight: number }[] = [];
  pastDays.forEach((x) => {
    if (x.av.ride) return;
    const ticked = (st.done || {})[idOf(x.av)] || [];
    const logged = (st.setLog || {})[idOf(x.av)] || {};
    const day = Math.round(Date.UTC(Y, x.m, x.d) / 864e5);
    (EXV[x.av.exKey] || []).forEach((e) => {
      if (isTimed(e.sets)) return;
      const most = heaviest(logged[e.name]);
      if (!ticked.includes(e.name) && most == null) return;
      const w = most != null ? most : parseFloat(numericOnly(String(e.weight)));
      if (!isNaN(w) && w > 0) liftDays.push({ day, name: e.name, weight: w });
    });
  });
  // Every set done on each exercise in the sessions up to today, leaving one out (the one on screen), for telling a new
  // best as it's lifted (session/bests.ts). A set ticked off without being logged counts as the plan had it. Timed
  // holds aren't logged, so they're left out.
  const priorCache: Record<string, Record<string, LoggedSet[]>> = {};
  const setsExcept = (skip: string): Record<string, LoggedSet[]> => {
    if (priorCache[skip]) return priorCache[skip];
    const out: Record<string, LoggedSet[]> = {};
    pastDays.forEach((x) => {
      if (x.av.ride || idOf(x.av) === skip) return;
      const ticked = (st.done || {})[idOf(x.av)] || [];
      const logged = (st.setLog || {})[idOf(x.av)] || {};
      (EXV[x.av.exKey] || []).forEach((e) => {
        if (isTimed(e.sets)) return;
        const sets = logged[e.name] && logged[e.name].length ? logged[e.name] : ticked.includes(e.name) ? [planSet(e)] : [];
        if (sets.length) out[e.name] = (out[e.name] || []).concat(sets);
      });
    });
    priorCache[skip] = out;
    return out;
  };
  // The longest ride done, by what was ridden when that was recorded, and the longest run or walk the same way.
  const longestOf = (run: boolean) =>
    pastDays.reduce((max, x) => (x.av.ride && !!x.av.ride.run === run && x.done ? Math.max(max, parseFloat(distOf(x.av)) || 0) : max), 0);
  const longestRide = longestOf(false);
  const longestRun = longestOf(true);
  // XP counts everything ever done, so it never slips as old months pass; a boss still standing holds the rank at its
  // own until it's beaten.
  const { xpTotal, derivedRank, bossFight, bossWins, bossBlocks, bossTodayPlan, xpLog } = bossStage(ctx);
  // Achievements are worked out the same way, from every session up to today.
  const achievements = achievementStage(ctx, { bossWins, xpLog });
  const XP_STEPS = RANK_XP;
  const rankFloor = derivedRank === 0 ? 0 : XP_STEPS[derivedRank - 1];
  const rankCeil = XP_STEPS[derivedRank];
  const todayActs = entriesAt(TODAY_M, TODAY_D);
  const rankPct = Math.min(100, Math.round(((xpTotal - rankFloor) / Math.max(1, rankCeil - rankFloor)) * 100));
  return {
    monthDays,
    todayDate,
    todayActs,
    nextUp,
    unloggedDays,
    todayWkStart,
    derivedRank,
    xpTotal,
    bossFight,
    bossWins,
    bossBlocks,
    bossTodayPlan,
    achievements,
    rankCeil,
    XP_STEPS,
    rankPct,
    streak,
    shieldUsedOn,
    todayLogged,
    plannedByDay,
    todayKey,
    dayComplete,
    weekBuckets,
    barSel,
    thisWeekIx,
    completedSessions,
    totalSessions,
    questCounts,
    questDayCount: questDays.length,
    questsClearedCount: questsCleared.length,
    longest,
    weeklyAvg,
    weeklyAvgSpan,
    allTimeAvg,
    moodCounts,
    moodTotal,
    bestByEx,
    bestsExcept,
    setsExcept,
    liftDays,
    xpLog,
    doneSessions,
    holds,
    longestRide,
    longestRun,
    weekAll,
  };
}
