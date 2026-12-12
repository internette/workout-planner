// Which of the weekly check-in's suggestions the card shows (docs/specs/coach.md, rule 7, "Done suggestions go").
// A suggestion is done once its change was made from the card, or once the plan already does what it says, however
// it got there. Done ones leave the card, except a change made during this visit, which keeps its Undo in place until
// leaving Progress. Suggestions set aside with Not now are left out whatever they are.

/** What the card knows about one suggestion. */
export type SuggestionFacts = {
  kind: string;
  /** Its change was made from the card (kept on this device for the week). */
  applied: boolean;
  /** …and that happened during this visit to Progress. */
  appliedNow: boolean;
  /** For a change the card can make: working it out found the plan already has it (or nothing left to move). */
  alreadyInPlan: boolean;
  /** For a lighter week: that week is already a lighter week. */
  lighterTaken: boolean;
  /** For a swap: the exercise to swap out is in no upcoming workout any more. */
  swapGone: boolean;
};

export function isDone(f: SuggestionFacts): boolean {
  if (f.kind === 'keep') return false;
  if (f.applied) return true;
  if (f.kind === 'lighter_week') return f.lighterTaken;
  if (f.kind === 'swap') return f.swapGone;
  return f.alreadyInPlan;
}

/**
 * The suggestions to list, by index, and the done ones folded away ("N done · Show"). `showDone` brings the folded ones
 * back. `allDone` is true when there were suggestions and none is left to act on.
 */
export function arrangeSuggestions(
  facts: SuggestionFacts[],
  hidden: number[],
  showDone: boolean,
): { shown: number[]; folded: number[]; allDone: boolean } {
  const shown: number[] = [];
  const folded: number[] = [];
  facts.forEach((f, i) => {
    if (hidden.includes(i)) return;
    if (isDone(f) && !f.appliedNow) {
      folded.push(i);
      if (!showDone) return;
    }
    shown.push(i);
  });
  // Nothing left to act on: every suggestion still out is done or a "keep it", and at least one was done.
  const out = facts.filter((_, i) => !hidden.includes(i));
  const allDone = out.some(isDone) && out.every((f) => f.kind === 'keep' || isDone(f));
  return { shown, folded, allDone };
}
