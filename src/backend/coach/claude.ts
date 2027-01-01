import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { CoachContext } from './gather';
import { holdsWeight } from '@moonshot/core/coach/progression';

// The coach itself: one request to Claude with the person's recent training, answered as JSON in a fixed shape.
// The key (ANTHROPIC_API_KEY) is read here, on the server, and never reaches the browser.

export const COACH_MODEL = () => process.env.COACH_MODEL || 'claude-opus-5-5';

export const SUGGESTION_KINDS = ['heavier', 'lighter', 'more_reps', 'longer_hold', 'move_day', 'swap', 'add', 'lighter_week', 'keep'] as const;
export type SuggestionKind = (typeof SUGGESTION_KINDS)[number];

export type Suggestion = {
  kind: SuggestionKind;
  /** The workout it's about, by its name in Moonshot. */
  workout: string | null;
  /** The exercise it's about, by its name in Moonshot. */
  exercise: string | null;
  /** One or two plain sentences for the card. */
  text: string;
  /** The change itself, so the Edit screen can be filled in: only the fields it changes are set. */
  change: {
    weight_lb: number | null;
    reps: number | null;
    sets: number | null;
    hold_seconds: number | null;
    from_date: string | null;
    to_date: string | null;
    new_exercise: string | null;
  };
};

export type CheckIn = { headline: string; summary: string; suggestions: Suggestion[] };

const nullable = (type: string) => ({ anyOf: [{ type }, { type: 'null' }] });

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['headline', 'summary', 'suggestions'],
  properties: {
    headline: { type: 'string', description: 'At most 8 words.' },
    summary: { type: 'string', description: 'Two or three sentences about the week.' },
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'workout', 'exercise', 'text', 'change'],
        properties: {
          kind: { type: 'string', enum: [...SUGGESTION_KINDS] },
          workout: nullable('string'),
          exercise: nullable('string'),
          text: { type: 'string' },
          change: {
            type: 'object',
            additionalProperties: false,
            required: ['weight_lb', 'reps', 'sets', 'hold_seconds', 'from_date', 'to_date', 'new_exercise'],
            properties: {
              weight_lb: nullable('number'),
              reps: nullable('integer'),
              sets: nullable('integer'),
              hold_seconds: nullable('integer'),
              from_date: nullable('string'),
              to_date: nullable('string'),
              new_exercise: nullable('string'),
            },
          },
        },
      },
    },
  },
} as const;

const SYSTEM = `You are the coach inside Moonshot, a workout planner. Once a week you look over the person's last four weeks of training and the week ahead, and write a short check-in.

How to read the log: each session shows the plan for every exercise and, where logged, what was actually done set by set ("40 lb × 8"). "done as planned" means the exercise was ticked without logging sets. "missed" means a past session that wasn't done. Effort is 1 (easy) to 5 (all-out).

What to write:
- headline: at most 8 words, specific to this week.
- summary: two or three plain sentences. Say what went well and the one thing that matters most. Mention a missed or skipped session only if it's a pattern or it matters.
- suggestions: zero to four changes for the coming weeks, the most useful first. Only suggest a change the log supports, and say what in the log supports it, with the numbers. If nothing should change, give one "keep" suggestion or none.

Kinds:
- heavier / lighter: change an exercise's weight. Set change.weight_lb to the new weight. Go up in the smallest sensible step (5 lb for free weights, 10 lb for machines and cables). Suggest heavier only when every set hit its planned reps for at least two sessions in a row and effort wasn't 5, or when "Going up in weight" says a lift is ready for the next step.
- Going up in weight: after a step up in weight, fewer reps is expected and is progress (60 lb × 12 then 70 lb × 9 means they got stronger). For a lift listed as building back up under "Going up in weight", keep it at the new weight: suggest more_reps toward the old reps, or keep, and say they're building back up; never lighter (don't send them back to the old weight) and never heavier yet. Only when it's listed as stalled, a smaller step is fine: lighter to a weight between the old and new ones (for example 65 lb between 60 and 70), never below the old weight. Reps short of plan on such a lift are not a sign of a hard week.
- more_reps: set change.reps (and change.sets if that changes too).
- longer_hold: for a timed hold; set change.hold_seconds, 5 or 10 seconds more.
- move_day: move a planned session; set change.from_date and change.to_date (YYYY-MM-DD, both from the week ahead or a free day in it).
- swap: replace an exercise; set change.new_exercise.
- add: add an exercise for a muscle marked LOW in "Sets per muscle". Set workout to a workout in the week ahead that already trains that muscle's area (or the closest fit), change.new_exercise to one of the exercises listed for that muscle (exact name), and change.sets with change.reps (or change.hold_seconds for a hold): start easy, 2 or 3 sets of 10 to 15. Prefer one they've done before, then one using equipment they already use. Say which muscle and the numbers behind it ("your calves got no sets in 4 weeks"). Never add back, biceps or grip work to a workout on a climbing day, and never pile more onto a day that's already long. At most one add per check-in, two only if two muscles had no sets at all. Leave exercise null.
- lighter_week: a deload, the whole week ahead made easier (the app takes one set off each lift and brings weights to about two-thirds; holds, stretching, yoga, rides and runs stay). Set change.from_date to the Monday of next week (YYYY-MM-DD). Suggest it only when "Effort by week" or the log clearly shows training getting harder to recover from: average effort up three weeks in a row, or 4 or more two weeks running, or logged reps short of plan on two or more lifts in the last two weeks (not counting lifts building back up after a step up in weight), or notes about being tired, sore or run down. Never in the first three weeks of the log, never within four weeks of a lighter week listed under "Lighter weeks", and never alongside heavier or more_reps for next week. Give the numbers ("effort went 3.1, 3.6, 4.0, 4.4"). Put it first when you suggest it. Leave workout and exercise null.
- keep: no change; say why staying put is right.
Leave every other change field null. workout and exercise must be names exactly as they appear in the log; leave exercise null for move_day, add and lighter_week. A week listed under "Lighter weeks" had lower weights and fewer sets on purpose: don't read its numbers as a slump.

Style: warm and direct, like a good coach texting. Plain words, no emoji, no medical advice. Write for someone who may be new to training: start with something they did well, even in a hard week; call it a lighter week, never a deload; skip gym shorthand (volume, RPE, failure, progressive overload, hypertrophy), or say what a term means in a few words; never make a missed session sound like a failure. If something sounds like pain or injury in a note, suggest easing off and seeing a professional rather than training through it. Never invent sessions, numbers or exercises that aren't in the log; an add uses only the exercises listed for a low muscle.`;

export class CoachRefused extends Error {}

/** Asks Claude for a check-in on `ctx`. Throws on an API error or an answer it can't use. */
export async function askCoach(ctx: CoachContext): Promise<{ checkIn: CheckIn; model: string }> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 120_000, maxRetries: 1 });
  const response = await client.beta.messages.create({
    model: COACH_MODEL(),
    max_tokens: 16000,
    // Thinking is adaptive (always on for this model); effort keeps a weekly note quick and inexpensive.
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    // If Claude declines on safety grounds, the API retries on its default fallback model in the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    messages: [{ role: 'user', content: ctx.text }],
  });
  if (response.stop_reason === 'refusal') throw new CoachRefused('The coach declined this one.');
  if (response.stop_reason === 'max_tokens') throw new Error('The coach ran out of room before finishing.');
  const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  const raw = JSON.parse(text) as CheckIn;
  return { checkIn: tidy(raw, ctx), model: response.model };
}

const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
const isoOrNull = (s: unknown) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
const numOrNull = (n: unknown, max: number) => (typeof n === 'number' && isFinite(n) && n > 0 && n <= max ? n : null);

/** Keeps only what the app can use: known kinds, names that exist in the log, sensible numbers, at most four. */
export function tidy(raw: CheckIn, ctx: CoachContext): CheckIn {
  const suggestions = (Array.isArray(raw.suggestions) ? raw.suggestions : [])
    .filter((s) => SUGGESTION_KINDS.includes(s?.kind))
    .map((s): Suggestion => {
      const c = s.change ?? ({} as Suggestion['change']);
      const add = s.kind === 'add';
      const week = s.kind === 'lighter_week';
      return {
        kind: s.kind,
        workout: !week && s.workout && (add ? ctx.ahead : ctx.workouts).has(s.workout) ? s.workout : null,
        exercise: !add && !week && s.exercise && ctx.exercises.has(s.exercise) ? s.exercise : null,
        text: clip(s.text, 400),
        change: {
          weight_lb: numOrNull(c.weight_lb, 2000),
          reps: numOrNull(c.reps, 200),
          sets: numOrNull(c.sets, 20),
          hold_seconds: numOrNull(c.hold_seconds, 3600),
          from_date: isoOrNull(c.from_date),
          to_date: isoOrNull(c.to_date),
          new_exercise: add ? (typeof c.new_exercise === 'string' && ctx.addable.has(c.new_exercise) ? c.new_exercise : null) : clip(c.new_exercise, 80) || null,
        },
      };
    })
    // A change to an exercise needs that exercise; moving a day needs its workout and both dates.
    .filter((s) => {
      if (!s.text) return false;
      // Going lighter or heavier on a lift that's building back up after a step up in weight would undo it (rule 51).
      const step = s.exercise ? ctx.steps?.get(s.exercise) : undefined;
      if (step && holdsWeight(step, s.kind, s.change.weight_lb)) return false;
      if (['heavier', 'lighter', 'more_reps', 'longer_hold', 'swap'].includes(s.kind)) return !!s.exercise;
      if (s.kind === 'add') return !!s.workout && !!s.change.new_exercise && (!!s.change.reps || !!s.change.hold_seconds);
      if (s.kind === 'move_day') return !!s.workout && !!s.change.from_date && !!s.change.to_date;
      return true;
    })
    .slice(0, 4);
  return { headline: clip(raw.headline, 80), summary: clip(raw.summary, 800), suggestions };
}
