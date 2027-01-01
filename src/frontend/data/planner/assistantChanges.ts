// Changes an outside assistant (Claude, ChatGPT) made straight away through Moonshot's connector (docs/specs/
// assistant-plans.md, rules 25–42). Each is a note in coach_checkins (a row whose result has kind "assistant_change"),
// saying which assistant made it, what it did and how things were before, so it can be undone from the chat or from
// the app. No new table is needed.

import { supabase } from '../supabase';
import { ok } from './db';
import { deleteDiary, saveDiary } from './sessions';
import { undoPush, undoWeekPush } from './programs';
import { patchLighter, unmarkLighterWeek } from './lighterWeek';
import { patchCheck, removeCheck } from './readiness';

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

const daysBefore = (todayIso: string, n: number) => {
  const d = new Date(todayIso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

/**
 * Whether a change can still be undone, among `all` (the week's changes): not undone already, and no later change
 * not undone touched the same workout, so undoing it can't wipe out what came after (undo that one first).
 */
export function canUndo(c: AssistantChange, all: AssistantChange[]): boolean {
  if (c.undone) return false;
  if (!c.entryId) return true;
  return !all.some((o) => o.id !== c.id && !o.undone && o.entryId === c.entryId && o.at > c.at);
}

/** The changes of the last week, newest first, for one assistant or all. Null when they couldn't be read. */
export async function listAssistantChanges(todayIso: string, source?: string): Promise<AssistantChange[] | null> {
  let q = supabase.from('coach_checkins').select('id, result, created_at').eq('result->>kind', KIND).gte('created_at', daysBefore(todayIso, UNDO_DAYS));
  if (source) q = q.eq('result->>source', source);
  const { data, error } = await q.order('created_at', { ascending: false }).limit(40);
  if (error || !data) return null;
  return (data as any[]).map(toChange).filter(Boolean) as AssistantChange[];
}

/** Marks a change's note with more fields, keeping the rest. */
async function markChange(id: string, patch: { undone?: true; seen?: true }) {
  const { data } = await supabase.from('coach_checkins').select('result').eq('id', id).maybeSingle();
  const result = (data as { result?: any } | null)?.result;
  if (!result || result.kind !== KIND) return;
  await ok(supabase.from('coach_checkins').update({ result: { ...result, ...patch } }).eq('id', id));
}

/** Puts these changes away, so the app doesn't show them again. */
export async function markSeen(ids: string[]) {
  await Promise.all(ids.map((id) => markChange(id, { seen: true })));
}

/**
 * Undoes one change: puts back what it changed, exactly as it was (rule 29), and marks it undone (and seen). Throws
 * with a plain reason when it can't.
 */
export async function undoAssistantChange(c: AssistantChange, todayIso: string): Promise<void> {
  const { action, entryId, before } = c;
  if (action === 'log_workout') await ok(supabase.from('plan_entries').update(before).eq('id', entryId!));
  else if (action === 'move_workout') await ok(supabase.from('plan_entries').update({ scheduled_date: before.scheduled_date }).eq('id', entryId!));
  else if (action === 'write_chronicle_entry') {
    if (before?.diary) await saveDiary(entryId!, { mood: before.diary.mood, rpe: before.diary.rpe, note: before.diary.notes ?? '' });
    else await deleteDiary(entryId!);
  } else if (action === 'push_program_back') await undoPush(before.pushId, before.ids, before.weeks);
  else if (action === 'push_week_back') await undoWeekPush(before.pushed, before.weeks);
  else if (action === 'take_lighter_week') {
    await patchLighter(before.undo, todayIso);
    if (before.markId) await unmarkLighterWeek(before.markId);
  } else if (action === 'add_readiness_check') {
    if (!(await removeCheck(before.checkId))) throw new Error("That didn't go through. Try again in a moment.");
  } else if (action === 'answer_quick_check') {
    if (!(await patchCheck(before.checkId, () => ({ answers: before.answers })))) throw new Error('That check is gone, so its answer is gone with it.');
  } else if (action === 'remove_readiness_check') {
    const d = new Date(todayIso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    await ok(supabase.from('coach_checkins').insert({ week_start: d.toISOString().slice(0, 10), result: before.result }));
  } else throw new Error("That change can't be undone here.");
  await markChange(c.id, { undone: true, seen: true });
}
