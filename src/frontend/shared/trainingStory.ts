// "From my training" (docs/specs/coach.md, rules 36 to 40): what every workout done says, counted in the app from what's
// already loaded, so it's free and works offline. The lines are shown on "What your training shows" and sent to the
// coach with the answers. Pure: pass in the sessions; `sessionsFrom` builds them from the loaded planner data.
import { EQUIPMENT, TARGET_AREAS } from '@moonshot/core/equipmentList';
import { MINUTES, cleanAnswers, type CrossTraining, type ProgramAnswers, type ProgramDraft } from '@moonshot/core/programDraft';
import type { Model, SetLog } from '@/frontend/data/planner/types';
import { plural } from './helpers';

export type SessionKind = 'lift' | 'climb' | 'stretch' | 'yoga' | 'run' | 'ride' | 'warmup';

/** One scheduled workout, as the story needs it. */
export interface Session {
  iso: string;
  done: boolean;
  name: string;
  kind: SessionKind;
  minutes: number | null;
  areas: string[];
  /** The exercises it held, each-side ones once ("Lunge", not "Lunge · Left"). */
  exercises: string[];
  /** What the exercises need, from the equipment list. */
  equipment: string[];
  /** Exercises ticked or logged. */
  did: string[];
  /** Heaviest logged set per exercise, in pounds, where one was logged with a weight. */
  top: Record<string, number>;
  /** Best reps in a set at that heaviest weight, where logged. */
  topReps?: Record<string, number>;
  /** Chronicle effort, 1 to 5. */
  effort: number | null;
}

export interface TrainingStory {
  /** Workouts done (warm-ups and same-day stretches count with their workout). */
  done: number;
  since: string | null;
  perWeekLately: number;
  usualDays: number[];
  minutes: number | null;
  missedMost: number | null;
  kinds: { kind: SessionKind; count: number }[];
  wentUp: { name: string; from: number; to: number }[];
  stuck: { name: string; at: number; weeks: number }[];
  skipped: { name: string; times: number }[];
  leastWorked: string[];
  effort: 'steady' | 'harder' | 'easier' | null;
  /** Equipment their exercises needed. */
  equipment: string[];
  /** The latest heaviest logged set of each weighted exercise, in pounds. */
  latest: Record<string, number>;
  /** Exercises done in three or more workouts. */
  often: string[];
  /** The usual days of climbing, running and cycling, as for `usualDays`. */
  crossDays: Partial<Record<'climb' | 'run' | 'ride', number[]>>;
  /** Over the last eight weeks: warm-ups done, stretches on a day with another workout, and stretch days of their own. */
  warmups: number;
  stretchAfter: number;
  stretchOwn: number;
}

/** Workouts done before "From my training" is offered. */
export const STORY_MIN = 3;

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT = DAY.map((d) => d.slice(0, 3));
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const KIND_LABEL: Record<SessionKind, string> = {
  lift: 'Lifting',
  stretch: 'Splits and stretching',
  yoga: 'Yoga',
  climb: 'Climbing',
  run: 'Runs and walks',
  ride: 'Rides',
  warmup: 'Warm-ups',
};

const dayNo = (iso: string) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000);
const weekday = (iso: string) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).getUTCDay();
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** "Lunge · Left" is Lunge. */
export const baseName = (n: string) => n.replace(/ · (Left|Right)$/, '');

/** What every done workout says, up to `today` (an ISO date). */
export function trainingStory(sessions: Session[], today: string): TrainingStory {
  const t = dayNo(today);
  const past = sessions.filter((s) => s.iso <= today).sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0));
  const done = past.filter((s) => s.done);
  // A warm-up, or a stretch on a day with another workout, counts with that workout.
  const mainOn = new Set(done.filter((s) => s.kind !== 'warmup' && s.kind !== 'stretch').map((s) => s.iso));
  const counted = done.filter((s) => s.kind !== 'warmup' && !(s.kind === 'stretch' && mainOn.has(s.iso)));
  const lately = (days: number) => counted.filter((s) => t - dayNo(s.iso) < days);

  // When: weekdays trained in at least two of every five weeks of the last eight (or since they started).
  const recent = lately(56);
  const firstRecent = recent.length ? dayNo(recent[0].iso) : t;
  const weeksSpan = Math.max(1, Math.min(8, Math.ceil((t - firstRecent + 1) / 7)));
  const daysOf = (list: Session[]) => {
    const weeksOn = Array.from({ length: 7 }, () => new Set<number>());
    list.forEach((s) => weeksOn[weekday(s.iso)].add(Math.floor((t - dayNo(s.iso)) / 7)));
    return weeksOn.flatMap((w, d) => (w.size >= Math.max(2, (weeksSpan * 2) / 5) ? [d] : []));
  };
  const usualDays = daysOf(recent);
  const crossDays: TrainingStory['crossDays'] = {};
  (['climb', 'run', 'ride'] as const).forEach((k) => {
    const ds = daysOf(recent.filter((s) => s.kind === k));
    if (ds.length) crossDays[k] = ds;
  });

  const mins = counted.filter((s) => s.kind !== 'stretch' && s.minutes).map((s) => s.minutes as number);
  const missed = past.filter((s) => !s.done && s.iso < today && s.kind !== 'warmup' && s.kind !== 'stretch');
  const missCount = Array(7).fill(0) as number[];
  missed.forEach((s) => missCount[weekday(s.iso)]++);
  const most = Math.max(...missCount);
  const missedMost = most >= 2 ? missCount.indexOf(most) : null;

  const kindCount = new Map<SessionKind, number>();
  counted.forEach((s) => kindCount.set(s.kind, (kindCount.get(s.kind) || 0) + 1));
  const kinds = Array.from(kindCount, ([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count);

  // Lifts: the heaviest logged set of each session, in order.
  const tops = new Map<string, { iso: string; w: number; r: number | null }[]>();
  done.forEach((s) =>
    Object.entries(s.top).forEach(([n, w]) => {
      if (!(w > 0)) return;
      const list = tops.get(n) || [];
      list.push({ iso: s.iso, w, r: s.topReps?.[n] ?? null });
      tops.set(n, list);
    }),
  );
  const wentUp: TrainingStory['wentUp'] = [];
  const stuck: TrainingStory['stuck'] = [];
  tops.forEach((list, name) => {
    if (list.length < 2) return;
    const from = list[0].w;
    const to = list[list.length - 1].w;
    if (to > from) wentUp.push({ name, from, to });
    let k = list.length - 1;
    while (k > 0 && list[k - 1].w === to) k--;
    const span = dayNo(list[list.length - 1].iso) - dayNo(list[k].iso);
    // Reps still climbing at that weight is building up after a step up, not stuck (coach spec rule 52).
    const firstR = list[k].r;
    const lastR = list[list.length - 1].r;
    const climbing = firstR != null && lastR != null && lastR > firstR;
    if (list.length - k >= 3 && span >= 14 && !climbing) stuck.push({ name, at: to, weeks: Math.floor(span / 7) + 1 });
  });
  wentUp.sort((a, b) => b.to - b.from - (a.to - a.from) || a.name.localeCompare(b.name));
  stuck.sort((a, b) => b.weeks - a.weeks || a.name.localeCompare(b.name));

  const skips = new Map<string, number>();
  // Only in workouts where something was ticked: one marked done without ticks says nothing about its exercises.
  done.forEach((s) => {
    if (!s.did.length) return;
    const did = new Set(s.did.map(baseName));
    new Set(s.exercises.map(baseName)).forEach((n) => !did.has(n) && skips.set(n, (skips.get(n) || 0) + 1));
  });
  const skipped = Array.from(skips, ([name, times]) => ({ name, times }))
    .filter((x) => x.times >= 3)
    .sort((a, b) => b.times - a.times || a.name.localeCompare(b.name))
    .slice(0, 2);

  // Least worked: areas over the last four weeks' lifting.
  const lifts = lately(28).filter((s) => s.kind === 'lift');
  let leastWorked: string[] = [];
  if (lifts.length >= 4) {
    const per = TARGET_AREAS.map((a) => ({ a, n: lifts.filter((s) => s.areas.includes(a)).length }));
    const mean = avg(per.map((x) => x.n));
    leastWorked = per
      .filter((x) => x.n < mean / 2)
      .sort((x, y) => x.n - y.n || TARGET_AREAS.indexOf(x.a) - TARGET_AREAS.indexOf(y.a))
      .slice(0, 2)
      .map((x) => x.a);
  }

  // Effort: the last three weeks against the five before.
  const rated = done.filter((s) => s.effort != null && t - dayNo(s.iso) < 56);
  let effort: TrainingStory['effort'] = null;
  if (rated.length >= 3) {
    const late = rated.filter((s) => t - dayNo(s.iso) < 21).map((s) => s.effort as number);
    const early = rated.filter((s) => t - dayNo(s.iso) >= 21).map((s) => s.effort as number);
    const diff = late.length && early.length ? avg(late) - avg(early) : 0;
    effort = diff >= 0.75 ? 'harder' : diff <= -0.75 ? 'easier' : 'steady';
  }

  const latest: Record<string, number> = {};
  tops.forEach((list, name) => (latest[name] = list[list.length - 1].w));
  const doneCount = new Map<string, number>();
  done.forEach((s) => new Set(s.did.map(baseName)).forEach((n) => doneCount.set(n, (doneCount.get(n) || 0) + 1)));
  const last8 = done.filter((s) => t - dayNo(s.iso) < 56);
  const minutes = median(mins);
  return {
    done: counted.length,
    since: counted.length ? counted[0].iso : null,
    perWeekLately: Math.round(lately(28).length / 4),
    usualDays,
    minutes: minutes == null ? null : Math.round(minutes / 5) * 5,
    missedMost,
    kinds,
    wentUp: wentUp.slice(0, 3),
    stuck: stuck.slice(0, 2),
    skipped,
    leastWorked,
    effort,
    equipment: Array.from(new Set(done.flatMap((s) => s.equipment))).sort(),
    latest,
    often: Array.from(doneCount).filter(([, n]) => n >= 3).map(([name]) => name).sort(),
    crossDays,
    warmups: last8.filter((s) => s.kind === 'warmup').length,
    stretchAfter: last8.filter((s) => s.kind === 'stretch' && mainOn.has(s.iso)).length,
    stretchOwn: last8.filter((s) => s.kind === 'stretch' && !mainOn.has(s.iso)).length,
  };
}

const monthDay = (iso: string) => MONTH[+iso.slice(5, 7) - 1].slice(0, 3) + ' ' + +iso.slice(8, 10);

/** The lines on "What your training shows", in order; a line with nothing to say is left out. */
export function storyLines(s: TrainingStory): { label: string; text: string }[] {
  const lines: { label: string; text: string }[] = [];
  if (s.done) lines.push({ label: 'Done', text: plural(s.done, 'workout') + (s.since ? ' since ' + monthDay(s.since) : '') + (s.perWeekLately ? ' · about ' + s.perWeekLately + ' a week lately' : '') });
  const when = [
    s.usualDays.length ? 'Mostly ' + s.usualDays.map((d) => SHORT[d]).join(', ') : '',
    s.minutes ? 'about ' + s.minutes + ' min' : '',
    s.missedMost != null ? DAY[s.missedMost] + 's missed most' : '',
  ].filter(Boolean);
  if (when.length) lines.push({ label: 'When', text: when.join(' · ').replace(/^about/, 'About') });
  const kinds = s.kinds.filter((k) => k.kind !== 'warmup');
  if (kinds.length) lines.push({ label: 'What you do', text: kinds.map((k) => KIND_LABEL[k.kind] + ' ' + k.count).join(' · ') });
  if (s.wentUp.length) lines.push({ label: 'Went up', text: s.wentUp.map((x) => `${x.name} ${x.from} → ${x.to} lb`).join(' · ') });
  if (s.stuck.length) lines.push({ label: 'Stuck', text: s.stuck.map((x) => `${x.name} at ${x.at} lb for ${x.weeks} weeks`).join(' · ') });
  if (s.skipped.length) lines.push({ label: 'Often skipped', text: s.skipped.map((x) => `${x.name} (${x.times} times)`).join(' · ') });
  if (s.leastWorked.length) lines.push({ label: 'Least worked lately', text: s.leastWorked.join(', ') });
  if (s.effort) lines.push({ label: 'How hard it felt', text: s.effort === 'steady' ? 'Steady' : s.effort === 'harder' ? 'A bit harder lately' : 'A bit easier lately' });
  return lines;
}

/** The lines as the coach gets them, with the equipment they've used. */
export function storyText(s: TrainingStory): string {
  return [
    ...storyLines(s).map((l) => `${l.label}: ${l.text}.`),
    s.equipment.length ? `Equipment their exercises used: ${s.equipment.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const minutesOf = (time: string | undefined) => {
  const h = /(\d+)\s*h/.exec(time || '');
  const m = /(\d+)\s*min/.exec(time || '');
  const n = (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0);
  return n || null;
};

/** Every scheduled workout in the loaded data, as the story reads it. */
export function sessionsFrom(model: Pick<Model, 'entries' | 'EXV' | 'done' | 'rideDone' | 'setLog' | 'DIARY'>): Session[] {
  return model.entries.map(({ iso, av }) => {
    const list = model.EXV[av.exKey] || [];
    const log: SetLog = model.setLog[av.id] || {};
    const top: Record<string, number> = {};
    const topReps: Record<string, number> = {};
    Object.entries(log).forEach(([n, sets]) => {
      const w = Math.max(0, ...sets.map((x) => x.w ?? 0));
      const b = baseName(n);
      if (!(w > 0)) return;
      const r = Math.max(0, ...sets.filter((x) => x.w === w).map((x) => x.r ?? 0));
      if (w > (top[b] || 0)) {
        top[b] = w;
        if (r > 0) topReps[b] = r;
        else delete topReps[b];
      } else if (w === top[b] && r > (topReps[b] || 0)) topReps[b] = r;
    });
    const kind: SessionKind = av.warmup
      ? 'warmup'
      : av.yoga
        ? 'yoga'
        : av.stretch
          ? 'stretch'
          : av.ride
            ? av.ride.run
              ? 'run'
              : 'ride'
            : /climb|boulder/i.test(av.name)
              ? 'climb'
              : 'lift';
    const diary = model.DIARY[av.id];
    return {
      iso,
      done: av.s === 'c',
      name: av.name,
      kind,
      minutes: minutesOf(av.time),
      areas: av.areas || [],
      exercises: Array.from(new Set(list.map((e) => baseName(e.name)))),
      equipment: Array.from(new Set(list.flatMap((e) => e.equipment || []))),
      did: Array.from(new Set([...(model.done[av.id] || []), ...Object.keys(log)].map(baseName))),
      top,
      topReps,
      effort: diary?.rpe ? diary.rpe : null,
    };
  });
}

const CROSS_OF = { climb: 'climbing', run: 'running', ride: 'cycling' } as const;

/**
 * Ready to recommend one? (rule 38): the answers filled in from the training. Training days are the usual days that
 * aren't climbing, running or cycling days; those become cross training on their own days. The rest comes from `base`
 * (their last answers, or the defaults). `kit` is what Customize your experience says they have.
 */
export function answersFromStory(st: TrainingStory, base: ProgramAnswers, kit: string[] = []): ProgramAnswers {
  const crossDays = new Set(Object.values(st.crossDays).flat());
  const days = st.usualDays.filter((d) => !crossDays.has(d));
  const minutes = st.minutes == null ? base.minutes : MINUTES.reduce((a, b) => (Math.abs(b - st.minutes!) < Math.abs(a - st.minutes!) ? b : a));
  const cross: CrossTraining[] = (Object.entries(st.crossDays) as [keyof typeof CROSS_OF, number[]][]).map(([k, ds]) => {
    const had = base.cross.find((c) => c.what === CROSS_OF[k]);
    return { what: CROSS_OF[k], days: ds, hard: had?.hard ?? false, onCalendar: had?.onCalendar ?? false };
  });
  const stretching = st.stretchOwn >= 3 ? 'own_days' : st.stretchAfter >= 3 ? 'after' : base.stretching;
  return cleanAnswers({
    ...base,
    days: days.length ? days : base.days,
    minutes,
    equipment: EQUIPMENT.filter((x) => st.equipment.includes(x) || kit.includes(x)),
    cross: [...cross, ...base.cross.filter((c) => !cross.some((x) => x.what === c.what))],
    warmup: st.warmups >= 3 ? true : base.warmup,
    stretching,
    fromTraining: storyText(st),
  });
}

/**
 * The look-over's "From your training" (rule 40): up to three exercises that start heavier than their latest logged
 * weight, the ones new to them, the often-skipped ones left out, and how many they do often that were kept.
 */
export function fromYourTraining(draft: ProgramDraft, st: TrainingStory) {
  const all = draft.workouts.flatMap((w) => w.exercises);
  const names = new Set(all.map((e) => e.name));
  const heavier: { name: string; to: number }[] = [];
  all.forEach((e) => {
    const was = st.latest[e.name];
    if (e.weight_lb != null && was != null && e.weight_lb > was && !heavier.some((h) => h.name === e.name)) heavier.push({ name: e.name, to: e.weight_lb });
  });
  return {
    heavier: heavier.slice(0, 3),
    newOnes: Array.from(new Set(all.filter((e) => e.new).map((e) => e.name))),
    leftOut: st.skipped.map((x) => x.name).filter((n) => !names.has(n)),
    kept: st.often.filter((n) => names.has(n)).length,
  };
}
