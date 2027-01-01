// What the phone sends to make a weekly check-in change, or undo one (docs/specs/coach.md, rules 5 and 6): an
// exercise's sets or weight in upcoming sessions, an exercise added to (or taken out of) a workout's upcoming sessions,
// or one session moved to another day. Anything else is turned away before it reaches the database.

import type { ExercisePatch } from '@moonshot/core/coach/checkIn';

const isIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const short = (v: unknown, n: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
const list = (v: unknown, max: number): v is unknown[] => Array.isArray(v) && v.length > 0 && v.length <= max;
const field = (v: unknown) => v === undefined || (typeof v === 'string' && v.length <= 40);

export type CoachChange =
  | { do: 'patch'; exercise: string; plan: { entryId: string; patch: ExercisePatch }[]; todayIso: string }
  | { do: 'add'; exercise: string; sets: string; entryIds: string[]; todayIso: string }
  | { do: 'remove'; exercise: string; entryIds: string[]; todayIso: string }
  | { do: 'move'; entryId: string; to: string };

function patchOf(p: any): ExercisePatch | null {
  if (!p || typeof p !== 'object' || Array.isArray(p) || !field(p.sets) || !field(p.weight)) return null;
  if (p.sets === undefined && p.weight === undefined) return null;
  return { ...(p.sets !== undefined ? { sets: p.sets } : {}), ...(p.weight !== undefined ? { weight: p.weight } : {}) };
}

export function readCoachChange(b: any): CoachChange | null {
  if (!b || typeof b.do !== 'string') return null;
  switch (b.do) {
    case 'patch': {
      if (!short(b.exercise, 120) || !isIso(b.todayIso) || !list(b.plan, 200)) return null;
      const plan = b.plan.map((x: any) => (x && isId(x.entryId) ? { entryId: x.entryId, patch: patchOf(x.patch) } : null));
      if (plan.some((x: any) => !x || !x.patch)) return null;
      return { do: 'patch', exercise: b.exercise, plan, todayIso: b.todayIso };
    }
    case 'add':
    case 'remove': {
      if (!short(b.exercise, 120) || !isIso(b.todayIso) || !list(b.entryIds, 200) || !b.entryIds.every(isId)) return null;
      if (b.do === 'remove') return { do: 'remove', exercise: b.exercise, entryIds: [...b.entryIds], todayIso: b.todayIso };
      return short(b.sets, 40) ? { do: 'add', exercise: b.exercise, sets: b.sets, entryIds: [...b.entryIds], todayIso: b.todayIso } : null;
    }
    case 'move':
      return isId(b.entryId) && isIso(b.to) ? { do: 'move', entryId: b.entryId, to: b.to } : null;
    default:
      return null;
  }
}
