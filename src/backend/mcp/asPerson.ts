import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHmac } from 'crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Running the app's own saving code as one person, from the connector. The connector has verified who is asking
// (backend/mcp/auth.ts), but the Auth0 token it holds can't sign in to Supabase. So it signs a short-lived Supabase
// token for that person with the project's JWT secret, and runs the save with a client using it: row-level security
// then keeps every read and write to that person's rows, and new rows get their owner, exactly as in the browser. The
// app's data layer picks the client up through its scope (frontend data/supabase.ts, setClientScope). Server only.

const TOKEN_SECONDS = 300;
const b64 = (v: string | Buffer) => Buffer.from(v).toString('base64url');

/** Whether the connector can save as a person: Supabase's JWT secret is set (README, "Assistant connector"). */
export const PERSON_CONFIGURED = () =>
  !!process.env.SUPABASE_JWT_SECRET && !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** A Supabase token for the person `sub` (their Auth0 user id), as the database's role "authenticated", for five minutes. */
export function personToken(sub: string, secret: string, nowMs = Date.now()): string {
  const iat = Math.floor(nowMs / 1000);
  const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64(JSON.stringify({ sub, role: 'authenticated', aud: 'authenticated', iat, exp: iat + TOKEN_SECONDS }));
  const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}

const store = new AsyncLocalStorage<SupabaseClient>();
let scoped = false;

/** Runs `fn` with the app's data layer signed in as `sub`. Other requests answered meanwhile keep their own. */
export async function asPerson<T>(sub: string, fn: () => Promise<T>): Promise<T> {
  if (!PERSON_CONFIGURED()) throw new Error('SUPABASE_JWT_SECRET is not set');
  if (!scoped) {
    // Loaded only when a save runs: it brings the app's data layer with it.
    const { setClientScope } = await import('@/frontend/data/supabase');
    setClientScope(store);
    scoped = true;
  }
  const token = personToken(sub, process.env.SUPABASE_JWT_SECRET!);
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  return store.run(client, fn);
}
