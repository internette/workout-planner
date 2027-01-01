// Converting between database columns and the strings and shapes the screens use. No database calls here: the web
// app, its server and the phone app each run their own queries and convert the rows with these.

import { DEFAULT_ZONE } from '../planDraft';
import { EQUIPMENT, LIFT_MINUTES, RIDE_MINUTES } from '../constants';
import { holdInName, minText } from '../helpers';
import type { CharmRow, Exercise, FoundRow, Profile, WorkoutEdit } from '../types';
import { bandOfLevel, levelOfBand } from '../bands';

// A held exercise's sets are timed, "3 × 45 sec", from hold_seconds in place of reps.
export const fmtSets = (sets: number | null, reps: number | null, hold: number | null = null) =>
  hold ? `${sets || 1} × ${hold} sec` : sets && reps ? `${sets} × ${reps}` : sets ? `${sets} ${sets === 1 ? 'set' : 'sets'}` : '—';

export function parseSets(text: string): { sets: number | null; reps: number | null; hold: number | null } | null {
  const h = text.trim().match(/^(\d+)\s*[×xX*]\s*(\d+)\s*sec\b/i);
  if (h) return { sets: Number(h[1]), reps: null, hold: Number(h[2]) };
  const m = text.trim().match(/^(\d+)\s*[×xX*]\s*(\d+)/);
  if (m) return { sets: Number(m[1]), reps: Number(m[2]), hold: null };
  const s = text.trim().match(/^(\d+)(\s*sets?)?$/i);
  return s ? { sets: Number(s[1]), reps: null, hold: null } : null;
}

// Whether the exercise tables have hold_seconds yet (the timed_holds migration). Until then a hold's time is the one
// in its name, and nothing writes the column. Set as the plan loads, from the rows it read.
let holdColumn = false;
export const setHoldColumn = (on: boolean) => {
  holdColumn = on;
};

export const fmtWeight = (value: number | null, unit: string | null) =>
  value != null ? `${value} ${unit || 'lb'}` : unit === 'body' ? 'body' : '—';

export function parseWeight(text: string): { value: number | null; unit: string | null } {
  const t = text.trim().toLowerCase();
  if (t.startsWith('body')) return { value: null, unit: 'body' };
  const m = t.match(/^(\d+(?:\.\d+)?)\s*(lbs?|kg)?/);
  return m
    ? { value: Number(m[1]), unit: m[2] ? m[2].replace('lbs', 'lb') : 'lb' }
    : { value: null, unit: null };
}

export const fmtRest = (sec: number | null) => (sec != null ? `${sec} sec` : '—');

export const parseRest = (text: string) => {
  const m = text.match(/\d+/);
  return m ? Number(m[0]) : null;
};

export const toExercise = (r: any): Exercise => ({
  id: r.id,
  name: r.name,
  // Its time, or for one saved before holds had their own, the time in its name.
  sets: fmtSets(r.sets, r.reps, r.hold_seconds ?? (r.reps == null ? holdInName(r.name) || null : null)),
  // A band's level was once saved as the weight (unit "band"); the band_level migration moves it to its own column.
  weight: r.weight_unit === 'band' ? '—' : fmtWeight(r.weight_value, r.weight_unit),
  ...(r.band_level !== undefined
    ? { band: bandOfLevel(r.band_level) }
    : r.weight_unit === 'band'
      ? { band: bandOfLevel(r.weight_value) }
      : {}),
  rest: fmtRest(r.rest_seconds),
  i: r.icon || 'h',
  areas: r.target_areas || [],
  equipment: Array.isArray(r.equipment) ? r.equipment : r.equipment === null ? null : undefined,
  ...('muscles' in r ? { muscles: Array.isArray(r.muscles) && r.muscles.length ? r.muscles : null } : {}),
});

export function exerciseRow(e: Exercise) {
  const sets = parseSets(e.sets);
  const weight = parseWeight(e.weight);
  return {
    name: e.name,
    sets: sets ? sets.sets : null,
    reps: sets ? sets.reps : null,
    ...(holdColumn ? { hold_seconds: sets ? sets.hold : null } : {}),
    weight_value: weight.value,
    weight_unit: weight.unit,
    rest_seconds: parseRest(e.rest),
    icon: e.i || 'h',
    target_areas: e.areas || [],
    ...(e.equipment !== undefined ? { equipment: e.equipment } : {}),
    ...(e.muscles !== undefined ? { muscles: e.muscles && e.muscles.length ? e.muscles : null } : {}),
    ...(e.band !== undefined ? { band_level: levelOfBand(e.band) } : {}),
  };
}

// Workout icon colors are saved as hex. The primary pink has changed over time (#E1699C, and for a while #D53181), so
// a workout saved with an earlier one shows today's, and still matches the pink in the color picker.
export const OLD_PINKS = ['#E1699C', '#D53181'];

/** `accent`: today's pink as a hex, from the design system (the caller passes it, as these rules don't draw). */
export const iconColorOf = (hex: string | null, accent: string) => (hex && OLD_PINKS.includes(hex.toUpperCase()) ? accent : hex);

// A workout's own target areas aren't set directly any more — they're whatever its exercises target, combined.
export const areasOf = (list: Exercise[]) => Array.from(new Set(list.flatMap((e) => e.areas || [])));

// Numbers as the screens hold them (a string, blank for none) and as the database does (a number, or null).
export const numStr = (v: number | null | undefined) => (v != null ? String(v) : '');

export const numOrNull = (v: string | undefined) => (v ? Number(v) : null);

// A ride's plan as workout columns. Whether it's a run is left out when it isn't known, so a ride still saves before
// the run/walk migration has added the column.
export const rideCols = (ride: { dist: string; elev: string; zone: string; run?: boolean }) => ({
  ride_distance_miles: numOrNull(ride.dist),
  ride_elevation_ft: numOrNull(ride.elev),
  ride_zone: ride.zone,
  ...(ride.run !== undefined ? { is_run: ride.run } : {}),
});

// A session marked complete or not.
export const completionCols = (completed: boolean) => ({
  status: completed ? 'completed' : 'planned',
  completed_at: completed ? new Date().toISOString() : null,
});

// A workout's fields as both the calendar's sessions and the Spellbook's list show them.
export function workoutView(w: any, exercises: Exercise[], accent: string) {
  const isRide = w.kind === 'ride';
  const minutes: number = w.duration_minutes ?? (isRide ? RIDE_MINUTES : LIFT_MINUTES);
  return {
    name: w.name as string,
    isRide,
    minutes,
    time: isRide ? minText(minutes) : `~${minutes} min`,
    icon: w.icon,
    iconColor: iconColorOf(w.icon_color, accent),
    areas: isRide ? [] : areasOf(exercises),
    notes: (w.notes || '') as string,
    warmup: !!w.is_warmup,
    stretch: !!w.is_stretch,
    yoga: !!w.is_yoga,
    ride: isRide
      ? {
          dist: numStr(w.ride_distance_miles),
          elev: numStr(w.ride_elevation_ft),
          zone: w.ride_zone || DEFAULT_ZONE,
          // Unknown (left out) until the run/walk migration has run.
          ...('is_run' in w ? { run: !!w.is_run } : {}),
        }
      : undefined,
  };
}

// How long a lift of this many exercises is likely to take: about ten minutes each, at least twenty. A warm-up's or a
// stretch's (or a yoga flow's poses) are quick ones, about two minutes each, at least five.
export function estimateMinutes(count: number, quick: boolean) {
  return quick ? Math.max(5, count * 2) : Math.max(20, count * 10);
}

// Names are compared ignoring case and the spaces around them, everywhere: "Leg day" is taken when "Leg Day" is.
export const nameKey = (name: string) => String(name).trim().toLowerCase();

// A name that isn't in `taken` (a set of nameKeys): the name itself, else numbered ("<name> 2", "<name> 3", ...)
// or marked as a copy ("<name> (copy)", "<name> (copy 2)", ...).
export function freeName(wanted: string, taken: Set<string>, style: 'number' | 'copy'): string {
  if (!taken.has(nameKey(wanted))) return wanted;
  const nth = (n: number) => (style === 'number' ? `${wanted} ${n}` : n === 1 ? `${wanted} (copy)` : `${wanted} (copy ${n})`);
  let n = style === 'number' ? 2 : 1;
  while (taken.has(nameKey(nth(n)))) n++;
  return nth(n);
}

/** The workout's own columns an edit changes (name, icon, notes, ride plan, length, kinds). */
export function workoutPatch(e: WorkoutEdit): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  if (e.name != null && e.name.trim()) patch.name = e.name.trim();
  if (e.icon !== undefined) patch.icon = e.icon;
  if (e.iconColor !== undefined) patch.icon_color = e.iconColor;
  if (e.notes !== undefined) patch.notes = e.notes;
  if (e.ride) Object.assign(patch, rideCols(e.ride), { duration_minutes: e.ride.minutes });
  if (e.durationMinutes != null && !e.ride) patch.duration_minutes = e.durationMinutes;
  if (e.warmup !== undefined) patch.is_warmup = e.warmup;
  if (e.stretch !== undefined) patch.is_stretch = e.stretch;
  if (e.yoga !== undefined) patch.is_yoga = e.yoga;
  return patch;
}

/** The session's own columns an edit changes: its date, and the ride logged. */
export function entryPatch(e: Pick<WorkoutEdit, 'moveTo' | 'actual'>): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  if (e.moveTo) patch.scheduled_date = e.moveTo;
  if (e.actual) {
    patch.actual_distance_miles = numOrNull(e.actual.dist);
    patch.actual_elevation_ft = numOrNull(e.actual.elev);
    patch.actual_minutes = e.actual.minutes || null;
  }
  return patch;
}

// A profile row as the screens hold it.
const TRAINS: Profile['trains'] = ['lift', 'ride', 'run', 'stretch', 'yoga'];

export const toProfile = (r: any): Profile => ({
  name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : null,
  trains: TRAINS.filter((t) => (r.trains || []).includes(t)),
  equipment: Array.isArray(r.equipment) ? EQUIPMENT.filter((x) => r.equipment.includes(x)) : null,
  days: Array.from(new Set<number>((r.days || []).map(Number)))
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b),
  minutes: r.minutes == null ? null : Number(r.minutes),
});

// Moonwalk's rows: a Find collected, and a charm (or a recipe picked).
export const toFound = (r: any): FoundRow => ({
  id: String(r.id),
  slot: Number(r.slot) || 0,
  findId: Number(r.find_id),
  source: r.source,
  entryId: r.plan_entry_id || null,
  at: String(r.found_at),
  spent: !!r.spent_at,
});

export const toCharm = (r: any): CharmRow => ({
  id: String(r.id),
  kind: r.kind === 'recipe' ? 'recipe' : 'charm',
  charm: String(r.charm),
  at: String(r.created_at),
  used: !!r.used_at,
  usedDay: r.used_day || null,
  usedEntry: r.used_entry || null,
  usedFor: r.used_for || null,
});
