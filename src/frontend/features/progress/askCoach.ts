// Readiness with the coach (docs/specs/coach.md, rules 41 to 44): Suggest signs and Build my prep, sent to
// POST /api/coach/readiness, with what went wrong in plain words.
import type { Sign } from '@moonshot/core/skills';
import type { PrepItem } from '@moonshot/core/readiness/prep';

const TROUBLE: Record<string, string> = {
  unfit: 'The coach couldn’t come up with anything here. Try again, or add your own.',
  limit: 'That’s all your coach requests for today. You can add your own instead.',
  off: 'The coach is off for your account.',
  not_configured: 'The coach isn’t set up yet.',
  not_ready: 'The coach isn’t set up yet.',
  refused: 'The coach couldn’t help with this one.',
  busy: 'The coach is busy right now. Try again in a minute.',
  bad_request: 'Give it a name and a date from today on first.',
  signed_out: 'You’ve been signed out. Sign in again to ask the coach.',
};
const FAILED = 'Couldn’t reach the coach. Check your connection and try again.';

export type CoachAnswer = { signs?: Sign[]; prep?: PrepItem[]; left: number | null; problem: string };

export async function askCoach(body: {
  ask: 'signs' | 'prep';
  name: string;
  date: string;
  today: string;
  left?: string[];
  days?: number[];
}): Promise<CoachAnswer> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { left: null, problem: 'You’re offline. The coach can help once you’re back online.' };
  try {
    const res = await fetch('/api/coach/readiness', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    const left = typeof data?.left === 'number' ? data.left : null;
    if (data?.state === 'ok') return { signs: data.signs, prep: data.prep, left, problem: '' };
    return { left, problem: TROUBLE[data?.state] ?? FAILED };
  } catch {
    return { left: null, problem: FAILED };
  }
}

/** "Uses 1 coach request · 3 left today" */
export const requestNote = (left: number | null) => 'Uses 1 coach request' + (left == null ? '' : ' · ' + left + ' left today');
