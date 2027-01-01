// The planner's data layer: everything the app reads from and writes to Supabase, from the browser with the person's
// own sign-in. Split by area under planner/; this is what the rest of the app imports (`import * as db`).

export type { Exercise, LoggedSet, SetLog, Ride, Entry, DiaryEntry, WorkoutSummary, BuiltinWorkout, Model, Program, ProgramBlock, ProgramWorkout, ProgramRun, BuiltinProgram, Profile, FoundRow, CharmRow, NewWorkout, WorkoutEdit, TemplateEditResult } from '@moonshot/core/types';
export { loadModel, fetchPlanRows, buildModel, type PlanRows } from './planner/read';
export { setExercisesDone, setRideDone, finishSession, reopenSession, saveDiary, deleteDiary, deletePlanEntries, endSeries, scheduleWorkout, upcomingOfWorkout, countUpcoming, sessionScope, copySession, copyWithNumbers } from './planner/sessions';
export { ownCopyOfBuiltin, createWorkout, updateWorkout, archiveWorkout } from './planner/workouts';
export { updateWorkoutTemplate } from './planner/workoutTemplate';
export { setSessionExercises, patchSession } from './planner/swap';
export { planWeightScope, spreadPlanWeights, spreadPlanSets, weightStep, planSetTargets, planWeightTargets, spreadPlanTargets } from './planner/planWeights';
export type { SetChange, WeightChange, PlanTargets } from './planner/planWeights';
export { upcomingWithExercise, patchSessions, moveSession, sessionOn, upcomingOfWorkoutNamed, spellbookExercise, addToSessions, removeFromSessions, type ExercisePatch, type Hit } from './planner/coachChanges';
export { lighterPlan, lighterPatches, lighterUndo, patchLighter, markLighterWeek, unmarkLighterWeek, lighterWeeks, type LighterPlan, type LighterMode, type LighterPatches, type LighterMark } from './planner/lighterWeek';
export { listChecks, addCheck, removeCheck, patchCheck } from './planner/readiness';
export { swapStep, setWeight, restoreWeights, addPrep, removePrep, scheduleTrial } from './planner/moveUp';
export { deleteLibraryExercise, createLibraryExercise, updateLibraryExercise } from './planner/exercises';
export { latestPlanDraft, discardPlanDraft, addPlanDraft, decidePlanDraft } from './planner/drafts';
export { undoAssistantChange, type AssistantChange } from './planner/assistantChanges';
export { estimateMinutes, workoutPatch, entryPatch } from './planner/convert';
export { programSnapshot, copiesSnapshot, entryCopy, weekBlock, myShare, shareProgram, stopSharing, copySharedProgram, type MyShare, type ShareTarget } from './planner/share';
export { createProgram, createProgramFrom, createProgramFromDraft, copyBuiltinProgram, builtinCopy, updateProgram, updateBlock, addBlock, deleteBlock, addWorkoutToDay, removeWorkoutFromDay, setBlockByWeek, setBlockWeeks, moveProgramDays, setLiftNumbers, startProgram, moveRun, pushRun, undoPush, pushWeek, undoWeekPush, type WeekPushed, endRun, deleteProgram, programFromCalendar, type WorkoutCopy, type RunKeep } from './planner/programs';
export { saveProfile } from './planner/profile';
export { savePouch, saveGlimmer, craftCharm, applyCharm, unapplyCharm, pickRecipe, applyMakingCharm, saveBossLoot } from './planner/moonwalk';
