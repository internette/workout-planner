import { EDIT_OVERLAYS, MONTHS } from './constants';
import type { PlannerState, Screen } from '@/frontend/features/planner/store/state';

// The web app's helpers. The shared ones (dates, durations, sets and reps, plurals) live in the shared rules and are
// passed through here; what's left works on the web app's own screen state.
export * from '@moonshot/core/helpers';

// The editor opened on a new, blank workout; `extra` says where it was started from and anything it starts with.
export const newWorkoutPatch = (extra: Partial<PlannerState> = {}): Partial<PlannerState> => ({
  ...EDIT_OVERLAYS, screen: 'edit', editing: false, creating: true, addOpen: false, newName: '', newType: null, ...extra,
});
// The editor opened on a saved workout.
export const editTemplatePatch = (id: string, extra: Partial<PlannerState> = {}): Partial<PlannerState> => ({
  ...EDIT_OVERLAYS, screen: 'edit', editing: true, creating: false, editTemplate: id, editId: null, addOpen: false, leaveOpen: false,
  ...extra,
});

// Whether the exercise editor holds a change to the exercise it opened with.
export const exerciseDraftDirty = st =>
  st.screen === 'exerciseEdit' && !!st.exDraft && !!st.exDraftOrig && JSON.stringify(st.exDraft) !== JSON.stringify(st.exDraftOrig);

// Whether the create/edit workout screen has anything typed or toggled that a plain screen change would throw away.
// Only meaningful while actually on that screen: these same keys can be left over (never cleared) after an old visit,
// so a caller must also check the screen is 'edit' before treating this as "there's a draft in the way".
export const workoutDraftDirty = st => !!(
  st.renames || st.fields || st.removed || st.newName ||
  st.rDist || st.rElev || st.rHrs || st.rMins ||
  st.aDist || st.aElev || st.aHrs || st.aMins ||
  st.repeat || st.icons || st.iconColors || st.exIcons || st.notes || st.rZone || st.rRun != null || st.editDone || st.exOrder || st.exRenames || st.workoutKinds || st.warmups ||
  (st.copyOn && st.copyDates && st.copyDates.length) ||
  // A session moved to another day in the editor.
  (st.editKey && st.editKey !== (MONTHS.indexOf(st.month) + 12 * (st.yOff || 0)) + '-' + st.day) ||
  (st.extra && Object.keys(st.extra).some(k => (st.extra[k] || []).length))
);

// A confirmation shown at the top of one screen (and read out), e.g. after a save or a delete. It belongs to that
// screen: moving to another clears it.
export const noticePatch = (text: string, screen: Screen) => ({ notice: { text, screen }, announce: text });

