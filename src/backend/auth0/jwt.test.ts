import { claimsProblem } from './jwt';
import { phoneClaimsOk } from './phone';
import { bearerOf } from '@/shared/auth';

// docs/specs/getting-in.md, "The phone app": a phone sign-in works on the server only when it's from Moonshot's
// Auth0, for the phone app, and hasn't run out; until the phone app is set up, every one is turned away.

const issuer = 'https://moonshot.us.auth0.com/';
const now = 1_800_000_000;
const good = { iss: issuer, aud: 'phone-client', sub: 'google-oauth2|1', exp: now + 3600, iat: now };

describe('claimsProblem', () => {
  const want = { issuer, audience: 'phone-client', now };
  it('accepts a live token from the tenant for the audience', () => {
    expect(claimsProblem(good, want)).toBeNull();
  });
  it('accepts the audience inside a list', () => {
    expect(claimsProblem({ ...good, aud: ['https://x/api', 'phone-client'] }, want)).toBeNull();
  });
  it('turns away another issuer', () => {
    expect(claimsProblem({ ...good, iss: 'https://evil.auth0.com/' }, want)).toBe('issuer');
  });
  it('turns away another audience, and any token when no audience is set', () => {
    expect(claimsProblem({ ...good, aud: 'web-client' }, want)).toBe('audience');
    expect(claimsProblem(good, { ...want, audience: '' })).toBe('audience');
  });
  it('turns away a token that has run out, allowing 30 seconds for clocks', () => {
    expect(claimsProblem({ ...good, exp: now - 20 }, want)).toBeNull();
    expect(claimsProblem({ ...good, exp: now - 31 }, want)).toBe('expired');
    expect(claimsProblem({ ...good, exp: undefined }, want)).toBe('expired');
  });
  it("turns away a token that hasn't started yet", () => {
    expect(claimsProblem({ ...good, nbf: now + 120 }, want)).toBe('not_yet');
  });
  it('turns away a token for nobody', () => {
    expect(claimsProblem({ ...good, sub: '' }, want)).toBe('no_subject');
  });
});

describe('phoneClaimsOk', () => {
  it('takes a live ID token made for the phone app', () => {
    expect(phoneClaimsOk(good, { issuer, clientId: 'phone-client', now })).toBe(true);
  });
  it("turns away the web app's own ID token", () => {
    expect(phoneClaimsOk({ ...good, aud: 'web-client' }, { issuer, clientId: 'phone-client', now })).toBe(false);
  });
  it('turns away every phone sign-in until the phone app is set up', () => {
    expect(phoneClaimsOk(good, { issuer, clientId: undefined, now })).toBe(false);
    expect(phoneClaimsOk(good, { issuer, clientId: '', now })).toBe(false);
  });
  it('turns away a phone sign-in that has run out', () => {
    expect(phoneClaimsOk({ ...good, exp: now - 3600 }, { issuer, clientId: 'phone-client', now })).toBe(false);
  });
});

describe('bearerOf', () => {
  it('reads the token from a bearer header', () => {
    expect(bearerOf('Bearer abc.def.ghi')).toBe('abc.def.ghi');
    expect(bearerOf('bearer abc')).toBe('abc');
  });
  it('is null without one', () => {
    expect(bearerOf(null)).toBeNull();
    expect(bearerOf('')).toBeNull();
    expect(bearerOf('Basic dXNlcg==')).toBeNull();
    expect(bearerOf('Bearer ')).toBeNull();
  });
});
