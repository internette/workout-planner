import { idOf, isoOf } from '@moonshot/core/helpers';
import { splitSide } from '@moonshot/core/sides';
import { choiceLine, swapChoices, swapList, swapPool, swapTarget, swapWords } from '@moonshot/core/session/swap';
import type { Exercise } from '@moonshot/core/types';
import type { Ctx } from '../planner/store/types';
import { historyFor } from '@moonshot/core/session/setLog';
import { setsFor } from './sets';

// Swapping an exercise of today's session for another mid-workout (its machine is taken): from the set card or the
// exercise's row, a sheet suggests exercises for the same areas, ones needing other equipment first. The swap is for
// this session only: the session gets a copy of its workout of its own (data/planner/swap.ts), so the saved workout,
// the program and its other sessions stay as they are. Like ticks, it works with no signal: it waits on this device
// and is saved when the connection is back.
// Sets already done stay on the exercise they were done on, cut down to those sets and ticked off; the new exercise gets
// the sets left. One done on each side swaps as a pair.

export function swapFor(ctx: Ctx) {
  const { logic, st, EX, mi, selDay, TK, selRide, actualMinutes } = ctx;
  const sets = setsFor(ctx);
  const entry = (id: string) => logic.model.entries.find((x) => x.av.id === id) || null;
  const todayIso = isoOf(new Date());

  /** Whether an exercise of the session on screen can be swapped now: today's lift, under way or not started, not
   * finished, and the exercise not done yet. */
  const canSwap = (name: string) => {
    const at = ctx.selAct;
    if (!at || selRide || st.screen !== 'detail' || mi * 100 + selDay !== TK || actualMinutes(at) > 0) return false;
    return ((st.done || {})[idOf(at)] || []).indexOf(name) === -1;
  };
  const open = (name: string) => {
    const at = ctx.selAct;
    if (!at) return;
    logic.s({ swapSheet: { id: idOf(at), name, q: '', pick: null }, setDraft: null });
  };

  const pool = () => swapPool(EX, logic.model.library, logic.model.builtins);

  const sheet = st.swapSheet || null;
  const at = sheet ? entry(sheet.id) : null;
  const list = at ? sets.exercisesOf(at.av) : [];
  const done = sheet ? (st.done || {})[sheet.id] || [] : [];
  const t = sheet ? swapTarget(list, sheet.name, done, (st.setsDone || {})[sheet.id] || {}) : null;
  const first = t ? t.first : null;
  const left = t ? t.left : 0;
  const started = t ? t.started : false;

  // The heaviest weight of the latest session it was logged in, if it ever was.
  const lastTop = (name: string) => {
    const h = historyFor(logic.model.entries, st.setLog, name, todayIso)[0];
    return h ? h.top : null;
  };
  const choices =
    sheet && first
      ? swapChoices({ first, list, pool: pool(), q: sheet.q, scan: sheet.scan || null, doneBefore: (name) => historyFor(logic.model.entries, st.setLog, name, todayIso).length > 0 })
      : [];
  const pick = sheet ? choices.find((e) => e.name === sheet.pick) || (sheet.q.trim() ? null : choices[0]) || null : null;

  const swap = () => {
    if (!sheet || !at || !first || !pick) return;
    const id = sheet.id;
    const out = swapList({ list, name: sheet.name, pick, done, setsDone: (st.setsDone || {})[id] || {}, lastTop: lastTop(pick.name) });
    if (!out) return;
    const names = out.done;
    const next = out.list;
    const stored = next;
    const text = out.text;
    const order = (st.exOrder || {})[id];
    const log = (st.setLog || {})[id] || {};
    logic.s({
      swapSheet: null,
      setDraft: null,
      done: { ...st.done, [id]: names },
      ...(order ? { exOrder: { ...st.exOrder, [id]: next.map((x) => x.name) } } : {}),
      ...(st.hold && st.hold.id === id && out.targets.includes(st.hold.name) ? { hold: null } : {}),
      tickUndo: {
        key: id,
        text,
        prev: { done: st.done, setsDone: st.setsDone, setLog: st.setLog },
        swapBack: { list: list.map(({ id: _id, builtin: _b, ...e }) => e), exOrder: order || null },
      },
      // The swap has its own Undo; the set just done can't be taken back on its own after it.
      justDone: null,
      announce: text,
    });
    logic.queueWaiting(id, { swap: stored });
    logic.applyWaiting();
    logic.saveTicks(id, names, names.length === next.length || actualMinutes(at.av) > 0, log);
  };

  return { canSwap, open, sheet, first, left, started, choices, pick, swap };
}

/** The swap sheet's values, for SwapSheet. */
export function swapVals(ctx: Ctx) {
  const s = swapFor(ctx);
  const { logic } = ctx;
  const sheet = s.sheet;
  const w = s.first ? swapWords({ first: s.first, pick: s.pick, left: s.left, started: s.started, q: sheet ? sheet.q : '', scanned: sheet?.scan ? sheet.scan.equipment : null, count: s.choices.length }) : null;
  const words = (list: string[]) => (list.length <= 1 ? list[0] || '' : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);
  return {
    swapOpen: !!sheet && !!s.first,
    swapTitle: w ? w.title : '',
    swapNote: w ? w.note : '',
    swapQuery: sheet ? sheet.q : '',
    setSwapQuery: (e: { target: { value: string } }) => sheet && logic.s({ swapSheet: { ...sheet, q: e.target.value, pick: null } }),
    clearSwapQuery: () => sheet && logic.s({ swapSheet: { ...sheet, q: '', pick: null } }),
    swapListLabel: w ? w.listLabel : 'Suggested',
    // "Scan another machine": a photo of a free machine, and the coach's exercises for it in place of the suggestions.
    swapScanned: sheet?.scan ? words(sheet.scan.equipment) : '',
    swapArea: s.first?.areas?.[0] ?? null,
    setSwapScan: (scan: { equipment: string[]; exercises: { name: string; known: boolean; areas: string[]; muscles: string[]; equipment: string[] }[] } | null) =>
      sheet && logic.s({ swapSheet: { ...sheet, scan, q: '', pick: null } }),
    swapChoices: s.choices.map((e) => {
      const h = historyFor(logic.model.entries, ctx.st.setLog, e.name, isoOf(new Date()))[0];
      return { value: e.name, label: e.name, description: choiceLine(e, h || null) || undefined };
    }),
    swapPick: s.pick ? s.pick.name : '',
    setSwapPick: (name: string) => sheet && logic.s({ swapSheet: { ...sheet, pick: name } }),
    swapEmpty: w ? w.empty : '',
    swapStatus: w ? w.status : '0 exercises',
    // What it takes on: "Takes its 3 × 10." or, part way through, "Takes the 2 sets left."
    swapTakes: w ? w.takes : '',
    canSwapNow: !!s.pick,
    doSwap: s.swap,
    cancelSwap: () => logic.s({ swapSheet: null }),
  };
}
