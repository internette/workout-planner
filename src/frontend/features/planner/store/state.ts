import type { Track } from '@/frontend/features/moonwalk/track';
import type { SetupDraft } from '@/frontend/features/setup/model';
import type { Exercise, SetLog } from '@/frontend/data/plannerData';
import type { Mood } from '@moonshot/design-system/icons';
import type { Check } from '@/frontend/features/progress/readiness';
import type { Dose } from '@/frontend/shared/skills';

// The planner's UI state: which screen is open, what's selected, and every form and panel's contents until they are
// saved. PlannerLogic holds it; the models read it as `st`. Maps keyed by "list key" belong to the workout being edited
// (a session's id, "tpl:<id>" for a saved workout, "__draft" for a new one), and "<list key>|<exercise name>" to one
// exercise in it.

export type Screen =
  | 'day'
  | 'rest'
  | 'edit'
  | 'detail'
  | 'diary'
  | 'diaryList'
  | 'newEntry'
  | 'saved'
  | 'summary'
  | 'profile'
  | 'settings'
  | 'arsenal'
  | 'template'
  | 'exercise'
  | 'exerciseEdit'
  | 'program'
  | 'programEdit'
  | 'programScan'
  | 'programRuns'
  | 'programRun'
  | 'achievements'
  | 'coach'
  | 'numbers'
  | 'starbook'
  | 'charms'
  | 'quests'
  | 'bosses';

export type PouchState = { entryId: string; finds: { id: number; isNew: boolean }[]; miles: number; ride: boolean };

export type CalendarView = 'Day' | 'Week' | 'Month';

/** A screen as Back returns to it. */
export type HistoryEntry = Partial<PlannerState>;

/** An exercise being edited on its own page: sets and reps in two boxes, the rest as shown. */
export interface ExerciseDraft {
  name: string;
  sets: string;
  reps: string;
  /** Seconds a set, for timed sets (a plank, a dead hang); missing when they're counted in reps. */
  time?: string;
  weight: string;
  band?: string;
  rest: string;
  i: string;
  areas: string[];
  equipment?: string[] | null;
  /** The muscles it works, under its areas; null until picked. Missing until the database has muscles. */
  muscles?: string[] | null;
}

/** A question the planner asks before doing something (delete, end a series, discard changes...). */
export interface ConfirmState {
  kind: string;
  title: string;
  body: string;
  label: string;
  cancelLabel?: string;
  /** The answer that keeps things as they are is the main button (leaving without saving is not a loss). */
  safe?: boolean;
  /** A switch in the dialog for part of what yes does, such as also removing a workout's upcoming sessions. */
  option?: { label: string; on: boolean };
  /** Its own action, run on yes, for a question that isn't one of the kinds the planner knows. */
  then?: () => void;
  // What the question is about, by kind.
  id?: string;
  day?: string;
  sid?: string;
  days?: number[]; // a weekly series' weekdays, for ending it
  name?: string;
  after?: Screen;
  /** How many sessions are still ahead (deleting a saved workout). */
  ahead?: number;
  /** Exercises only that workout has, kept as the person's own when it's deleted. */
  keepExercises?: Exercise[];
}

/** The Finish dialog: what a session actually took, as typed. */
export interface FinishState {
  wasRunning: boolean;
  correcting: boolean;
  ride: boolean;
  hrs: string;
  mins: string;
  dist: string;
  elev: string;
  /** Opened from the running clock (its time filled in), rather than to correct a time already logged. */
  fromTimer?: boolean;
  /** The time's hours and minutes opened to change, rather than the one line "Took 32 min". */
  editTime?: boolean;
  /** "I did it" on a missed workout: its sets were just logged as planned, and Cancel takes them back off. */
  didIt?: boolean;
  /** The time is the workout's planned length, not a clock's reading: said on its line. */
  planned?: boolean;
}

/** A workout just finished from its Finish sheet, for the celebration after it: what was done, in a line, and whether
 * the Chronicle entry was written with it. */
export interface FinishRecap {
  id: string;
  line: string;
  wrote: boolean;
}

/** Writing about a workout straight after Finish: which one, and what was done in a line. */
export interface FinishWrite {
  id: string;
  line: string;
}

/** How to save an edit to a saved workout or exercise: update it (and maybe its upcoming sessions), or save it as
 * new. A caller can bring its own `body` and `options` (the calendar does, for an edit to one session). */
export interface TemplateConfirm {
  /** Upcoming sessions the update could also change. */
  count: number;
  /** The workout's name (for an exercise, the workout it's in, if any). */
  name: string;
  /** How many sessions the workout has on the calendar. */
  sessions?: number;
  choice: 'update' | 'new';
  upcoming: boolean;
  /** The name for "Save as a new workout", while it's being typed. */
  copyName?: string;
  /** Editing an exercise: its name. */
  exercise?: string;
  /** Editing an exercise saved on its own: how many workouts hold their own copy of it. */
  copies?: number;
  body?: string;
  options?: { value: 'update' | 'new'; title: string; description: string }[];
  apply: (choice: 'update' | 'new', upcoming: boolean, copyName?: string) => void;
}

/** A rest counting down between sets: for which session, after which exercise, and when it ends. */
/** The next set's weight and reps, opened on the progress card to change before "Done set". */
export interface SetDraft {
  id: string; // the session
  name: string; // the exercise
  w: string; // pounds as typed ('' for none)
  r: string; // reps as typed
  set?: number; // a set already done being changed (0 for its first), else the next set
  /** The sheet's "Same for both sides" (on unless switched off) and "Use in later workouts too" (off each time). */
  both?: boolean;
  later?: boolean;
  /** The sheet's Sets, Rest (seconds) and a timed set's Time (seconds), as typed; `more`: "Sets and rest" opened. */
  sets?: string;
  rest?: string;
  t?: string;
  more?: boolean;
}

export interface RestState {
  id: string;
  after: string;
  endsAt: number;
  total: number;
  /** When it was paused with its session's clock (see session/clock.ts); none while it counts down. */
  pausedAt?: number | null;
}

/** A timed set counting down (a plank, a dead hang): for which session, which exercise, and when it ends. */
export interface HoldState {
  id: string;
  name: string;
  /** When its time starts counting: a few seconds after "Start set", to get into position. Older saved ones have none. */
  startsAt?: number;
  endsAt: number;
  total: number;
  /** When it was paused with its session's clock (see session/clock.ts); none while it counts down. */
  pausedAt?: number | null;
}

export interface PlannerState {
  // Where the planner is
  screen: Screen;
  hist?: HistoryEntry[];
  seg: CalendarView;
  month: string;
  yOff: number;
  day: number;
  monthOpen: boolean;
  pickYOff?: number | null;
  entryId?: string | null;
  templateId?: string | null;
  exerciseId?: string | null;

  // The workout editor
  creating?: boolean;
  editing?: boolean;
  editId?: string | null;
  editKey?: string | null;
  editTemplate?: string | null;
  newType?: 'lift' | 'cycle' | null;
  newName?: string;
  newFrom?: 'calendar' | 'arsenal' | null;
  schedule?: boolean | null;
  repeat: boolean;
  // The weekdays (0 = Sunday) it goes on from its day, when others than that day's own were picked.
  repeatDays?: number[] | null;
  // How many weeks it repeats for, when not the default.
  repeatWeeks?: number | null;
  /** The session editor's "Copy to other days": on, the days picked (ISO dates), and which week the strip shows
   * (weeks after the session's own; 0 is its week). */
  copyOn?: boolean | null;
  copyDates?: string[] | null;
  copyWeek?: number | null;
  /** "Copy with what you did?", asked by Save: open (with every lift shown once "Show more" is pressed), and the
   * answer once given (true: what was done, false: the plan), which the save then uses. */
  copyAsk?: { more?: boolean; use?: boolean | null } | null;
  logDone?: boolean | null;
  extra?: Record<string, Exercise[]> | null;
  removed?: Record<string, string[]> | null;
  renames?: Record<string, string> | null;
  fields?: Record<string, Record<string, string>> | null;
  icons?: Record<string, string> | null;
  iconColors?: Record<string, string | null> | null;
  exIcons?: Record<string, string> | null;
  notes?: Record<string, string> | null;
  workoutKinds?: Record<string, 'main' | 'stretch' | 'yoga'> | null;
  warmups?: Record<string, boolean> | null;
  // Back on "What kind of workout?" from the editor, to change its type.
  retype?: boolean | null;
  // The session page's Weekly series panel is open.
  seriesOpen?: boolean | null;
  exOrder?: Record<string, string[]> | null;
  // Saved exercises given a new name in the editor, by workout: a first one labeled Left when its other side is added.
  exRenames?: Record<string, Record<string, string>> | null;
  exExpanded?: Record<string, boolean>;
  /** What the edit held when an exercise's sheet opened in Edit, for its Cancel. */
  exSheetSnap?: { fields: PlannerState['fields'] | null; exIcons: PlannerState['exIcons'] | null; sideSplit: PlannerState['sideSplit'] | null } | null;
  exOpen?: string | null;
  editDone?: string[] | null;
  rDist?: string | null;
  rElev?: string | null;
  rHrs?: string | null;
  rMins?: string | null;
  rZone?: string | null;
  rRun?: boolean | null; // a ride picked as a run or walk (true) or as cycling (false); null is as saved
  aDist?: string | null;
  aElev?: string | null;
  aHrs?: string | null;
  aMins?: string | null;
  pendingNav?: string | null;
  leaveOpen?: boolean;
  iconsOpen?: boolean;
  dateOpen?: boolean;
  // Programs: the one whose page is open (a built-in one's id starts "builtin:"), the start sheet, the workout picker
  // (the block and weekday it adds to), the share sheet, which blocks are open on the page.
  programId?: string | null;
  // `days`: the weekdays it goes on, picked to stay off the days another running program has (null: the ones it
  // suggests); `both`: it keeps its own days, so those days have both.
  programStart?: { date: string; block: number; days?: number[] | null; both?: boolean } | null;
  // Adding a program from Your programs: the picker, and what's typed in its search.
  programAdd?: { q: string } | null;
  // New program: first "How do you want to build it?", then (with the coach) the program wizard. `from` is where it was
  // opened, so building it yourself goes back there.
  programBuild?: { from: 'arsenal' | 'programRuns'; step: 'choose' | 'wizard' } | null;
  // Moving a running program to start on another day: which run, and the day picked.
  programMove?: { runId: string; date: string } | null;
  // Pushing what's left of a running program back: which run, where the push starts from, and how many weeks (1–4).
  programPush?: { runId: string; from: 'missed' | 'today' | 'next' | null; weeks?: number } | null;
  // Pushing the Week view's week back (docs/specs/calendar.md, rules 16a–16e): how many weeks (1–4).
  weekPush?: { weeks: number } | null;
  // Moving the session on screen to another day: the day picked so far.
  sessionMove?: { date: string } | null;
  // The app's tour: 0 is its welcome, then its stops, then its send-off (see tour/Tour); null when it isn't showing.
  tour?: number | null;
  // "Customize your experience", while it's open (see setup/model).
  setup?: SetupDraft | null;
  // `day` null: the day is picked in the sheet too (`chosen`), for a block that goes week by week.
  programPick?: { blockId: string; day: number | null; chosen?: number; q?: string } | null;
  programShareOpen?: boolean;
  programOpenBlocks?: Record<string, boolean>;
  // Turning the calendar's weekly repeats into a program: which stretch of it, what it found ('none': nothing), the
  // workouts left out, and the naming step's answers (null names: the ones it suggests).
  programScan?: {
    step: 'found' | 'name' | 'none';
    id: string | null;
    off: string[];
    name: string | null;
    blockNames: string[] | null;
    keep: boolean;
    endSeries: boolean;
    date: string;
  } | null;
  // A program run, on its page from the Profile's list of every program run.
  runId?: string | null;
  runShareOpen?: boolean;
  runOpen?: Record<string, boolean>;
  // The Programs tab's card, put aside with Not now (for what it found then).
  scanHidden?: string | null;
  pickM?: number | null;
  pickFocus?: number | null;
  // Adding exercises to it
  addOpen?: boolean;
  addMode?: 'lib' | 'new' | 'photo';
  pickQ?: string;
  pickAll?: boolean;
  pickAreas?: string[] | null;
  /** What the add panel just put in the workout, shown in the panel (the new rows land above it). */
  addNote?: { key: string; text: string } | null;
  /** Just taken out of the workout being edited, with what to put back on "Undo". */
  undoRemove?: { key: string; text: string; prev: Pick<PlannerState, 'extra' | 'removed'> } | null;
  /** The exercise page's History opened to every session, not just the latest few. */
  historyAll?: boolean;
  /** An exercise of a past session opened to fill in its sets: each set's weight and reps as typed. */
  /** `fix`: today's done sets opened from the exercise list or its sheet, to fix what was logged (rule 30). */
  pastDraft?: { id: string; name: string; sets: { w: string; r: string }[]; fix?: boolean } | null;
  /** A whole exercise just ticked off or unticked on a session's page (its sets logged or cleared), or a change saved
   * in an exercise's sheet, with "Undo". */
  tickUndo?: {
    key: string;
    text: string;
    prev: Pick<PlannerState, 'done' | 'setsDone' | 'setLog'>;
    /** After a swap: the session's exercises (and their order) to put back. */
    swapBack?: { list: Exercise[]; exOrder: string[] | null };
    /** After a change saved in an exercise's sheet: what its sets still to do were before, and the later workouts it
     * reached (moved back by the same amount on Undo). Only these go back; the ticks and log stay as they are. */
    saved?: {
      setSaved: NonNullable<PlannerState['setSaved']>;
      liveEx: NonNullable<PlannerState['liveEx']>;
      /** It finished an exercise, so Undo unticks it (the ticks go back to `prev.done`). */
      ticked: boolean;
      /** It fixed sets already done, so Undo puts the log back too (`prev.setLog`). */
      fixed?: boolean;
      later: { runId: string; entryId: string; changes: { name: string; from: { w: number | null; r: number | null }; to: { w: number | null; r: number | null } }[] } | null;
    };
  } | null;
  /** The sheet for swapping an exercise of today's session for another: which session and exercise, the search, and
   * the one picked. */
  // `scan`: what a photo of another machine showed ("Scan another machine"); its exercises replace the suggestions.
  swapSheet?: {
    id: string;
    name: string;
    q: string;
    pick: string | null;
    scan?: { equipment: string[]; exercises: { name: string; known: boolean; areas: string[]; muscles: string[]; equipment: string[] }[] } | null;
  } | null;
  /** Exercises done on each side whose two sides are set separately ("Same for both sides" off), by list key | name. */
  sideSplit?: Record<string, boolean> | null;
  // The new-exercise form (shared with the Spellbook's; see shared/exerciseDraft.ts)
  dName?: string;
  dSets?: string;
  dReps?: string;
  /** The new exercise's seconds a set, when its sets are timed; missing when they're counted in reps. */
  dTime?: string;
  dWeight?: string;
  dBand?: string;
  dRest?: string;
  dIcon?: string;
  dAreas?: string[];
  dEquip?: string[];
  /** The new exercise's muscles, once picked (null: guessed from its name). */
  dMuscles?: string[] | null;
  dEquipOpen?: boolean;
  /** "Each side", once switched by hand; until then it's guessed from the name. */
  dSided?: boolean | null;

  // Sessions
  done: Record<string, string[]>;
  rideDone: Record<string, boolean>;
  workoutTimer?: Record<string, { elapsed: number; runningSince: number | null }>;
  /** Sets done so far, per session and exercise (by name). Kept in this browser, like the clock. */
  setsDone?: Record<string, Record<string, number>>;
  /** What each set actually was (weight and reps), per session and exercise, in the order done. Saved with the ticks. */
  setLog?: Record<string, SetLog>;
  /** The set up next, opened to change its weight or reps before "Done set": which session and exercise, and the two
   * boxes as typed. */
  setDraft?: SetDraft | null;
  /** An exercise's sets still to do as changed in its sheet, per session + '|' + exercise: from which set (1 for the
   * first) and the weight and reps. Each set done after it carries them on. `only` (one set alone) is no longer saved;
   * it's read only for a change made before that went. */
  setSaved?: Record<string, { set: number; w: number | null; r: number | null; only: boolean }>;
  /** An exercise's sets ("4 × 8", "3 × 45 sec") and rest as changed in its sheet for today's workout only, per
   * session + '|' + exercise. Laid over the session's exercise. Kept in this browser with the sets done. */
  liveEx?: Record<string, { sets?: string; rest?: string }>;
  /** "Pick up where you left off?": a workout being put on a day (`day`, `spellbook`) or a program starting
   * (`program`, by its id) whose lifts were different last time. `more` shows every lift. */
  lastAsk?: { from: 'day' | 'spellbook' | 'program'; name: string; builtin?: boolean; more?: boolean } | null;
  /** The set just done (which session, exercise and set, 1 for the first), shown on the card with Change and Undo until
   * the next Done set. Kept in this browser with the sets done. */
  justDone?: { id: string; name: string; set: number } | null;
  /** The rest between sets, counting down. */
  rest?: RestState | null;
  hold?: HoldState | null;
  finish?: FinishState | null;
  finishRecap?: FinishRecap | null;
  finishWrite?: FinishWrite | null;
  pausePrompt?: { proceed: () => void } | null;
  restartPrompt?: boolean;
  moreIds?: Record<string, boolean>;
  // The Day view's open card, when one was tapped open: the day (month * 100 + day) and its session.
  dayOpen?: { day: number; id: string } | null;

  // The Chronicle
  mood: Mood | null;
  rpe: number | null;
  entryNote?: string | null;
  entryMarkDone?: boolean;
  diaryFrom?: 'day' | 'list';
  diaryEdit?: boolean;
  diaryScope?: 'all' | 'week' | 'month' | 'range';
  rFrom?: string;
  rTo?: string;

  // The Spellbook
  arsenalQ?: string;
  arsenalView?: 'workouts' | 'exercises' | 'programs';
  arsenalKind?: string;
  arsenalAreas?: string[];
  arsenalEquip?: string[];
  // The Filter sheet: kind, target areas and equipment.
  arsenalFilterOpen?: boolean;
  equipGroupsOpen?: Record<string, boolean>;
  arsenalAdd?: boolean;
  arsenalPick?: { key: string; names: string[]; title: string; prevAreas: string[] } | null;
  addTo?: Exercise | null;
  exDraft?: ExerciseDraft | null;
  exDraftOrig?: ExerciseDraft | null;
  exEditNav?: boolean;
  exCopy?: boolean;
  exEquipOpen?: boolean;
  tplSchedule?: { date: string; repeat: boolean; logDone?: boolean; days?: number[] | null; weeks?: number | null } | null;
  tplScheduled?: { templateId: string; text: string; month: string; yOff: number; day: number; entryId: string | null } | null;
  tplConfirm?: TemplateConfirm | null;

  // Progress and profile
  barSel?: number | null;
  /** Which group of achievements their page shows. */
  achGroup?: string;

  // Moonwalk: GPS on Run/Walk and Cycling sessions, by session. Kept in this browser, like the clock.
  moonwalk?: Record<string, Track>;
  /** The glimmer just picked up, for the card to say so for a few seconds. */
  mwFound?: { findId: number; isNew: boolean; at: number } | null;
  /** A finished session's pouch, opened. */
  pouch?: PouchState | null;
  /** Which set the Starbook shows. */
  starbookSet?: number;
  /** Today's charm picker, open: the charm chosen (null for the recommended one), what a charm that makes a Find
   * makes, and the set a Wish Star looks in. */
  charmPick?: { key: string | null; target?: string | null; set?: number } | null;
  /** The day (YYYY-MM-DD) the Streak Ward's question was answered no. */
  charmSkip?: string;
  /** Readiness checks on Progress: undefined until loaded, null when they couldn't be read. */
  checks?: Check[] | null;
  /** Just moved up (Readiness, rule 24), with what Undo puts back: where it was done (a day, or the Finish sheet),
   * the check as it was, and the workouts it changed. */
  movedUp?: {
    checkId: string;
    where: string;
    text: string;
    before: Partial<Check>;
    undo: { kind: 'step'; from: string[]; to: Dose[]; areas: string[]; fromIso: string } | { kind: 'weight'; exercise: string; weights: { entryId: string; weight: string }[]; fromIso: string };
  } | null;
  ranksOpen?: boolean;
  xpInfo?: boolean;
  signOutOpen?: boolean;
  // The session ended while the page was open (see data/session), and whether its "Sign in again" dialog is showing.
  signedOut?: boolean;
  signedOutOpen?: boolean;
  /** The header's offline pill has its panel open (what's waiting to be saved). */
  syncPillOpen?: boolean;
  signingOut?: boolean;

  // Messages
  // `undo`: an Undo button on it, which puts back what it says was done.
  notice?: { text: string; screen: Screen; undo?: () => void } | null;
  announce?: string;
  saveError?: string | null;
  confirm?: ConfirmState | null;
}
