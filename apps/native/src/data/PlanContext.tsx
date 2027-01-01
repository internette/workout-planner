import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Model, SetLog } from '@moonshot/core/types';
import { idOf, isoOf } from '@moonshot/core/helpers';
import { sessionFrom, type LiveState } from '@moonshot/core/session/live';
import { usePlan } from './usePlan';
import { database } from '../api';
import { saveTicks } from './sessions';
import { keptLives, keptName, livesFrom } from './kept';
import { keep, readKept } from './store';

// The plan and each workout's live state (its clock, sets done, rest), kept once for every screen, so the Day view and
// the workout page show the same thing and leaving the workout page keeps its clock going. Today's are kept on the
// phone too, so Android closing the app mid-workout loses nothing (phone-app spec, rule 25).

type Ticks = { names: string[]; completed: boolean; log?: SetLog };

interface Plan {
  model: Model | null;
  failed: boolean;
  /** The plan showing is the one kept on the phone (no fresh read has come in). */
  fromPhone: boolean;
  loading: boolean;
  reload: () => Promise<void>;
  session: ReturnType<typeof usePlan>['session'];
  db: SupabaseClient;
  /** A workout's live state: as left on this visit, else from its saved ticks and sets. */
  liveOf: (id: string) => LiveState | null;
  setLive: (id: string, s: LiveState) => void;
  /** Saves a workout's ticks and set log, and shows them on the Day view at once. Says when it couldn't save. */
  save: (id: string, ticks: Ticks) => Promise<boolean>;
  /** Puts the plan's copy of a workout's ticks right, without saving (after the workout's own save). */
  patchModel: (fn: (m: Model) => Model) => void;
}

const Ctx = createContext<Plan | null>(null);

export function PlanProvider({ children }: { children: ReactNode }) {
  const plan = usePlan();
  const db = useMemo(() => database(plan.session.idToken), [plan.session.idToken]);
  const [lives, setLives] = useState<Record<string, LiveState>>({});
  const [patched, setPatched] = useState<{ base: Model | null; model: Model | null }>({ base: null, model: null });
  // A fresh read replaces what was patched locally.
  const model = patched.base === plan.model && patched.model ? patched.model : plan.model;
  const modelRef = useRef(model);
  modelRef.current = model;

  const patchModel = useCallback(
    // Builds on what's already patched, so two patches in one go both stay.
    (fn: (m: Model) => Model) =>
      setPatched((p) => {
        const m = p.base === plan.model && p.model ? p.model : plan.model;
        return m ? { base: plan.model, model: fn(m) } : p;
      }),
    [plan.model],
  );

  const liveOf = useCallback(
    (id: string) => {
      if (lives[id]) return lives[id];
      const m = modelRef.current;
      const at = m && m.entries.find((e) => idOf(e.av) === id);
      if (!m || !at) return null;
      return sessionFrom(m.EXV[at.av.exKey] || [], m.done[id], m.setLog[id]);
    },
    [lives],
  );

  const setLive = useCallback((id: string, s: LiveState) => setLives((all) => ({ ...all, [id]: s })), []);

  // Kept on the phone: read back once the account and plan are known, written after each change.
  const sub = plan.session.user?.sub || '';
  const isoOfEntry = useCallback((id: string) => {
    const m = modelRef.current;
    const at = m && m.entries.find((e) => idOf(e.av) === id);
    return at ? at.iso : null;
  }, []);
  const readBack = useRef('');
  const [keptRead, setKeptRead] = useState('');
  useEffect(() => {
    if (!sub || !model || readBack.current === sub) return;
    readBack.current = sub;
    readKept(keptName(sub, 'live')).then((v) => {
      const back = livesFrom(v, isoOfEntry, isoOf(new Date()));
      // What's happened on this visit wins over what was kept.
      if (Object.keys(back).length) setLives((all) => ({ ...back, ...all }));
      setKeptRead(sub);
    });
  }, [sub, model, isoOfEntry]);
  useEffect(() => {
    // Only once what was kept has been read back, so it isn't written over first.
    if (!sub || keptRead !== sub) return;
    const t = setTimeout(() => keep(keptName(sub, 'live'), keptLives(lives, isoOfEntry, isoOf(new Date()))), 300);
    return () => clearTimeout(t);
  }, [lives, sub, keptRead, isoOfEntry]);

  const save = useCallback(
    async (id: string, ticks: Ticks) => {
      patchModel((m) => ({
        ...m,
        done: { ...m.done, [id]: ticks.names },
        ...(ticks.log ? { setLog: { ...m.setLog, [id]: ticks.log } } : {}),
      }));
      try {
        await saveTicks(db, id, ticks);
        return true;
      } catch {
        return false;
      }
    },
    [db, patchModel],
  );

  const value: Plan = { ...plan, model, db, liveOf, setLive, save, patchModel };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlanContext(): Plan {
  const p = useContext(Ctx);
  if (!p) throw new Error('usePlanContext needs PlanProvider');
  return p;
}
