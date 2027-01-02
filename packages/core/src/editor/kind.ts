// "What kind of workout?" and the Warm-up switch in Edit (docs/specs/workout-editor.md, rules 1–3), as plain data for
// the phone. A lift can become a stretch or yoga and back; it can't become a ride (a ride has a plan instead of
// exercises), so those are shown dimmed. Stretching, Yoga and Run/Walk show once the database has them. The words are
// the web's (features/editor/TypeChoiceCards.tsx, EditorScreen.tsx).

import type { WorkoutKind } from './save';

export type TypeValue = 'lift' | 'cycle' | 'stretch' | 'yoga' | 'run';
export interface TypeChoice {
  value: TypeValue;
  title: string;
  note: string;
  icon: string;
  /** What a lift becomes when it's picked, or null when a lift can't become it. */
  kind: WorkoutKind | null;
}

const ALL: TypeChoice[] = [
  { value: 'lift', title: 'Lifting', note: 'Build a list of exercises with sets, reps and weight.', icon: 'h', kind: 'main' },
  { value: 'cycle', title: 'Cycling', note: 'Set a distance, duration and target effort for the ride.', icon: 'bike', kind: null },
  { value: 'stretch', title: 'Stretching', note: 'A few held stretches, as a cool-down or on their own.', icon: 'lunge', kind: 'stretch' },
  { value: 'yoga', title: 'Yoga', note: 'A flow of poses, each held for a few breaths.', icon: 'flower', kind: 'yoga' },
  { value: 'run', title: 'Run/Walk', note: 'Set a distance, duration and target effort for the run or walk.', icon: 'run', kind: null },
];

/** The choices for a lift being edited, in the web's order, each with whether it can be picked. */
export const liftTypeChoices = (ready: { stretch: boolean; yoga: boolean; run: boolean }) =>
  ALL.filter((c) => (c.value === 'stretch' ? ready.stretch : c.value === 'yoga' ? ready.yoga : c.value === 'run' ? ready.run : true)).map((c) => ({ ...c, can: c.kind !== null }));

/** The choices for a ride or run being edited: it can become the other (rule 2), but not a lift, stretch or yoga. */
export const rideTypeChoices = (ready: { stretch: boolean; yoga: boolean; run: boolean }) =>
  liftTypeChoices(ready).map((c) => ({ ...c, can: c.value === 'cycle' || c.value === 'run' }));

/** A ride's type chip: "Cycling" or "Run/Walk". */
export const rideTypeChip = (run: boolean) => (run ? { label: 'Run/Walk', icon: 'run' } : { label: 'Cycling', icon: 'bike' });

/** The type chip beside the length: "Lifting", "Stretching" or "Yoga", and its icon. */
export const typeChip = (kind: WorkoutKind) => {
  const c = ALL.find((x) => x.kind === kind) as TypeChoice;
  return { label: c.title, icon: c.icon };
};

/** A workout's kind as saved. */
export const kindOf = (w: { stretch?: boolean; yoga?: boolean }): WorkoutKind => (w.stretch ? 'stretch' : w.yoga ? 'yoga' : 'main');

export const WARMUP_NOTE = 'Listed before the other workouts on its day, and tagged as a warm-up.';
