import { isKeptPlan, keptLives, keptName, livesFrom } from './kept';

// docs/specs/getting-in.md rule 14 and phone-app.md rule 25: what the phone keeps on itself, per account.

const live = (o: any = {}) => ({ done: [], setsDone: {}, setLog: {}, clock: null, rest: null, hold: null, justDone: null, ...o });
const iso = (id: string) => ({ a: '2027-01-01', b: '2026-12-31' } as Record<string, string>)[id] || null;

it('keeps each account apart, with a safe file name', () => {
  expect(keptName('google-oauth2|123', 'plan')).toBe('moonshot-plan-google-oauth2_123');
  expect(keptName('apple|x.y', 'live')).not.toBe(keptName('google-oauth2|x.y', 'live'));
});
it('knows kept rows when it sees them', () => {
  expect(isKeptPlan({ rows: {}, at: 1 })).toBe(true);
  expect(isKeptPlan({ rows: {} })).toBe(false);
  expect(isKeptPlan(null)).toBe(false);
});
it('keeps only today’s workouts that have started', () => {
  const lives = { a: live({ clock: { elapsed: 0, runningSince: 5 } }), b: live({ done: ['Row'] }), c: live({ done: ['Row'] }) };
  expect(Object.keys(keptLives(lives as any, iso, '2027-01-01'))).toEqual(['a']);
  expect(keptLives({ a: live() } as any, iso, '2027-01-01')).toEqual({});
});
it('reads back only what looks like a live state', () => {
  expect(Object.keys(livesFrom({ a: live({ done: ['Row'] }), x: { nope: 1 } }, iso, '2027-01-01'))).toEqual(['a']);
  expect(livesFrom('junk', iso, '2027-01-01')).toEqual({});
});
