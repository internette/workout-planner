// Readiness with the coach (docs/specs/coach.md, rules 41 to 44): Suggest signs and Build my prep, sent to
// POST /api/coach/readiness, with what went wrong in plain words.
import type { Sign } from '@moonshot/core/skills';
import type { PrepItem } from '@moonshot/core/readiness/prep';
import { COACH_FAILED, COACH_OFFLINE, coachTrouble } from '@moonshot/core/readiness/add';

export { requestNote } from '@moonshot/core/readiness/add';

export type CoachAnswer = { signs?: Sign[]; prep?: PrepItem[]; left: number | null; problem: string };

export async function askCoach(body: {
  ask: 'signs' | 'prep';
  name: string;
  date: string;
  today: string;
  left?: string[];
  days?: number[];
}): Promise<CoachAnswer> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { left: null, problem: COACH_OFFLINE };
  try {
    const res = await fetch('/api/coach/readiness', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    const left = typeof data?.left === 'number' ? data.left : null;
    if (data?.state === 'ok') return { signs: data.signs, prep: data.prep, left, problem: '' };
    return { left, problem: coachTrouble(data?.state) };
  } catch {
    return { left: null, problem: COACH_FAILED };
  }
}
