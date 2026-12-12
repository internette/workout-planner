import type { FinishRecap, FinishWrite } from '@/frontend/features/planner/store/state';

// What comes after Save on the Finish sheet: straight to writing about the workout, then its celebration.
// docs/specs/live-workout.md rule 37 and docs/specs/chronicle.md rule 6.

/** Where Save on the Finish sheet goes, once the finish is saved. Null: stay on the workout page with a notice. */
export function afterFinish(o: {
  id: string;
  /** What was done, in a line: "9 sets in 32 min, a new best on Bench Press." */
  line: string;
  /** Correcting a time already recorded, not finishing. */
  correcting: boolean;
  /** Still on that workout's page when the save landed. */
  onPage: boolean;
  /** The workout already has a Chronicle entry. */
  hasEntry: boolean;
}) {
  if (o.correcting || !o.onPage) return null;
  // Already written about (finished, reopened, finished again): on to the celebration, with the entry to read.
  if (o.hasEntry) return celebrate({ id: o.id, line: o.line }, true);
  return {
    screen: 'diary' as const,
    diaryFrom: 'day' as const,
    diaryEdit: false,
    mood: null,
    rpe: null,
    entryNote: null,
    entryMarkDone: null,
    finishRecap: null,
    finishWrite: { id: o.id, line: o.line },
  };
}

/** The workout's celebration ("Workout sealed"), written about or not. */
export function celebrate(w: FinishWrite, wrote: boolean) {
  const finishRecap: FinishRecap = { id: w.id, line: w.line, wrote };
  return { screen: 'saved' as const, finishRecap, finishWrite: null };
}

/** Skip for now (or Back with nothing written) on the writing page reached from Finish. */
export function skipWriting(w: FinishWrite) {
  return { ...celebrate(w, false), mood: null, rpe: null, entryNote: null, diaryEdit: false };
}

/** The writing page was reached from Finish for this entry, and it has no entry yet. */
export function fromFinish(w: FinishWrite | null | undefined, entryKey: string, hasEntry: boolean): w is FinishWrite {
  return !!w && w.id === entryKey && !hasEntry;
}
