import type { Entry, Exercise } from '@/frontend/data/plannerData';
import { sameExercise } from '@/frontend/shared/sides';

// Save set's "Use in later workouts too" (docs/specs/live-workout.md rule 28b): the program's later workouts a set's
// change would reach, worked out from the plan already loaded, so the switch can say how many without asking the
// server. The same sessions the save changes: the run's sessions from this one's day (or today, if later) on, not done,
// that have the exercise.

/** A session on the calendar, as the planner's model lists them. */
export interface DaySession {
  iso: string;
  av: Pick<Entry, 'id' | 'exKey' | 's' | 'program'>;
}

/** How many of the program's later workouts have this exercise, and the day of the last (none outside a program). */
export function laterWorkouts(
  sessions: DaySession[],
  exercisesOf: (exKey: string) => Pick<Exercise, 'name' | 'sets'>[],
  at: DaySession,
  name: string,
  todayIso: string,
): { count: number; last: string | null } {
  const run = at.av.program && at.av.program.runId;
  if (!run) return { count: 0, last: null };
  const from = at.iso > todayIso ? at.iso : todayIso;
  const hit = sessions
    .filter(
      (x) =>
        x.av.program?.runId === run &&
        x.av.id !== at.av.id &&
        x.iso >= from &&
        x.av.s !== 'c' &&
        exercisesOf(x.av.exKey).some((e) => sameExercise(e.name, name)),
    )
    .map((x) => x.iso)
    .sort();
  return { count: hit.length, last: hit.length ? hit[hit.length - 1] : null };
}
