import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AUTH_REQUIRED } from '@/shared/auth';
import { getIdToken } from './session';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local');
}

// With sign-in on, every request carries the person's Auth0 ID token, which Supabase verifies (Third-Party Auth)
// and uses for row-level security. Without it, requests use the anon key as before.
const own = createClient(url, key, AUTH_REQUIRED ? { accessToken: getIdToken } : undefined);

/** Where a client other than the page's own is in use for the work under way: see `setClientScope`. */
type Scope = { getStore(): SupabaseClient | undefined };
let scope: Scope | null = null;

/**
 * Lets the server run the app's own saving code as one person: the connector (backend/mcp) sets a scope that holds,
 * for the request it is answering, a client signed in as that person, so every save goes through row-level security
 * exactly as it does in the browser. In the browser nothing sets one, and every call uses the page's own client.
 */
export function setClientScope(s: Scope) {
  scope = s;
}

/** Supabase: the page's own client, or the one in scope for the work under way (see setClientScope). */
export const supabase: SupabaseClient = new Proxy(own, {
  get(target, prop) {
    const client = (scope?.getStore() ?? target) as any;
    const value = client[prop];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
