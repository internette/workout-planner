// A program in the shared format (sharedProgram.ts): what a link shows, and what a run keeps of its program as it was
// when it started.

import { typeIcon } from "./editor/icon";
import {
  SHARE_LIMITS,
  type SharedProgram,
  type SharedWorkout,
} from "./sharedProgram";
import type { Exercise, Program } from "./types";

/** An exercise as a shared program keeps it: only what it needs to be done again. */
export const plainExercise = (e: Exercise) => ({
  name: e.name,
  sets: e.sets,
  weight: e.weight,
  ...(e.band ? { band: e.band } : {}),
  rest: e.rest,
  i: e.i,
  areas: e.areas || [],
  ...(e.equipment !== undefined ? { equipment: e.equipment } : {}),
});

/** A program as it is now, to share: its blocks and their workouts. Notes only when included; the name only when shown. */
export function programSnapshot(
  program: Program,
  o: { notes: boolean; by: string | null },
): SharedProgram {
  const workouts: SharedWorkout[] = [];
  const blocks = program.blocks.map((b) => {
    // Week by week, each week's days on their own; the block's `days` are its first week's.
    const weeks: number[][][] = Array.from(
      { length: b.byWeek ? b.weeks : 1 },
      () => Array.from({ length: 7 }, () => []),
    );
    b.workouts.forEach((w) => {
      if (workouts.length >= SHARE_LIMITS.workouts) return;
      const ix = workouts.length;
      workouts.push({
        name: w.name,
        kind: w.kind,
        minutes: w.minutes,
        icon: w.icon || typeIcon(w.ride),
        iconColor: w.iconColor,
        notes: o.notes ? w.notes || "" : "",
        warmup: w.warmup,
        stretch: w.stretch,
        yoga: w.yoga,
        ride: w.ride
          ? {
              dist: w.ride.dist,
              elev: w.ride.elev,
              zone: w.ride.zone,
              ...(w.ride.run ? { run: true } : {}),
            }
          : null,
        exercises:
          w.kind === "ride"
            ? []
            : w.list.slice(0, SHARE_LIMITS.exercises).map(plainExercise),
      });
      const days = weeks[b.byWeek ? (w.week || 1) - 1 : 0];
      if (days) w.days.forEach((d) => days[d].push(ix));
    });
    return {
      name: b.name,
      weeks: b.weeks,
      days: weeks[0],
      ...(b.byWeek ? { byWeek: weeks } : {}),
    };
  });
  return { v: 2, by: o.by, workouts, blocks };
}
