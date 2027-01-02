// Add exercise's Create new in Edit (docs/specs/workout-editor.md, rule 19), as plain data for the phone: the form
// starts at 3 × 10 with 60 sec rest and no weight; Reps or a Time per set; target areas; Each side, guessed from the
// name until switched; and what it needs before "Add to workout" works, in the web editor's words. Adding it puts it
// in the workout (both sides for one done a side at a time), as the web's editor does.

import { countsOk, joinSetsReps, joinSetsTime, withLb, withSec } from '../helpers';
import { forWorkout, oneSided, splitSide } from '../sides';
import { TARGET_AREAS } from '../equipmentList';
import type { Exercise } from '../types';

export interface NewDraft {
  name: string;
  sets: string;
  reps: string;
  /** A time per set, in seconds, when it's counted by time; undefined for reps. */
  time: string | undefined;
  weight: string;
  rest: string;
  areas: string[];
  /** "Each side" as switched by hand; null until then (guessed from the name). */
  sided: boolean | null;
  /** Muscles picked under the areas (kept once the muscles migration has run); none picked saves as null. */
  muscles?: string[];
  /** Its icon, by the key the database stores; the dumbbell until one is picked. */
  icon?: string;
}

/** The form as it opens: real values in its boxes, what it saves if left alone. A search with no match fills the name. */
export const newDraft = (name = ''): NewDraft => ({ name, sets: '3', reps: '10', time: undefined, weight: '', rest: '60', areas: [], sided: null });

export const AREAS = TARGET_AREAS;

/** An area picked or unpicked. */
export const toggleArea = (d: NewDraft, area: string): NewDraft => ({ ...d, areas: d.areas.includes(area) ? d.areas.filter((a) => a !== area) : d.areas.concat(area) });

/** Each side: as switched, else guessed from the name. */
export const sidedOf = (d: NewDraft) => d.sided ?? oneSided(d.name);

/** "“Row” is already in this workout." when the workout has it (by its name without a side), else ''. */
export function inWorkout(d: NewDraft, list: Exercise[]) {
  const name = d.name.trim().toLowerCase();
  const hit = name ? list.find((e) => splitSide(e.name).base.trim().toLowerCase() === name) : null;
  return hit ? '“' + splitSide(hit.name).base + '” is already in this workout.' : '';
}

/** Why "Add to workout" can't work yet, or '' when it can. A name already in the workout says so on the field. */
export const draftProblem = (d: NewDraft) =>
  !d.name.trim()
    ? 'Name it to save it.'
    : !countsOk(d.sets, d.time ?? d.reps)
      ? d.time !== undefined
        ? 'Sets and time need to be at least 1.'
        : 'Sets and reps need to be at least 1.'
      : !d.areas.length
        ? 'Pick at least one target area.'
        : '';

/** The new exercise, put at the end of the workout (twice, Left and Right, for Each side), and what's said. Null when
 * it isn't ready. */
export function addNew(list: Exercise[], d: NewDraft, musclesReady = false): { list: Exercise[]; text: string } | null {
  if (draftProblem(d) || inWorkout(d, list)) return null;
  const item: Exercise = {
    name: d.name.trim(),
    sets: d.time !== undefined ? joinSetsTime(d.sets, d.time) : joinSetsReps(d.sets, d.reps) || '3 × 10',
    weight: withLb(d.weight) || '—',
    rest: withSec(d.rest) || '60 sec',
    i: d.icon || 'h',
    areas: d.areas,
    ...(musclesReady ? { muscles: d.muscles && d.muscles.length ? d.muscles : null } : {}),
  };
  const both = forWorkout(item, sidedOf(d));
  return { list: list.concat(both), text: item.name + (both.length > 1 ? ' added for the left and right sides.' : ' added.') };
}
