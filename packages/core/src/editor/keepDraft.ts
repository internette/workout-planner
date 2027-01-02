// Edit's draft for a workout on the calendar, kept on the phone as it's made, so it comes back if the app is closed
// before Save (workout editor spec, rule 40). The rules both apps share; each keeps its own draft's shape (the web's
// editor state in features/editor/draftKeep.ts, the phone's Edit fields here) and does its own storing.

import type { Exercise } from '../types';
import type { WorkoutKind } from './save';

/** How long a kept draft is offered back: after that, opening the app starts fresh. */
export const KEEP_DRAFT_MS = 12 * 60 * 60 * 1000;

/** The notice in Edit when a kept draft is back. */
export const DRAFT_BACK = 'Your changes are still here.';

/** A kept draft still worth offering back: it names its session and when it was kept, no longer ago than 12 hours
 * (and not in the future, for a clock that was changed). */
export const draftFresh = (k: unknown, now: number): k is { entryId: string; at: number } =>
  !!k &&
  typeof k === 'object' &&
  typeof (k as any).entryId === 'string' &&
  typeof (k as any).at === 'number' &&
  now - (k as any).at <= KEEP_DRAFT_MS &&
  now >= (k as any).at;

/** The phone's Edit draft: what's been changed, each null while it's as saved. */
export type PhoneDraft = {
  entryId: string;
  at: number;
  list: Exercise[];
  name: string | null;
  notes: string | null;
  date: string | null;
  kind: WorkoutKind | null;
  warmup: boolean | null;
  copyOn: boolean;
  copyPicked: string[];
  /** Exercises ticked off in Edit (rule 41), or null when the ticks weren't touched. */
  ticked?: string[] | null;
  /** The workout's icon and its color as picked in Edit, or null while as saved. */
  icon?: string | null;
  iconColor?: string | null;
  /** A ride's plan and what was ridden as changed in Edit, each null while as saved. */
  ride?: RideDraft | null;
};

export type RideDraft = {
  dist: string | null;
  elev: string | null;
  hrs: string | null;
  mins: string | null;
  zone: string | null;
  run: boolean | null;
  aDist: string | null;
  aElev: string | null;
  aHrs: string | null;
  aMins: string | null;
};

const RIDE_TEXT = ['dist', 'elev', 'hrs', 'mins', 'zone', 'aDist', 'aElev', 'aHrs', 'aMins'] as const;
/** A kept ride draft read back, or null when it doesn't look like one. */
const rideDraftOf = (r: any): RideDraft | null =>
  r && typeof r === 'object' && RIDE_TEXT.every((k) => strOrNull(r[k])) && (r.run === null || typeof r.run === 'boolean') ? (r as RideDraft) : null;

const strOrNull = (v: unknown) => v === null || typeof v === 'string';
const looksLikeExercise = (e: any) => !!e && typeof e === 'object' && typeof e.name === 'string' && typeof e.sets === 'string';

/** The phone's kept draft read back: null when it's too old, doesn't look like one, or its session isn't on the plan
 * any more (`onPlan`). */
export function phoneDraftBack(kept: unknown, now: number, onPlan: (entryId: string) => boolean): PhoneDraft | null {
  if (!draftFresh(kept, now)) return null;
  const k = kept as any;
  if (!Array.isArray(k.list) || !k.list.every(looksLikeExercise)) return null;
  if (![k.name, k.notes, k.date, k.kind].every(strOrNull) || !(k.warmup === null || typeof k.warmup === 'boolean')) return null;
  if (!onPlan(k.entryId)) return null;
  return {
    entryId: k.entryId,
    at: k.at,
    list: k.list,
    name: k.name,
    notes: k.notes,
    date: k.date,
    kind: k.kind,
    warmup: k.warmup,
    copyOn: k.copyOn === true,
    copyPicked: Array.isArray(k.copyPicked) ? k.copyPicked.filter((d: unknown) => typeof d === 'string') : [],
    ticked: Array.isArray(k.ticked) ? k.ticked.filter((n: unknown) => typeof n === 'string') : null,
    icon: typeof k.icon === 'string' ? k.icon : null,
    iconColor: typeof k.iconColor === 'string' ? k.iconColor : null,
    ride: rideDraftOf(k.ride),
  };
}
