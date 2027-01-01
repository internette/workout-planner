// A program the coach wrote (docs/specs/coach.md, "The program wizard", rule 32) as the app saves it: blocks of workout
// copies on their weekdays, the way a built-in or shared program is copied in. No database calls here.

import { DEFAULT_ZONE } from '@moonshot/core/planDraft';
import type { DraftExercise, DraftWorkout, ProgramDraft } from '@moonshot/core/programDraft';
import type { Exercise } from '@moonshot/core/types';
import { draftExercises, draftShape } from '@moonshot/core/assistant/programLook';

// Moved to the shared code, for the phone's look-over too.
export { draftExercises, draftShape };
import type { WorkoutCopy } from '@/frontend/data/planner/programs';

export type DraftBlockCopy = { name: string; weeks: number; byWeek?: boolean; workouts: { days: number[]; week?: number | null; workout: WorkoutCopy }[] };

/** A draft workout as a copy for a block; weighted lifts `addLb` heavier (a later week of a week-by-week block). */
export function draftWorkoutCopy(w: DraftWorkout, addLb = 0): WorkoutCopy {
  const distance = w.kind !== 'lift';
  return {
    name: w.name,
    isRide: distance,
    minutes: w.minutes,
    ride: distance ? { dist: '', elev: '', zone: DEFAULT_ZONE, ...(w.kind === 'run' ? { run: true } : {}) } : null,
    icon: null,
    iconColor: null,
    notes: w.notes,
    warmup: w.warmup,
    stretch: w.stretch,
    yoga: w.yoga,
    exercises: w.exercises.flatMap((e) => draftExercises(e, addLb)),
  };
}

/**
 * The draft's blocks, ready to save: each workout once per block with the weekdays it falls on. A block that goes week
 * by week has a copy of each workout for every week, its weighted lifts `climb_lb` heavier every `climb_every` weeks.
 */
export function draftBlocks(draft: ProgramDraft): DraftBlockCopy[] {
  const byName = new Map(draft.workouts.map((w) => [w.name, w]));
  return draft.blocks.map((b) => {
    const names = Array.from(new Set(b.days.flatMap((d) => d.workouts)));
    const daysOf = (n: string) => b.days.filter((d) => d.workouts.includes(n)).map((d) => d.day);
    const weeks = b.by_week ? Array.from({ length: b.weeks }, (_, i) => i + 1) : [null];
    return {
      name: b.name,
      weeks: b.weeks,
      ...(b.by_week ? { byWeek: true } : {}),
      workouts: weeks.flatMap((week) =>
        names
          .filter((n) => byName.has(n))
          .map((n) => ({
            days: daysOf(n),
            week,
            workout: draftWorkoutCopy(byName.get(n)!, week ? b.climb_lb * Math.floor((week - 1) / Math.max(1, b.climb_every)) : 0),
          })),
      ),
    };
  });
}

/** Exercises new to the person, once each by name, to save to their Spellbook before the program. */
export function draftNewExercises(draft: ProgramDraft): Exercise[] {
  const seen = new Set<string>();
  return draft.workouts
    .flatMap((w) => w.exercises)
    .filter((e) => e.new && !seen.has(e.name.toLowerCase()) && !!seen.add(e.name.toLowerCase()))
    .map((e) => draftExercises({ ...e, each_side: false })[0]);
}
