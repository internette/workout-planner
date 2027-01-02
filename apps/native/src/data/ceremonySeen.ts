import type { Seen } from '@moonshot/core/ceremonySeen';
import { keptName } from './kept';
import { keep, readKept } from './store';

// The ceremony markers kept on the phone per account (ranks-and-rewards spec, rule 22): the last rank, boss appearing,
// boss beaten and achievement count already shown, so each ceremony plays once. Read once per account, then kept in
// memory and written after each change.

let mine: { sub: string; seen: Seen | null } | null = null;

const valid = (v: unknown): v is Seen =>
  !!v && typeof v === 'object' && ['rank', 'a', 'w', 'ach'].every((k) => typeof (v as Record<string, unknown>)[k] === 'number');

/** The markers kept for this account, or null when there are none yet (then what's there now is recorded quietly). */
export async function readSeen(sub: string): Promise<Seen | null> {
  if (mine && mine.sub === sub) return mine.seen;
  const v = await readKept(keptName(sub, 'seen'));
  mine = { sub, seen: valid(v) ? v : null };
  return mine.seen;
}

export function keepSeen(sub: string, seen: Seen) {
  mine = { sub, seen };
  void keep(keptName(sub, 'seen'), seen);
}

/**
 * A finished workout's What you earned shows what it earned (rule 21c), so those don't play again elsewhere: the
 * markers move up to what it reached. Only forward, as the markers always do; the achievement count follows the plan.
 */
export async function seenOnSealed(sub: string, after: Seen) {
  if (!sub) return;
  const was = await readSeen(sub);
  keepSeen(sub, was ? { rank: Math.max(was.rank, after.rank), a: Math.max(was.a, after.a), w: Math.max(was.w, after.w), ach: after.ach } : after);
}
