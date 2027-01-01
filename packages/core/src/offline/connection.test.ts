// Checked against docs/specs/getting-in.md, "No signal" (rules 16–21): a weak signal isn't offline, and the app tries
// again on its own after 5, 10, 20, 40 seconds and then every minute.
import { isUnreachable, retryDelay, showsOffline } from './connection';

const online = { signedOut: false, phoneOffline: false };

describe('isUnreachable', () => {
  it('counts the ways browsers say a request never got there', () => {
    for (const m of ['TypeError: Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.', 'fetch failed'])
      expect(isUnreachable(new Error(m), online)).toBe(true);
    // Supabase hands back the message as text, not an Error.
    expect(isUnreachable('TypeError: Failed to fetch', online)).toBe(true);
  });

  it('counts a sign-in check that got no answer, so waiting ticks are tried again rather than dropped', () => {
    expect(isUnreachable(new Error('Couldn’t check your sign-in. Try again.'), online)).toBe(true);
  });

  it('does not count a mistake in the app as a lost connection', () => {
    expect(isUnreachable(new TypeError("Cannot read properties of undefined (reading 'name')"), online)).toBe(false);
  });

  it('does not count something the server refused', () => {
    expect(isUnreachable(new Error('new row violates row-level security policy'), online)).toBe(false);
  });

  it('counts anything while the phone has no connection or the sign-in has ended', () => {
    expect(isUnreachable(new Error('anything'), { signedOut: false, phoneOffline: true })).toBe(true);
    expect(isUnreachable(new Error('anything'), { signedOut: true, phoneOffline: false })).toBe(true);
  });
});

describe('showsOffline', () => {
  it('is not offline with a weak but working signal and nothing failed (a slow load included)', () => {
    expect(showsOffline({ phoneOffline: false, readFailed: false, writesStuck: false })).toBe(false);
  });

  it('is offline when the phone says so, or a read or a save failed to get through', () => {
    expect(showsOffline({ phoneOffline: true, readFailed: false, writesStuck: false })).toBe(true);
    expect(showsOffline({ phoneOffline: false, readFailed: true, writesStuck: false })).toBe(true);
    expect(showsOffline({ phoneOffline: false, readFailed: false, writesStuck: true })).toBe(true);
  });
});

describe('retryDelay', () => {
  it('tries again after 5, 10, 20 and 40 seconds, then every minute', () => {
    expect([0, 1, 2, 3, 4, 5, 10].map(retryDelay)).toEqual([5000, 10000, 20000, 40000, 60000, 60000, 60000]);
  });
});
