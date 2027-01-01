import { useCallback, useMemo, useState } from 'react';
import { useAuth0 } from 'react-native-auth0';
import { claimsOf, needsRefresh, PROVIDERS, renewalEnded, SCOPE, signInError, type ProviderId } from './session';

/**
 * The phone's sign-in: sign in with a provider, sign out, and the ID token for Supabase and the server, renewed with
 * the refresh token when it's close to running out. Auth0's SDK keeps the tokens in the phone's secure storage.
 */
export function useSession() {
  const { authorize, clearSession, getCredentials, user, isLoading } = useAuth0();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<ProviderId | null>(null);
  const [ended, setEnded] = useState(false);

  const signIn = useCallback(
    async (id: ProviderId) => {
      const p = PROVIDERS.find((x) => x.id === id)!;
      setError(null);
      setBusy(id);
      try {
        await authorize({ connection: p.connection, scope: SCOPE });
        setEnded(false);
      } catch (e) {
        setError(signInError((e as { type?: string }).type));
      } finally {
        setBusy(null);
      }
    },
    [authorize],
  );

  const signOut = useCallback(async () => {
    try {
      await clearSession();
    } catch {
      // The browser step can fail without signal; the tokens on the phone are cleared either way.
    }
  }, [clearSession]);

  /** A live ID token, or null when signed out. Null with the sign-in kept when renewing failed for a passing reason. */
  const idToken = useCallback(async (): Promise<string | null> => {
    try {
      let creds = await getCredentials(SCOPE);
      if (needsRefresh(creds.idToken, Date.now())) creds = await getCredentials(SCOPE, 0, {}, true);
      return creds.idToken;
    } catch (e) {
      if (renewalEnded((e as { type?: string }).type)) setEnded(true);
      return null;
    }
  }, [getCredentials]);

  return useMemo(
    () => ({ signedIn: !!user && !ended, loading: isLoading, user, error, busy, ended, signIn, signOut, idToken, claimsOf }),
    [user, ended, isLoading, error, busy, signIn, signOut, idToken],
  );
}
