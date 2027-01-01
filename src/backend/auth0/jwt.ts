import 'server-only';
import { createPublicKey, verify, type JsonWebKey } from 'crypto';

// Checking a token Moonshot's Auth0 tenant signed: the assistant connector's access tokens (mcp/auth.ts) and the phone
// app's ID tokens (auth0/phone.ts). Server only.

/** Auth0's issuer: "https://<tenant>/", as its tokens write it. */
export const auth0Issuer = () => `https://${(process.env.AUTH0_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/$/, '')}/`;

/** The parts of a token's claims these checks read. */
export type Claims = { iss?: string; aud?: string | string[]; exp?: number; nbf?: number; sub?: string; azp?: string; client_id?: string };

/**
 * Why a token's claims aren't good for `audience`, or null when they are: from this tenant, naming that audience,
 * not run out and already started (both with 30 seconds' leeway for clocks), and for someone. `now` is in seconds.
 */
export function claimsProblem(claims: Claims, want: { issuer: string; audience: string; now: number }): string | null {
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== want.issuer) return 'issuer';
  if (!want.audience || !audiences.includes(want.audience)) return 'audience';
  if (typeof claims.exp !== 'number' || claims.exp < want.now - 30) return 'expired';
  if (typeof claims.nbf === 'number' && claims.nbf > want.now + 30) return 'not_yet';
  if (typeof claims.sub !== 'string' || !claims.sub) return 'no_subject';
  return null;
}

// The tenant's signing keys, kept for ten minutes. A token signed with a key we don't have yet fetches them again.
let keys: { at: number; jwks: (JsonWebKey & { kid?: string })[] } | null = null;
async function signingKey(kid: string, fresh = false): Promise<JsonWebKey | null> {
  if (fresh || !keys || Date.now() - keys.at > 10 * 60_000) {
    const res = await fetch(`${auth0Issuer()}.well-known/jwks.json`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Could not fetch Auth0's signing keys (${res.status})`);
    keys = { at: Date.now(), jwks: ((await res.json()) as { keys: (JsonWebKey & { kid?: string })[] }).keys };
  }
  const hit = keys.jwks.find((k) => k.kid === kid);
  if (!hit && !fresh) return signingKey(kid, true);
  return hit ?? null;
}

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

/** A token's claims once its RS256 signature checks out against the tenant's keys, else null. Claims aren't checked here. */
export async function signedClaims(token: string): Promise<Claims | null> {
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) return null;
  const header = decode(h) as { alg?: string; kid?: string };
  if (header.alg !== 'RS256' || !header.kid) return null;
  const jwk = await signingKey(header.kid);
  if (!jwk) return null;
  const good = verify('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(s, 'base64url'));
  return good ? (decode(p) as Claims) : null;
}
