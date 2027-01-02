import type { LiveState } from '@moonshot/core/session/live';

// What the phone keeps on itself, per account (getting-in spec, rule 14; phone-app spec, rule 25): the plan's rows as
// last read, so it opens with no signal, and today's workouts' live state (clock, sets, rest), so Android closing the
// app mid-workout loses nothing. The rules, without the storage: testable on their own.

/** The file name for one account's kept `what`: its sign-in id, with anything that can't go in a file name made safe. */
export const keptName = (sub: string, what: 'plan' | 'live' | 'waiting' | 'editDraft' | 'seen') => 'moonshot-' + what + '-' + sub.replace(/[^A-Za-z0-9_-]/g, '_');

/** The rows as last read, and when. */
export type KeptPlan<T> = { rows: T; at: number };

export const isKeptPlan = <T,>(v: unknown): v is KeptPlan<T> => !!v && typeof v === 'object' && 'rows' in v && typeof (v as KeptPlan<T>).at === 'number';

/** The live states worth keeping: today's workouts' only, and only once something's happened on them (a clock, a set,
 * a tick). A workout from another day starts from its saved ticks again. */
export function keptLives(lives: Record<string, LiveState>, isoOf: (id: string) => string | null, todayIso: string): Record<string, LiveState> {
  const out: Record<string, LiveState> = {};
  for (const [id, s] of Object.entries(lives)) {
    if (isoOf(id) !== todayIso) continue;
    if (!s.clock && !s.rest && !s.hold && !s.done.length && !Object.keys(s.setsDone).length) continue;
    out[id] = s;
  }
  return out;
}

/** Live states read back: only those that look like one, for workouts still on today's plan. */
export function livesFrom(v: unknown, isoOf: (id: string) => string | null, todayIso: string): Record<string, LiveState> {
  if (!v || typeof v !== 'object') return {};
  const ok: Record<string, LiveState> = {};
  for (const [id, s] of Object.entries(v as Record<string, any>)) {
    if (s && Array.isArray(s.done) && s.setsDone && typeof s.setsDone === 'object' && s.setLog && typeof s.setLog === 'object') ok[id] = s as LiveState;
  }
  return keptLives(ok, isoOf, todayIso);
}
