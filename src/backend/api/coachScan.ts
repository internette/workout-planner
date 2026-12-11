import 'server-only';
import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { dailyLimit, isMissing, respond, signedIn, usedToday } from '@/backend/coach/access';
import { CoachRefused } from '@/backend/coach/claude';
import { askScan, PHOTO_TYPES, readCatalog, ScanUnclear, type PhotoType } from '@/backend/coach/scan';

// Reading a photo of equipment for Add exercise. POST { photo: base64, type: "image/jpeg", area?: "Legs" } returns
// { state: "ok", left, scan: { equipment, what, exercises } }. The photo is sent to Claude and not kept.
//
// It counts as one coach request, against the same daily limit as the weekly check-in, but only once Claude has named
// the equipment: a blurry photo or a failed call costs nothing. So the count is checked first and taken after.

/** About 3.75 MB of photo once decoded; the screen shrinks photos to well under this before sending. */
const MAX_BASE64 = 5_000_000;

export async function POST(request: Request) {
  const who = await signedIn();
  if (who instanceof NextResponse) return who;
  const body = (await request.json().catch(() => null)) as { photo?: unknown; type?: unknown; area?: unknown } | null;
  const data = typeof body?.photo === 'string' ? body.photo.replace(/^data:[^,]*,/, '') : '';
  const type = PHOTO_TYPES.find((t) => t === body?.type) as PhotoType | undefined;
  if (!data || !type || data.length > MAX_BASE64 || !/^[A-Za-z0-9+/=]+$/.test(data)) return respond({ state: 'bad_photo' }, 400);
  const area = typeof body?.area === 'string' ? body.area : null;

  const limit = dailyLimit();
  const used = await usedToday(who);
  if (used >= limit) return respond({ state: 'limit', left: 0 }, 429);
  const leftNow = limit - used;

  try {
    const catalog = await readCatalog(who.db);
    const { scan } = await askScan({ data, type }, catalog, area);
    const { data: left, error } = await who.db.rpc('coach_take', { p_limit: limit });
    if (error) {
      if (isMissing(error.code)) return respond({ state: 'not_ready' });
      console.error('Coach scan: counting the request failed:', error.message);
    }
    return respond({ state: 'ok', left: typeof left === 'number' ? Math.max(0, left) : Math.max(0, leftNow - 1), scan });
  } catch (e) {
    if (e instanceof ScanUnclear) return respond({ state: 'unclear', left: leftNow }, 422);
    if (e instanceof CoachRefused) return respond({ state: 'refused', left: leftNow }, 422);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error('Coach scan: the Anthropic API key was refused.');
      return respond({ state: 'not_configured' });
    }
    if (e instanceof Anthropic.RateLimitError) return respond({ state: 'busy', left: leftNow }, 503);
    console.error('Coach scan failed:', e instanceof Error ? e.message : e);
    return respond({ state: 'error', left: leftNow }, 502);
  }
}
