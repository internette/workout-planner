// Words for Progress's three parts (docs/specs/progress.md, How it works, and Readiness rule 19).

/** The Look back card's line under The numbers: what that page holds. */
export function numbersMeta(coach: boolean): string {
  return coach ? 'Bests, all time, lifts, muscles, effort' : 'Bests, all time, what you stuck with';
}

/** A readiness row's one line under its name: the date line for a check with a date, otherwise what's next. */
export function checkRowLine(c: { when?: string | null; line: string }): string {
  return c.when ? c.when : c.line;
}

/** The streak's title at the top of the week card (rule 2): "18 day streak". */
export function streakTitle(count: number, unit: string): string {
  return count + ' ' + unit + ' streak';
}

/** Your week's cards (rules 16 and 17): whether This week shows, and which card the streak sits at the top of. Nothing
 * planned this week means no This week card, and the streak stands alone. */
export function weekCards(x: { review: boolean; showThisWeek: boolean; plannedThisWeek: boolean }): {
  thisWeek: boolean;
  streakIn: 'review' | 'week' | 'alone';
} {
  const thisWeek = x.showThisWeek && x.plannedThisWeek;
  return { thisWeek, streakIn: x.review ? 'review' : thisWeek ? 'week' : 'alone' };
}

/** This week in one line (docs/specs/progress.md rule 35): done, partly done and not done for days gone by, then
 * to go. Partly and not done only show when there are some. Not done, not "missed", as the Calendar says it. */
export function weekLine(done: number, partly: number, notDone: number, toGo: number) {
  return [
    { n: done, label: 'done' },
    ...(partly ? [{ n: partly, label: 'partly' }] : []),
    ...(notDone ? [{ n: notDone, label: 'not done' }] : []),
    { n: toGo, label: 'to go' },
  ];
}
