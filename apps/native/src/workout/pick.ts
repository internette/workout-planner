import type { Exercise } from '@moonshot/core/types';

// "Browse the full Spellbook" from Edit's Add exercise (workout editor spec, rule 18): Edit stays open underneath while
// the Spellbook picks for it. This holds what the Spellbook needs while it does: the workout's name ("Adding to …"),
// what's in it (for "In workout") and where the pick goes. Edit sets it before opening the Spellbook and it's cleared
// once an exercise goes in or the person goes back.

export interface Pick {
  title: string;
  names: () => string[];
  areas: string[];
  onPick: (e: Exercise) => void;
}

let current: Pick | null = null;

export const setPick = (p: Pick | null) => {
  current = p;
};
export const getPick = () => current;
