// Changes an outside assistant (Claude, ChatGPT) made straight away through Moonshot's connector (assistant-plans
// spec, rules 25–44): the note's shape as saved in coach_checkins, and which can be undone. Shared by the web, the
// server and the phone.

export const KIND = 'assistant_change';
/** How far back a change can be undone, in days. */
export const UNDO_DAYS = 7;

export interface AssistantChange {
  id: string;
  /** Which assistant: "claude" or "chatgpt". */
  source: string;
  action: string;
  /** What it did, in plain words: "Logged Leg Day on Tue, Dec 29: 6 sets as planned, 45 min." */
  text: string;
  entryId?: string;
  before: any;
  /** When it was made (ISO time). */
  at: string;
  undone?: boolean;
  /** Shown in the app and put away (dismissed, undone there, or looked over in the sheet). */
  seen?: boolean;
}

/** A saved row as a change, or null when it isn't one. */
export function toChange(r: any): AssistantChange | null {
  const x = r?.result;
  if (!x || x.kind !== KIND || typeof x.action !== 'string' || typeof x.text !== 'string') return null;
  return {
    id: String(r.id),
    source: typeof x.source === 'string' ? x.source : 'claude',
    action: x.action,
    text: x.text,
    ...(typeof x.entryId === 'string' ? { entryId: x.entryId } : {}),
    before: x.before ?? null,
    at: typeof x.at === 'string' ? x.at : String(r.created_at ?? ''),
    ...(x.undone ? { undone: true } : {}),
    ...(x.seen ? { seen: true } : {}),
  };
}

/**
 * Whether a change can still be undone, among `all` (the week's changes): not undone already, and no later change
 * not undone touched the same workout, so undoing it can't wipe out what came after (undo that one first).
 */
export function canUndo(c: AssistantChange, all: AssistantChange[]): boolean {
  if (c.undone) return false;
  if (!c.entryId) return true;
  return !all.some((o) => o.id !== c.id && !o.undone && o.entryId === c.entryId && o.at > c.at);
}
