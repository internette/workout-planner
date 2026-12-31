jest.mock('server-only', () => ({}));
import { createHmac } from 'crypto';
import { personToken } from './asPerson';

// docs/specs/assistant-plans.md, "Saving as the person" (rules 22–24): the connector saves through the app's own code,
// signed in to Supabase as the person it verified, so row-level security applies to every write.

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

describe('the token the connector saves with', () => {
  const now = Date.UTC(2026, 11, 31, 12, 0, 0);
  const token = personToken('google-oauth2|1234', 'secret', now);
  const [head, body, sig] = token.split('.');

  it('is signed with the project’s secret', () => {
    expect(decode(head)).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(sig).toBe(createHmac('sha256', 'secret').update(`${head}.${body}`).digest('base64url'));
  });

  it('names the person, as a signed-in user, for five minutes only', () => {
    expect(decode(body)).toEqual({ sub: 'google-oauth2|1234', role: 'authenticated', aud: 'authenticated', iat: now / 1000, exp: now / 1000 + 300 });
  });
});
