// The exercises in Edit (docs/specs/workout-editor.md, rules 7–9, 11–13 and 16), as plain data: an exercise's numbers
// in its sheet, with − and + and a box to type in; Counted by reps or time; a band's level; the two sides kept the same
// while "Same for both sides" is on; taking exercises out (with Undo) and moving them. The phone's Edit uses these; the
// web's editor keeps its changes in its own state, with the same steps (editor/steps.ts, weightSteps.ts).

import { bandLevelOf, bandWeight, takesWeight, usesBand, type BandLevel } from '../bands';
import { digitsOnly, holdInName, isTimed, joinSetsReps, joinSetsTime, numericOnly, setsRepsOk, splitSetsReps, withLb, withSec } from '../helpers';
import { pairName, splitSide } from '../sides';
import type { Exercise } from '../types';
import { stepWeight, weightStep } from '../weightSteps';
import { stepRestText, stepSetsText } from './steps';

export type NumberKey = 'weight' | 'reps' | 'time' | 'sets' | 'rest';

/** What an exercise's sheet shows: its numbers as boxes, and which boxes it has. */
export function sheetNumbers(e: Exercise) {
  const p = splitSetsReps(e.sets);
  const timed = isTimed(e.sets);
  const weighted = (takesWeight(e) || /\d/.test(e.weight || '')) && !timed;
  return {
    timed,
    weighted,
    /** − and + on the weight: 5 lb, or 10 on machines and cables. */
    step: weightStep(e),
    weight: numericOnly(e.weight),
    reps: p.reps,
    time: p.time,
    sets: p.sets,
    rest: digitsOnly(e.rest),
    /** Done with a band: its level (null for none picked yet). Undefined when it isn't done with a band. */
    band: usesBand(e) ? bandLevelOf(e.band) : undefined,
  };
}

/** Typed into a box: only numbers (and a point, for a weight) are kept. */
export function typeNumber(e: Exercise, key: NumberKey, text: string): Exercise {
  const p = splitSetsReps(e.sets);
  const timed = isTimed(e.sets);
  const n = digitsOnly(text);
  switch (key) {
    case 'weight':
      return { ...e, weight: withLb(numericOnly(text)) };
    case 'rest':
      return { ...e, rest: withSec(n) };
    case 'sets':
      return { ...e, sets: timed ? joinSetsTime(n, p.time) : joinSetsReps(n, p.reps) };
    case 'reps':
      return { ...e, sets: joinSetsReps(p.sets, n) };
    case 'time':
      return { ...e, sets: joinSetsTime(p.sets, n) };
  }
}

/** − (-1) or + (1) on a box (rule 9). */
export function stepNumber(e: Exercise, key: NumberKey, dir: 1 | -1): Exercise {
  if (key === 'weight') return { ...e, weight: withLb(stepWeight(numericOnly(e.weight), dir, weightStep(e))) };
  if (key === 'rest') return { ...e, rest: stepRestText(e.rest, dir) };
  return { ...e, sets: stepSetsText(e.sets, key, dir) };
}

/** Counted by reps or time (rule 11). Switched over, it starts from a usual amount: 10 reps, or 30 seconds. */
export function countBy(e: Exercise, by: 'reps' | 'time'): Exercise {
  const p = splitSetsReps(e.sets);
  if ((by === 'time') === isTimed(e.sets)) return e;
  return { ...e, sets: by === 'time' ? joinSetsTime(p.sets, '30') : joinSetsReps(p.sets, '10') };
}

/** A band's level, or none. */
export const withBand = (e: Exercise, level: BandLevel | null): Exercise => ({ ...e, band: level ? bandWeight(level) : '' });

/** Its other side in the list, when it's done on each side and both are there. */
export function partnerOf(list: Exercise[], name: string) {
  const pair = pairName(name);
  return pair ? list.find((x) => x.name === pair) || null : null;
}

const SIDE_FIELDS = ['sets', 'weight', 'rest', 'band'] as const;

/** "Same for both sides" (rule 12): until switched by hand, on while the two sides match, so sides saved with different
 * numbers stay so. `split` is the switch as set by hand (true for off), if it was. */
export function sidesSame(list: Exercise[], name: string, split: boolean | undefined) {
  const e = list.find((x) => x.name === name);
  const o = partnerOf(list, name);
  if (!e || !o) return false;
  return split === undefined ? SIDE_FIELDS.every((k) => (e[k] ?? '') === (o[k] ?? '')) : !split;
}

/** An exercise changed in its sheet: put back in the list, with its other side taking the same sets, weight, band and
 * rest while the two are kept the same. */
export function putChanged(list: Exercise[], name: string, now: Exercise, same: boolean): Exercise[] {
  const o = same ? partnerOf(list, name) : null;
  return list.map((x) => {
    if (x.name === name) return now;
    if (o && x.name === o.name) {
      const copy: Exercise = { ...x, sets: now.sets, weight: now.weight, rest: now.rest, areas: now.areas };
      if (now.band !== undefined) copy.band = now.band;
      if (now.muscles !== undefined) copy.muscles = now.muscles;
      return copy;
    }
    return x;
  });
}

/** What Remove says in the sheet: an exercise done on each side comes out with its other side, unless just this side
 * is asked for. */
export function removeWords(list: Exercise[], name: string) {
  const o = partnerOf(list, name);
  const { base, side } = splitSide(name);
  return o && side
    ? { label: 'Remove both sides', aria: 'Remove ' + base + ', both sides', sideLabel: 'Remove ' + side.toLowerCase() + ' side only', notice: 'Removed ' + base + ', both sides.', sideNotice: 'Removed ' + base + ', ' + side.toLowerCase() + ' side.' }
    : { label: 'Remove', aria: 'Remove ' + name, sideLabel: '', notice: 'Removed ' + name + '.', sideNotice: '' };
}

/** Exercises taken out, each with where it was, for Undo (rule 16). */
export type TakenOut = { e: Exercise; at: number }[];

export function takeOut(list: Exercise[], names: string[]): { list: Exercise[]; taken: TakenOut } {
  const taken = list.map((e, at) => ({ e, at })).filter((x) => names.includes(x.e.name));
  return { list: list.filter((e) => !names.includes(e.name)), taken };
}

/** Undo: the exercises go back where they were. */
export function putBack(list: Exercise[], taken: TakenOut): Exercise[] {
  const out = list.slice();
  for (const t of taken.slice().sort((a, b) => a.at - b.at)) out.splice(Math.min(t.at, out.length), 0, t.e);
  return out;
}

/** Moved to another place in the list (rule 13), and what's read out: "Row moved to 1 of 3." */
export function moveTo(list: Exercise[], name: string, to: number): { list: Exercise[]; announce: string } {
  const from = list.findIndex((e) => e.name === name);
  const at = Math.max(0, Math.min(list.length - 1, to));
  if (from === -1 || at === from) return { list, announce: '' };
  const out = list.filter((e) => e.name !== name);
  out.splice(at, 0, list[from]);
  return { list: out, announce: name + ' moved to ' + (at + 1) + ' of ' + list.length + '.' };
}

/** Rule 8: every exercise needs at least one set of at least one rep (or a time). What Save says about the first that
 * doesn't, if any: the web editor's words. */
export function countProblem(list: Exercise[]): string {
  const bad = list.find((e) => !setsRepsOk(e.sets, e.name));
  if (!bad) return '';
  return '“' + bad.name + (isTimed(bad.sets) ? '” needs at least 1 set and a time.' : holdInName(bad.name) ? '” needs at least 1 set.' : '” needs at least 1 set and 1 rep.');
}
