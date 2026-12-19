import 'server-only';
import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { dailyLimit, isMissing, respond, signedIn, usedToday } from '@/backend/coach/access';
import { CoachRefused } from '@/backend/coach/claude';
import { gatherContext } from '@/backend/coach/gather';
import { askPrep, askSigns, ReadinessUnfit } from '@/backend/coach/readiness';
import { readCatalog } from '@/backend/coach/scan';

// Readiness with the coach (docs/specs/coach.md, rules 41 to 44).
// POST { ask: "signs", name, date, today } returns { state: "ok", left, signs }.
// POST { ask: "prep", name, date, today, left: string[], days: number[] } returns { state: "ok", left, prep }.
// Each is one coach request, counted only once the coach has answered with something the app can use.

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const str = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '');

export async function POST(request: Request) {
  const who = await signedIn();
  if (who instanceof NextResponse) return who;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const ask = body?.ask;
  const name = str(body?.name, 60);
  const date = str(body?.date, 10);
  const today = ISO.test(str(body?.today, 10)) ? str(body?.today, 10) : new Date().toISOString().slice(0, 10);
  const leftSigns = Array.isArray(body?.left) ? body!.left.map((x) => str(x, 120)).filter(Boolean).slice(0, 8) : [];
  const days = Array.isArray(body?.days) ? Array.from(new Set(body!.days.filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))) : [];
  if ((ask !== 'signs' && ask !== 'prep') || !name || !ISO.test(date) || date < today) return respond({ state: 'bad_request' }, 400);
  if (ask === 'prep' && (!leftSigns.length || !days.length)) return respond({ state: 'bad_request' }, 400);

  const limit = dailyLimit();
  const used = await usedToday(who);
  if (used >= limit) return respond({ state: 'limit', left: 0 }, 429);
  const leftNow = limit - used;

  try {
    const catalog = await readCatalog(who.db);
    const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const result =
      ask === 'signs'
        ? { signs: await askSigns({ name, date, today, catalog, recent: await gatherContext(who.db, today).then((c) => c.text).catch(() => '') }) }
        : { prep: await askPrep({ name, date, today, left: leftSigns, days: days.sort().map((d) => DAY[d]), trainDays: days, catalog }) };
    const { data: left, error } = await who.db.rpc('coach_take', { p_limit: limit });
    if (error) {
      if (isMissing(error.code)) return respond({ state: 'not_ready' });
      console.error('Coach readiness: counting the request failed:', error.message);
    }
    return respond({ state: 'ok', left: typeof left === 'number' ? Math.max(0, left) : Math.max(0, leftNow - 1), ...result });
  } catch (e) {
    if (e instanceof ReadinessUnfit) return respond({ state: 'unfit', left: leftNow }, 422);
    if (e instanceof CoachRefused) return respond({ state: 'refused', left: leftNow }, 422);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error('Coach readiness: the Anthropic API key was refused.');
      return respond({ state: 'not_configured' });
    }
    if (e instanceof Anthropic.RateLimitError) return respond({ state: 'busy', left: leftNow }, 503);
    console.error('Coach readiness failed:', e instanceof Error ? e.message : e);
    return respond({ state: 'error', left: leftNow }, 502);
  }
}
