import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { EQUIPMENT, TARGET_AREAS } from '@moonshot/core/equipmentList';
import { musclesOf } from '@moonshot/core/muscles';
import {
  checkProgram,
  crossName,
  describeAnswers,
  type CatalogExercise,
  type ProgramAnswers,
  type ProgramDraft,
} from '@moonshot/core/programDraft';
import { COACH_MODEL, CoachRefused } from './claude';

// The program wizard's request (docs/specs/coach.md, "The program wizard"): Claude writes a whole program from the
// person's answers, their Spellbook and their recent training, as JSON in a fixed shape. The app checks it
// (shared/programDraft.ts) and sends what's wrong back once to be fixed; if it's still wrong, nothing is shown.

/** The coach couldn't write a program that passes the checks, even after one try at fixing it. Nothing is counted. */
export class ProgramUnfit extends Error {
  constructor(public problems: string[]) {
    super('The program still had problems after one fix.');
  }
}

const nullable = (type: string) => ({ anyOf: [{ type }, { type: 'null' }] });
const DAY_LIST = { type: 'array', items: { type: 'integer' } };

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'summary', 'workouts', 'blocks'],
  properties: {
    name: { type: 'string', description: 'The program name, 2 to 4 words.' },
    summary: { type: 'string', description: 'One or two sentences on why it is laid out this way.' },
    workouts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'kind', 'warmup', 'stretch', 'yoga', 'cross', 'minutes', 'notes', 'exercises'],
        properties: {
          name: { type: 'string' },
          kind: { type: 'string', enum: ['lift', 'ride', 'run'] },
          warmup: { type: 'boolean' },
          stretch: { type: 'boolean' },
          yoga: { type: 'boolean' },
          cross: { type: 'boolean' },
          minutes: { type: 'integer' },
          notes: { type: 'string' },
          exercises: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['name', 'sets', 'reps', 'hold_seconds', 'weight_lb', 'rest_seconds', 'each_side', 'equipment', 'areas'],
              properties: {
                name: { type: 'string' },
                sets: { type: 'integer' },
                reps: nullable('integer'),
                hold_seconds: nullable('integer'),
                weight_lb: nullable('number'),
                rest_seconds: { type: 'integer' },
                each_side: { type: 'boolean' },
                equipment: { type: 'array', items: { type: 'string', enum: EQUIPMENT } },
                areas: { type: 'array', items: { type: 'string', enum: TARGET_AREAS } },
              },
            },
          },
        },
      },
    },
    blocks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'weeks', 'by_week', 'climb_lb', 'climb_every', 'days'],
        properties: {
          name: { type: 'string' },
          weeks: { type: 'integer' },
          by_week: { type: 'boolean' },
          climb_lb: { type: 'integer' },
          climb_every: { type: 'integer' },
          days: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['day', 'workouts'],
              properties: { day: { type: 'integer' }, workouts: { type: 'array', items: { type: 'string' } } },
            },
          },
        },
      },
    },
  },
} as const;

const SYSTEM = `You are the coach inside Moonshot, a workout planner. The person answered a short wizard; write them a whole training program that fits it.

Shape:
- workouts: every workout in the program, each once, with a unique name (2 to 4 words, like "Legs and Glutes", "Push", "Hip Warm-up", "Full Body Stretch"). A workout is reused across days and weeks by name.
- blocks: 1 to 4 blocks run in order (named in plain words a beginner understands, like "Learn the moves", "Build up", "Push on"), whose weeks add up exactly to the weeks asked for. A program of 4 weeks is one block; longer ones usually two or three. For each block, days lists the weekdays (0 Sunday to 6 Saturday) and the workouts on each, in the order done: warm-up first, then the main workout, then a stretch.
- by_week: true when weighted lifts should climb through the block; then climb_lb (usually 5) is added every climb_every weeks (1 or 2). Otherwise false, 0 and 1. A first block for someone new is usually not by_week.

Rules the app checks (a program that breaks one is sent back):
- Workouts only on their training days, and no more training days than they gave. A day can hold a warm-up, one main workout and a stretch.
- Each training day's workouts add up to about the minutes asked for, never more than 15 over. Give each workout realistic minutes.
- Exercises: use the exact names from "Their Spellbook" whenever one fits; those need nothing else. Only when none fits, name a well-known exercise and give its equipment (from the list, empty for bodyweight) and areas. Every exercise must be doable with their equipment; with none, bodyweight only, and weight_lb null everywhere.
- Each exercise: sets 1 to 10, and either reps (1 to 50) or hold_seconds (5 to 600) for timed work (holds, stretches, planks), never both. rest_seconds 0 to 300. each_side true for one-side-at-a-time work.
- weight_lb: start from their logged weights in "Recent training" where they did the exercise (the same or a touch lighter for a new program); null when you can't know. A lift listed under "Going up in weight" as building back up starts at its new weight, never back at the old one, with reps near what they're doing now so they climb back toward the old reps; one listed as ready can take the next step. Never over their heaviest dumbbell for dumbbell or kettlebell work.
- Warm-ups: if asked, one warm-up workout (warmup true, 5 to 10 minutes, mobility and activation for that day) on every training day; if not, none. Stretching: "after" means a stretch workout (stretch true) on every training day; "own_days" means at least one training day holds only a stretch workout (longer, like a splits session); "none" means no stretch workouts.
- Cross training: plan around it. Never put back, biceps or grip work (rows, pull-downs, pull-ups, curls, hangs, carries) on a climbing day or the day before hard climbing, except in a warm-up. No weighted leg work the day before a hard run or ride. Only when they asked for it on the calendar, add it as its own workout (cross true, no exercises, named exactly as given, kind "run" for running, "ride" for cycling, else "lift"), on its own days only.
- Every workout listed must be on at least one day.

Good programming: match the goals (strength: fewer reps, heavier, longer rest; muscle: 8 to 15 reps, more sets; splits and mobility: long holds most days, hip and hamstring work; fitness: a balanced mix). Someone new gets fewer exercises, simpler moves and lighter starts. Balance push and pull, and train every major muscle across the week. Leave out anything that would load the areas they want to go easy on, and follow their note.

The summary is one or two plain sentences, warm and direct, on why the week is laid out as it is, for someone who may be new to training: no gym shorthand (volume, RPE, failure, progressive overload, hypertrophy). No emoji, no medical advice.`;

/** Their Spellbook as lines for the prompt: name, areas, muscles, equipment. */
function spellbook(catalog: CatalogExercise[]): string {
  return catalog
    .map((e) => {
      const need = e.equipment == null ? 'equipment not known' : e.equipment.length ? e.equipment.join(', ') : 'bodyweight';
      return `- ${e.name} (${e.areas.join(', ') || 'no area'}; works ${musclesOf(e).join(', ') || 'not known'}; needs ${need})`;
    })
    .join('\n');
}

export type ProgramAsk = {
  answers: ProgramAnswers;
  catalog: CatalogExercise[];
  /** The last four weeks as the weekly check-in reads them. */
  recent: string;
  /** For Change something: the draft so far, and what to change. */
  change?: { draft: ProgramDraft; ask: string };
};

/** The user turn for a program, with the draft and the ask for a change. */
export function programPrompt(p: ProgramAsk): string {
  const cross = p.answers.cross.filter((c) => c.onCalendar).map(crossName);
  return [
    '## Their answers',
    describeAnswers(p.answers),
    cross.length ? `Cross training workouts to put on the calendar, named exactly: ${cross.join(', ')}.` : '',
    '## Equipment names',
    EQUIPMENT.join(', '),
    '## Their Spellbook',
    spellbook(p.catalog),
    '## Recent training',
    p.recent || 'Nothing logged yet.',
    ...(p.answers.fromTraining
      ? [
          '## What their training shows',
          `Counted in the app from every workout they've done:\n${p.answers.fromTraining}\nRecommend the program that fits this: start from where they are (their latest logged weights, heavier where they've gone up, and never back below a weight they've just stepped up to while the reps build back up), change what's stuck or often skipped, give more to what's least worked, keep exercises they do often when they still fit, and go lighter if it has felt harder lately. You may swap a free-weight exercise for a machine one, or a machine one for free weights, for the same movement when that suits them better, but only with equipment in their answers (what they have now, which can differ from what they used). Say in the summary what you built on.`,
        ]
      : []),
    ...(p.change
      ? [
          '## The program so far',
          JSON.stringify(p.change.draft),
          '## What to change',
          `${p.change.ask}\nChange only that, keep everything else as it is, and keep to every rule.`,
        ]
      : []),
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Asks Claude for a program, checks it, and sends any problems back once. Throws ProgramUnfit when it still doesn't
 * pass, CoachRefused when Claude declines, or the API's own error.
 */
export async function askProgram(p: ProgramAsk): Promise<{ draft: ProgramDraft; model: string }> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 240_000, maxRetries: 1 });
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: programPrompt(p) }];
  let problems: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.beta.messages.create({
      model: COACH_MODEL(),
      max_tokens: 32000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages,
    });
    if (response.stop_reason === 'refusal') throw new CoachRefused('The coach declined this one.');
    if (response.stop_reason === 'max_tokens') throw new Error('The coach ran out of room before finishing.');
    const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    const checked = checkProgram(JSON.parse(text), p.answers, p.catalog);
    if ('draft' in checked) return { draft: checked.draft, model: response.model };
    problems = checked.problems;
    messages.push(
      { role: 'assistant', content: text },
      { role: 'user', content: `The app found these problems. Send the whole program again with them fixed:\n- ${problems.slice(0, 30).join('\n- ')}` },
    );
  }
  throw new ProgramUnfit(problems);
}
