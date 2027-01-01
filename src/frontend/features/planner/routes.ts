// Each nav item has its own address. The planner stays mounted as you move between them, so the address follows the
// screen, and the screen follows the address when you use Back and Forward or open a link.

export const TAB_PATHS = {
  calendar: '/calendar',
  chronicle: '/chronicle',
  arsenal: '/spellbook',
  progress: '/progress',
  profile: '/profile',
} as const;

// The old Coach page address, kept so a saved link still opens Progress.
export const COACH_PATH = TAB_PATHS.progress + '/coach';
// The numbers behind the check-in (Lifts, What you stuck with, Muscles, Effort, Past check-ins), a page of Progress's.
export const NUMBERS_PATH = TAB_PATHS.progress + '/numbers';
// Settings is a page of Profile's, with its own address under it.
export const SETTINGS_PATH = TAB_PATHS.profile + '/settings';
// So is the list of every program run, with a page for each.
export const RUNS_PATH = TAB_PATHS.profile + '/programs';
// And every achievement.
export const ACHIEVEMENTS_PATH = TAB_PATHS.profile + '/achievements';
// And the Starbook, Moonwalk's collection.
export const STARBOOK_PATH = TAB_PATHS.profile + '/starbook';
// And the Charm Table, where charms are crafted.
export const CHARMS_PATH = TAB_PATHS.profile + '/charms';
// And the quests (this week's and all time), and the bosses, each from its Profile row.
export const QUESTS_PATH = TAB_PATHS.profile + '/quests';
export const BOSSES_PATH = TAB_PATHS.profile + '/bosses';

const CALENDAR = ['day', 'rest', 'edit', 'detail'];
const ARSENAL = ['arsenal', 'template', 'exercise', 'exerciseEdit', 'program', 'programEdit', 'programScan'];

/**
 * The address a screen belongs to, or null for screens inside a flow (the entry form, the picker) that keep the
 * address of wherever they were opened from.
 */
export function pathForScreen(screen: string): string | null {
  if (CALENDAR.includes(screen)) return TAB_PATHS.calendar;
  if (screen === 'diaryList') return TAB_PATHS.chronicle;
  if (ARSENAL.includes(screen)) return TAB_PATHS.arsenal;
  if (screen === 'summary') return TAB_PATHS.progress;
  if (screen === 'coach') return COACH_PATH;
  if (screen === 'numbers') return NUMBERS_PATH;
  if (screen === 'profile') return TAB_PATHS.profile;
  if (screen === 'settings') return SETTINGS_PATH;
  if (screen === 'programRuns') return RUNS_PATH;
  if (screen === 'achievements') return ACHIEVEMENTS_PATH;
  if (screen === 'starbook') return STARBOOK_PATH;
  if (screen === 'charms') return CHARMS_PATH;
  if (screen === 'quests') return QUESTS_PATH;
  if (screen === 'bosses') return BOSSES_PATH;
  return null;
}

type RouteState = {
  screen: string;
  creating?: boolean;
  newFrom?: string | null;
  templateId?: string | null;
  exerciseId?: string | null;
  editTemplate?: string | null;
  entryId?: string | null;
  editId?: string | null;
  programId?: string | null;
  runId?: string | null;
};

// The Spellbook's own pages: a saved workout, and an exercise. Back and Forward step through them, and a reload or a
// link opens the same one.
const workoutPath = (id: string) => TAB_PATHS.arsenal + '/workouts/' + encodeURIComponent(id);
const exercisePath = (id: string) => TAB_PATHS.arsenal + '/exercises/' + encodeURIComponent(id);
const programPath = (id: string) => TAB_PATHS.arsenal + '/programs/' + encodeURIComponent(id);
// A session on the calendar, and its editor. A reload of either reopens the session; an editor's draft is kept on the
// phone and opened again from there (see editor/draftKeep.ts).
const sessionPath = (id: string) => TAB_PATHS.calendar + '/sessions/' + encodeURIComponent(id);

/**
 * The address the planner's current state belongs to. The same as pathForScreen, except that the Spellbook's own
 * flows stay under /spellbook: a saved workout or exercise has its own address (editing one keeps it), and creating a
 * workout from the Spellbook stays at /spellbook, since it is the Spellbook's flow, not the calendar's.
 */
export function pathForState(state: RouteState): string | null {
  if (state.screen === 'edit' && state.editTemplate) return workoutPath(state.editTemplate) + '/edit';
  if (state.screen === 'edit' && state.creating && state.newFrom === 'arsenal') return TAB_PATHS.arsenal;
  if (state.screen === 'edit' && !state.creating && state.editId) return sessionPath(state.editId) + '/edit';
  if (state.screen === 'detail' && state.entryId) return sessionPath(state.entryId);
  if (state.screen === 'template' && state.templateId) return workoutPath(state.templateId);
  if (state.screen === 'exercise' && state.exerciseId) return exercisePath(state.exerciseId);
  if (state.screen === 'exerciseEdit' && state.exerciseId) return exercisePath(state.exerciseId) + '/edit';
  if (state.screen === 'program' && state.programId) return programPath(state.programId);
  if (state.screen === 'programEdit' && state.programId) return programPath(state.programId) + '/edit';
  if (state.screen === 'programRun' && state.runId) return RUNS_PATH + '/' + encodeURIComponent(state.runId);
  return pathForScreen(state.screen);
}

/** What an address opens: its screen, and for a session or a Spellbook page, which one. An editor's address opens the
 * page it edits, since a draft doesn't survive a reload. */
export function stateForPath(path: string): Record<string, string> | null {
  const m = /^\/spellbook\/(workouts|exercises|programs)\/([^/]+)(\/edit)?\/?$/.exec(path);
  if (m) {
    const id = decodeURIComponent(m[2]);
    // A program's editor keeps nothing unsaved (each change saves as it's made), so its address reopens it.
    if (m[1] === 'programs') return m[3] ? { screen: 'programEdit', programId: id } : { screen: 'program', programId: id };
    return m[1] === 'workouts' ? { screen: 'template', templateId: id } : { screen: 'exercise', exerciseId: id };
  }
  const r = /^\/profile\/programs\/([^/]+)\/?$/.exec(path);
  if (r) return { screen: 'programRun', runId: decodeURIComponent(r[1]) };
  const s = /^\/calendar\/sessions\/([^/]+)(\/edit)?\/?$/.exec(path);
  if (s) return { screen: 'detail', entryId: decodeURIComponent(s[1]), seg: 'Day' };
  const screen = screenForPath(path);
  return screen ? { screen } : null;
}

/** The screen an address opens. The calendar opens on the Day view. */
export function screenForPath(path: string): string | null {
  switch (path) {
    case TAB_PATHS.calendar:
      return 'day';
    case TAB_PATHS.chronicle:
      return 'diaryList';
    case TAB_PATHS.arsenal:
      return 'arsenal';
    case TAB_PATHS.progress:
      return 'summary';
    // The Coach page folded into Progress; its old address opens Progress.
    case COACH_PATH:
      return 'summary';
    case NUMBERS_PATH:
      return 'numbers';
    case TAB_PATHS.profile:
      return 'profile';
    case SETTINGS_PATH:
      return 'settings';
    case RUNS_PATH:
      return 'programRuns';
    case ACHIEVEMENTS_PATH:
      return 'achievements';
    case STARBOOK_PATH:
      return 'starbook';
    case CHARMS_PATH:
      return 'charms';
    case QUESTS_PATH:
      return 'quests';
    case BOSSES_PATH:
      return 'bosses';
    default:
      return null;
  }
}
