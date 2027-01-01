// The phone app's sign-in rules, with no React or phone code so they can be tested (docs/specs/phone-app.md).

/** The sign-in providers, with Auth0's connection name for each (the same as the web app's). */
export const PROVIDERS = [
  { id: 'google', name: 'Google', connection: 'google-oauth2' },
  { id: 'apple', name: 'Apple', connection: 'apple' },
] as const;
export type ProviderId = (typeof PROVIDERS)[number]['id'];

/** Asked for at sign-in: who they are, and a refresh token so the phone stays signed in. */
export const SCOPE = 'openid profile email offline_access';

/** What the app reads from an ID token. */
export type IdClaims = { sub: string; name?: string; email?: string; exp: number };

const base64url = (part: string) => {
  const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  // Names can have accents: decode the bytes as UTF-8.
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

/** The claims inside an ID token, or null when it can't be read. Not a check: the server checks tokens itself. */
export function claimsOf(idToken: string | null | undefined): IdClaims | null {
  try {
    const part = (idToken || '').split('.')[1];
    if (!part) return null;
    const c = JSON.parse(base64url(part)) as Partial<IdClaims>;
    return typeof c.sub === 'string' && typeof c.exp === 'number' ? (c as IdClaims) : null;
  } catch {
    return null;
  }
}

/** The ID token is renewed when it has under a minute left, as on the web (backend/auth0/sessionToken.ts). */
export const REFRESH_MARGIN_MS = 60_000;
export function needsRefresh(idToken: string | null | undefined, nowMs: number): boolean {
  const c = claimsOf(idToken);
  return !c || c.exp * 1000 - nowMs < REFRESH_MARGIN_MS;
}

/**
 * What a failed sign-in says, in the web app's words. Only a real refusal ends the sign-in; a network problem while
 * renewing keeps the person signed in and tries again later (getting-in spec, rule 4).
 */
export function signInError(code: string | undefined): string {
  return code === 'USER_CANCELLED' ? 'Sign-in was cancelled. Try again when you are ready.' : 'Sign-in did not finish. Try again.';
}

/** Failures to renew that mean the sign-in is over: nothing saved, no refresh token, or Auth0 refused it. */
const ENDED = new Set(['NO_CREDENTIALS', 'NO_REFRESH_TOKEN', 'INVALID_CREDENTIALS', 'RENEW_FAILED', 'SESSION_EXPIRED']);
/** Whether a failure to renew means the sign-in is over, rather than a passing problem such as no signal. */
export function renewalEnded(code: string | undefined): boolean {
  return !!code && ENDED.has(code);
}

/** The first name to greet someone by, from their ID token. */
export function firstName(c: IdClaims | null): string {
  const name = (c?.name || '').trim();
  if (!name || name.includes('@')) return '';
  return name.split(/\s+/)[0];
}
