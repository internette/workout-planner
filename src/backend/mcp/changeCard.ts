import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ASSISTANT_KINDS, changeLine, toSuggestion } from '@moonshot/core/coach/assistantChange';
import { planIn } from '@moonshot/core/coach/checkIn';
import { shortDate } from '@moonshot/core/planDraft';
import { todayOf } from './readTools';
import { planRowsFor } from './rows';

// A change to upcoming workouts for the person to look over (docs/specs/assistant-plans.md, rules 49 and 50). It's
// worked out here as the coach's Make this change works it out, from the app's own picture of their plan, so one that
// would do nothing goes back to the assistant with the reason instead of reaching the person.

export const CHANGE_CARD_TOOL = {
  name: 'suggest_change',
  title: 'Suggest a change to look over',
  description:
    "Sends one change to workouts already on the person's calendar to Moonshot, as a card for them to look over, like a suggestion from Moonshot's coach: heavier or lighter (the new weight_lb), more_reps (the new reps and/or sets), longer_hold (the new hold_seconds, and/or sets), add (new_exercise, from their Spellbook, to every upcoming session of a workout, with sets and reps or hold_seconds), or move_day (one workout from from_date to to_date). An exercise change applies to every upcoming session that has it (only those of `workout` when given), keeping week-by-week steps. It replaces any plan, program or change they haven't decided on yet. Nothing changes until they say yes in Moonshot.",
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    required: ['today', 'kind', 'why'],
    properties: {
      today: { type: 'string', description: "The person's own date today, YYYY-MM-DD." },
      kind: { type: 'string', enum: [...ASSISTANT_KINDS] },
      exercise: { type: 'string', description: 'For heavier, lighter, more_reps and longer_hold: the exercise, as Moonshot names it.' },
      workout: { type: 'string', description: 'The workout to move or add to; for an exercise change, only that workout (leave out for all).' },
      weight_lb: { type: 'number', minimum: 0, description: 'For heavier or lighter: the new weight for the next session.' },
      sets: { type: 'integer', minimum: 1, maximum: 20 },
      reps: { type: 'integer', minimum: 1, maximum: 200 },
      hold_seconds: { type: 'integer', minimum: 5, maximum: 600 },
      from_date: { type: 'string', description: 'For move_day: the day it is on now, YYYY-MM-DD.' },
      to_date: { type: 'string', description: 'For move_day: the new day, today or later, YYYY-MM-DD.' },
      new_exercise: { type: 'string', description: 'For add: the exercise to add.' },
      why: { type: 'string', maxLength: 300, description: 'One sentence the person reads on the card: why this change.' },
    },
  },
} as const;

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> };
const reply = (text: string, extra: Partial<ToolResult> = {}): ToolResult => ({ content: [{ type: 'text', text }], ...extra });

/** Works out the change and, when it does something, saves it as the waiting draft. `supersede` lets go of any other. */
export async function suggestChange(db: SupabaseClient, sub: string, args: any, source: string, supersede: () => Promise<void>): Promise<ToolResult> {
  const made = toSuggestion(args);
  if ('problems' in made) return reply(`The change wasn't sent. Fix these and send it again:\n- ${made.problems.join('\n- ')}`, { isError: true });
  const day = todayOf(args);
  const s = made.suggestion;
  // The picture pulls in the app's plan code, so it loads only when a change is sent.
  const { picture } = await import('./picture');
  const plan = planIn(picture(await planRowsFor(db, sub), day).model, s, day);
  if (plan.kind === 'none') return reply(`The change wasn't sent: ${plan.why}`, { isError: true });
  const line = changeLine(plan, shortDate);
  await supersede();
  const { data, error } = await db
    .from('plan_drafts')
    .insert({ user_id: sub, source, status: 'draft', title: line, summary: s.text || null, plan: { workouts: [], change: s } })
    .select('id').single();
  if (error) throw new Error(error.message);
  const where = `${(process.env.APP_BASE_URL || '').replace(/\/$/, '')}/calendar`;
  return reply(
    `Sent to Moonshot to look over: ${line}. Nothing has changed yet. Tell them to go back to Moonshot (${where}) to look it over and make the change; if Moonshot is still open there, it's already waiting for them.`,
    { structuredContent: { draft_id: data?.id ?? null } },
  );
}
