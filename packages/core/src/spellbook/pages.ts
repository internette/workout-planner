// The Spellbook's own pages, to read (docs/specs/spellbook.md, rules 7–8, 14 and 17): a workout, and an exercise with
// its History. Shared rules: the phone draws these pages from them, as the web's spellbook model does.

import { exLine, isTimed, needsLine } from '../helpers';
import { kitOf } from '../equipment';
import { splitSide } from '../sides';
import { historyFor } from '../session/setLog';
import type { BuiltinWorkout, Exercise, Model } from '../types';

export interface WorkoutPage {
  id: string;
  name: string;
  /** "Saved workout", "Built-in warm-up · stretch". */
  eyebrow: string;
  time: string;
  areas: string[];
  needs: string | null;
  ride: { stats: { label: string; value: string }[] } | null;
  exercises: { id: string; name: string; detail: string }[];
  notes: string;
  builtin: boolean;
  /** For a built-in one: what it says about changing it, and whether theirs by that name exists. */
  builtinNote: string;
  mine: { id: string; name: string } | null;
}

export function workoutPage(model: Model, id: string): WorkoutPage | null {
  const builtins = model.builtinWorkouts || [];
  const w = model.workouts.find((x) => x.id === id) || builtins.find((x) => x.id === id);
  if (!w) return null;
  const builtin = !!(w as BuiltinWorkout).builtin;
  const list: Exercise[] = builtin ? (w as BuiltinWorkout).list : model.EX[w.name] || [];
  const mine = builtin ? model.workouts.find((x) => x.name.trim().toLowerCase() === w.name.trim().toLowerCase()) || null : null;
  return {
    id: w.id,
    name: w.name,
    eyebrow:
      (builtin ? 'Built-in ' : 'Saved ') + [w.warmup && 'warm-up', w.stretch ? 'stretch' : w.yoga ? 'yoga' : !w.warmup && 'workout'].filter(Boolean).join(' · '),
    time: w.time,
    areas: w.areas || [],
    needs: w.kind === 'ride' ? null : needsLine(list),
    ride: w.ride
      ? {
          stats: [
            { label: 'Distance', value: w.ride.dist ? w.ride.dist + ' mi' : '—' },
            { label: 'Duration', value: w.time },
            { label: 'Elevation', value: w.ride.elev ? w.ride.elev + ' ft' : '—' },
            { label: 'Effort', value: w.ride.zone },
          ],
        }
      : null,
    exercises: list.map((e) => ({ id: e.id || e.name, name: e.name, detail: exLine(e, true) })),
    notes: w.notes || '',
    builtin,
    builtinNote: !builtin
      ? ''
      : mine
        ? 'You have “' + mine.name + '” in your workouts. Adding it to the calendar uses yours; open yours to change it.'
        : 'Built-in workouts can’t be changed. Add it to the calendar as it is (it’s saved to your workouts when you do), or copy it to make your own version to edit.',
    mine: mine ? { id: mine.id, name: mine.name } : null,
  };
}

export interface ExercisePage {
  id: string;
  name: string;
  builtin: boolean;
  stats: { label: string; value: string }[];
  areas: string[];
  /** What it needs, "Bodyweight" for nothing; null while it isn't known. */
  equipment: string[] | null;
  usedIn: { id: string; name: string }[];
  usedInNote: string;
  canDelete: boolean;
  /** Every session it was logged in, newest first: the latest five, or all of them. */
  history: { best: string; points: number[]; rows: { when: string; line: string; best: boolean }[]; total: number } | null;
}

export function exercisePage(model: Model, id: string, todayIso: string, showAll = false): ExercisePage | null {
  let ex: Exercise | null = null;
  let workout: { id: string; name: string } | null = null;
  for (const w of Object.keys(model.EX)) {
    const hit = (model.EX[w] || []).find((e) => e.id === id);
    if (hit) {
      ex = hit;
      const saved = model.workouts.find((x) => x.name === w);
      workout = saved ? { id: saved.id, name: saved.name } : null;
      break;
    }
  }
  if (!ex) ex = model.library.find((e) => e.id === id) || model.builtins.find((e) => e.id === id) || null;
  if (!ex) return null;
  const e = ex;
  const copiesIn =
    !workout && !e.builtin ? model.workouts.filter((w) => w.kind === 'lift' && w.exercises.some((n) => n.trim().toLowerCase() === e.name.trim().toLowerCase())) : [];
  const kit = kitOf(e);
  const all = historyFor(model.entries, model.setLog, splitSide(e.name).base, todayIso);
  const best = all.reduce<number | null>((m, h) => (h.top != null && (m == null || h.top > m) ? h.top : m), null);
  const bestIso = best == null ? '' : (all.find((h) => h.top === best) || { iso: '' }).iso;
  return {
    id: e.id || e.name,
    name: e.name,
    builtin: !!e.builtin,
    stats: [
      { label: isTimed(e.sets) ? 'SETS × TIME' : 'SETS × REPS', value: e.sets },
      ...(e.band && e.weight === '—' ? [] : [{ label: 'Weight', value: e.weight }]),
      ...(e.band ? [{ label: 'Band', value: e.band.replace(/ band$/, '') }] : []),
      { label: 'Rest', value: e.rest },
    ],
    areas: e.areas || [],
    equipment: kit ? (kit.length ? kit : ['Bodyweight']) : null,
    usedIn: workout ? [workout] : copiesIn.map((w) => ({ id: w.id, name: w.name })),
    usedInNote: !workout && copiesIn.length ? 'Each workout has its own copy, so changing this one doesn’t change them.' : '',
    canDelete: !e.builtin && !workout,
    history: all.length
      ? {
          best: best == null ? '' : 'Best ' + best + ' lb',
          points: all
            .slice(0, 12)
            .map((h) => h.top)
            .filter((t): t is number => t != null)
            .reverse(),
          rows: (showAll ? all : all.slice(0, 5)).map((h) => ({ when: h.when, line: h.line, best: h.iso === bestIso })),
          total: all.length,
        }
      : null,
  };
}
