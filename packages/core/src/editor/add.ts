// Add exercise's From Spellbook in Edit (docs/specs/workout-editor.md, rule 18), as plain data: what could still go in
// the workout, narrowed to its target areas unless everything is asked for, searched by name; each row's line; and
// adding one, for both sides when it's done a side at a time, or for the side still missing. The phone's Edit uses
// these, with the web editor's words.

import { exLine, plural } from '../helpers';
import { forWorkout, oneSided, otherSide, splitSide, withSide } from '../sides';
import type { Exercise } from '../types';

/** The list shows this many; the rest are found by searching. */
export const PICK_LIMIT = 25;

/** Every exercise that could be added to a workout holding `list`: all of them, by their name without a side, less
 * what it already has (one done a side at a time can go in once for each side). A person's own exercise wins over a
 * built-in of the same name. */
export function addable(model: { EX: Record<string, Exercise[]>; library: Exercise[]; builtins: Exercise[] }, list: Exercise[]): Exercise[] {
  const have: Record<string, number> = {};
  list.forEach((e) => {
    const { base } = splitSide(e.name);
    have[base] = (have[base] || 0) + 1;
  });
  const all: Exercise[] = [];
  const add = (e: Exercise) => {
    const { base } = splitSide(e.name);
    if ((have[base] || 0) < (oneSided(base) ? 2 : 1) && !all.some((x) => x.name === base)) all.push(base === e.name ? e : { ...e, name: base });
  };
  Object.keys(model.EX).forEach((k) => model.EX[k].forEach(add));
  model.library.forEach(add);
  model.builtins.forEach(add);
  return all;
}

/** The workout's target areas: whatever its exercises target, combined (rule 14). */
export const areasOf = (list: Exercise[]) => list.flatMap((e) => e.areas || []).filter((a, i, all) => all.indexOf(a) === i);

const areaWords = (list: string[]) => (list.length === 1 ? list[0] : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);

/** The list to pick from: narrowed to `areas` unless `everything`, then to names holding the search, A to Z; the first
 * 25, and the words around it. */
export function pickList(all: Exercise[], o: { areas: string[]; everything: boolean; q: string }) {
  const q = o.q.trim().toLowerCase();
  const narrow = o.areas.length > 0 && !o.everything;
  const shown = all
    .filter((e) => !narrow || (e.areas || []).some((a) => o.areas.includes(a)))
    .filter((e) => !q || e.name.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  const none = 'No exercises match “' + o.q.trim() + '”' + (narrow ? ' for ' + areaWords(o.areas) + '.' : '.');
  return {
    items: shown.slice(0, PICK_LIMIT),
    /** "Showing exercises for Chest and Arms.", with "Show everything" */
    filterNote: narrow ? 'Showing exercises for ' + areaWords(o.areas) + '.' : '',
    /** Showing everything: "Only Chest and Arms" narrows it again. */
    narrowLabel: o.areas.length > 0 && o.everything ? 'Only ' + areaWords(o.areas) : '',
    emptyNote: shown.length ? '' : q ? none : 'Everything that fits is already in this workout.',
    more: shown.length > PICK_LIMIT ? plural(shown.length - PICK_LIMIT, 'more exercise') + ' — search to find one.' : '',
    announce: !q ? '' : shown.length ? plural(shown.length, 'exercise') + ' found.' : none,
  };
}

/** The side still missing when the workout already has this exercise once, or null. */
function missingSide(list: Exercise[], e: Exercise) {
  const same = list.filter((x) => splitSide(x.name).base === e.name);
  if (!same.length) return null;
  const first = splitSide(same[0].name).side;
  return first ? otherSide(first) : 'Right';
}

/** A row in the list: its line, and what its + says. */
export function addRow(list: Exercise[], e: Exercise) {
  const missing = missingSide(list, e);
  const line = exLine(e);
  return {
    detail: missing ? 'In this workout · ' + missing.toLowerCase() + ' side missing' : oneSided(e.name) ? 'Each side' + (line ? ' · ' + line : '') : line,
    addAria: missing ? 'Add the ' + missing.toLowerCase() + ' side of ' + e.name : 'Add ' + e.name + ' to workout',
  };
}

/** Adds it to the end of the list (both sides for one done a side at a time), or, when the workout has it once, its
 * other side right after it, with the same numbers (the first labeled Left if it had no side). Null when it can't go
 * in again. */
export function addTo(list: Exercise[], e: Exercise): { list: Exercise[]; text: string } | null {
  const same = list.filter((x) => splitSide(x.name).base === e.name);
  if (same.length >= 2 || (same.length && !oneSided(e.name))) return null;
  const { id: _id, builtin: _b, ...plain } = e;
  if (!same.length) {
    const both = forWorkout(plain as Exercise);
    return { list: list.concat(both), text: e.name + (both.length > 1 ? ' added for the left and right sides.' : ' added.') };
  }
  const first = same[0];
  const missing = missingSide(list, e) as 'Left' | 'Right';
  const firstName = splitSide(first.name).side ? first.name : withSide(e.name, 'Left');
  const copy: Exercise = { ...first, name: withSide(e.name, missing), id: undefined };
  const out: Exercise[] = [];
  for (const x of list) {
    out.push(x === first ? { ...x, name: firstName } : x);
    if (x === first) out.push(copy);
  }
  return { list: out, text: e.name + ' added for the ' + missing.toLowerCase() + ' side.' };
}

/** "Browse the full Spellbook" (rule 18): whether the workout already has all of an exercise, for the Spellbook's "In
 * workout". A side counts as the exercise itself; one done on each side is only all there with both sides (or as one
 * plain row, from before it went in twice). */
export function allIn(names: string[], name: string) {
  const have = names.filter((n) => splitSide(n).base === name);
  return have.length > 0 && (!oneSided(name) || have.length >= 2 || have.some((n) => !splitSide(n).side));
}

/** What coming back from the Spellbook says: "“Row” added (left and right sides). Save to keep it." */
export const browsedText = (name: string, count: number) => '“' + name + '” added' + (count > 1 ? ' (left and right sides)' : '') + '. Save to keep it.';
