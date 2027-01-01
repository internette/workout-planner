import type { SupabaseClient } from '@supabase/supabase-js';
import type { CheckIn, LighterMark } from '@moonshot/core/coach/checkIn';
import { api } from '../api';
import { keep, readKept } from './store';

// The weekly check-in on the phone (coach spec, rules 1–9): the same /api/coach the web app asks, signed with the
// phone's ID token, and what the card keeps for the week on this phone (suggestions set aside with Not now).

export type CoachReply = { state: string; left?: number; checkIn?: CheckIn | null };

type TokenSource = () => Promise<string | null>;

/** This week's check-in, as kept by the server: no request to the coach. An answer that couldn't be read is "error". */
export async function readCheckIn(idToken: TokenSource, today: string): Promise<CoachReply> {
  try {
    const res = await api(idToken, '/api/coach?today=' + today);
    return (await res.json()) as CoachReply;
  } catch {
    return { state: 'error' };
  }
}

/** A new check-in from the coach (uses one of today's coach requests). */
export async function askCheckIn(idToken: TokenSource, today: string): Promise<CoachReply> {
  try {
    const res = await api(idToken, '/api/coach', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ today }) });
    return (await res.json()) as CoachReply;
  } catch {
    return { state: 'error' };
  }
}

/** Lighter weeks taken, on any device (coach_checkins rows of kind "lighter_week"), or null when they can't be read. */
export async function lighterWeeks(db: SupabaseClient): Promise<LighterMark[] | null> {
  const { data, error } = await db.from('coach_checkins').select('id, result').eq('result->>kind', 'lighter_week').order('week_start', { ascending: false }).limit(10);
  if (error || !data) return null;
  return (data as { id: string | number; result: { from?: unknown; to?: unknown } | null }[])
    .filter((r) => typeof r.result?.from === 'string' && typeof r.result?.to === 'string')
    .map((r) => ({ id: r.id, from: r.result!.from as string, to: r.result!.to as string }));
}

// Kept on this phone for the week of the check-in, as the web keeps them in its browser.
const hiddenName = (week: string) => 'coach-hidden-' + week;

/** Suggestions set aside with Not now this week (by their place in the check-in). */
export async function readHidden(week: string): Promise<number[]> {
  const v = await readKept(hiddenName(week));
  return Array.isArray(v) ? v.filter((n): n is number => typeof n === 'number') : [];
}
export const writeHidden = (week: string, hidden: number[]) => keep(hiddenName(week), hidden);

/** Whether the check-in was shown last time, so the card holds its place while it loads. */
export const readSeen = async () => (await readKept('coach-seen')) === true;
export const writeSeen = (seen: boolean) => keep('coach-seen', seen);
