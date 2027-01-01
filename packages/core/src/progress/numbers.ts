// The numbers page's plan-only cards, worked out from the plan alone (docs/specs/progress.md, How it works and rules
// 36–38): Personal bests, All time with Sessions per week and this month, What you stuck with, and How it feels. The
// web builds the same words from its derive stages; this is for screens that don't have those, such as the phone. The
// coach's numbers (Lifts, Muscles, Effort, Past check-ins) aren't here. No screen code here.

import { MON3, MONTHS } from '../constants';
import { idOf, isTimed, isoOf, numericOnly, plural } from '../helpers';
import { MOODS, type MoodName } from '../chronicle/afterFinish';
import { parseSets } from '../plan/convert';
import { heaviest } from '../session/setLog';
import { exerciseIdByName } from '../spellbook/exerciseId';
import { isDone, streakDays } from '../streak/now';
import { longestStreak } from '../streak/count';
import { replayFrom } from '../profile/summary';
import type { Entry, Model } from '../types';
import { longestHolds } from './holds';
import { stuckWith } from './stuckWith';

export interface NumbersRecord {
  name: string;
  /** "60 lb", "45 sec", "12.4 mi" */
  value: string;
  /** A lift or hold opens its exercise page; a ride or run has none. */
  exerciseId: string | null;
}

export interface NumbersBar {
  /** Under the bar: "Dec\n6", or "Now" for this week. */
  week: string;
  count: number;
  /** Out of 96 for the busiest week, at least 4. */
  height: number;
  on: boolean;
  aria: string;
}

export interface NumbersSession {
  id: string;
  iso: string;
  /** "SUN 6" */
  day: string;
  name: string;
  /** "Warm-up · Stretching", or '' for a plain workout. */
  kind: string;
  status: 'Done' | 'Partly done' | 'Missed' | 'In progress' | 'Planned';
  tone: 'accent' | 'quiet' | 'neutral';
  /** A ride or run, which has no workout page. */
  ride: boolean;
}

export interface NumbersPage {
  records: NumbersRecord[];
  allTime: { label: string; value: string; unit: string }[];
  /** "Last 8 weeks" */
  chartRange: string;
  /** Names a week picked on the chart: "Last week · Dec 27 – Jan 2 · 3 of 4 sessions done". Empty for this week. */
  caption: string;
  bars: NumbersBar[];
  /** The picked week's sessions, once a bar has been picked. */
  picked: { sessions: NumbersSession[]; empty: boolean } | null;
  /** "January", and "18 of 20 done" or "nothing planned yet". */
  month: { label: string; meta: string };
  stuckWith: { name: string; line: string }[];
  /** Empty with no Chronicle moods yet. */
  moods: { name: MoodName; pct: number }[];
}

const WEEKS = 8;
const DOW3 = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const dateOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const dayNum = (dt: Date) => Math.round(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 864e5);
const rangeOf = (start: Date, end: Date) =>
  start.getMonth() === end.getMonth()
    ? MON3[start.getMonth()] + ' ' + start.getDate() + '–' + end.getDate()
    : MON3[start.getMonth()] + ' ' + start.getDate() + ' – ' + MON3[end.getMonth()] + ' ' + end.getDate();
const kindOf = (av: Entry) => [av.warmup ? 'Warm-up' : '', av.stretch ? 'Stretching' : av.yoga ? 'Yoga' : ''].filter(Boolean).join(' · ');

/** Each lift's heaviest weight up to today: the heaviest set logged in a session, else, ticked without its sets
 * logged, the weight that session had. Lifts with no weight aren't in it. */
export function liftBests(model: Model, todayIso: string): Record<string, number> {
  const out: Record<string, number> = {};
  model.entries.forEach((x) => {
    if (x.iso > todayIso || x.av.ride) return;
    const ticked = model.done[idOf(x.av)] || [];
    const logged = (model.setLog || {})[idOf(x.av)] || {};
    (model.EXV[x.av.exKey] || []).forEach((e) => {
      const most = heaviest(logged[e.name]);
      if (!ticked.includes(e.name) && most == null) return;
      const w = most != null ? most : parseFloat(numericOnly(String(e.weight)));
      if (!isNaN(w) && w > (out[e.name] || 0)) out[e.name] = w;
    });
  });
  return out;
}

/** `pick`: the bar picked on the chart (0 the oldest week, 7 this one), or null for none yet. */
export function numbersPage(model: Model, todayIso: string, pick: number | null = null): NumbersPage {
  const today = dateOf(todayIso);
  const done = (av: Entry) => isDone(model, av);
  const started = (av: Entry) => !av.ride && (model.done[idOf(av)] || []).length > 0;
  const past = model.entries.filter((x) => x.iso <= todayIso);
  const { distOf } = replayFrom(model, todayIso);

  // Personal bests (rule 38): the heaviest set logged in a session up to today, else, ticked without its sets
  // logged, the weight it had; the two longest holds from finished sessions, as planned; the longest ride and run.
  const bestByEx = liftBests(model, todayIso);
  const holds: { name: string; seconds: number }[] = [];
  const doneSessions: { day: number; names: string[] }[] = [];
  past.forEach((x) => {
    const ticked = model.done[idOf(x.av)] || [];
    const logged = (model.setLog || {})[idOf(x.av)] || {};
    const list = model.EXV[x.av.exKey] || [];
    if (!done(x.av)) return;
    const names = [x.av.name];
    list.forEach((e) => {
      if (!ticked.includes(e.name) && !(logged[e.name] || []).length) return;
      names.push(e.name);
      const hold = isTimed(e.sets) ? parseSets(String(e.sets))?.hold : null;
      if (hold) holds.push({ name: e.name, seconds: hold });
    });
    doneSessions.push({ day: dayNum(dateOf(x.iso)), names });
  });
  const longestOf = (run: boolean) => past.reduce((max, x) => (x.av.ride && !!x.av.ride.run === run && done(x.av) ? Math.max(max, parseFloat(distOf(x.av)) || 0) : max), 0);
  const ride = longestOf(false);
  const run = longestOf(true);
  const idOfName = (name: string) => exerciseIdByName(model, model.EX, name);
  const records: NumbersRecord[] = [
    ...Object.keys(bestByEx)
      .sort((a, b) => bestByEx[b] - bestByEx[a])
      .slice(0, 4)
      .map((n) => ({ name: n, value: bestByEx[n] + ' lb', exerciseId: idOfName(n) })),
    ...longestHolds(holds).map((h) => ({ name: h.name, value: h.seconds + ' sec', exerciseId: idOfName(h.name) })),
    ...(ride ? [{ name: 'Longest ride', value: ride + ' mi', exerciseId: null }] : []),
    ...(run ? [{ name: 'Longest run/walk', value: run + ' mi', exerciseId: null }] : []),
  ];

  // All time (rule 37): sessions done, the longest streak, and the average a week since the first session's week.
  const completed = past.filter((x) => done(x.av)).length;
  const longest = longestStreak(streakDays(model, todayIso));
  const first = past.length ? dateOf(past[0].iso) : today;
  const firstWk = new Date(first.getFullYear(), first.getMonth(), first.getDate() - first.getDay());
  const todayWk = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  const weeksSince = Math.max(1, Math.round((todayWk.getTime() - firstWk.getTime()) / 604800000) + 1);

  // Sessions per week (rule 36): the last eight Sunday-to-Saturday weeks, this one last.
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const back = WEEKS - 1 - i;
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() - back * 7);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    const sessions: { iso: string; av: Entry }[] = [];
    for (let d = 0; d < 7; d++) {
      const iso = isoOf(new Date(start.getFullYear(), start.getMonth(), start.getDate() + d));
      model.entries.filter((x) => x.iso === iso).forEach((x) => sessions.push({ iso, av: x.av }));
    }
    return { start, end, sessions, planned: sessions.length, done: sessions.filter((x) => done(x.av)).length };
  });
  const now = WEEKS - 1;
  const sel = pick == null || pick < 0 || pick >= WEEKS ? now : pick;
  const nameOf = (ix: number) => (ix === now ? 'This week' : ix === now - 1 ? 'Last week' : 'Week of ' + rangeOf(weeks[ix].start, weeks[ix].end));
  const most = Math.max(1, ...weeks.map((w) => w.done));
  const bars = weeks.map((w, ix) => ({
    week: ix === now ? 'Now' : MON3[w.start.getMonth()] + '\n' + w.start.getDate(),
    count: w.done,
    height: Math.max(4, Math.round((w.done / most) * 96)),
    on: ix === sel,
    aria: (ix >= now - 1 ? nameOf(ix) + ', ' + rangeOf(w.start, w.end) : nameOf(ix)) + ': ' + plural(w.done, 'session') + ' done',
  }));
  const selWk = weeks[sel];
  const caption =
    sel === now
      ? ''
      : (sel >= now - 1 ? nameOf(sel) + ' · ' + rangeOf(selWk.start, selWk.end) : nameOf(sel)) +
        ' · ' +
        (selWk.planned ? selWk.done + ' of ' + plural(selWk.planned, 'session') + ' done' : 'nothing planned');
  const statusOf = (x: { iso: string; av: Entry }): NumbersSession['status'] =>
    done(x.av) ? 'Done' : x.iso < todayIso ? (started(x.av) ? 'Partly done' : 'Missed') : x.iso === todayIso && started(x.av) ? 'In progress' : 'Planned';
  const picked =
    pick == null
      ? null
      : {
          sessions: selWk.sessions.map((x) => {
            const status = statusOf(x);
            return {
              id: x.av.id,
              iso: x.iso,
              day: DOW3[dateOf(x.iso).getDay()] + ' ' + dateOf(x.iso).getDate(),
              name: x.av.name,
              kind: kindOf(x.av),
              status,
              tone: (status === 'Done' ? 'accent' : status === 'Planned' ? 'quiet' : 'neutral') as NumbersSession['tone'],
              ride: !!x.av.ride,
            };
          }),
          empty: !selWk.sessions.length,
        };

  // This month on the calendar: how many done of those planned.
  const monthDays = model.entries.filter((x) => x.m === today.getMonth() && x.iso.slice(0, 4) === todayIso.slice(0, 4));
  const monthMeta = monthDays.length ? monthDays.filter((x) => done(x.av)).length + ' of ' + monthDays.length + ' done' : 'nothing planned yet';

  // How it feels: the moods from Chronicle entries, all time.
  const moodCounts: Partial<Record<MoodName, number>> = {};
  Object.values(model.DIARY || {}).forEach((e) => {
    if (e.mood) moodCounts[e.mood as MoodName] = (moodCounts[e.mood as MoodName] || 0) + 1;
  });
  const moodTotal = Object.values(moodCounts).reduce((n, c) => n + (c || 0), 0);

  return {
    records,
    allTime: [
      { label: 'Sessions', value: String(completed), unit: 'done' },
      { label: 'Longest streak', value: String(longest), unit: longest === 1 ? 'day' : 'days' },
      { label: 'Average', value: completed ? (completed / weeksSince).toFixed(1) : '—', unit: 'a week' },
    ],
    chartRange: 'Last ' + WEEKS + ' weeks',
    caption,
    bars,
    picked,
    month: { label: MONTHS[today.getMonth()], meta: monthMeta },
    stuckWith: stuckWith(doneSessions, dayNum(today)).map((x) => {
      const d = new Date(x.since * 864e5);
      return { name: x.name, line: 'Since ' + MON3[d.getUTCMonth()] + ' ' + d.getUTCDate() + ' · ' + x.weeks + ' of ' + x.of + ' weeks' };
    }),
    moods: moodTotal ? MOODS.map((name) => ({ name, pct: Math.round(((moodCounts[name] || 0) / moodTotal) * 100) })) : [],
  };
}
