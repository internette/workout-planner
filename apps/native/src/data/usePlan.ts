import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Model } from '@moonshot/core/types';
import { database } from '../api';
import { useSession } from '../auth/useSession';
import { useTheme } from '../ui/theme';
import { loadPlan } from './plan';

/** The person's plan, loaded with their sign-in when the screen opens, and again on `reload`. */
export function usePlan() {
  const session = useSession();
  const t = useTheme();
  const db = useMemo(() => database(session.idToken), [session.idToken]);
  const [model, setModel] = useState<Model | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setModel(await loadPlan(db, new Date(), t.colors.accent));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [db, t.colors.accent]);

  useEffect(() => {
    if (session.signedIn) reload();
  }, [session.signedIn, reload]);

  return { model, failed, loading, reload, session };
}
