import { planSet } from '@/frontend/features/session/setLog';
import { setsIn } from '@/frontend/features/session/sets';
import { MON3 } from '@/frontend/shared/constants';
import { isTimed } from '@/frontend/shared/helpers';
import type { Entry, LoggedSet, SetLog } from '@/frontend/data/planner/types';
import type { Picture } from './picture';

// The small changes the assistant can make straight away, worked out from the app's own picture of the person's
// training (picture.ts) the way the app's own buttons work them out. Nothing here saves: each returns what to save, or
// a problem in plain words for the assistant. docs/specs/assistant-plans.md, rules 25–31.

export const MOODS = ['Happy', 'Neutral', 'Sad', 'Mad'] as const;
export const EFFORTS = ['Easy', 'Steady', 'Solid', 'Hard', 'All out'] as const;

const key = (n: string) => n.trim().toLowerCase();
const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
/** "Tue, Dec 29", as the app's notices name a day. */
export const dayName = (iso: string) => {
  const d = fromIso(iso);
  return `${DOW[d.getUTCDay()]}, ${MON3[d.getUTCMonth()]} ${d.getUTCDate()}`;
};
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** A workout's planned length in minutes, from "~45 min" or "1 h 15 min". */
export const plannedMinutes = (time: string) => {
  const h = time.match(/(\d+)\s*h/);
  const m = time.match(/(\d+)\s*min/);
  return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
};

/** The workout called `name` on `iso`: the first one not done, else the first. Or the problem. */
export function sessionOn(pic: Picture, iso: string, name: string): { av: Entry; iso: string } | string {
  const day = pic.model.entries.filter((x) => x.iso === iso);
  if (!day.length) return `Nothing is planned on ${dayName(iso)}.`;
  const hits = day.filter((x) => key(x.av.name) === key(name));
  if (!hits.length) return `There's no "${name}" on ${dayName(iso)}. On that day: ${day.map((x) => x.av.name).join(', ')}.`;
  const open = hits.find((x) => !pic.ctx.isDoneEntry(x.av)) || hits[0];
  return { av: open.av, iso };
}

type SetArg = { weight_lb?: number | null; reps?: number | null };
export type LogArgs = {
  date: string;
  workout: string;
  exercises?: { name: string; sets: SetArg[] }[];
  skipped?: string[];
  minutes?: number;
  miles?: number;
  climb_ft?: number;
};
export type LogPlan = {
  entryId: string;
  names: string[];
  completed: boolean;
  log: SetLog;
  finish: { ride: boolean; minutes: number; dist?: string; elev?: string };
  text: string;
};

/** Logging a workout (rule 26): as I did it does, with the sets the person gave and the exercises they skipped. */
export function planLog(pic: Picture, a: LogArgs): LogPlan | string {
  if (a.date > pic.todayIso) return `${dayName(a.date)} is still ahead, so it can't be logged yet: it would count for that day. It can be moved to today first.`;
  const at = sessionOn(pic, a.date, a.workout);
  if (typeof at === 'string') return at;
  const av = at.av;
  if (pic.ctx.isDoneEntry(av)) return `${av.name} on ${dayName(a.date)} is already done.`;
  const when = `${av.name} on ${dayName(a.date)}`;

  if (av.ride) {
    const planned = Number(av.ride.hrs || 0) * 60 + Number(av.ride.mins || 0) || plannedMinutes(av.time);
    const minutes = a.minutes ?? planned;
    const dist = a.miles != null ? String(a.miles) : av.ride.dist || '';
    const elev = a.climb_ft != null ? String(a.climb_ft) : av.ride.elev || '';
    return {
      entryId: av.id,
      names: [],
      completed: true,
      log: {},
      finish: { ride: true, minutes, dist, elev },
      text: `Logged ${when}: ${minutes} min${dist ? `, ${dist} mi` : ''}.`,
    };
  }

  const list = pic.model.EXV[av.exKey] || [];
  const byKey = new Map(list.map((e) => [key(e.name), e]));
  const unknown = [...(a.exercises ?? []).map((e) => e.name), ...(a.skipped ?? [])].filter((n) => !byKey.has(key(n)));
  if (unknown.length) return `${when} has no ${unknown.map((n) => `"${n}"`).join(' or ')}. Its exercises: ${list.map((e) => e.name).join(', ')}.`;
  const skipped = new Set((a.skipped ?? []).map(key));
  const given = new Map((a.exercises ?? []).map((e) => [key(e.name), e.sets]));

  // What was already ticked stays, with its sets; the rest are done now.
  const ticked = pic.model.done[av.id] || [];
  const before = pic.model.setLog[av.id] || {};
  const names: string[] = [];
  const log: SetLog = {};
  let sets = 0;
  for (const e of list) {
    const k = key(e.name);
    const wasTicked = ticked.includes(e.name);
    if (skipped.has(k) && !wasTicked) continue;
    names.push(e.name);
    if (isTimed(e.sets)) continue;
    const mine = given.get(k);
    const plan = planSet(e);
    const out: LoggedSet[] = mine && mine.length
      ? mine.map((s) => ({ w: plan.w == null && s.weight_lb == null ? null : (s.weight_lb ?? plan.w), r: s.reps ?? plan.r }))
      : wasTicked && before[e.name]?.length
        ? before[e.name]
        : Array.from({ length: setsIn(e) }, () => ({ ...plan }));
    log[e.name] = out;
    sets += out.length;
  }
  if (!names.length) return `Every exercise of ${when} was skipped, so there's nothing to log.`;
  const minutes = a.minutes ?? plannedMinutes(av.time);
  const left = list.length - names.length;
  return {
    entryId: av.id,
    names,
    completed: names.length === list.length,
    log,
    finish: { ride: false, minutes },
    text: `Logged ${when}: ${plural(sets, 'set')}${given.size ? '' : ' as planned'}${left ? `, ${plural(left, 'exercise')} left unticked` : ''}, ${minutes} min.`,
  };
}

export type EntryArgs = { date: string; workout: string; mood?: string; effort?: string; notes?: string; add_to_notes?: boolean };
export type EntryPlan = { entryId: string; mood: string | null; rpe: number | null; note: string; text: string };

/** Writing a Chronicle entry (rule 27). */
export function planEntry(pic: Picture, a: EntryArgs): EntryPlan | string {
  if (a.date > pic.todayIso) return `${dayName(a.date)} is still ahead. Chronicle entries are for today or days gone by.`;
  const at = sessionOn(pic, a.date, a.workout);
  if (typeof at === 'string') return at;
  const mood = a.mood ? MOODS.find((m) => key(m) === key(a.mood!)) : undefined;
  if (a.mood && !mood) return `Mood is one of ${MOODS.join(', ')}.`;
  const effort = a.effort ? EFFORTS.findIndex((e) => key(e) === key(a.effort!)) : -1;
  if (a.effort && effort < 0) return `Effort is one of ${EFFORTS.join(', ')}.`;
  const had = pic.model.DIARY[at.av.id];
  const nextMood = mood ?? had?.mood ?? null;
  const nextRpe = effort >= 0 ? effort + 1 : had?.rpe || null;
  if (!nextMood && !nextRpe) return 'An entry needs a mood or an effort at least.';
  const note = a.notes == null ? had?.note ?? '' : a.add_to_notes && had?.note ? `${had.note}\n\n${a.notes}` : a.notes;
  return {
    entryId: at.av.id,
    mood: nextMood,
    rpe: nextRpe,
    note,
    text: `${had ? 'Changed' : 'Wrote'} the Chronicle entry for ${at.av.name} on ${dayName(a.date)}.`,
  };
}

export type MoveArgs = { date: string; workout: string; to: string; move_anyway?: boolean };
export type MovePlan = { entryId: string; from: string; to: string; text: string };

/** Moving a workout that hasn't started (rule 28). */
export function planMove(pic: Picture, a: MoveArgs): MovePlan | string {
  if (a.to < pic.todayIso) return `${dayName(a.to)} has gone by. A workout can move to today or a day ahead.`;
  const at = sessionOn(pic, a.date, a.workout);
  if (typeof at === 'string') return at;
  const av = at.av;
  if (pic.ctx.isDoneEntry(av) || (pic.model.done[av.id] || []).length) return `${av.name} on ${dayName(a.date)} has already been started, so it stays on its day.`;
  if (a.to === a.date) return `${av.name} is already on ${dayName(a.to)}.`;
  const there = pic.model.entries.some((x) => x.iso === a.to && key(x.av.name) === key(av.name));
  if (there && !a.move_anyway) return `"${av.name}" is already on ${dayName(a.to)}. Moving this one too puts it there twice. Ask the person, and send move_anyway to move it all the same.`;
  return { entryId: av.id, from: a.date, to: a.to, text: `Moved ${av.name} from ${dayName(a.date)} to ${dayName(a.to)}.` };
}
