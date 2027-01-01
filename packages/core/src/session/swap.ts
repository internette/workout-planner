// Swapping an exercise of today's workout for another mid-workout (live-workout spec, rules 31–33), as plain data:
// what the sheet suggests (the same muscles, else the same areas, other equipment first), what the new exercise takes
// on, and the session's list after the swap. Shared by the web app and the phone app; saving the list is each app's.

import { isTimed, joinSetsReps, joinSetsTime, splitSetsReps } from '../helpers';
import { musclesOf } from '../muscles';
import { forWorkout, splitSide } from '../sides';
import type { Exercise } from '../types';
import { setsIn } from './sets';

const SUGGESTED = 5;
const FOUND = 25;
export const swapKey = (name: string) => splitSide(name).base.trim().toLowerCase();

/** "3 × 10" with `count` sets: the reps (or time) of `like`, else of `own` when it's counted the other way. */
export const setsText = (like: Exercise, own: Exercise | null, count: number) => {
  const sameWay = !own || isTimed(like.sets) === isTimed(own.sets);
  const p = splitSetsReps((sameWay ? like : own!).sets);
  return p.time ? joinSetsTime(String(count), p.time) : joinSetsReps(String(count), p.reps);
};

/** What an exercise needs, in a few words: "Dumbbells, Bench", "Bodyweight", or '' when it isn't known. */
export const kitLine = (e: Exercise) => (Array.isArray(e.equipment) ? (e.equipment.length ? e.equipment.join(', ') : 'Bodyweight') : '');

export const words = (list: string[]) => (list.length <= 1 ? list[0] || '' : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);

/** Everything that could go in: the exercises of saved workouts, then the person's own, then the built-in ones (the
 * first by a name wins), by their name without a side. */
export function swapPool(EX: Record<string, Exercise[]>, library: Exercise[], builtins: Exercise[]): Exercise[] {
  const all: Record<string, Exercise> = {};
  const add = (e: Exercise) => {
    const k = swapKey(e.name);
    if (!all[k]) all[k] = { ...e, name: splitSide(e.name).base };
  };
  Object.keys(EX).forEach((k) => EX[k].forEach(add));
  library.forEach(add);
  builtins.forEach(add);
  return Object.values(all);
}

/** Which of the session's exercises a swap of `name` reaches (both sides), the first not done, the sets left (the most
 * of either side) and whether it's started. */
export function swapTarget(list: Exercise[], name: string, done: string[], setsDone: Record<string, number>) {
  const targets = list.filter((x) => swapKey(x.name) === swapKey(name));
  const doneOf = (x: Exercise) => (done.includes(x.name) ? setsIn(x) : Math.min(setsIn(x), setsDone[x.name] || 0));
  const open = targets.filter((x) => !done.includes(x.name));
  const first = open[0] || targets[0] || null;
  return { targets, open, first, doneOf, left: open.reduce((n, x) => Math.max(n, setsIn(x) - doneOf(x)), 0), started: open.some((x) => doneOf(x) > 0) };
}

type Scan = { equipment: string[]; exercises: { name: string; areas: string[]; muscles: string[]; equipment: string[] }[] };

/** The sheet's list: a search of everything by name, the coach's exercises for a scanned machine (closest muscles
 * first), or up to five suggestions: closest muscles first, then ones working no other areas, then other equipment,
 * then ones done before. `doneBefore` says whether an exercise was ever logged. */
export function swapChoices(o: { first: Exercise; list: Exercise[]; pool: Exercise[]; q: string; scan?: Scan | null; doneBefore: (name: string) => boolean }): Exercise[] {
  const { first } = o;
  const inSession = new Set(o.list.map((x) => swapKey(x.name)));
  const all = o.pool.filter((e) => !inSession.has(swapKey(e.name)));
  const q = o.q.trim().toLowerCase();
  if (q)
    return all
      .filter((e) => e.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, FOUND);
  const areas = first.areas || [];
  const kit = Array.isArray(first.equipment) ? first.equipment : [];
  const mine = musclesOf(first);
  if (o.scan) {
    const byKey = new Map(all.map((e) => [swapKey(e.name), e]));
    const close = (muscles: string[]) => (mine.length ? muscles.filter((m) => mine.includes(m)).length : 0);
    return o.scan.exercises
      .filter((x) => !inSession.has(swapKey(x.name)))
      .map((x): Exercise => byKey.get(swapKey(x.name)) || { name: x.name, sets: first.sets, weight: '—', rest: first.rest, i: first.i, areas: x.areas as Exercise['areas'], ...(first.equipment !== undefined ? { equipment: x.equipment } : {}), ...(first.muscles !== undefined ? { muscles: x.muscles } : {}) } as Exercise)
      .map((e, i) => ({ e, s: close(musclesOf(e)), i }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((x) => x.e);
  }
  const overlap = mine.length
    ? (e: Exercise) => {
        const theirs = musclesOf(e);
        const shared = theirs.filter((m) => mine.includes(m)).length;
        return shared ? shared / new Set(mine.concat(theirs)).size : 0;
      }
    : (e: Exercise) => (e.areas || []).filter((a) => areas.includes(a)).length;
  const otherKit = (e: Exercise) => (Array.isArray(e.equipment) && kit.length && !e.equipment.some((x) => kit.includes(x)) ? 1 : 0);
  const within = (e: Exercise) => ((e.areas || []).every((a) => areas.includes(a)) ? 1 : 0);
  return all
    .filter((e) => overlap(e) > 0)
    .map((e) => ({ e, s: [otherKit(e), overlap(e), o.doneBefore(e.name) ? 1 : 0, within(e)] }))
    .sort((a, b) => b.s[1] - a.s[1] || b.s[3] - a.s[3] || b.s[0] - a.s[0] || b.s[2] - a.s[2] || a.e.name.localeCompare(b.e.name))
    .slice(0, SUGGESTED)
    .map((x) => x.e);
}

const bare = ({ id: _id, builtin: _b, ...e }: Exercise) => e as Exercise;

/** The swap: sets already done stay on what they were done on, cut to those sets and ticked; the new exercise takes the
 * sets left at what was lifted on it last time (`lastTop`), with the rest it replaces, after the last of the pair. */
export function swapList(o: { list: Exercise[]; name: string; pick: Exercise; done: string[]; setsDone: Record<string, number>; lastTop: number | null }) {
  const t = swapTarget(o.list, o.name, o.done, o.setsDone);
  if (!t.first || !t.open.length) return null;
  const first = t.first;
  const names = o.done.slice();
  const kept: string[] = [];
  const next: Exercise[] = [];
  const lastAt = o.list.reduce((n, x, i) => (t.targets.includes(x) ? i : n), -1);
  const { id: _id, builtin: _b, ...rest } = o.pick;
  const incoming = forWorkout({ ...rest, sets: setsText(first, o.pick, Math.max(1, t.left)), weight: o.lastTop != null ? o.lastTop + ' lb' : o.pick.weight, rest: first.rest || o.pick.rest } as Exercise);
  o.list.forEach((x, i) => {
    if (!t.targets.includes(x) || o.done.includes(x.name)) next.push(x);
    else {
      const k = t.doneOf(x);
      if (k > 0) {
        next.push({ ...x, sets: setsText(x, null, k) });
        names.push(x.name);
        kept.push(x.name);
      }
    }
    if (i === lastAt) next.push(...incoming);
  });
  const was = splitSide(first.name).base;
  return {
    list: next.map(bare),
    done: names,
    text: 'Swapped ' + was + ' for ' + o.pick.name + '.' + (kept.length ? ' The sets you did of ' + was + ' stay logged.' : ''),
    targets: t.targets.map((x) => x.name),
  };
}

/** The sheet's words: "Swap Bench Press", "For today only. Same muscles: chest and triceps.", what the new one takes
 * on, and what to say when there's nothing to list. */
export function swapWords(o: { first: Exercise; pick: Exercise | null; left: number; started: boolean; q: string; scanned: string[] | null; count: number }) {
  const was = splitSide(o.first.name).base;
  const muscles = musclesOf(o.first);
  const areaWords = words(o.first.areas || []);
  const searching = !!o.q.trim();
  return {
    title: 'Swap ' + was,
    note: 'For today only.' + (muscles.length ? ' Same muscles: ' + words(muscles) + '.' : areaWords ? ' Same areas: ' + areaWords + '.' : ''),
    listLabel: searching ? 'Matches' : o.scanned ? 'For the ' + words(o.scanned).toLowerCase() : 'Suggested',
    takes: o.started
      ? 'Takes the ' + (o.left === 1 ? 'set' : o.left + ' sets') + ' left. The sets you did of ' + was + ' stay logged.'
      : 'Takes its ' + setsText(o.first, o.pick, Math.max(1, o.left)) + '.',
    empty: o.count
      ? ''
      : o.scanned && !searching
        ? 'Nothing for that machine fits today’s workout. Try another photo, or search the Spellbook.'
        : searching
          ? 'No exercises match “' + o.q.trim() + '”.'
          : 'Nothing else in your Spellbook works ' + (words(muscles) || areaWords || 'the same areas') + '. Search for any exercise.',
    status: o.count === 1 ? '1 exercise' : o.count + ' exercises',
  };
}

/** A suggestion's line under its name: what it needs, its muscles, and "last time 40 lb" or "done before". */
export const choiceLine = (e: Exercise, last: { top: number | null } | null) =>
  [kitLine(e), musclesOf(e).join(', '), last ? (last.top != null ? 'last time ' + last.top + ' lb' : 'done before') : ''].filter(Boolean).join(' · ');
