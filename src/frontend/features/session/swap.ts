import { idOf, isTimed, isoOf, joinSetsReps, joinSetsTime, splitSetsReps } from '@moonshot/core/helpers';
import { forWorkout, splitSide } from '@moonshot/core/sides';
import type { Exercise } from '@moonshot/core/types';
import type { Ctx } from '../planner/store/types';
import { historyFor } from '@moonshot/core/session/setLog';
import { musclesOf } from '@moonshot/core/muscles';
import { setsIn } from '@moonshot/core/session/sets';
import { setsFor } from './sets';

// Swapping an exercise of today's session for another mid-workout (its machine is taken): from the set card or the
// exercise's row, a sheet suggests exercises for the same areas, ones needing other equipment first. The swap is for
// this session only: the session gets a copy of its workout of its own (data/planner/swap.ts), so the saved workout,
// the program and its other sessions stay as they are. Like ticks, it works with no signal: it waits on this device
// and is saved when the connection is back.
// Sets already done stay on the exercise they were done on, cut down to those sets and ticked off; the new exercise gets
// the sets left. One done on each side swaps as a pair.

const SUGGESTED = 5;
const FOUND = 25;
const key = (name: string) => splitSide(name).base.trim().toLowerCase();

/** "3 × 10" with `count` sets: the reps (or time) of `like`, else of `own` when it's counted the other way. */
const setsText = (like: Exercise, own: Exercise | null, count: number) => {
  const sameWay = !own || isTimed(like.sets) === isTimed(own.sets);
  const p = splitSetsReps((sameWay ? like : own!).sets);
  return p.time ? joinSetsTime(String(count), p.time) : joinSetsReps(String(count), p.reps);
};

/** What an exercise needs, in a few words: "Dumbbells, Bench", "Bodyweight", or '' when it isn't known. */
const kitLine = (e: Exercise) => (Array.isArray(e.equipment) ? (e.equipment.length ? e.equipment.join(', ') : 'Bodyweight') : '');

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

  // Everything that could go in: the exercises of saved workouts, then the person's own, then the built-in ones (the
  // first by a name wins), by their name without a side.
  const pool = (): Exercise[] => {
    const all: Record<string, Exercise> = {};
    const add = (e: Exercise) => {
      const k = key(e.name);
      if (!all[k]) all[k] = { ...e, name: splitSide(e.name).base };
    };
    Object.keys(EX).forEach((k) => EX[k].forEach(add));
    logic.model.library.forEach(add);
    logic.model.builtins.forEach(add);
    return Object.values(all);
  };

  const sheet = st.swapSheet || null;
  const at = sheet ? entry(sheet.id) : null;
  const list = at ? sets.exercisesOf(at.av) : [];
  const targets = sheet ? list.filter((x) => key(x.name) === key(sheet.name)) : [];
  const done = sheet ? (st.done || {})[sheet.id] || [] : [];
  const doneOf = (x: Exercise) => (done.indexOf(x.name) !== -1 ? setsIn(x) : Math.min(setsIn(x), sets.setsDoneOf(sheet!.id, x.name)));
  const open1 = targets.filter((x) => done.indexOf(x.name) === -1);
  const first = open1[0] || targets[0] || null;
  // The sets left to do, the most of either side.
  const left = open1.reduce((n, x) => Math.max(n, setsIn(x) - doneOf(x)), 0);
  const started = open1.some((x) => doneOf(x) > 0);

  // The heaviest weight of the latest session it was logged in, if it ever was.
  const lastTop = (name: string) => {
    const h = historyFor(logic.model.entries, st.setLog, name, todayIso)[0];
    return h ? h.top : null;
  };
  const choices = (() => {
    if (!sheet || !first) return [];
    const inSession = new Set(list.map((x) => key(x.name)));
    const all = pool().filter((e) => !inSession.has(key(e.name)));
    const q = sheet.q.trim().toLowerCase();
    if (q)
      return all
        .filter((e) => e.name.toLowerCase().includes(q))
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, FOUND);
    const areas = first.areas || [];
    const kit = Array.isArray(first.equipment) ? first.equipment : [];
    const mineFirst = musclesOf(first);
    // A photo of another machine: what the coach found for it, the ones closest to this exercise's muscles first. A
    // Spellbook one comes as it is there; a new one with this exercise's icon and nothing to say it was lifted before.
    if (sheet.scan) {
      const byKey = new Map(all.map((e) => [key(e.name), e]));
      const close = (muscles: string[]) => (mineFirst.length ? muscles.filter((m) => mineFirst.includes(m)).length : 0);
      return sheet.scan.exercises
        .filter((x) => !inSession.has(key(x.name)))
        .map((x): Exercise => byKey.get(key(x.name)) || { name: x.name, sets: first.sets, weight: '—', rest: first.rest, i: first.i, areas: x.areas, ...(first.equipment !== undefined ? { equipment: x.equipment } : {}), ...(first.muscles !== undefined ? { muscles: x.muscles } : {}) })
        .map((e, i) => ({ e, s: close(musclesOf(e)), i }))
        .sort((a, b) => b.s - a.s || a.i - b.i)
        .map((x) => x.e);
    }
    // The same muscles when it has any (its own, else guessed from its name): the more of them shared, and the fewer
    // others, the closer. Without any, the same areas, as before muscles.
    const mine = musclesOf(first);
    const overlap = mine.length
      ? (e: Exercise) => {
          const theirs = musclesOf(e);
          const shared = theirs.filter((m) => mine.includes(m)).length;
          return shared ? shared / new Set(mine.concat(theirs)).size : 0;
        }
      : (e: Exercise) => (e.areas || []).filter((a) => areas.includes(a)).length;
    const otherKit = (e: Exercise) => (Array.isArray(e.equipment) && kit.length && !e.equipment.some((x) => kit.includes(x)) ? 1 : 0);
    const within = (e: Exercise) => ((e.areas || []).every((a) => areas.includes(a)) ? 1 : 0);
    const doneBefore = (e: Exercise) => (lastTop(e.name) != null || historyFor(logic.model.entries, st.setLog, e.name, todayIso).length ? 1 : 0);
    return all
      .filter((e) => overlap(e) > 0)
      .map((e) => ({ e, s: [otherKit(e), overlap(e), doneBefore(e), within(e)] }))
      // Closest muscles first, then ones working no other areas (a curl before a chin-up), then other equipment, then
      // ones done before.
      .sort((a, b) => b.s[1] - a.s[1] || b.s[3] - a.s[3] || b.s[0] - a.s[0] || b.s[2] - a.s[2] || a.e.name.localeCompare(b.e.name))
      .slice(0, SUGGESTED)
      .map((x) => x.e);
  })();
  const pick = sheet ? choices.find((e) => e.name === sheet.pick) || (sheet.q.trim() ? null : choices[0]) || null : null;

  /** The new exercise as it goes in: the sets left, at what was lifted on it last time, with the rest it replaces. */
  const incoming = (n: Exercise): Exercise[] => {
    const top = lastTop(n.name);
    const { id: _id, builtin: _b, ...rest } = n;
    const weight = top != null ? top + ' lb' : n.weight;
    return forWorkout({ ...rest, sets: setsText(first!, n, Math.max(1, left)), weight, rest: first!.rest || n.rest });
  };

  const swap = () => {
    if (!sheet || !at || !first || !pick || !open1.length) return;
    const id = sheet.id;
    const names = done.slice();
    const kept: string[] = [];
    const next: Exercise[] = [];
    const lastAt = list.reduce((n, x, i) => (targets.includes(x) ? i : n), -1);
    list.forEach((x, i) => {
      if (!targets.includes(x) || done.indexOf(x.name) !== -1) next.push(x);
      else {
        // Sets already done stay, on what they were done on, ticked off.
        const k = doneOf(x);
        if (k > 0) {
          next.push({ ...x, sets: setsText(x, null, k) });
          names.push(x.name);
          kept.push(x.name);
        }
      }
      if (i === lastAt) next.push(...incoming(pick));
    });
    const stored = next.map(({ id: _id, builtin: _b, ...e }) => e);
    const was = splitSide(first.name).base;
    const text =
      'Swapped ' + was + ' for ' + pick.name + '.' + (kept.length ? ' The sets you did of ' + was + ' stay logged.' : '');
    const order = (st.exOrder || {})[id];
    const log = (st.setLog || {})[id] || {};
    logic.s({
      swapSheet: null,
      setDraft: null,
      done: { ...st.done, [id]: names },
      ...(order ? { exOrder: { ...st.exOrder, [id]: next.map((x) => x.name) } } : {}),
      ...(st.hold && st.hold.id === id && targets.some((x) => x.name === st.hold!.name) ? { hold: null } : {}),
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

  return { canSwap, open, sheet, first, targets, left, started, choices, pick, swap };
}

/** The swap sheet's values, for SwapSheet. */
export function swapVals(ctx: Ctx) {
  const s = swapFor(ctx);
  const { logic } = ctx;
  const sheet = s.sheet;
  const was = s.first ? splitSide(s.first.name).base : '';
  const searching = !!sheet && !!sheet.q.trim();
  const words = (list: string[]) => (list.length <= 1 ? list[0] || '' : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);
  const muscles = s.first ? musclesOf(s.first) : [];
  const areaWords = words(s.first?.areas || []);
  return {
    swapOpen: !!sheet && !!s.first,
    swapTitle: 'Swap ' + was,
    swapNote:
      'For today only.' +
      (muscles.length ? ' Same muscles: ' + words(muscles) + '.' : areaWords ? ' Same areas: ' + areaWords + '.' : ''),
    swapQuery: sheet ? sheet.q : '',
    setSwapQuery: (e: { target: { value: string } }) => sheet && logic.s({ swapSheet: { ...sheet, q: e.target.value, pick: null } }),
    clearSwapQuery: () => sheet && logic.s({ swapSheet: { ...sheet, q: '', pick: null } }),
    swapListLabel: searching ? 'Matches' : sheet?.scan ? 'For the ' + words(sheet.scan.equipment).toLowerCase() : 'Suggested',
    // "Scan another machine": a photo of a free machine, and the coach's exercises for it in place of the suggestions.
    swapScanned: sheet?.scan ? words(sheet.scan.equipment) : '',
    swapArea: s.first?.areas?.[0] ?? null,
    setSwapScan: (scan: { equipment: string[]; exercises: { name: string; known: boolean; areas: string[]; muscles: string[]; equipment: string[] }[] } | null) =>
      sheet && logic.s({ swapSheet: { ...sheet, scan, q: '', pick: null } }),
    swapChoices: s.choices.map((e) => {
      const top = (() => {
        const h = historyFor(logic.model.entries, ctx.st.setLog, e.name, isoOf(new Date()))[0];
        return h && h.top != null ? 'last time ' + h.top + ' lb' : h ? 'done before' : '';
      })();
      return { value: e.name, label: e.name, description: [kitLine(e), musclesOf(e).join(', '), top].filter(Boolean).join(' · ') || undefined };
    }),
    swapPick: s.pick ? s.pick.name : '',
    setSwapPick: (name: string) => sheet && logic.s({ swapSheet: { ...sheet, pick: name } }),
    swapEmpty: !s.choices.length
      ? sheet?.scan && !searching
        ? 'Nothing for that machine fits today’s workout. Try another photo, or search the Spellbook.'
        : searching
        ? 'No exercises match “' + sheet!.q.trim() + '”.'
        : 'Nothing else in your Spellbook works ' + (words(muscles) || areaWords || 'the same areas') + '. Search for any exercise.'
      : '',
    swapStatus: s.choices.length === 1 ? '1 exercise' : s.choices.length + ' exercises',
    // What it takes on: "Takes its 3 × 10." or, part way through, "Takes the 2 sets left."
    swapTakes: s.first
      ? s.started
        ? 'Takes the ' + (s.left === 1 ? 'set' : s.left + ' sets') + ' left. The sets you did of ' + was + ' stay logged.'
        : 'Takes its ' + setsText(s.first, s.pick, Math.max(1, s.left)) + '.'
      : '',
    canSwapNow: !!s.pick,
    doSwap: s.swap,
    cancelSwap: () => logic.s({ swapSheet: null }),
  };
}
