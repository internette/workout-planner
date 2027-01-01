// Move up (docs/specs/progress.md, Readiness, rule 24): a ready step's exercises swapped for the next step's, or a
// heavier weight set, in a workout and every later planned one. Done sessions, and earlier ones, keep what they had,
// as with the coach's changes (see coachChanges.ts). Each can be undone.

import type { Dose } from '@moonshot/core/skills';
import { doseSets, moveUpEdit } from '@/frontend/features/progress/moveUp';
import type { Exercise } from '@moonshot/core/types';
import { addToSessions, editSessions, patchSessions, removeFromSessions, spellbookExercise, upcomingWithExercise } from './coachChanges';
import { createLibraryExercise } from './exercises';
import { createWorkout } from './workouts';
import { ok } from './db';
import { supabase } from '../supabase';

/** The sessions from `fromIso` on, not done, holding any of these exercises. */
async function sessionsWith(names: string[], fromIso: string): Promise<string[]> {
  const hits = (await Promise.all(names.map((n) => upcomingWithExercise(n, fromIso)))).flat();
  return Array.from(new Set(hits.map((h) => h.entryId)));
}

/** A step's exercise as a workout holds it: the Spellbook's when it has one (with the step's sets), else a new one,
 * saved to the Spellbook too. */
async function exerciseFor(d: Dose, areas: string[], save: boolean): Promise<Exercise> {
  const sets = doseSets(d);
  const found = await spellbookExercise(d.exercise);
  if (found) return { ...found, sets, weight: found.weight && found.weight !== '—' ? found.weight : 'body' };
  const fresh: Exercise = { name: d.exercise, sets, weight: 'body', rest: '60 sec', i: 'h', areas, equipment: [] };
  if (!save) return fresh;
  const saved = await createLibraryExercise(fresh);
  return { ...fresh, name: saved.name };
}

/**
 * Swaps the `from` exercises for the `to` doses in each session from `fromIso` on that holds them, adding any the
 * Spellbook doesn't have (not on Undo, which swaps back). Returns the sessions changed.
 */
export async function swapStep(from: string[], to: Dose[], areas: string[], fromIso: string, undo = false): Promise<string[]> {
  const entryIds = await sessionsWith(from, fromIso);
  if (!entryIds.length) return [];
  const made = new Map<string, Exercise>();
  for (const d of to) made.set(d.exercise, await exerciseFor(d, areas, !undo));
  await editSessions(
    entryIds.map((entryId) => ({ entryId, key: '' })),
    fromIso,
    (rows) => {
      const edit = moveUpEdit(
        rows.map((r) => ({ id: r.id as string, name: r.name as string })),
        from,
        to,
        (d) => made.get(d.exercise) ?? { name: d.exercise, sets: doseSets(d), weight: 'body', rest: '60 sec', i: 'h', areas },
      );
      return edit ? { update: edit.update, removeIds: edit.removeIds, add: edit.add as Exercise[], order: edit.order } : null;
    },
  );
  return entryIds;
}

/** Sets a heavier weight on an exercise in each session from `fromIso` on. Returns each session's weight before, for
 * Undo. */
export async function setWeight(exercise: string, pounds: number, fromIso: string): Promise<{ entryId: string; weight: string }[]> {
  const hits = await upcomingWithExercise(exercise, fromIso);
  const before = Array.from(new Map(hits.map((h) => [h.entryId, { entryId: h.entryId, weight: h.exercise.weight }])).values());
  await patchSessions(
    exercise,
    before.map((b) => ({ entryId: b.entryId, patch: { weight: pounds + ' lb' } })),
    fromIso,
  );
  return before;
}

/** Undo for setWeight: each session's weight as it was. */
export async function restoreWeights(exercise: string, before: { entryId: string; weight: string }[], fromIso: string) {
  await patchSessions(exercise, before.map((b) => ({ entryId: b.entryId, patch: { weight: b.weight } })), fromIso);
}

/** Build my prep's Add to my plan (coach spec, rule 43): each exercise, from the Spellbook with the coach's sets, put at
 * the end of its planned workouts where it isn't there already. */
export async function addPrep(items: { exercise: string; sets: string; entryIds: string[] }[], todayIso: string) {
  for (const x of items) {
    if (!x.entryIds.length) continue;
    const found = await spellbookExercise(x.exercise);
    const ex: Exercise = found ? { ...found, sets: x.sets } : { name: x.exercise, sets: x.sets, weight: 'body', rest: '60 sec', i: 'h', areas: [] };
    await addToSessions(ex, x.entryIds, todayIso);
  }
}

/** Undo for addPrep. */
export async function removePrep(items: { exercise: string; entryIds: string[] }[], todayIso: string) {
  for (const x of items) if (x.entryIds.length) await removeFromSessions(x.exercise, x.entryIds, todayIso);
}

/** A Trial on the calendar (Progress spec, rule 27): a one-off workout of its own on that day, kept out of the
 * Spellbook's workouts like a session's own copy. Returns its session. */
export async function scheduleTrial(name: string, exercises: { name: string; sets: string; weight: string }[], iso: string): Promise<string | null> {
  const list: Exercise[] = [];
  for (const e of exercises) {
    const found = await spellbookExercise(e.name);
    list.push(found ? { ...found, sets: e.sets, weight: e.weight } : { name: e.name, sets: e.sets, weight: e.weight, rest: '90 sec', i: 'h', areas: [] });
  }
  const { entryId, workoutId } = await createWorkout({
    name,
    isRide: false,
    durationMinutes: 15,
    ride: null,
    icon: null,
    iconColor: null,
    exercises: list,
    dates: [iso],
    repeatDays: [],
    notes: 'A short test: give each set your best. Quick checks are asked when you finish.',
  });
  await ok(supabase.from('workouts').update({ archived: true }).eq('id', workoutId));
  return entryId;
}
