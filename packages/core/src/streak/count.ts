// Counting a streak. Only days with something planned are listed (rest days neither add to a streak nor break it),
// oldest first. A day a shield or charm covers neither adds nor breaks; a day not all done breaks it.

/** One planned day, as the streak sees it. */
export type StreakDay = { complete: boolean; covered: boolean; today: boolean };

/** The streak running now: the complete days back from today. Today counts once it's cleared; while it's still
 * open it neither adds nor breaks. */
export function currentStreak(days: StreakDay[]): number {
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i];
    if (d.covered || (d.today && !d.complete)) continue;
    if (d.complete) streak++;
    else break;
  }
  return streak;
}

/** The longest run of complete days ever, today's included. */
export function longestStreak(days: StreakDay[]): number {
  let longest = 0,
    run = 0;
  days.forEach((d) => {
    if (d.covered) return;
    if (d.complete) {
      run++;
      longest = Math.max(longest, run);
    } else run = 0;
  });
  return longest;
}
