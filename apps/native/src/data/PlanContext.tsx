import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Model, SetLog } from '@moonshot/core/types';
import { idOf, isoOf } from '@moonshot/core/helpers';
import { sessionFrom, type LiveState } from '@moonshot/core/session/live';
import { AppState } from 'react-native';
import { finishSave, rideDoneSave, diarySave } from '@moonshot/core/plan/sessionSaves';
import { showsOffline } from '@moonshot/core/offline/connection';
import { syncPill, waitingLines, withWaiting, type SpreadWaiting, type Waiting } from '@moonshot/core/offline/waiting';
import type { PlanTargets } from '@moonshot/core/plan/planTargets';
import type { PlanRows } from '@moonshot/core/plan/reads';
import { usePlan } from './usePlan';
import { api, database } from '../api';
import { saveTicks, sendSave } from './sessions';
import { patchSession, setSessionExercises } from './swap';
import { keptLives, keptName, livesFrom } from './kept';
import { keep, readKept } from './store';
import { addWidgetListener, updateWidget, widgetLiveFor } from '../widget/update';
import { readWidgetProps } from '../../modules/widget-store';
import { applyPresses, widgetPresses } from '@moonshot/core/widget/live';
import { inTime, SyncQueue, type Kept, type Outcome } from './sync';

// The plan and each workout's live state (its clock, sets done, rest), kept once for every screen, so the Day view and
// the workout page show the same thing and leaving the workout page keeps its clock going. Today's are kept on the
// phone too, so Android closing the app mid-workout loses nothing (phone-app spec, rule 25). Saves go through the
// waiting list (./sync): with no signal they're kept on the phone, shown as saved, and sent when it's back (rule 26).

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
  /** A workout is under way: its clock kept (running or paused, the Finish sheet included), or a rest or timed set. */
  workoutLive: boolean;
  /** Saves a workout's ticks and set log, and shows them on the Day view at once: sent, kept on the phone to send
   * when there's signal, or refused (the problem says why). */
  save: (id: string, ticks: Ticks) => Promise<Outcome>;
  /** Saves part of a workout the same way: a swap, a finish, a Chronicle entry, a carry to later workouts. */
  queue: (id: string, w: Waiting) => Promise<Outcome>;
  /** Edit's Save (workout editor spec, rules 35–38): kept on the phone first and shown at once, then sent. 'saved' once
   * it's through, 'kept' if it hasn't got there within a few seconds (it goes on trying), 'refused' if the database
   * turned it down. */
  saveEdit: (id: string, w: Waiting) => Promise<Outcome>;
  /** The session has a change waiting that shows it on a list only this phone has, so only Only this workout can be
   * saved until it has synced (rule 38). */
  hasWaitingList: (id: string) => boolean;
  /** The pill at the top: "Offline · N waiting", then "Saved" for a moment; what's waiting; how old the plan is. */
  sync: { pill: ReturnType<typeof syncPill>; lines: string[]; asOf: number | null; resync: () => void };
  /** A save the database refused, said once. */
  problem: string | null;
  dismissProblem: () => void;
  /** Puts the plan's copy of a workout's ticks right, without saving (after the workout's own save). */
  patchModel: (fn: (m: Model) => Model) => void;
}

const Ctx = createContext<Plan | null>(null);

/** Throws for a server answer that isn't a yes: no answer or a passing fault is "offline" (kept and tried again),
 * anything else the server turning it away. */
async function ok(r: Response) {
  if (r.ok) return r;
  throw new Error(r.status >= 500 || r.status === 401 || r.status === 408 ? 'offline' : 'HTTP ' + r.status);
}

export function PlanProvider({ children }: { children: ReactNode }) {
  const qRef = useRef<SyncQueue | null>(null);
  const subRef = useRef('');
  const plan = usePlan({
    overlay: (rows: PlanRows) => (qRef.current ? withWaiting(rows, qRef.current.unsaved, qRef.current.waiting) : rows),
    beforeOpen: async (sub) => {
      subRef.current = sub;
      const k = await readKept(keptName(sub, 'waiting'));
      qRef.current?.restore(k as Partial<Kept> | null);
    },
  });
  const db = useMemo(() => database(plan.session.idToken), [plan.session.idToken]);
  const dbRef = useRef(db);
  dbRef.current = db;
  const idToken = plan.session.idToken;
  const tokenRef = useRef(idToken);
  tokenRef.current = idToken;
  const reloadRef = useRef(plan.reload);
  reloadRef.current = plan.reload;
  const signedInRef = useRef(plan.session.signedIn);
  signedInRef.current = plan.session.signedIn;
  const [, setSyncTick] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);

  // The waiting list, made once. Each part is sent as the web sends it (the same rows and the same server route).
  if (!qRef.current) {
    const later = (body: object) =>
      api(tokenRef.current, '/api/later-sets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(ok);
    const spreadBase = (s: SpreadWaiting) => ({ runId: s.runId, entryId: s.entryId, todayIso: s.todayIso });
    qRef.current = new SyncQueue(
      {
        ticks: (id, t) => saveTicks(dbRef.current, id, t),
        swap: (id, list) => setSessionExercises(dbRef.current, id, list).then(() => undefined),
        patch: (id, p) => patchSession(dbRef.current, id, p),
        // Edit's change to the workout itself: the web's own save, through the server (its weights go as a carry).
        template: (_id, tp) =>
          api(tokenRef.current, '/api/edit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ do: 'save', edit: tp.edit, mode: 'update', todayIso: tp.todayIso, plan: null, copy: null }),
          })
            .then(ok)
            .then(() => undefined),
        rideDone: (id, completed) => sendSave(dbRef.current, rideDoneSave(id, completed)),
        finish: (id, f) => sendSave(dbRef.current, finishSave(id, f)),
        diary: (id, d) => sendSave(dbRef.current, diarySave(id, d)),
        planSpread: async (s) =>
          ((await (await later({ ...spreadBase(s), ...(s.weights ? { weights: s.weights } : { changes: s.sets || [] }), plan: true })).json()).targets || {}) as PlanTargets,
        applySpread: (s) => later({ ...spreadBase(s), targets: s.targets }).then(() => undefined),
      },
      {
        keep: (k) => subRef.current && keep(keptName(subRef.current, 'waiting'), k),
        changed: () => setSyncTick((n) => n + 1),
        refused: (m) => setProblem(m),
        signedOut: () => !signedInRef.current,
        // What waited has all gone through: read the plan again, as saved.
        landed: () => reloadRef.current(),
      },
    );
  }
  const q = qRef.current;

  // Back to the app: try what's waiting now. Signing out: it goes, with the rest of what was kept.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && q.resume());
    return () => sub.remove();
  }, [q]);
  useEffect(() => {
    if (plan.session.loading || plan.session.signedIn) return;
    q.clear();
    subRef.current = '';
    setSyncTick((n) => n + 1);
  }, [plan.session.loading, plan.session.signedIn, q]);
  // "Saved" shows for a moment, then goes.
  useEffect(() => {
    if (!q.justSaved()) return;
    const t = setTimeout(() => setSyncTick((n) => n + 1), 3100);
    return () => clearTimeout(t);
  });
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
  const workoutLive = Object.values(lives).some((s) => !!(s.clock || s.rest || s.hold));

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

  // Shown at once; the plan's copy is put right here, the save goes through the waiting list.
  const save = useCallback(
    (id: string, ticks: Ticks) => {
      patchModel((m) => ({
        ...m,
        done: { ...m.done, [id]: ticks.names },
        ...(ticks.log ? { setLog: { ...m.setLog, [id]: ticks.log } } : {}),
      }));
      return q.saveTicks(id, ticks);
    },
    [q, patchModel],
  );
  const queue = useCallback((id: string, w: Waiting) => q.queue(id, w), [q]);
  const reshowRef = useRef(plan.reshow);
  reshowRef.current = plan.reshow;
  const saveEdit = useCallback(
    async (id: string, w: Waiting) => {
      const sending = q.queue(id, w);
      reshowRef.current();
      const out = await inTime(sending);
      // Through: read the plan again, as saved.
      if (out === 'saved') await reloadRef.current();
      return out;
    },
    [q],
  );
  const hasWaitingList = useCallback((id: string) => q.hasWaitingList(id), [q]);

  // The home screen widget (rules 28 and 29): the plan as it stands, and during a workout its sets ahead; nothing of
  // it once signed out. Done set pressed on the widget is done here for real first, at the time it was pressed, and
  // saved like any other: at once while the app is running, else the next time it opens.
  const livesRef = useRef(lives);
  livesRef.current = lives;
  const takePresses = useCallback(() => {
    const m = modelRef.current;
    if (!m) return false;
    const stored = readWidgetProps('Today') as { live?: { id?: string } | null } | null;
    const id = stored && stored.live && stored.live.id;
    if (!id) return false;
    const pressed = widgetPresses(stored, id);
    const at = m.entries.find((e) => idOf(e.av) === id);
    const s = livesRef.current[id];
    if (!pressed.length || !at || !s) return false;
    const out = applyPresses(s, id, m.EXV[at.av.exKey] || [], pressed, Date.now(), !!m.setLogReady);
    setLives((all) => ({ ...all, [id]: out.s }));
    if (out.ticks) save(id, out.ticks);
    // Given fresh sets right away, so the same presses aren't read twice.
    updateWidget(m, false, null, true);
    return true;
  }, [save]);
  useEffect(() => {
    if (plan.session.loading) return;
    if (!plan.session.signedIn) return updateWidget(null, true, null);
    if (!model || keptRead !== sub) return;
    if (takePresses()) return;
    updateWidget(model, false, widgetLiveFor(model, lives, Date.now()));
  }, [model, lives, keptRead, sub, plan.session.loading, plan.session.signedIn, takePresses]);
  useEffect(() => {
    const onWidget = addWidgetListener((target) => {
      if (target !== 'done-set') return;
      takePresses();
    });
    const onFront = AppState.addEventListener('change', (st) => st === 'active' && takePresses());
    return () => {
      onWidget();
      onFront.remove();
    };
  }, [takePresses]);


  const nameOf = (id: string) => {
    const at = model && model.entries.find((e) => idOf(e.av) === id);
    return at ? at.av.name : 'a workout';
  };
  const offline = showsOffline({ phoneOffline: false, readFailed: plan.failed, writesStuck: q.offline });
  const sync = {
    pill: plan.session.signedIn ? syncPill({ offline, waitingCount: q.count, justSaved: q.justSaved() }) : null,
    lines: waitingLines(q.unsaved, q.waiting, nameOf),
    asOf: plan.fromPhone ? plan.keptAt : null,
    resync: () => {
      q.resume();
      if (plan.failed) plan.reload();
    },
  };

  const value: Plan = { ...plan, model, db, liveOf, setLive, workoutLive, save, queue, saveEdit, hasWaitingList, patchModel, sync, problem, dismissProblem: () => setProblem(null) };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlanContext(): Plan {
  const p = useContext(Ctx);
  if (!p) throw new Error('usePlanContext needs PlanProvider');
  return p;
}
