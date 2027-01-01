import { colors } from '@moonshot/design-system/colors';
import { RANK_LADDER, type RankColor } from '@moonshot/core/constants';

// The web app's constants. Moonshot's shared words and numbers (months, quests, icon names, the rank ladder and its
// XP) live in the shared rules and are passed through here, so screens keep importing them from this file.
export * from '@moonshot/core/constants';

export const ACCENT = 'var(--color-accent)';
export const ICON_COLORS = [colors.accent, colors.periwinkle, colors.teal, colors.slate, colors.peach];

// How a rank is drawn: its badge (pill) and gem, in its own color's tokens.
const rankLook = (color: RankColor) =>
  color === 'gem'
    ? { pill: { background:'var(--gradient-gem)', color:'var(--color-surface)', boxShadow:'0 2px 8px color-mix(in srgb, var(--color-accent) var(--alpha-4), transparent)' }, gem: 'white' }
    : {
        // Slate has no deep shade: its own color is the text on its tint, as for the original slate tier.
        pill: { background: `var(--color-${color}-tint)`, color: color === 'slate' ? 'var(--color-slate)' : `var(--color-${color}-deep)` },
        gem: `var(--color-${color})`,
      };
type Rank = { name: string; next: string; pill: Record<string, string>; gem: string };
export const RANKS: Rank[] = RANK_LADDER.map(({ name, next, color }) => ({ name, next, ...rankLook(color) }));

// Overlay state the edit screens accumulate; once a save lands in the database it is dropped.
export const EDIT_OVERLAYS = { renames:null, fields:null, removed:null, icons:null, iconColors:null, exIcons:null,
  extra:null, repeat:false, repeatDays:null, repeatWeeks:null, rDist:null, rElev:null, rHrs:null, rMins:null, rZone:null, rRun:null,
  aDist:null, aElev:null, aHrs:null, aMins:null, editKey:null, editId:null, pendingNav:null, notes:null, editDone:null,
  logDone:null, exOrder:null, exRenames:null, workoutKinds:null, warmups:null, retype:null,
  undoRemove:null, addNote:null, sideSplit:null, copyOn:null, copyDates:null, copyWeek:null, copyAsk:null,
  exExpanded:null, exSheetSnap:null };

// Leaves the new-workout form: nothing of it carried into the next one.
export const NEW_WORKOUT_CLEARED = { creating:false, newType:null, newName:'', newFrom:null, schedule:null };
// Leaves the exercise form without saving.
export const EX_DRAFT_CLEARED = { exDraft:null, exDraftOrig:null, exEditNav:false, exCopy:false };

// Where Back goes from a screen with nothing before it: its section's own page (the calendar otherwise).
export const HOME_OF: Record<string, 'arsenal' | 'diaryList' | 'profile' | 'summary'> = {
  numbers: 'summary',
  settings: 'profile',
  template: 'arsenal',
  exercise: 'arsenal',
  exerciseEdit: 'arsenal',
  program: 'arsenal',
  programEdit: 'arsenal',
  programScan: 'arsenal',
  programRuns: 'profile',
  programRun: 'profile',
  achievements: 'profile',
  quests: 'profile',
  bosses: 'profile',
  starbook: 'profile',
  charms: 'profile',
  diary: 'diaryList',
  newEntry: 'diaryList',
};

/** What Back says from a screen with nothing before it: its section's name ("Progress"), or Calendar. */
export const homeLabel = (screen: string) =>
  ({ arsenal: 'Spellbook', diaryList: 'Chronicle', profile: 'Profile', summary: 'Progress' })[HOME_OF[screen] as string] || 'Calendar';
