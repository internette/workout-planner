// Progress's "Your week" and the Look back card's lines, worked out from the plan alone (docs/specs/progress.md,
// rules 1–5, 13–17 and How it works). The web builds the same words from its derive stages; this is for screens that
// don't have those, such as the phone's Progress. No screen code here.

import { DOWFULL, MON3, MONTHS } from '../constants';
import { dayAbbr, idOf, isTimed, isoOf, numericOnly } from '../helpers';
import { bossStage } from '../boss/derive';
import { bossName } from '../boss/bosses';
import { achievementStage } from '../achievements/derive';
import { ACHIEVEMENTS } from '../achievements/catalog';
import { heaviest } from '../session/setLog';
import { isDone, streakNow } from '../streak/now';
import { shieldsFromPlan } from '../streak/shields';
import { replayFrom, rankStanding } from '../profile/summary';
import type { DayStatus } from '../calendar/header';
import type { Model } from '../types';
import { readyIn, type Check } from '../readiness/readiness';
import { shieldText, weekRow, type WeekRow } from './weekRow';
import { streakTitle, weekCards, weekLine } from './progressParts';
import { newBestsIn, weekReview, xpIn, type LiftDay, type WeekReview } from './weekReview';

export interface StreakTick {
  /** "Mon" */
  day: string;
  num: number;
  dot: DayStatus;
  today: boolean;
  /** What a screen reader hears: "Monday 4: done". */
  aria: string;
}

export interface YourWeek {
  /** Beside the page's title: "Fri, Jan 1". */
  dateLine: string;
  streak: {
    title: string;
    /** The line under it, with the shield's words at the end while there's a streak to keep. */
    note: string;
    ticks: StreakTick[];
    /** For a screen reader: "Last 7 training days". */
    ticksLabel: string;
    /** Nothing planned up to today yet: "Finish a day and it lights up here." */
    empty: boolean;
  };
  /** Where the streak sits: at the top of the week in review, of This week, or in a card of its own. */
  streakIn: 'review' | 'week' | 'alone';
  /** The week in review, on Saturday and Sunday for a week that had something planned. */
  review: WeekReview | null;
  /** This week, when it shows (rule 17). */
  thisWeek: {
    eyebrow: string;
    parts: { n: number; label: string }[];
    /** The bar: done, partly done and not done, as shares of the week's sessions; what's left is still to go. */
    segments: { kind: 'done' | 'partly' | 'missed'; pct: number }[];
  } | null;
  /** The Look back card's Chronicle line: "31 entries". */
  chronicle: string;
}

const dateOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const dayNum = (dt: Date) => Math.round(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 864e5);
const rangeOf = (start: Date, end: Date) =>
  start.getMonth() === end.getMonth()
    ? MON3[start.getMonth()] + ' ' + start.getDate() + '–' + end.getDate()
    : MON3[start.getMonth()] + ' ' + start.getDate() + ' – ' + MON3[end.getMonth()] + ' ' + end.getDate();

/** Each lift's heaviest weight in each session up to today, on its day: the heaviest set logged, else (ticked without
 * its sets logged) the weight it had. Rides and timed holds aren't counted (rule 15). */
export function liftDaysFrom(model: Model, todayIso: string): LiftDay[] {
  const out: LiftDay[] = [];
  model.entries.forEach((x) => {
    if (x.iso > todayIso || x.av.ride) return;
    const ticked = model.done[idOf(x.av)] || [];
    const logged = (model.setLog || {})[idOf(x.av)] || {};
    const day = dayNum(dateOf(x.iso));
    (model.EXV[x.av.exKey] || []).forEach((e) => {
      if (isTimed(e.sets)) return;
      const most = heaviest(logged[e.name]);
      if (!ticked.includes(e.name) && most == null) return;
      const w = most != null ? most : parseFloat(numericOnly(String(e.weight)));
      if (!isNaN(w) && w > 0) out.push({ day, name: e.name, weight: w });
    });
  });
  return out;
}

/** `checks`: the readiness checks, once read, for the week in review's Ready tile. */
export function yourWeek(model: Model, todayIso: string, checks: Check[] = []): YourWeek {
  const today = dateOf(todayIso);
  const todayN = dayNum(today);
  const weekday = today.getDay();
  const done = (av: Model['entries'][number]['av']) => isDone(model, av);
  const started = (av: Model['entries'][number]['av']) => !av.ride && (model.done[idOf(av)] || []).length > 0;
  const onDay = (iso: string) => model.entries.filter((x) => x.iso === iso);

  // The streak and its line (rules 1, 2 and 5).
  const streak = streakNow(model, todayIso);
  const todayList = onDay(todayIso);
  const todayDone = todayList.length > 0 && todayList.every((x) => done(x.av));
  const shielded = shieldsFromPlan(model, today.getFullYear(), todayN, done);
  const weekStartN = todayN - weekday;
  const usedOn = [...shielded].find((n) => n >= weekStartN && n < todayN) ?? null;
  const shield = streak > 0 ? shieldText(usedOn == null ? null : new Date(usedOn * 864e5).getUTCDay()) : '';
  const line = todayDone
    ? 'Today is done.'
    : streak > 0
      ? todayList.length
        ? 'Today’s quest is waiting. Finish it to reach ' + (streak + 1) + '.'
        : 'Rest day — the streak holds.'
      : 'Finish everything planned for a day to start one.';

  // A dot for each of the last seven training days (rule 3), up to 90 days back.
  const ticks: StreakTick[] = [];
  for (let back = 0; back <= 90 && ticks.length < 7; back++) {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const list = onDay(isoOf(dt));
    if (!list.length) continue;
    const complete = list.every((x) => done(x.av));
    const someDone = list.some((x) => done(x.av) || started(x.av));
    const dot: DayStatus = complete ? 'done' : back === 0 ? 'planned' : someDone ? 'partly' : shielded.has(dayNum(dt)) ? 'shielded' : 'missed';
    const word = dot === 'done' ? 'done' : dot === 'partly' ? 'partly done' : dot === 'missed' ? 'missed' : dot === 'shielded' ? 'missed, shielded' : 'today, still to do';
    ticks.unshift({ day: dayAbbr(dt.getDay()), num: dt.getDate(), dot, today: back === 0, aria: DOWFULL[dt.getDay()] + ' ' + dt.getDate() + ': ' + word });
  }

  // The weeks: this one, and the one before for Sunday's review.
  const weekOf = (startBack: number) => {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - weekday - startBack * 7);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    const sessions: { iso: string; av: Model['entries'][number]['av'] }[] = [];
    for (let i = 0; i < 7; i++) {
      const iso = isoOf(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
      onDay(iso).forEach((x) => sessions.push({ iso, av: x.av }));
    }
    return { start, end, sessions, planned: sessions.length, done: sessions.filter((x) => done(x.av)).length };
  };
  const thisWk = weekOf(0);

  // The week in review (rules 13–16): this week on Saturday, last week on Sunday.
  const reviewWk = weekday === 6 ? thisWk : weekday === 0 ? weekOf(1) : null;
  let review: WeekReview | null = null;
  if (reviewWk && reviewWk.planned > 0) {
    const ctx = replayFrom(model, todayIso);
    const { xpTotal, derivedRank, bossFight, bossWins, xpLog } = bossStage(ctx);
    const ach = achievementStage(ctx, { bossWins, xpLog });
    const start = dayNum(reviewWk.start);
    const end = dayNum(reviewWk.end);
    const within = (day: number | null) => day != null && day >= start && day <= end;
    review = weekReview({
      label: weekday === 6 ? 'Your week' : 'Last week',
      range: rangeOf(reviewWk.start, reviewWk.end),
      done: reviewWk.done,
      planned: reviewWk.planned,
      bests: newBestsIn(liftDaysFrom(model, todayIso), start, end),
      xp: xpIn(xpLog, start, end),
      rankLine: rankStanding(xpTotal, derivedRank, bossFight).rankProgress,
      achievements: ach.unlocks.filter((u) => within(u.day)).map((u) => ACHIEVEMENTS[u.ix]?.name).filter(Boolean),
      bosses: bossWins.filter((w) => within(w.day)).map((w) => bossName(w.k)),
      ready: readyIn(checks, isoOf(reviewWk.start), isoOf(reviewWk.end)),
      endsToday: weekday === 6,
    });
  }

  // This week: done, partly done and not done for days gone by, and to go (today on).
  const status = (x: { iso: string; av: Model['entries'][number]['av'] }) =>
    done(x.av) ? 'done' : x.iso < todayIso ? (started(x.av) ? 'partly' : 'missed') : 'toGo';
  const counts = { done: 0, partly: 0, missed: 0, toGo: 0 };
  thisWk.sessions.forEach((x) => counts[status(x)]++);
  const pct = (n: number) => (thisWk.planned ? (n / thisWk.planned) * 100 : 0);
  const cards = weekCards({ review: !!review, showThisWeek: !review || weekday !== 6, plannedThisWeek: thisWk.planned > 0 });

  const entries = Object.keys(model.DIARY || {}).length;
  return {
    dateLine: DOWFULL[weekday].slice(0, 3) + ', ' + MONTHS[today.getMonth()].slice(0, 3) + ' ' + today.getDate(),
    streak: {
      title: streakTitle(streak, 'day'),
      note: line + (shield ? ' ' + shield + '.' : ''),
      ticks,
      ticksLabel: ticks.length === 1 ? 'Last training day' : 'Last ' + (ticks.length || 7) + ' training days',
      empty: !model.entries.some((x) => x.iso <= todayIso),
    },
    streakIn: cards.streakIn,
    review,
    thisWeek: cards.thisWeek
      ? {
          eyebrow: 'This week · ' + rangeOf(thisWk.start, thisWk.end),
          parts: weekLine(counts.done, counts.partly, counts.missed, counts.toGo),
          segments: (
            [
              { kind: 'done', pct: pct(counts.done) },
              { kind: 'partly', pct: pct(counts.partly) },
              { kind: 'missed', pct: pct(counts.missed) },
            ] as const
          )
            .filter((x) => x.pct > 0)
            .map((x) => ({ ...x })),
        }
      : null,
    chronicle: entries + ' ' + (entries === 1 ? 'entry' : 'entries'),
  };
}

/** The row at the foot of today's Calendar card: the streak, or "Your week in review" on Saturday and Sunday
 * (progress spec, On the Calendar). Worked out from the plan alone, as the web's Progress numbers are. */
export function calendarRowOf(model: Model, todayIso: string): WeekRow | null {
  const today = dateOf(todayIso);
  const todayN = dayNum(today);
  const weekday = today.getDay();
  const done = (av: Model['entries'][number]['av']) => isDone(model, av);
  const streak = streakNow(model, todayIso);
  const usedOn = [...shieldsFromPlan(model, today.getFullYear(), todayN, done)].find((n) => n >= todayN - weekday && n < todayN) ?? null;
  const count = (back: number) => {
    const start = todayN - weekday - back * 7;
    const list = model.entries.filter((x) => {
      const n = dayNum(dateOf(x.iso));
      return n >= start && n < start + 7;
    });
    return { done: list.filter((x) => done(x.av)).length, planned: list.length };
  };
  return weekRow({
    weekday,
    streak,
    shieldUsedOn: streak > 0 && usedOn != null ? new Date(usedOn * 864e5).getUTCDay() : null,
    thisWeek: count(0),
    lastWeek: count(1),
  });
}
