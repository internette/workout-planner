import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { TARGET_AREAS } from '@moonshot/core/equipmentList';
import { COACH_MODEL, CoachRefused } from './claude';

// Readiness with the coach (docs/specs/coach.md, rules 41 to 44): signs for a season or event, and a short prep block
// for a dated check. The coach answers in a fixed shape; `tidySigns` and `tidyPrep` keep only what the app can count
// and put in a workout.

type CatalogRow = { name: string; areas: string[]; equipment?: string[] | null };
type SessionKind = 'lift' | 'run' | 'ride' | 'climb' | 'yoga' | 'stretch';

/** A readiness sign, in the shape the app saves (frontend/shared/skills.ts `Sign`, which the server can't import). */
export type Sign =
  | { kind: 'did'; id: string; exercise: string; sets: number; reps?: number; seconds?: number }
  | { kind: 'often'; id: string; label: string; noun: string; perWeek: number; weeks: number; areas?: string[]; kinds?: SessionKind[] }
  | { kind: 'check'; id: string; title: string; question: string; unit: string; target: number; lower?: boolean };

/** The coach had nothing the app could use. Nothing is counted for it. */
export class ReadinessUnfit extends Error {}

const KINDS: { kind: SessionKind; label: string; noun: string }[] = [
  { kind: 'lift', label: 'Lifting', noun: 'lifting day' },
  { kind: 'run', label: 'Runs and walks', noun: 'run' },
  { kind: 'ride', label: 'Rides', noun: 'ride' },
  { kind: 'climb', label: 'Climbing', noun: 'climbing day' },
  { kind: 'yoga', label: 'Yoga', noun: 'yoga session' },
  { kind: 'stretch', label: 'Stretching', noun: 'stretch' },
];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const nullable = (type: string, more: object = {}) => ({ anyOf: [{ type, ...more }, { type: 'null' }] });

const SIGNS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['signs'],
  properties: {
    signs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'exercise', 'sets', 'reps', 'seconds', 'area', 'session_kind', 'per_week', 'weeks', 'question', 'unit', 'target', 'lower'],
        properties: {
          kind: { type: 'string', enum: ['workout_target', 'how_often', 'quick_check'] },
          exercise: nullable('string'),
          sets: nullable('integer'),
          reps: nullable('integer'),
          seconds: nullable('integer'),
          area: nullable('string', { enum: TARGET_AREAS }),
          session_kind: nullable('string', { enum: KINDS.map((k) => k.kind) }),
          per_week: nullable('integer'),
          weeks: nullable('integer'),
          question: nullable('string'),
          unit: nullable('string'),
          target: nullable('number'),
          lower: nullable('boolean'),
        },
      },
    },
  },
} as const;

const PREP_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['exercises'],
  properties: {
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'sets', 'reps', 'seconds', 'days'],
        properties: {
          name: { type: 'string' },
          sets: { type: 'integer' },
          reps: nullable('integer'),
          seconds: nullable('integer'),
          days: { type: 'array', items: { type: 'string', enum: DAYS } },
        },
      },
    },
  },
} as const;

const STYLE = 'Plain words, written for a beginner, no gym shorthand and no emoji.';

export function signsPrompt(p: { name: string; date: string; today: string; catalog: CatalogRow[]; recent: string }): string {
  return [
    `They want to be ready for: ${p.name}, on ${p.date}. Today is ${p.today}.`,
    'Their Spellbook (use exercise names exactly as written):',
    p.catalog.map((x) => `- ${x.name} (${x.areas.join(', ') || 'no area'})`).join('\n'),
    p.recent ? 'Their recent training:\n' + p.recent : 'No recent training logged.',
  ].join('\n\n');
}

const SIGNS_SYSTEM = `You are the coach inside Moonshot, a workout planner. The person is getting ready for a season or event by a date. Give 2 to 4 signs that would tell them they're ready, which a beginner could reach by the date from where they are now.

Each sign is one of:
- workout_target: an exercise from their Spellbook, with sets and either reps or seconds (for a hold). It's met when done in two workouts within two weeks. Leave the other fields null.
- how_often: workouts of one body area (area) or one kind (session_kind), per_week times a week for weeks weeks in a row (weeks between 2 and 8). Set exactly one of area or session_kind.
- quick_check: something they test themselves and answer at the weekend: a short question, its unit (sec, cm, reps, min, km), the target where they're ready, and lower true only when less is better.

Mix kinds where it fits. ${STYLE}`;

export function prepPrompt(p: { name: string; date: string; today: string; left: string[]; days: string[]; catalog: CatalogRow[] }): string {
  return [
    `They're getting ready for: ${p.name}, on ${p.date}. Today is ${p.today}.`,
    'Signs still to reach:\n' + p.left.map((x) => '- ' + x).join('\n'),
    'The weekdays they already train, up to that date: ' + p.days.join(', ') + '.',
    'Their Spellbook (use exercise names exactly as written):',
    p.catalog.map((x) => `- ${x.name} (${x.areas.join(', ') || 'no area'})`).join('\n'),
  ].join('\n\n');
}

const PREP_SYSTEM = `You are the coach inside Moonshot, a workout planner. Build a short prep block toward the signs still to reach: 1 to 4 exercises from their Spellbook, each with sets and either reps or seconds (for a hold), and the weekdays it goes on, only from the weekdays they already train. Keep it gentle for a beginner: two or three days a week for each, at a dose below the sign. ${STYLE}`;

async function ask(system: string, text: string, schema: { [key: string]: unknown }): Promise<any> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 90_000, maxRetries: 1 });
  const response = await client.beta.messages.create({
    model: COACH_MODEL(),
    max_tokens: 4000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system,
    messages: [{ role: 'user', content: text }],
  });
  if (response.stop_reason === 'refusal') throw new CoachRefused('The coach declined this one.');
  if (response.stop_reason === 'max_tokens') throw new Error('The coach ran out of room before finishing.');
  return JSON.parse(response.content.flatMap((b: any) => (b.type === 'text' ? [b.text] : [])).join(''));
}

const int = (x: unknown, min: number, max: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : null);
const text = (x: unknown, max: number) => (typeof x === 'string' && x.trim() ? x.trim().replace(/\s+/g, ' ').slice(0, max) : '');

/** Keeps the signs the app can count (rule 41): Spellbook exercises with sensible doses, known areas and kinds, and
 * finished quick checks. At most four. */
export function tidySigns(raw: any, catalog: CatalogRow[]): Sign[] {
  const byName = new Map(catalog.map((x) => [x.name.trim().toLowerCase(), x.name]));
  const out: Sign[] = [];
  const seen = new Set<string>();
  for (const s of Array.isArray(raw?.signs) ? raw.signs : []) {
    const id = 's' + (out.length + 1);
    if (s?.kind === 'workout_target') {
      const name = byName.get(text(s.exercise, 80).toLowerCase());
      const sets = int(s.sets, 1, 6);
      const seconds = int(s.seconds, 5, 600);
      const reps = int(s.reps, 1, 50);
      if (!name || !sets || (!seconds && !reps) || seen.has(name)) continue;
      seen.add(name);
      out.push({ kind: 'did', id, exercise: name, sets, ...(seconds ? { seconds } : { reps: reps! }) });
    } else if (s?.kind === 'how_often') {
      const perWeek = int(s.per_week, 1, 7);
      const weeks = int(s.weeks, 1, 8);
      if (!perWeek || !weeks) continue;
      if (TARGET_AREAS.includes(s.area)) {
        out.push({ kind: 'often', id, label: s.area, noun: (s.area === 'Legs' ? 'leg' : s.area.toLowerCase()) + ' day', perWeek, weeks, areas: [s.area] });
        continue;
      }
      const k = KINDS.find((x) => x.kind === s.session_kind);
      if (k) out.push({ kind: 'often', id, label: k.label, noun: k.noun, perWeek, weeks, kinds: [k.kind] });
    } else if (s?.kind === 'quick_check') {
      const question = text(s.question, 100);
      const unit = text(s.unit, 12);
      const target = typeof s.target === 'number' && Number.isFinite(s.target) && s.target >= 0 ? Math.round(s.target * 10) / 10 : null;
      if (!question || target == null) continue;
      const ask = /\?$/.test(question) ? question : question + '?';
      out.push({
        kind: 'check',
        id,
        title: ask.replace(/\?$/, '') + ': ' + (s.lower ? 'down to ' : '') + target + (unit ? ' ' + unit : ''),
        question: ask,
        unit,
        target,
        ...(s.lower === true ? { lower: true } : {}),
      });
    }
    if (out.length >= 4) break;
  }
  return out;
}

export type PrepItem = { exercise: string; sets: number; reps?: number; seconds?: number; days: number[] };

/** Keeps a prep block the app can add (rule 42): Spellbook exercises, sensible doses, on weekdays they already train
 * (0 is Sunday). At most four. */
export function tidyPrep(raw: any, catalog: CatalogRow[], trainDays: number[]): PrepItem[] {
  const byName = new Map(catalog.map((x) => [x.name.trim().toLowerCase(), x.name]));
  const out: PrepItem[] = [];
  for (const e of Array.isArray(raw?.exercises) ? raw.exercises : []) {
    const name = byName.get(text(e?.name, 80).toLowerCase());
    const sets = int(e?.sets, 1, 6);
    const seconds = int(e?.seconds, 5, 600);
    const reps = int(e?.reps, 1, 50);
    const days = Array.from(new Set((Array.isArray(e?.days) ? e.days : []).map((d: unknown) => DAYS.indexOf(String(d))))).filter((d): d is number => trainDays.includes(d as number)).sort();
    if (!name || !sets || (!seconds && !reps) || !days.length || out.some((x) => x.exercise === name)) continue;
    out.push({ exercise: name, sets, ...(seconds ? { seconds } : { reps: reps! }), days });
    if (out.length >= 4) break;
  }
  return out;
}

export async function askSigns(p: Parameters<typeof signsPrompt>[0]): Promise<Sign[]> {
  const signs = tidySigns(await ask(SIGNS_SYSTEM, signsPrompt(p), SIGNS_SCHEMA), p.catalog);
  if (!signs.length) throw new ReadinessUnfit('No signs the app can count.');
  return signs;
}

export async function askPrep(p: Parameters<typeof prepPrompt>[0] & { trainDays: number[] }): Promise<PrepItem[]> {
  const items = tidyPrep(await ask(PREP_SYSTEM, prepPrompt(p), PREP_SCHEMA), p.catalog, p.trainDays);
  if (!items.length) throw new ReadinessUnfit('No prep the app can add.');
  return items;
}
