import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// How the phone reaches Moonshot's data and server, as the person who signed in. Supabase takes the same Auth0 ID
// token as the web app sends; the server's own routes (the coach, deleting the account) take it as a bearer token.

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');

/** The web app's own address (the server's routes live there too), to open a screen the phone doesn't have yet. */
export const WEB_URL = API_URL;

export const CONFIGURED = !!SUPABASE_URL && !!SUPABASE_ANON_KEY && !!API_URL && !!process.env.EXPO_PUBLIC_AUTH0_CLIENT_ID;

type TokenSource = () => Promise<string | null>;

/** A database client on the person's own sign-in, so row-level security shows them only their rows. */
export function database(idToken: TokenSource): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    accessToken: async () => (await idToken()) ?? '',
    auth: { persistSession: false },
  });
}

/** A call to one of the server's routes, signed with the person's ID token. */
export async function api(idToken: TokenSource, path: string, init: RequestInit = {}): Promise<Response> {
  const token = await idToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${API_URL}${path}`, { ...init, headers });
}
