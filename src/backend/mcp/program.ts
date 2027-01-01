// A whole program from the assistant (docs/specs/assistant-plans.md, "Programs to look over", rules 45 and 46).
// Checked for its shape with the coach's own program checks, in their assistant mode (no wizard answers to hold it to),
// then saved as a draft in plan_drafts beside the plans, so one card waits at a time. Pure, so it can be tested.

import { checkProgram, cleanAnswers, DRAFT_LIMITS, type CatalogExercise, type ProgramDraft } from '@moonshot/core/programDraft';
import { EQUIPMENT } from '@moonshot/core/equipmentList';

const AREAS = ['Core', 'Arms', 'Back', 'Legs', 'Chest', 'Shoulders'];

export const PROGRAM_TOOL = {
  name: 'save_program',
  title: 'Save a program to Moonshot',
  description:
    `Saves a whole program to Moonshot as a draft for the person to look over, like one from Moonshot's own coach: workouts, and blocks of weeks that say which workouts go on each weekday. Use it when they want a program to run (it repeats week after week and can be started on any Sunday), and save_plan for workouts on particular dates. It replaces any plan or program they haven't decided on yet, so after changes send the whole program again. Nothing is saved to their programs until they keep it in Moonshot. Up to ${DRAFT_LIMITS.workouts} workouts and ${DRAFT_LIMITS.blocks} blocks. Prefer exercise names from get_training_context; new names are fine and are added to their Spellbook when they keep it.`,
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    required: ['name', 'workouts', 'blocks'],
    properties: {
      name: { type: 'string', maxLength: DRAFT_LIMITS.name, description: 'The program\'s name, e.g. "Ski Season Strong".' },
      summary: { type: 'string', maxLength: DRAFT_LIMITS.summary, description: 'A sentence or two on why it fits them.' },
      workouts: {
        type: 'array',
        minItems: 1,
        maxItems: DRAFT_LIMITS.workouts,
        description: 'Each workout once; blocks refer to them by name.',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'kind', 'minutes'],
          properties: {
            name: { type: 'string', maxLength: DRAFT_LIMITS.name, description: 'Unique within the program.' },
            kind: { type: 'string', enum: ['lift', 'ride', 'run'] },
            warmup: { type: 'boolean', description: 'A short warm-up done before another workout that day.' },
            stretch: { type: 'boolean', description: 'A stretching routine (a cool-down, or a day of its own).' },
            yoga: { type: 'boolean', description: 'A yoga flow.' },
            minutes: { type: 'integer', minimum: 5, maximum: 240 },
            notes: { type: 'string', maxLength: DRAFT_LIMITS.notes },
            exercises: {
              type: 'array',
              maxItems: DRAFT_LIMITS.exercises,
              description: 'Required for a lift, in order. Leave out for a ride or run.',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['name', 'sets'],
                properties: {
                  name: { type: 'string', maxLength: DRAFT_LIMITS.name },
                  sets: { type: 'integer', minimum: 1, maximum: 10 },
                  reps: { type: 'integer', minimum: 1, maximum: 50, description: 'Reps a set. Give reps or hold_seconds, not both.' },
                  hold_seconds: { type: 'integer', minimum: 5, maximum: 600, description: 'Seconds a set, for a hold or a stretch.' },
                  weight_lb: { type: 'number', minimum: 0, description: 'Pounds, for the first week. Leave out for bodyweight.' },
                  rest_seconds: { type: 'integer', minimum: 0, maximum: 300 },
                  each_side: { type: 'boolean', description: 'Done one side at a time.' },
                  equipment: { type: 'array', items: { type: 'string', enum: EQUIPMENT }, description: 'For a new exercise: what it needs (empty for bodyweight).' },
                  areas: { type: 'array', items: { type: 'string', enum: AREAS }, description: 'For a new exercise: the areas it works.' },
                },
              },
            },
          },
        },
      },
      blocks: {
        type: 'array',
        minItems: 1,
        maxItems: DRAFT_LIMITS.blocks,
        description: 'The program in order, e.g. a 4-week Build then a 2-week Peak.',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'weeks', 'days'],
          properties: {
            name: { type: 'string', maxLength: 40 },
            weeks: { type: 'integer', minimum: 1, maximum: 12 },
            by_week: { type: 'boolean', description: 'True when weights go up week by week (each week gets its own copy).' },
            climb_lb: { type: 'integer', minimum: 0, maximum: 20, description: 'With by_week: pounds added to weighted lifts each step.' },
            climb_every: { type: 'integer', minimum: 1, maximum: 4, description: 'With by_week: every how many weeks.' },
            days: {
              type: 'array',
              description: 'Each training day of the week: 0 is Sunday, 6 is Saturday, with the workouts in the order they are done.',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['day', 'workouts'],
                properties: {
                  day: { type: 'integer', minimum: 0, maximum: 6 },
                  workouts: { type: 'array', minItems: 1, items: { type: 'string' } },
                },
              },
            },
          },
        },
      },
    },
  },
} as const;

/** The program as the assistant sent it, checked: what to save, or the problems worded for the assistant to fix. */
export function checkAssistantProgram(
  args: unknown,
  catalog: CatalogExercise[],
): { title: string; summary: string | null; program: ProgramDraft } | { problems: string[] } {
  const r = checkProgram(args, cleanAnswers({}), catalog, { assistant: true });
  if ('problems' in r) return r;
  return { title: r.draft.name, summary: r.draft.summary || null, program: r.draft };
}

/** How the assistant hears it was saved. */
export function programSaved(p: ProgramDraft, where: string): string {
  const weeks = p.blocks.reduce((s, b) => s + b.weeks, 0);
  const days = Math.max(...p.blocks.map((b) => b.days.length));
  return (
    `Saved "${p.name}" to Moonshot as a draft: ${weeks} week${weeks === 1 ? '' : 's'}, ${days} day${days === 1 ? '' : 's'} a week. ` +
    `It isn't in their programs yet. Tell them to go back to Moonshot (${where}) to look it over, then start it or save it for later; if Moonshot is still open there, it's already waiting for them.`
  );
}
