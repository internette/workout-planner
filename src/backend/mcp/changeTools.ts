import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { asPerson, PERSON_CONFIGURED } from './asPerson';
import { EFFORTS, MOODS, planEntry, planLog, planMove } from './changes';
import { lighterText, planAddCheck, planAnswer, planLighter, planProgramPush, planRemoveCheck, planWeekPush } from './moreChanges';
import { todayOf } from './readTools';
import { checkRowsFor, planRowsFor } from './rows';
import { isIso, isoPlus } from './views';

// The connector's change tools: small changes the assistant makes straight away when the person asks, saved with the
// app's own data layer signed in as the person (asPerson.ts), each noted so it can be undone. docs/specs/
// assistant-plans.md, "What the assistant can do straight away" (rules 25–37). Server only.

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
    name: 'push_program_back',
    title: 'Push a program back',
    description:
      "Pushes what's left of a running program back 1 to 4 weeks, as Moonshot's Push it back does: only workouts still to do move, each keeping its weekday and place, and the program ends that much later. From the first workout missed in the last six days when there is one, else today, unless the person says otherwise. Only when the person asks; it can be undone with undo_last_change.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['program'],
      properties: {
        today,
        program: { type: 'string', description: 'The program\'s name, as get_programs shows it.' },
        from: { type: 'string', enum: ['missed', 'today', 'next_week'], description: "Where to push from: its first missed workout this week, today, or the program's next week." },
        weeks: { type: 'integer', minimum: 1, maximum: 4, description: 'How many weeks. 1 unless the person says.' },
      },
    },
    annotations: change,
  },
  {
    name: 'push_week_back',
    title: 'Push a week back',
    description:
      "Pushes a week (Sunday to Saturday; this week or one ahead) back 1 to 4 weeks, as the Calendar's Push this week back does: everything still to do that week moves to the same weekday later, a program's later weeks with it, and a weekly repeat's workout that week is skipped. Only when the person asks; it can be undone with undo_last_change.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['week'],
      properties: {
        today,
        week: { type: 'string', description: 'Any day in the week, YYYY-MM-DD.' },
        weeks: { type: 'integer', minimum: 1, maximum: 4, description: 'How many weeks. 1 unless the person says.' },
      },
    },
    annotations: change,
  },
  {
    name: 'take_lighter_week',
    title: 'Take a lighter week',
    description:
      "Makes next week (or the rest of this week) a lighter week, as Moonshot's Take a lighter week does: lifts drop a set (never under 2) and, unless how is \"sets\", go to about two-thirds the weight; everything else stays, and only workouts not done or started change. Only when the person asks; it can be undone with undo_last_change.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        today,
        week: { type: 'string', enum: ['next', 'this'], description: 'Next week (Monday to Sunday, the default) or the rest of this week.' },
        how: { type: 'string', enum: ['full', 'sets'], description: 'full (default): a set fewer and about two-thirds the weight. sets: only a set fewer.' },
      },
    },
    annotations: change,
  },
  {
    name: 'add_readiness_check',
    title: 'Add something to get ready for',
    description:
      'Adds a readiness check to Progress, as "Add something to get ready for" does: the next step of a skill (Pull-up, Push-up, Front splits, Handstand), a heavier weight for a lift they have logged a weight for, a season or event with its date and one to four quick checks, or something of their own with one to four quick checks. Up to six checks. Only when the person asks; it can be undone with undo_last_change.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['kind'],
      properties: {
        today,
        kind: { type: 'string', enum: ['skill', 'weight', 'event', 'own'] },
        skill: { type: 'string', enum: ['Pull-up', 'Push-up', 'Front splits', 'Handstand'], description: 'kind skill.' },
        exercise: { type: 'string', description: 'kind weight: the lift, as they log it.' },
        weight_lb: { type: 'number', minimum: 1, description: 'kind weight: the weight wanted, above their best.' },
        name: { type: 'string', maxLength: 60, description: 'kind event or own: its name, like "Ski season".' },
        date: { type: 'string', description: 'kind event: its date, YYYY-MM-DD, today or later.' },
        quick_checks: {
          type: 'array',
          minItems: 1,
          maxItems: 4,
          description: 'kind event or own: questions the person answers, each with where it counts as ready.',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['question', 'target'],
            properties: {
              question: { type: 'string', maxLength: 120, description: 'Like "How long can you hold a wall sit?"' },
              target: { type: 'number', description: 'Ready at this number.' },
              unit: { type: 'string', maxLength: 20, description: 'Like "sec" or "in".' },
              lower_is_better: { type: 'boolean' },
            },
          },
        },
      },
    },
    annotations: change,
  },
  {
    name: 'answer_quick_check',
    title: 'Answer a quick check',
    description:
      "Saves the person's answer to one of a readiness check's quick checks (\"my wall sit is 60 sec now\"), dated today, as the weekend check-in does. Only when the person asks; it can be undone with undo_last_change.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['check', 'value'],
      properties: {
        today,
        check: { type: 'string', description: 'The check, by its name on Progress.' },
        question: { type: 'string', description: 'Which quick check, when it has more than one.' },
        value: { type: 'number' },
      },
    },
    annotations: change,
  },
  {
    name: 'remove_readiness_check',
    title: 'Remove a readiness check',
    description: 'Takes a readiness check off Progress. Only when the person asks; it can be undone with undo_last_change.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['check'], properties: { today, check: { type: 'string', description: 'The check, by its name on Progress.' } } },
    annotations: change,
  },
  {
    name: 'undo_last_change',
    title: 'Undo the last change',
    description: 'Undoes the last change this assistant made in Moonshot (a workout logged or moved, a Chronicle entry, a push back, a lighter week, a readiness check added, answered or removed), putting it back exactly as it was. Up to a week back.',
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
  const [{ supabase }, sessions, coach, programs, lighter, readiness] = await Promise.all([
    import('@/frontend/data/supabase'),
    import('@/frontend/data/planner/sessions'),
    import('@/frontend/data/planner/coachChanges'),
    import('@/frontend/data/planner/programs'),
    import('@/frontend/data/planner/lighterWeek'),
    import('@/frontend/data/planner/readiness'),
  ]);
  return {
    supabase,
    ...sessions,
    moveSession: coach.moveSession,
    pushRun: programs.pushRun,
    undoPush: programs.undoPush,
    pushWeek: programs.pushWeek,
    undoWeekPush: programs.undoWeekPush,
    ...lighter,
    addCheck: readiness.addCheck,
    patchCheck: readiness.patchCheck,
    removeCheck: readiness.removeCheck,
  };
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
  for (const k of ['date', 'to', 'week'] as const) if (args?.[k] != null && !isIso(args[k])) return problem(`${k} must be a date, YYYY-MM-DD.`);
  const note = noteFor(source, name, day);
  if (name === 'push_program_back' || name === 'push_week_back') return push(db, sub, name, args, day, note);
  if (name === 'take_lighter_week') return lighterWeek(sub, args, day, note);
  if (name === 'add_readiness_check' || name === 'answer_quick_check' || name === 'remove_readiness_check') return readiness(db, sub, name, args, day, note);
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
    return note(d, plan.text, before, plan.entryId);
  });
}

type Data = Awaited<ReturnType<typeof dataLayer>>;
type Note = (d: Data, text: string, before: unknown, entryId?: string) => Promise<ToolResult>;

/** Notes a change for undo (rule 30), then says what changed. */
const noteFor =
  (source: string, action: string, day: string): Note =>
  async (d, text, before, entryId) => {
    await one(
      d.supabase.from('coach_checkins').insert({
        week_start: mondayOf(day),
        result: { kind: 'assistant_change', source, action, text, ...(entryId ? { entryId } : {}), before, at: new Date().toISOString() },
      }),
    );
    return done(text + ' It can be undone with undo_last_change.');
  };

/** Pushing a program or a week back (rules 32 and 33), with the app's own saves. */
async function push(db: SupabaseClient, sub: string, name: string, args: any, day: string, note: Note): Promise<ToolResult> {
  const { picture } = await import('./picture');
  const pic = picture(await planRowsFor(db, sub), day);
  if (name === 'push_program_back') {
    const plan = planProgramPush(pic, args ?? {});
    if (typeof plan === 'string') return problem(plan);
    return asPerson(sub, async () => {
      const d = await dataLayer();
      const r = await d.pushRun(plan.runId, plan.from, plan.weeks);
      if (!r.pushId) return problem(`Nothing of “${plan.name}” was left to push from then, so nothing moved.`);
      return note(d, plan.textFor(r.ids, r.first), { pushId: r.pushId, ids: r.ids, weeks: plan.weeks });
    });
  }
  if (!isIso(args?.week)) return problem('week is needed: any day in it, YYYY-MM-DD.');
  const plan = planWeekPush(pic, args);
  if (typeof plan === 'string') return problem(plan);
  return asPerson(sub, async () => {
    const d = await dataLayer();
    const r = await d.pushWeek(plan.plan, plan.weeks);
    if (!r.count && !r.skipped.length) return problem('Nothing that week was left to push (what was there is done, started or written about), so nothing moved.');
    return note(d, plan.textFor(r.first), { pushed: r, weeks: plan.weeks });
  });
}

/** A lighter week (rule 34), worked out and saved as Take a lighter week does. */
async function lighterWeek(sub: string, args: any, day: string, note: Note): Promise<ToolResult> {
  return asPerson(sub, async () => {
    const d = await dataLayer();
    const range = planLighter(day, args ?? {}, (await d.lighterWeeks()) ?? []);
    if (typeof range === 'string') return problem(range);
    const plan = await d.lighterPlan(range.from, range.to, range.mode, day);
    if (!plan.sessions.length) return problem('No lifting workout still to do that week has anything to make lighter, so nothing changed.');
    await d.patchLighter(d.lighterPatches(plan), day);
    const markId = await d.markLighterWeek(plan.from, plan.to, plan.mode);
    return note(d, lighterText(range, plan.sessions.length), { undo: d.lighterUndo(plan), markId });
  });
}

/** Readiness checks (rules 35–37), saved with Progress's own saves. */
async function readiness(db: SupabaseClient, sub: string, name: string, args: any, day: string, note: Note): Promise<ToolResult> {
  const { picture } = await import('./picture');
  const pic = picture(await planRowsFor(db, sub), day, await checkRowsFor(db, sub));
  if (name === 'add_readiness_check') {
    const plan = planAddCheck(pic, args ?? {});
    if (typeof plan === 'string') return problem(plan);
    return asPerson(sub, async () => {
      const d = await dataLayer();
      const saved = await d.addCheck(plan.check, day);
      if (!saved) return problem("That didn't save. Try again in a moment.");
      return note(d, plan.text, { checkId: saved.id });
    });
  }
  if (name === 'answer_quick_check') {
    const plan = planAnswer(pic, args ?? {});
    if (typeof plan === 'string') return problem(plan);
    return asPerson(sub, async () => {
      const d = await dataLayer();
      const ok = await d.patchCheck(plan.checkId, (c) => ({
        answers: { ...(c.answers ?? {}), [plan.signId]: [...(c.answers?.[plan.signId] ?? []), plan.answer].slice(-52) },
      }));
      if (!ok) return problem("That didn't save. Try again in a moment.");
      return note(d, plan.text, { checkId: plan.checkId, answers: plan.before });
    });
  }
  const plan = planRemoveCheck(pic, args ?? {});
  if (typeof plan === 'string') return problem(plan);
  return asPerson(sub, async () => {
    const d = await dataLayer();
    // The whole saved check, so undo brings it back with its answers and where it stood.
    const row = await one<{ result: unknown }>(d.supabase.from('coach_checkins').select('result').eq('id', plan.checkId).maybeSingle());
    if (!row || !(await d.removeCheck(plan.checkId))) return problem("That didn't save. Try again in a moment.");
    return note(d, plan.text, { result: row.result });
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
    } else if (action === 'push_program_back') await d.undoPush(before.pushId, before.ids, before.weeks);
    else if (action === 'push_week_back') await d.undoWeekPush(before.pushed, before.weeks);
    else if (action === 'take_lighter_week') {
      await d.patchLighter(before.undo, day);
      if (before.markId) await d.unmarkLighterWeek(before.markId);
    } else if (action === 'add_readiness_check') {
      if (!(await d.removeCheck(before.checkId))) return problem("That didn't go through. Try again in a moment.");
    } else if (action === 'answer_quick_check') {
      if (!(await d.patchCheck(before.checkId, () => ({ answers: before.answers })))) return problem('That check is gone, so its answer is gone with it.');
    } else if (action === 'remove_readiness_check') {
      await one(d.supabase.from('coach_checkins').insert({ week_start: mondayOf(day), result: before.result }));
    } else return problem("That change can't be undone here.");
    await one(d.supabase.from('coach_checkins').update({ result: { ...last.result, undone: true } }).eq('id', last.id));
    return done(`Undone: ${String(text).replace(/\.$/, '')}. It's back as it was.`);
  });
}
