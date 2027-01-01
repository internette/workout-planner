import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { asPerson, PERSON_CONFIGURED } from './asPerson';
import { EFFORTS, MOODS, planEntry, planLog, planMove } from './changes';
import { todayOf } from './readTools';
import { planRowsFor } from './rows';
import { isIso, isoPlus } from './views';

// The connector's change tools: small changes the assistant makes straight away when the person asks, saved with the
// app's own data layer signed in as the person (asPerson.ts), each noted so it can be undone. docs/specs/
// assistant-plans.md, "What the assistant can do straight away" (rules 25–31). Server only.

const today = {
  type: 'string',
  description: "The person's own date today, YYYY-MM-DD. Always send it: Moonshot's server runs on UTC.",
};
const which = {
  date: { type: 'string', description: 'The day the workout is on now, YYYY-MM-DD.' },
  workout: { type: 'string', description: 'The workout\'s name, as get_calendar shows it.' },
};
const change = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

export const CHANGE_TOOLS = [
  {
    name: 'log_workout',
    title: 'Log a workout as done',
    description:
      "Logs a workout on today or a day gone by as done, as Moonshot's \"I did it\" does: every exercise ticked and every set logged as planned, except the sets the person gives and the exercises they skipped. Then it's finished with the time given, else its planned length. A ride, run or walk takes minutes, miles and climb. Only when the person asks; it can be undone with undo_last_change.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['date', 'workout'],
      properties: {
        today,
        ...which,
        exercises: {
          type: 'array',
          description: 'Only exercises whose sets differ from the plan, with every set as done.',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['name', 'sets'],
            properties: {
              name: { type: 'string' },
              sets: {
                type: 'array',
                minItems: 1,
                maxItems: 20,
                items: {
                  type: 'object',
                  additionalProperties: false,
                  properties: { weight_lb: { type: 'number', minimum: 0 }, reps: { type: 'integer', minimum: 1, maximum: 200 } },
                },
              },
            },
          },
        },
        skipped: { type: 'array', items: { type: 'string' }, description: 'Exercises not done: they stay unticked.' },
        minutes: { type: 'integer', minimum: 1, maximum: 600, description: 'How long it took. Leave out for its planned length.' },
        miles: { type: 'number', minimum: 0, description: 'A ride, run or walk only.' },
        climb_ft: { type: 'number', minimum: 0, description: 'A ride, run or walk only.' },
      },
    },
    annotations: change,
  },
  {
    name: 'write_chronicle_entry',
    title: 'Write a Chronicle entry',
    description:
      'Writes or changes the Chronicle (training diary) entry for a workout on today or a day gone by: a mood, an effort and notes, with a mood or an effort at least. On an entry already there, only what is sent changes; add_to_notes adds the notes to the end. Only when the person asks; it can be undone with undo_last_change.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['date', 'workout'],
      properties: {
        today,
        ...which,
        mood: { type: 'string', enum: [...MOODS] },
        effort: { type: 'string', enum: [...EFFORTS] },
        notes: { type: 'string', maxLength: 4000 },
        add_to_notes: { type: 'boolean', description: 'Add the notes to the end of the ones there instead of replacing them.' },
      },
    },
    annotations: change,
  },
  {
    name: 'move_workout',
    title: 'Move a workout to another day',
    description:
      "Moves a workout that hasn't been started to today or a day ahead (\"do it today\" is a move to today). When the same workout is already on that day it says so and changes nothing: ask the person, then send move_anyway. Only when the person asks; it can be undone with undo_last_change.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['date', 'workout', 'to'],
      properties: { today, ...which, to: { type: 'string', description: 'The day to move it to, YYYY-MM-DD.' }, move_anyway: { type: 'boolean' } },
    },
    annotations: change,
  },
  {
    name: 'undo_last_change',
    title: 'Undo the last change',
    description: 'Undoes the last change this assistant made in Moonshot (a workout logged, a Chronicle entry, a workout moved), putting it back exactly as it was. Up to a week back.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { today } },
    annotations: change,
  },
] as const;

export const CHANGE_TOOL_NAMES: ReadonlySet<string> = new Set(CHANGE_TOOLS.map((t) => t.name));

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> };
const done = (text: string, extra: Record<string, unknown> = {}): ToolResult => ({ content: [{ type: 'text', text }], structuredContent: { text, ...extra } });
const problem = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true });

/** The Monday of the week `iso` is in: how notes in the coach's table are kept. */
const mondayOf = (iso: string) => isoPlus(iso, -((new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7));
/** The columns a logged workout changes, so undo can put them back. Ones a migration hasn't added yet are skipped. */
const LOG_COLS = ['done_exercises', 'set_log', 'status', 'completed_at', 'actual_minutes', 'actual_distance_miles', 'actual_elevation_ft'];
const pick = (row: Record<string, unknown>, cols: string[]) => Object.fromEntries(cols.filter((c) => c in row).map((c) => [c, row[c]]));
const UNDO_DAYS = 7;

async function dataLayer() {
  // Loaded only when a change runs: the app's data layer, signed in as the person by asPerson's scope.
  const [{ supabase }, sessions, coach] = await Promise.all([
    import('@/frontend/data/supabase'),
    import('@/frontend/data/planner/sessions'),
    import('@/frontend/data/planner/coachChanges'),
  ]);
  return { supabase, ...sessions, moveSession: coach.moveSession };
}

async function one<T = any>(q: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T | null> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
}

/** Runs one change tool for the verified person. `source`: which assistant asked, kept with the note. */
export async function runChangeTool(db: SupabaseClient, sub: string, name: string, args: any, source: string): Promise<ToolResult> {
  if (!PERSON_CONFIGURED()) return problem("Moonshot isn't set up for the assistant to make changes yet (the server setting for it is missing). Reading and sending plans still work.");
  const day = todayOf(args);
  if (name === 'undo_last_change') return undo(sub, source, day);
  for (const k of ['date', 'to'] as const) if (args?.[k] != null && !isIso(args[k])) return problem(`${k} must be a date, YYYY-MM-DD.`);
  if (!isIso(args?.date) || typeof args?.workout !== 'string') return problem('date and workout are needed.');

  const { picture } = await import('./picture');
  const pic = picture(await planRowsFor(db, sub), day);
  const plan = name === 'log_workout' ? planLog(pic, args) : name === 'write_chronicle_entry' ? planEntry(pic, args) : planMove(pic, args);
  if (typeof plan === 'string') return problem(plan);

  return asPerson(sub, async () => {
    const d = await dataLayer();
    const row = await one<Record<string, unknown>>(d.supabase.from('plan_entries').select('*').eq('id', plan.entryId).maybeSingle());
    if (!row) return problem("That workout couldn't be found just now. Read the calendar again.");
    let before: Record<string, unknown>;
    if ('names' in plan) {
      before = pick(row, LOG_COLS);
      await d.setExercisesDone(plan.entryId, plan.names, plan.completed, 'set_log' in row ? plan.log : undefined);
      await d.finishSession(plan.entryId, plan.finish);
    } else if ('rpe' in plan) {
      before = { diary: await one(d.supabase.from('diary_entries').select('mood, rpe, notes').eq('plan_entry_id', plan.entryId).maybeSingle()) };
      await d.saveDiary(plan.entryId, { mood: plan.mood, rpe: plan.rpe, note: plan.note });
    } else {
      before = { scheduled_date: row.scheduled_date };
      await d.moveSession(plan.entryId, plan.to);
    }
    await one(
      d.supabase.from('coach_checkins').insert({
        week_start: mondayOf(day),
        result: { kind: 'assistant_change', source, action: name, text: plan.text, entryId: plan.entryId, before, at: new Date().toISOString() },
      }),
    );
    return done(plan.text + ' It can be undone with undo_last_change.');
  });
}

/** Undoes the assistant's last change not yet undone, up to a week back (rule 29). */
async function undo(sub: string, source: string, day: string): Promise<ToolResult> {
  return asPerson(sub, async () => {
    const d = await dataLayer();
    const notes =
      (await one<any[]>(
        d.supabase.from('coach_checkins').select('id, result, created_at').eq('result->>kind', 'assistant_change').eq('result->>source', source)
          .gte('created_at', isoPlus(day, -UNDO_DAYS)).order('created_at', { ascending: false }).limit(20),
      )) ?? [];
    const last = notes.find((n) => !n.result?.undone);
    if (!last) return problem('There is no change from this assistant in the last week to undo.');
    const { action, entryId, before, text } = last.result;
    if (action === 'log_workout') await one(d.supabase.from('plan_entries').update(before).eq('id', entryId));
    else if (action === 'move_workout') await one(d.supabase.from('plan_entries').update({ scheduled_date: before.scheduled_date }).eq('id', entryId));
    else if (action === 'write_chronicle_entry') {
      if (before.diary) await d.saveDiary(entryId, { mood: before.diary.mood, rpe: before.diary.rpe, note: before.diary.notes ?? '' });
      else await d.deleteDiary(entryId);
    } else return problem("That change can't be undone here.");
    await one(d.supabase.from('coach_checkins').update({ result: { ...last.result, undone: true } }).eq('id', last.id));
    return done(`Undone: ${String(text).replace(/\.$/, '')}. It's back as it was.`);
  });
}
