import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { isoOf } from '@moonshot/core/helpers';
import { beforeMoveUp, endsUndo, movedUp as movedUpPatch, moveUpPlan } from '@moonshot/core/readiness/moveUp';
import { movedUpText } from '@moonshot/core/readiness/card';
import { stepsOf, type Check } from '@moonshot/core/readiness/readiness';
import { skillById, type Dose } from '@moonshot/core/skills';
import { closeTrial } from '@moonshot/core/readiness/trials';
import { workoutsFrom } from '@moonshot/core/readiness/readinessData';
import { api } from '../api';
import { usePlanContext } from './PlanContext';
import { listChecks, patchCheck } from './readiness';

// Readiness's checks, kept once for every screen (progress spec, Readiness), so the Day view's Move up and the Finish
// sheet's news don't wait for Progress to be opened, as on the web. Move up and its Undo change the plan through the
// server (/api/readiness, which runs the web's own saving code), then save the check from the phone.

type Undo =
  | { kind: 'step'; from: string[]; to: Dose[]; areas: string[]; fromIso: string }
  | { kind: 'weight'; exercise: string; before: { entryId: string; weight: string }[]; fromIso: string };

/** Just moved up: where (a day's workout, or the Finish sheet), what it says, and what Undo puts back. */
export interface MovedUp {
  checkId: string;
  where: string;
  text: string;
  before: Partial<Check>;
  undo: Undo;
}

interface Checks {
  /** Undefined until read, null when they couldn't be (offline), and Readiness isn't shown. */
  checks: Check[] | null | undefined;
  /** Reads them again (each visit to Progress, and once wherever Move up can show). */
  refresh: () => Promise<void>;
  /** Reads them if they haven't been read on this visit. */
  ensure: () => void;
  setChecks: (fn: (list: Check[] | null | undefined) => Check[] | null | undefined) => void;
  patchLocal: (id: string, patch: Partial<Check>) => void;
  movedUp: MovedUp | null;
  /** Move up (rule 24): swaps the step's exercises (or sets the weight) from `fromIso` on, saves the next step. */
  moveUp: (checkId: string, fromIso: string, where: string) => Promise<boolean>;
  /** Not today, or Not yet: asked again on a workout after this day. */
  notToday: (checkId: string, iso: string) => void;
  undoMoveUp: () => Promise<boolean>;
  /** Leaving where Move up was done (the day, or the Finish sheet) ends its Undo. */
  clearMovedUp: (where: string) => void;
}

const Ctx = createContext<Checks | null>(null);

export function ChecksProvider({ children }: { children: ReactNode }) {
  const { db, session, reload, model } = usePlanContext();
  const [checks, setChecksState] = useState<Check[] | null | undefined>(undefined);
  const [movedUp, setMovedUp] = useState<MovedUp | null>(null);
  const read = useRef(false);
  const list = useRef<Check[] | null | undefined>(undefined);
  list.current = checks;

  const setChecks = useCallback((fn: (l: Check[] | null | undefined) => Check[] | null | undefined) => setChecksState(fn), []);
  const patchLocal = useCallback((id: string, patch: Partial<Check>) => setChecksState((l) => (l ? l.map((c) => (c.id === id ? { ...c, ...patch } : c)) : l)), []);
  const refresh = useCallback(async () => {
    read.current = true;
    const got = await listChecks(db, isoOf(new Date())).catch(() => null);
    setChecksState((had) => got ?? (had === undefined ? null : had));
  }, [db]);
  const ensure = useCallback(() => {
    if (!read.current) void refresh();
  }, [refresh]);

  // A Trial whose session is done is closed as the web closes it on load (progress spec, rule 28): the tests it passed
  // count from its day, and the next Trial comes two weeks on. One whose session isn't in the plan the phone has is left
  // to the web, since the phone's kept plan may be older than the Trial.
  const closing = useRef(new Set<string>());
  useEffect(() => {
    if (!checks || !model || !model.entries.length) return;
    for (const c of checks) {
      if (!c.trial || closing.current.has(c.id)) continue;
      const e = model.entries.find((x) => String(x.av.id) === c.trial!.entryId);
      if (!e || e.av.s !== 'c') continue;
      const patch = closeTrial(c, workoutsFrom({ ...model, done: model.done || {}, setLog: model.setLog || {}, entries: [e] })[0] ?? null);
      closing.current.add(c.id);
      void patchCheck(db, c.id, () => patch)
        .then((ok) => ok && patchLocal(c.id, patch))
        .catch(() => false)
        .finally(() => closing.current.delete(c.id));
    }
  }, [checks, model, db, patchLocal]);

  const send = async (body: object): Promise<any> => {
    const res = await api(session.idToken, '/api/readiness', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    return res?.ok ? res.json().catch(() => ({})) : null;
  };

  const moveUp = async (checkId: string, fromIso: string, where: string) => {
    const c = list.current?.find((x) => x.id === checkId);
    const plan = c && moveUpPlan(c);
    if (!c || !plan) return false;
    const today = isoOf(new Date());
    const after = movedUpPatch(c, today);
    const areas = skillById(c.skill)?.areas ?? [];
    let undo: Undo;
    if (c.type === 'weight') {
      const out = await send({ do: 'weight', exercise: c.name, pounds: c.target ?? 0, fromIso });
      if (!out) return false;
      undo = { kind: 'weight', exercise: c.name, before: Array.isArray(out.before) ? out.before : [], fromIso };
    } else {
      if (!(await send({ do: 'swap', from: plan.from, to: plan.to, areas, fromIso, undo: false }))) return false;
      undo = { kind: 'step', from: plan.to.map((d) => d.exercise), to: stepsOf(c)?.step.work ?? [], areas, fromIso };
    }
    const saved = await patchCheck(db, checkId, () => after).catch(() => false);
    patchLocal(checkId, after);
    setMovedUp({ checkId, where, text: movedUpText(c), before: beforeMoveUp(c), undo });
    await reload();
    return saved;
  };

  const notToday = (checkId: string, iso: string) => {
    patchLocal(checkId, { askAfter: iso });
    void patchCheck(db, checkId, () => ({ askAfter: iso })).catch(() => false);
  };

  const undoMoveUp = async () => {
    const m = movedUp;
    if (!m) return false;
    const u = m.undo;
    const ok =
      u.kind === 'weight'
        ? await send({ do: 'restore', exercise: u.exercise, before: u.before, fromIso: u.fromIso })
        : await send({ do: 'swap', from: u.from, to: u.to, areas: u.areas, fromIso: u.fromIso, undo: true });
    if (!ok) return false;
    await patchCheck(db, m.checkId, () => m.before).catch(() => false);
    patchLocal(m.checkId, m.before);
    setMovedUp(null);
    await reload();
    return true;
  };

  const clearMovedUp = useCallback((where: string) => setMovedUp((m) => (endsUndo(m?.where, where) ? null : m)), []);

  return (
    <Ctx.Provider value={{ checks, refresh, ensure, setChecks, patchLocal, movedUp, moveUp, notToday, undoMoveUp, clearMovedUp }}>{children}</Ctx.Provider>
  );
}

export function useChecks(): Checks {
  const c = useContext(Ctx);
  if (!c) throw new Error('useChecks outside ChecksProvider');
  return c;
}
