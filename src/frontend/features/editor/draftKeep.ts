// Edit's draft for a workout on the calendar, kept on the phone as it's made, so it comes back if the app is closed
// before Save (workout editor spec, rule 40). Pure: the host component reads and writes the storage.

import { EDIT_OVERLAYS } from '@/frontend/shared/constants';
import { workoutDraftDirty } from '@/frontend/shared/helpers';

/** How long a kept draft is offered back: after that, opening the app starts fresh. */
export const KEEP_DRAFT_MS = 12 * 60 * 60 * 1000;

// Parts of the editor's state that are only about this moment (a dialog open, an undo offer, a tab click waiting),
// not the draft itself.
const PASSING = new Set(['pendingNav', 'undoRemove', 'copyAsk', 'exSheetSnap', 'exExpanded', 'retype', 'addNote']);

export type KeptDraft = {
  entryId: string;
  at: number;
  editKey: string | null;
  overlays: Record<string, unknown>;
};

/** The draft to keep, or null when there's none: Edit open on a session (not a new workout or a saved one) with
 * changes not yet saved. */
export function draftToKeep(st: any, now: number): KeptDraft | null {
  if (st.screen !== 'edit' || st.creating || st.editTemplate || !st.editId || !workoutDraftDirty(st)) return null;
  const overlays: Record<string, unknown> = {};
  Object.keys(EDIT_OVERLAYS).forEach((k) => {
    if (!PASSING.has(k) && st[k] != null) overlays[k] = st[k];
  });
  return { entryId: st.editId, at: now, editKey: st.editKey ?? null, overlays };
}

/** What opens Edit again on a kept draft, once the plan has loaded: null when it's too old, unreadable, or its
 * session is gone (`place` gives the session's day, or null). The caller opens it with a history step, so Back goes
 * to the workout. */
export function draftToRestore(kept: unknown, now: number, place: (entryId: string) => Record<string, unknown> | null) {
  const k = kept as KeptDraft | null;
  if (!k || typeof k !== 'object' || typeof k.entryId !== 'string' || typeof k.at !== 'number') return null;
  if (now - k.at > KEEP_DRAFT_MS || now < k.at) return null;
  const day = place(k.entryId);
  if (!day) return null;
  return {
    detail: { ...day, screen: 'detail' as const, entryId: k.entryId },
    edit: {
      ...EDIT_OVERLAYS,
      ...(k.overlays && typeof k.overlays === 'object' ? k.overlays : {}),
      screen: 'edit' as const,
      editing: true,
      creating: false,
      editTemplate: null,
      editId: k.entryId,
      editKey: k.editKey,
      entryId: k.entryId,
    },
  };
}
