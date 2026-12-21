// Words for Progress's three parts (docs/specs/progress.md, How it works, and Readiness rule 19).

/** The Look back card's line under The numbers: what that page holds. */
export function numbersMeta(coach: boolean): string {
  return coach ? 'Bests, all time, lifts, muscles, effort' : 'Bests, all time, what you stuck with';
}

/** A readiness row's one line under its name: the date line for a check with a date, otherwise what's next. */
export function checkRowLine(c: { when?: string | null; line: string }): string {
  return c.when ? c.when : c.line;
}
