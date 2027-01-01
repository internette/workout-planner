// What the phone sends to change the plan for Readiness (docs/specs/progress.md, rules 24 and 27; coach spec, rule 43):
// Move up (a step's exercises swapped, or a heavier weight set, with their Undo), Build my prep's Add to my plan (and
// its Undo), and a Trial put on the calendar. Anything else is turned away before it reaches the database.

import type { Dose } from '@moonshot/core/skills';

const isIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const short = (v: unknown, n: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
const count = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max;
const list = (v: unknown, max: number): v is unknown[] => Array.isArray(v) && v.length <= max;

export type ReadinessAsk =
  | { do: 'swap'; from: string[]; to: Dose[]; areas: string[]; fromIso: string; undo: boolean }
  | { do: 'weight'; exercise: string; pounds: number; fromIso: string }
  | { do: 'restore'; exercise: string; before: { entryId: string; weight: string }[]; fromIso: string }
  | { do: 'addPrep'; items: { exercise: string; sets: string; entryIds: string[] }[]; todayIso: string }
  | { do: 'removePrep'; items: { exercise: string; entryIds: string[] }[]; todayIso: string }
  | { do: 'trial'; name: string; exercises: { name: string; sets: string; weight: string }[]; iso: string };

function dose(d: any): Dose | null {
  if (!d || !short(d.exercise, 120) || !count(d.sets, 20)) return null;
  if (d.reps != null && !count(d.reps, 500)) return null;
  if (d.seconds != null && !count(d.seconds, 3600)) return null;
  if (d.weight != null && !count(d.weight, 2000)) return null;
  return { exercise: d.exercise, sets: d.sets, ...(d.reps != null ? { reps: d.reps } : {}), ...(d.seconds != null ? { seconds: d.seconds } : {}), ...(d.weight != null ? { weight: d.weight } : {}) };
}

const ids = (v: unknown): v is string[] => list(v, 200) && v.every(isId);

export function readReadiness(b: any): ReadinessAsk | null {
  if (!b || typeof b.do !== 'string') return null;
  switch (b.do) {
    case 'swap': {
      if (!list(b.from, 10) || !b.from.length || !b.from.every((n: unknown) => short(n, 120))) return null;
      if (!list(b.to, 10) || !b.to.length) return null;
      const to = b.to.map(dose);
      if (to.some((d: Dose | null) => !d)) return null;
      const areas = b.areas ?? [];
      if (!list(areas, 12) || !areas.every((a: unknown) => short(a, 40)) || !isIso(b.fromIso)) return null;
      return { do: 'swap', from: [...b.from], to: to as Dose[], areas: [...areas], fromIso: b.fromIso, undo: b.undo === true };
    }
    case 'weight':
      if (!short(b.exercise, 120) || !count(b.pounds, 2000) || !isIso(b.fromIso)) return null;
      return { do: 'weight', exercise: b.exercise, pounds: b.pounds, fromIso: b.fromIso };
    case 'restore':
      if (!short(b.exercise, 120) || !isIso(b.fromIso) || !list(b.before, 200)) return null;
      if (!b.before.every((x: any) => x && isId(x.entryId) && typeof x.weight === 'string' && x.weight.length <= 40)) return null;
      return { do: 'restore', exercise: b.exercise, before: b.before.map((x: any) => ({ entryId: x.entryId, weight: x.weight })), fromIso: b.fromIso };
    case 'addPrep':
    case 'removePrep': {
      if (!isIso(b.todayIso) || !list(b.items, 12) || !b.items.length) return null;
      if (!b.items.every((x: any) => x && short(x.exercise, 120) && ids(x.entryIds) && (b.do === 'removePrep' || short(x.sets, 40)))) return null;
      return b.do === 'addPrep'
        ? { do: 'addPrep', items: b.items.map((x: any) => ({ exercise: x.exercise, sets: x.sets, entryIds: [...x.entryIds] })), todayIso: b.todayIso }
        : { do: 'removePrep', items: b.items.map((x: any) => ({ exercise: x.exercise, entryIds: [...x.entryIds] })), todayIso: b.todayIso };
    }
    case 'trial':
      if (!short(b.name, 80) || !isIso(b.iso) || !list(b.exercises, 12) || !b.exercises.length) return null;
      if (!b.exercises.every((e: any) => e && short(e.name, 120) && short(e.sets, 40) && typeof e.weight === 'string' && e.weight.length <= 40)) return null;
      return { do: 'trial', name: b.name, exercises: b.exercises.map((e: any) => ({ name: e.name, sets: e.sets, weight: e.weight })), iso: b.iso };
    default:
      return null;
  }
}
