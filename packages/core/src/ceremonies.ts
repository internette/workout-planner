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

export type Ceremony = 'rank' | 'boss' | 'achievements';

/**
 * Whether a ceremony found now opens on its own (rule 21c). On Workout sealed, right after a workout, only a new rank
 * plays; a boss and new achievements are listed there under What you earned instead. Anywhere else, all of them play.
 */
export const ceremonyPlays = (kind: Ceremony, onSealed: boolean) => kind === 'rank' || !onSealed;

/** What a workout earned, kept for Workout sealed's What you earned. */
export interface Earned {
  rank?: boolean;
  boss?: 'won' | 'appear';
  /** Each by name, and where it is in ACHIEVEMENTS when known (for its ceremony). */
  achievements?: { name: string; ix?: number }[];
}

/** A row of What you earned: what it says, and which ceremony or view it opens. */
export interface EarnedRow {
  key: Ceremony;
  title: string;
  meta: string;
}

/** What you earned, in the order the rows show: the rank, the boss, then the achievements. */
export function earnedRows(e: Earned, names: { rank: string; nextRank: string; boss: string }): EarnedRow[] {
  const rows: EarnedRow[] = [];
  if (e.rank && names.rank) rows.push({ key: 'rank', title: 'New rank: ' + names.rank, meta: names.nextRank ? 'On to ' + names.nextRank : 'See the ranks' });
  if (e.boss && names.boss)
    rows.push(e.boss === 'won' ? { key: 'boss', title: names.boss + ' beaten', meta: 'See your victory and loot' } : { key: 'boss', title: names.boss + ' appears', meta: 'See the battle ahead' });
  const a = e.achievements ?? [];
  if (a.length)
    rows.push({
      key: 'achievements',
      title: a.length === 1 ? 'New achievement' : a.length + ' achievements',
      meta: a[0].name + (a.length > 1 ? ', and ' + (a.length - 1) + ' more' : ''),
    });
  return rows;
}
