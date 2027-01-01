import { claimsOf, firstName, needsRefresh, PROVIDERS, renewalEnded, SCOPE, signInError } from './session';

// docs/specs/phone-app.md, "Signing in", and getting-in.md rules 2, 4 and 22–23.

const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;
const now = 1_800_000_000_000;

describe('phone sign-in', () => {
  it('offers Google and Apple, through the same Auth0 connections as the web', () => {
    expect(PROVIDERS.map((p) => [p.name, p.connection])).toEqual([
      ['Google', 'google-oauth2'],
      ['Apple', 'apple'],
    ]);
  });

  it('asks for a refresh token, so the phone stays signed in', () => {
    expect(SCOPE.split(' ')).toContain('offline_access');
  });

  it('reads the ID token, accents included', () => {
    const c = claimsOf(token({ sub: 'google-oauth2|1', name: 'Zoë Moon', email: 'z@example.com', exp: 2 }));
    expect(c).toEqual({ sub: 'google-oauth2|1', name: 'Zoë Moon', email: 'z@example.com', exp: 2 });
    expect(claimsOf('nonsense')).toBeNull();
    expect(claimsOf(null)).toBeNull();
    expect(claimsOf(token({ name: 'no subject', exp: 2 }))).toBeNull();
  });

  it('renews the ID token with under a minute left, or when there is none', () => {
    expect(needsRefresh(token({ sub: 'a', exp: now / 1000 + 3600 }), now)).toBe(false);
    expect(needsRefresh(token({ sub: 'a', exp: now / 1000 + 30 }), now)).toBe(true);
    expect(needsRefresh(null, now)).toBe(true);
  });

  it("says what went wrong in the web app's words", () => {
    expect(signInError('USER_CANCELLED')).toBe('Sign-in was cancelled. Try again when you are ready.');
    expect(signInError('NETWORK_ERROR')).toBe('Sign-in did not finish. Try again.');
    expect(signInError(undefined)).toBe('Sign-in did not finish. Try again.');
  });

  it('signs out only when the sign-in is really over, not for a passing problem', () => {
    for (const code of ['NO_CREDENTIALS', 'NO_REFRESH_TOKEN', 'RENEW_FAILED', 'SESSION_EXPIRED']) expect(renewalEnded(code)).toBe(true);
    for (const code of ['NO_NETWORK', 'API_ERROR', undefined]) expect(renewalEnded(code)).toBe(false);
  });

  it('greets by first name, never by an email address', () => {
    expect(firstName({ sub: 'a', exp: 1, name: 'Sailor Moon' })).toBe('Sailor');
    expect(firstName({ sub: 'a', exp: 1, name: 'z@example.com' })).toBe('');
    expect(firstName(null)).toBe('');
  });
});
