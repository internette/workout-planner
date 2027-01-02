import type { Exercise } from '@moonshot/core/types';

// An exercise's "Add to workout" (spellbook spec, rule 12; phone-app rule 58): the exercise page picks the workout,
// then opens its editor. This holds what the editor takes once it opens: which workout ('new' for New workout), what
// goes in, and what it says. The editor takes it once; anything else opening the editor finds nothing here.

export interface AddTo {
  to: string;
  items: Exercise[];
  notice: string;
}

let waiting: AddTo | null = null;

export const setAddTo = (a: AddTo | null) => {
  waiting = a;
};

/** What's waiting for the editor of `to`, taken so it goes in once. */
export const takeAddTo = (to: string): AddTo | null => {
  if (!waiting || waiting.to !== to) return null;
  const a = waiting;
  waiting = null;
  return a;
};
