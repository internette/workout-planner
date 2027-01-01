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

import { KIND, UNDO_DAYS, toChange, type AssistantChange } from '@moonshot/core/assistant/changes';

// The note's shape and which can be undone are shared with the phone.
export { KIND, UNDO_DAYS, toChange, canUndo, type AssistantChange } from '@moonshot/core/assistant/changes';

const daysBefore = (todayIso: string, n: number) => {
  const d = new Date(todayIso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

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
