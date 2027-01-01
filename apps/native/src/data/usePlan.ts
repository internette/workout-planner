import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Model } from '@moonshot/core/types';
import { database } from '../api';
import { useSession } from '../auth/useSession';
import { useTheme } from '../ui/theme';
import { isKeptPlan, keptName } from './kept';
import { loadPlan, planFromKept } from './plan';
import { forget, keep, readKept } from './store';
import type { PlanRows } from '@moonshot/core/plan/reads';

/** The person's plan, loaded with their sign-in when the screen opens, and again on `reload`. The rows each read
 * brings are kept on the phone for that account, so with no signal the app opens on the last plan read (getting-in
 * spec, rule 14); `fromPhone` says that's what's showing. Signing out forgets them. */
export function usePlan(opts: { overlay: (rows: PlanRows) => PlanRows; beforeOpen: (sub: string) => Promise<void> }) {
  const session = useSession();
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const t = useTheme();
  const db = useMemo(() => database(session.idToken), [session.idToken]);
  const [model, setModel] = useState<Model | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fromPhone, setFromPhone] = useState(false);
  const [keptAt, setKeptAt] = useState<number | null>(null);
  const sub = session.user?.sub || '';
  const lastSub = useRef('');
  // A fresh read has landed: the kept plan no longer takes its place.
  const fresh = useRef(false);
  // The rows the plan showing was built from (read fresh or kept), so it can be built again with what's waiting.
  const lastRows = useRef<PlanRows | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const { model: m, rows } = await loadPlan(db, new Date(), t.colors.accent, (r) => optsRef.current.overlay(r));
      fresh.current = true;
      lastRows.current = rows;
      setModel(m);
      setFromPhone(false);
      setFailed(false);
      if (sub) {
        const at = Date.now();
        keep(keptName(sub, 'plan'), { rows, at });
        setKeptAt(at);
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [db, t.colors.accent, sub]);

  // Opening: the plan kept on the phone shows at once while the fresh one loads, and stays if it can't.
  useEffect(() => {
    if (!session.signedIn || !sub) return;
    lastSub.current = sub;
    let gone = false;
    // What's waiting on the phone is read back first, so both plans show it.
    optsRef.current.beforeOpen(sub).then(() => {
      if (gone) return;
      readKept(keptName(sub, 'plan')).then((kept) => {
        if (gone || fresh.current || !isKeptPlan<PlanRows>(kept)) return;
        lastRows.current = kept.rows;
        setModel(planFromKept(optsRef.current.overlay(kept.rows), new Date(), t.colors.accent));
        setKeptAt(kept.at);
        setFromPhone(true);
      });
      reload();
    });
    return () => {
      gone = true;
    };
  }, [session.signedIn, sub, reload, t.colors.accent]);

  // Signing out: what was kept for that account goes.
  useEffect(() => {
    if (session.loading || session.signedIn || !lastSub.current) return;
    for (const what of ['plan', 'live', 'waiting', 'editDraft'] as const) forget(keptName(lastSub.current, what));
    lastSub.current = '';
    lastRows.current = null;
    fresh.current = false;
    setModel(null);
  }, [session.loading, session.signedIn]);

  /** The plan built again from the rows it was last built from, with what's waiting on the phone laid over them:
   * a change kept on the phone shows at once, with no signal too. */
  const reshow = useCallback(() => {
    if (lastRows.current) setModel(planFromKept(optsRef.current.overlay(lastRows.current), new Date(), t.colors.accent));
  }, [t.colors.accent]);

  return { model, failed, loading, reload, reshow, session, fromPhone, keptAt };
}
