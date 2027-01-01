import type { SupabaseClient } from '@supabase/supabase-js';
import type { CheckIn, LighterMark, Undo } from '@moonshot/core/coach/checkIn';
import { api } from '../api';
import { keep, readKept } from './store';

// The weekly check-in on the phone (coach spec, rules 1–9): the same /api/coach the web app asks, signed with the
// phone's ID token, and what the card keeps for the week on this phone (suggestions set aside with Not now, changes made and what their Undo needs).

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
const appliedName = (week: string) => 'coach-applied-' + week;

/** Suggestions set aside with Not now this week (by their place in the check-in). */
export async function readHidden(week: string): Promise<number[]> {
  const v = await readKept(hiddenName(week));
  return Array.isArray(v) ? v.filter((n): n is number => typeof n === 'number') : [];
}
export const writeHidden = (week: string, hidden: number[]) => keep(hiddenName(week), hidden);

/** A change made from the card: what the suggestion now says it did, and what Undo needs to put it back, so Undo is
 * still there after leaving Progress and coming back. */
export type Applied = { text: string; undo?: Undo };
export async function readApplied(week: string): Promise<Record<number, Applied>> {
  const v = await readKept(appliedName(week));
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<number, Applied>) : {};
}
export const writeApplied = (week: string, applied: Record<number, Applied>) => keep(appliedName(week), applied);

/** A change, or its Undo, saved through the server as the person signed in (the web's own saving code). */
export async function sendChange(idToken: TokenSource, body: object): Promise<boolean> {
  try {
    const res = await api(idToken, '/api/coach/change', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Whether the check-in was shown last time, so the card holds its place while it loads. */
export const readSeen = async () => (await readKept('coach-seen')) === true;
export const writeSeen = (seen: boolean) => keep('coach-seen', seen);

/** An earlier week's check-in, for Past check-ins. */
export type PastCheckIn = { headline: string; weekStart: string; suggestions: { kind: string; exercise: string | null; workout: string | null; text: string }[] };

/** The latest check-in of each earlier week (up to eight), or none when the coach is off or they can't be read. */
export async function readPast(idToken: TokenSource, today: string): Promise<PastCheckIn[]> {
  try {
    const res = await api(idToken, '/api/coach?past=1&today=' + today);
    const r = (await res.json()) as { state: string; past?: PastCheckIn[] };
    return r.state === 'ok' ? r.past ?? [] : [];
  } catch {
    return [];
  }
}

/** What a lighter week would change (the web's lighterPlan, run by the server as the person signed in). */
export type LighterPlan = {
  from: string;
  to: string;
  mode: 'sets' | 'full';
  sessions: { entryId: string; date: string; workout: string; changes: { name: string; before: string; after: string }[] }[];
  same: string[];
};
export type LighterTaken = { markId: string | null; undo: { entryId: string; patches: Record<string, { sets?: string; weight?: string }> }[]; count: number };

async function post<T>(idToken: TokenSource, body: object): Promise<T | null> {
  try {
    const res = await api(idToken, '/api/coach/change', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** What making that week lighter would change, or null when it couldn't be read. */
export async function lighterPlan(idToken: TokenSource, from: string, to: string, mode: 'sets' | 'full', todayIso: string): Promise<LighterPlan | null> {
  const r = await post<{ plan: LighterPlan }>(idToken, { do: 'lighterPlan', from, to, mode, todayIso });
  return r?.plan ?? null;
}

/** Makes that week lighter (worked out again on the server) and notes it for the coach; null when it didn't save. */
export const takeLighter = (idToken: TokenSource, from: string, to: string, mode: 'sets' | 'full', todayIso: string) => post<LighterTaken>(idToken, { do: 'lighter', from, to, mode, todayIso });
