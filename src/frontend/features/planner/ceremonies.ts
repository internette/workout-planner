// When ceremonies (a new rank, a boss appearing or beaten, new achievements) may play: ranks-and-rewards spec, rule 21b.

/** What the planner knows about the workout right now. */
export interface CeremonyMoment {
  /** A workout's clock, a rest or a timed set is counting. */
  timerRunning: boolean;
  /** A workout is under way: its clock kept, running or paused, until Finish records it (the Finish sheet included). */
  workoutLive: boolean;
  /** The screen on show. */
  screen: string;
}

/**
 * True while ceremonies wait: during a workout, and on the writing page (How did that feel?) right after Finish, so
 * they play once it's over, on Workout sealed, rather than over the set card.
 */
export const ceremoniesWait = (m: CeremonyMoment) => m.timerRunning || m.workoutLive || m.screen === 'newEntry';
