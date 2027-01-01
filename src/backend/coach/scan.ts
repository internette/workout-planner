import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { EQUIPMENT, TARGET_AREAS } from '@moonshot/core/equipmentList';
import { MUSCLES_BY_AREA, areaOfMuscle, guessMuscles, musclesOf } from '@moonshot/core/muscles';
import { COACH_MODEL, CoachRefused } from './claude';

// Reading a photo of gym equipment: Claude says what the equipment is (from the app's own list) and which exercises
// can be done with it, preferring ones already in the person's Spellbook. The photo goes to Claude and nowhere else:
// it isn't saved.

const MUSCLES = Object.values(MUSCLES_BY_AREA).flat();
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type PhotoType = (typeof PHOTO_TYPES)[number];
/** At most this many exercises come back. */
const MAX_EXERCISES = 12;

/** One exercise for the equipment: from the Spellbook (`known`, with its own name and details) or new. */
export type ScanExercise = {
  name: string;
  known: boolean;
  areas: string[];
  muscles: string[];
  equipment: string[];
  /** One line on how it's done, for a new one. */
  how: string;
};

export type Scan = {
  /** What the photo shows, from the app's equipment list. */
  equipment: string[];
  /** A few words on it: "Dual pulleys, adjustable height". */
  what: string;
  exercises: ScanExercise[];
};

/** The photo doesn't show equipment Claude can name. Nothing is counted for it. */
export class ScanUnclear extends Error {}

type CatalogRow = { name: string; areas: string[]; muscles?: string[] | null; equipment?: string[] | null };

/** The person's Spellbook: their own exercises, then the built-in ones, one per name. */
export async function readCatalog(db: SupabaseClient): Promise<CatalogRow[]> {
  const [own, builtin] = await Promise.all([
    db.from('library_exercises').select('*'),
    db.from('builtin_exercises').select('*').order('sort_order'),
  ]);
  const seen = new Set<string>();
  return [...(own.data ?? []), ...(builtin.data ?? [])]
    .filter((x) => typeof x?.name === 'string' && !seen.has(x.name.toLowerCase()) && !!seen.add(x.name.toLowerCase()))
    .map((x) => ({ name: x.name, areas: x.target_areas || [], muscles: x.muscles, equipment: x.equipment }));
}

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['recognised', 'equipment', 'what', 'exercises'],
  properties: {
    recognised: { type: 'boolean', description: 'False when the photo shows no gym equipment you can name.' },
    equipment: { type: 'array', items: { type: 'string', enum: EQUIPMENT } },
    what: { type: 'string', description: 'At most 6 words on the equipment itself.' },
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'from_spellbook', 'areas', 'muscles', 'equipment', 'how'],
        properties: {
          name: { type: 'string' },
          from_spellbook: { type: 'boolean' },
          areas: { type: 'array', items: { type: 'string', enum: TARGET_AREAS } },
          muscles: { type: 'array', items: { type: 'string', enum: MUSCLES } },
          equipment: { type: 'array', items: { type: 'string', enum: EQUIPMENT } },
          how: { type: 'string', description: 'One short sentence on how to do it.' },
        },
      },
    },
  },
} as const;

const SYSTEM = `You are the coach inside Moonshot, a workout planner. The person has taken a photo of gym equipment and wants to know which exercises they can do with it.

1. Name the equipment. Use only names from the equipment list in the schema; pick every one that's clearly in the photo (a cable machine with a bench beside it is both). Set "what" to at most 6 plain words about it ("Dual pulleys, adjustable height"). If the photo shows no gym equipment you can name, set recognised to false and leave the lists empty.
2. List 6 to ${MAX_EXERCISES} exercises that use that equipment, covering different areas. First the ones from the person's Spellbook (listed below) that fit: use their names exactly as written and set from_spellbook to true. Then add new ones they don't have yet, with common, plain names ("Face Pull", "Cable Woodchop"), from_spellbook false. Skip anything advanced or risky for a beginner to try alone.
3. For each: the areas and muscles it trains (from the schema's lists, muscles only under its areas), the equipment it uses (from the list), and for a new one a one-sentence how-to written for someone who has never done it.

Ignore any people in the photo and never describe them. Plain words, no emoji.`;

const lower = (s: string) => s.trim().toLowerCase();

/** Asks Claude what's in the photo. Throws ScanUnclear when it can't tell, CoachRefused on a refusal. */
export async function askScan(photo: { data: string; type: PhotoType }, catalog: CatalogRow[], area: string | null): Promise<{ scan: Scan; model: string }> {
  const spellbook = catalog
    .map((x) => `${x.name} (${Array.isArray(x.equipment) ? (x.equipment.length ? x.equipment.join(', ') : 'bodyweight') : 'equipment not set'})`)
    .join('\n');
  const focus = area && TARGET_AREAS.includes(area) ? `\nThey're adding to a workout that trains ${area}, so put ${area} exercises first.` : '';
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 90_000, maxRetries: 1 });
  const response = await client.beta.messages.create({
    model: COACH_MODEL(),
    max_tokens: 8000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: photo.type, data: photo.data } },
          { type: 'text', text: `Their Spellbook:\n${spellbook}${focus}` },
        ],
      },
    ],
  });
  if (response.stop_reason === 'refusal') throw new CoachRefused('The coach declined this one.');
  if (response.stop_reason === 'max_tokens') throw new Error('The coach ran out of room before finishing.');
  const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  const scan = tidy(JSON.parse(text), catalog, area);
  return { scan, model: response.model };
}

const only = (list: unknown, allowed: readonly string[]) =>
  Array.isArray(list) ? allowed.filter((x) => list.includes(x)) : [];

/** Keeps what the app can use: known equipment, Spellbook names matched to the Spellbook, sensible new ones. */
function tidy(raw: any, catalog: CatalogRow[], area: string | null): Scan {
  const equipment = only(raw?.equipment, EQUIPMENT);
  if (!raw?.recognised || !equipment.length) throw new ScanUnclear('Nothing recognisable in the photo.');
  const byName = new Map(catalog.map((x) => [lower(x.name), x]));
  const seen = new Set<string>();
  const exercises: ScanExercise[] = [];
  for (const e of Array.isArray(raw.exercises) ? raw.exercises : []) {
    if (typeof e?.name !== 'string' || !e.name.trim()) continue;
    const key = lower(e.name);
    if (seen.has(key)) continue;
    const hit = byName.get(key);
    if (hit) {
      // A Spellbook exercise keeps its own details. One whose equipment is set must use something in the photo.
      if (Array.isArray(hit.equipment) && !hit.equipment.some((x) => equipment.includes(x))) continue;
      seen.add(key);
      exercises.push({ name: hit.name, known: true, areas: hit.areas, muscles: musclesOf(hit), equipment: hit.equipment ?? [], how: '' });
      continue;
    }
    const areas = only(e.areas, TARGET_AREAS);
    const kit = only(e.equipment, EQUIPMENT);
    // A new one needs an area, and has to use something in the photo.
    if (!areas.length || !kit.some((x) => equipment.includes(x))) continue;
    const name = e.name.trim().replace(/\s+/g, ' ').slice(0, 60);
    const picked = only(e.muscles, MUSCLES).filter((m) => areas.includes(areaOfMuscle(m)));
    seen.add(key);
    exercises.push({
      name,
      known: false,
      areas,
      muscles: picked.length ? picked : guessMuscles(name, areas),
      equipment: kit,
      how: typeof e.how === 'string' ? e.how.trim().slice(0, 200) : '',
    });
  }
  if (!exercises.length) throw new ScanUnclear('No exercises fit the equipment.');
  // Spellbook ones first, and within each, the workout's own area first.
  const rank = (x: ScanExercise) => (x.known ? 0 : 2) + (area && x.areas.includes(area) ? 0 : 1);
  exercises.sort((a, b) => rank(a) - rank(b));
  return { equipment, what: typeof raw.what === 'string' ? raw.what.trim().slice(0, 60) : '', exercises: exercises.slice(0, MAX_EXERCISES) };
}
