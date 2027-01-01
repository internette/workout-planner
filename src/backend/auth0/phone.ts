import 'server-only';
import { auth0Issuer, claimsProblem, signedClaims, type Claims } from './jwt';

// The phone app's sign-in. It signs people in with Moonshot's Auth0 tenant through its own Auth0 application (a Native
// one), and sends the ID token it got as `Authorization: Bearer <token>`: the same token Supabase already accepts, so
// the server can read and write as that person. Server only.
//
// Setting (Vercel environment variable): AUTH0_NATIVE_CLIENT_ID, the phone app's Auth0 application's Client ID. Not a
// secret. Until it is set, every phone sign-in is turned away.

export const PHONE_CONFIGURED = () => !!process.env.AUTH0_DOMAIN && !!process.env.AUTH0_NATIVE_CLIENT_ID;

/** Whether an ID token's claims make it a live phone sign-in: this tenant, the phone app's application, not run out. */
export function phoneClaimsOk(claims: Claims, env: { issuer: string; clientId: string | undefined; now: number }): boolean {
  if (!env.clientId) return false;
  return claimsProblem(claims, { issuer: env.issuer, audience: env.clientId, now: env.now }) === null;
}

/** Who a phone app's ID token belongs to (their Auth0 user id), with the token for Supabase; null if it isn't good. */
export async function phoneSignIn(idToken: string): Promise<{ sub: string; idToken: string } | null> {
  if (!PHONE_CONFIGURED()) return null;
  try {
    const claims = await signedClaims(idToken);
    if (!claims) return null;
    if (!phoneClaimsOk(claims, { issuer: auth0Issuer(), clientId: process.env.AUTH0_NATIVE_CLIENT_ID, now: Date.now() / 1000 })) return null;
    return { sub: claims.sub as string, idToken };
  } catch (e) {
    console.error('Phone sign-in check failed:', e instanceof Error ? e.message : e);
    return null;
  }
}
