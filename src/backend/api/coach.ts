import 'server-only';
import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { askCoach, CoachRefused } from '@/backend/coach/claude';
import { dailyLimit, isMissing, respond, signedIn, usedToday, type Who } from '@/backend/coach/access';
import { gatherContext, weekStartOf } from '@/backend/coach/gather';

// Rows whose result has a `kind` are notes, not check-ins (a lighter week taken, see data/planner/lighterWeek.ts), so
// both reads leave them out.
// The weekly coach check-in. GET returns this week's saved check-in (no call to Claude); with ?past=1, earlier weeks'. POST asks Claude for a new
// one, counted against the person's daily limit, saves it and returns it. Both read and write with the person's own
// sign-in, so row-level security keeps everything to their rows. Settings are listed in backend/coach/access.ts.

/** The person's date, as their device sent it, if it's within a day of the server's; else the server's. */
function todayFrom(asked: unknown): string {
  const server = new Date().toISOString().slice(0, 10);
  if (typeof asked !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(asked)) return server;
  const gap = Math.abs(Date.parse(asked + 'T00:00:00Z') - Date.parse(server + 'T00:00:00Z'));
  return gap <= 86_400_000 ? asked : server;
}

/** This week's latest check-in, and how many coach requests are left today. */
export async function GET(request: Request) {
  const who = await signedIn();
  if (who instanceof NextResponse) return who;
  const params = new URL(request.url).searchParams;
  const today = todayFrom(params.get('today'));
  if (params.get('past')) return past(who, today);
  const { data, error } = await who.db
    .from('coach_checkins').select('result, created_at, week_start')
    .eq('week_start', weekStartOf(today)).is('result->>kind', null).order('created_at', { ascending: false }).limit(1);
  if (error) {
    if (isMissing(error.code)) return respond({ state: 'not_ready' });
    console.error('Coach: reading the check-in failed:', error.message);
    return respond({ state: 'error' }, 500);
  }
  const row = (data as any[] | null)?.[0] ?? null;
  const left = Math.max(0, dailyLimit() - (await usedToday(who)));
  return respond({ state: 'ok', left, checkIn: row ? { ...row.result, createdAt: row.created_at, weekStart: row.week_start } : null });
}

/** Earlier weeks' check-ins for the Coach page: the latest of each week before this one, newest first, up to eight. */
async function past(who: Who, today: string) {
  const { data, error } = await who.db
    .from('coach_checkins').select('result, created_at, week_start')
    .lt('week_start', weekStartOf(today)).is('result->>kind', null).order('created_at', { ascending: false }).limit(40);
  if (error) {
    if (isMissing(error.code)) return respond({ state: 'not_ready' });
    console.error('Coach: reading past check-ins failed:', error.message);
    return respond({ state: 'error' }, 500);
  }
  const seen = new Set<string>();
  const weeks = ((data as any[] | null) ?? [])
    .filter((r) => !seen.has(r.week_start) && !!seen.add(r.week_start))
    .slice(0, 8)
    .map((r) => ({ ...r.result, createdAt: r.created_at, weekStart: r.week_start }));
  return respond({ state: 'ok', past: weeks });
}

/** A new check-in from Claude. */
export async function POST(request: Request) {
  const who = await signedIn();
  if (who instanceof NextResponse) return who;
  const body = (await request.json().catch(() => null)) as { today?: string } | null;
  const today = todayFrom(body?.today);

  // Counted before Claude is asked, so two quick taps can't both slip under the limit.
  const { data: left, error: takeError } = await who.db.rpc('coach_take', { p_limit: dailyLimit() });
  if (takeError) {
    if (isMissing(takeError.code)) return respond({ state: 'not_ready' });
    console.error('Coach: counting the request failed:', takeError.message);
    return respond({ state: 'error' }, 500);
  }
  if (typeof left !== 'number' || left < 0) return respond({ state: 'limit', left: 0 }, 429);

  try {
    const ctx = await gatherContext(who.db, today);
    const { checkIn, model } = await askCoach(ctx);
    const weekStart = weekStartOf(today);
    const { data: saved, error } = await who.db
      .from('coach_checkins').insert({ week_start: weekStart, result: checkIn, model })
      .select('created_at').single();
    if (error) console.error('Coach: saving the check-in failed:', error.message);
    return respond({
      state: 'ok',
      left,
      checkIn: { ...checkIn, createdAt: (saved as { created_at?: string } | null)?.created_at ?? new Date().toISOString(), weekStart },
    });
  } catch (e) {
    if (e instanceof CoachRefused) return respond({ state: 'refused', left }, 422);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error('Coach: the Anthropic API key was refused.');
      return respond({ state: 'not_configured' });
    }
    if (e instanceof Anthropic.RateLimitError) return respond({ state: 'busy', left }, 503);
    console.error('Coach: the check-in failed:', e instanceof Error ? e.message : e);
    return respond({ state: 'error', left }, 502);
  }
}
