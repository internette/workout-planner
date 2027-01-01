// Edit's Save on a weak signal (workout editor spec, rules 35–39): what's kept on the phone for each choice, then sent,
// and the words around it. Shared by the web's editor and the phone's Edit; keeping and sending are each app's.

import type { Exercise, WorkoutEdit } from '../types';
import type { WeightChange } from '../plan/planTargets';
import type { Waiting } from '../offline/waiting';
import { entryPatch, workoutPatch } from '../plan/convert';

/** The notice after saving when it hasn't reached the server within a few seconds (rule 36). */
export const PHONE_SAVED = 'Saved on your phone. It’ll sync when you have signal.';

/** A change to the workout itself while this session's last change is still waiting (rule 38). */
export const UNSYNCED = 'Your last change to this workout hasn’t synced yet. Save this as “Only this workout”, or try again once it has.';

/** The session has a change waiting that shows it on a list of its own (a swap or an edit), which only exists on this
 * phone until it's sent. */
export const hasWaitingList = (w: Waiting | undefined) => !!(w?.swap || w?.template);

/**
 * What Save keeps on the phone for one session. `withList`: **Only this workout**, the session's own copy with exactly
 * the list the editor showed. `toWorkout`: **This one and the saved workout** or **This workout and later ones**, the
 * edit saved to the workout itself, with a program's weights to carry to its later workouts (`carry`). Neither: only
 * the session's own date (or ride logged).
 */
export function editWaiting(o: {
  edit: WorkoutEdit;
  list: Exercise[];
  todayIso: string;
  withList: boolean;
  toWorkout?: { carry?: { runId: string; weights: WeightChange[] } };
}): Waiting {
  const { edit, list, todayIso, withList, toWorkout } = o;
  const onEntry = entryPatch(edit);
  const carry = toWorkout?.carry;
  return {
    ...(withList ? { swap: list } : {}),
    ...(withList || Object.keys(onEntry).length ? { patch: { workout: withList ? workoutPatch(edit) : {}, entry: onEntry } } : {}),
    ...(toWorkout ? { template: { edit, todayIso, list, workout: workoutPatch(edit) } } : {}),
    ...(carry && carry.weights.length ? { spread: [{ runId: carry.runId, entryId: edit.entryId, todayIso, weights: carry.weights }] } : {}),
  };
}
