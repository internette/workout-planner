// How the planner tells "no signal" from a weak one, kept free of the database and the browser so it can be tested.

/** A request that didn't reach the server (no signal, or the connection dropped), or went while signed out, as
 * against one the server refused or a mistake in the app. Supabase reports a failed fetch as an error message, not a
 * thrown TypeError, and the browsers word it differently ("Failed to fetch", "Load failed", "NetworkError ..."). A sign-in check
 * that couldn't get an answer counts too. Any other error, a TypeError from the app's own code included, is not a lost connection. */
export function isUnreachable(e: unknown, now: { signedOut: boolean; phoneOffline: boolean }): boolean {
  if (now.signedOut || now.phoneOffline) return true;
  const message = e instanceof Error ? e.message : String(e);
  // The sign-in check timing out is the same: the person is still signed in, so it's tried again rather than dropped.
  return /failed to fetch|networkerror|network error|network request failed|load failed|fetch failed|^offline$|couldn.t check your sign-in/i.test(
    message,
  );
}

/** How long to wait before trying to reach the server again, after `attempt` tries that didn't get through (from 0):
 * 5 seconds, then 10, 20, 40, and every minute after that. A weak signal usually lets one through within seconds. */
export function retryDelay(attempt: number): number {
  return Math.min(5000 * 2 ** Math.max(0, attempt), 60_000);
}

/** Whether the header says "Offline": only when the phone says it has no connection, or something actually failed
 * to get through. A plan that's slow to load (a weak signal) is not offline. */
export function showsOffline(now: { phoneOffline: boolean; readFailed: boolean; writesStuck: boolean }): boolean {
  return now.phoneOffline || now.readFailed || now.writesStuck;
}
