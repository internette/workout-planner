import 'server-only';
import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getAuth0 } from '@/backend/auth0/client';
import { freshIdToken } from '@/backend/auth0/sessionToken';
import { vendorOn } from '@/shared/vendors';

// Who may ask the coach, and how many requests they have left today: shared by the weekly check-in (api/coach.ts)
// and reading a photo of equipment (api/coachScan.ts), so both count against the same daily limit.
//
// Settings (Vercel environment variables):
// - ANTHROPIC_API_KEY: the Anthropic API key. Without it the coach is "not_configured".
// - COACH_DAILY_LIMIT: coach requests per account per day (UTC). Default 5; 0 stops new requests.
// - COACH_USERS: optional comma-separated Auth0 user ids (the "sub", e.g. google-oauth2|123). When set, only they get
//   the coach; everyone else sees it as off.
// - COACH_MODEL: optional model id. Default claude-opus-5-5.
// The vendors.config.ts switch `coach` turns the whole thing off.

export const respond = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export const isMissing = (code?: string) => code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || code === '42883';

export const dailyLimit = () => {
  const n = parseInt(process.env.COACH_DAILY_LIMIT ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : 5;
};
const allowed = (sub: string) => {
  const list = (process.env.COACH_USERS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return !list.length || list.includes(sub);
};

export type Who = { sub: string; db: SupabaseClient };

/** The signed-in person with a database client on their own sign-in, or the answer to send when they can't ask. */
export async function signedIn(): Promise<Who | NextResponse> {
  const auth0 = getAuth0();
  const session = auth0 ? await auth0.getSession() : null;
  const token = auth0 ? await freshIdToken(auth0) : null;
  if (!session || !token) return respond({ state: 'signed_out' }, 401);
  if (!vendorOn('coach') || !allowed(session.user.sub)) return respond({ state: 'off' });
  if (!process.env.ANTHROPIC_API_KEY) return respond({ state: 'not_configured' });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    accessToken: async () => token.idToken,
    auth: { persistSession: false },
  });
  return { sub: session.user.sub, db };
}

/** Coach requests the person has used today (UTC). */
export async function usedToday(who: Who): Promise<number> {
  const { data } = await who.db.from('coach_usage').select('used').eq('day', new Date().toISOString().slice(0, 10)).maybeSingle();
  return (data as { used?: number } | null)?.used ?? 0;
}
