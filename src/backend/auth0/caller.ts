import 'server-only';
import { headers } from 'next/headers';
import { bearerOf } from '@/shared/auth';
import { getAuth0 } from './client';
import { phoneSignIn } from './phone';
import { freshIdToken } from './sessionToken';

/**
 * Who is calling a server route, with the ID token to reach Supabase as them, or null when signed out. The phone app
 * sends its sign-in as a bearer token; the web app has the session cookie. A request with a bearer token is judged on
 * that alone, so a bad one is signed out even if a cookie came with it.
 */
export async function caller(): Promise<{ sub: string; idToken: string } | null> {
  const bearer = bearerOf(headers().get('authorization'));
  if (bearer) return phoneSignIn(bearer);
  const auth0 = getAuth0();
  const session = auth0 ? await auth0.getSession() : null;
  const token = auth0 ? await freshIdToken(auth0) : null;
  if (!session || !token) return null;
  return { sub: session.user.sub, idToken: token.idToken };
}
