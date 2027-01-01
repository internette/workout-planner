import { EQUIPMENT, EQUIPMENT_GROUPS, TARGET_AREAS } from './constants';
import { bandLevelOf, bandWeight, takesWeight, usesBand, type BandLevel } from '@moonshot/core/bands';
import { musclesKnown } from '@moonshot/core/muscles';
import { countsOk, joinSetsReps, joinSetsTime, withLb, withSec } from './helpers';

// The new-exercise form, used by the editor's "Create new" and the Spellbook's "New exercise". Its fields live in
// planner state as dName, dSets, dReps, dTime (timed sets only), dWeight, dBand, dRest, dIcon, dAreas, dEquip and dEquipOpen.

// Opening the form: real values in its boxes (3 × 10, 60 sec rest), what it saves if left alone, rather than grey
// examples that look like values. Weight starts empty: none is saved unless one is typed.
export const draftOpened = (st) => ({ dSets: st.dSets || '3', dReps: st.dReps || '10', dRest: st.dRest || '60' });

// Closing or saving it: the next one starts empty.
export const DRAFT_CLEARED = {
  dName: '',
  dSets: '',
  dReps: '',
  dTime: undefined,
  dWeight: '',
  dBand: '',
  dRest: '',
  dIcon: 'h',
  dAreas: [],
  dEquip: [],
  dEquipOpen: false,
  dSided: null,
  dMuscles: null,
};

// Equipment is only asked for once the database has it at all.
export const equipmentKnown = (model) => model.builtins.some((e) => e.equipment !== undefined);

// The exercise in `list` that already has the draft's name, if any.
export const draftClash = (st, list) => {
  const name = (st.dName || '').trim().toLowerCase();
  return name ? list.find((e) => e.name.trim().toLowerCase() === name) || null : null;
};

// Why the draft can't be saved yet, or '' when it can. A name clash says so on the field itself, so it gives no hint
// here (but still blocks saving).
export const draftHint = (st) =>
  !(st.dName || '').trim()
    ? 'Name it to save it.'
    : !countsOk(st.dSets, st.dTime ?? st.dReps)
      ? st.dTime !== undefined
        ? 'Sets and time need to be at least 1.'
        : 'Sets and reps need to be at least 1.'
      : !(st.dAreas || []).length
        ? 'Pick at least one target area.'
        : '';
export const draftReady = (st, clash) => !clash && !draftHint(st);

// An exercise as a workout holds it: just what it's made of, without its id or where it came from. Equipment is left
// out until the database has it.
export const plainExercise = (e) => ({
  name: e.name,
  sets: e.sets,
  weight: e.weight,
  ...(e.band !== undefined ? { band: e.band } : {}),
  rest: e.rest,
  i: e.i,
  areas: e.areas || [],
  ...(e.equipment !== undefined ? { equipment: e.equipment } : {}),
  ...(e.muscles !== undefined ? { muscles: e.muscles } : {}),
});

// What a new exercise is done with decides what it asks for (shared/bands): a band level with a resistance band, a
// weight in pounds with anything else, both with both, and neither for bodyweight. Before the database has equipment,
// there's no picker, and it takes a weight.
const draftKit = (st, model) => ({ equipment: equipmentKnown(model) ? st.dEquip || [] : null });
export const draftBand = (st, model, set: (patch: Record<string, string>) => void) =>
  usesBand(draftKit(st, model))
    ? { level: bandLevelOf(st.dBand), onLevel: (l: BandLevel | null) => set({ dBand: l ? bandWeight(l) : '' }) }
    : null;
export const draftWeighted = (st, model) => takesWeight(draftKit(st, model));

// The exercise the draft describes.
export const draftItem = (st, model) => ({
  name: (st.dName || '').trim(),
  sets: st.dTime !== undefined ? joinSetsTime(st.dSets, st.dTime) : joinSetsReps(st.dSets, st.dReps) || '3 × 10',
  weight: (draftWeighted(st, model) && withLb(st.dWeight)) || '—',
  ...(usesBand(draftKit(st, model)) && bandLevelOf(st.dBand) ? { band: st.dBand } : {}),
  rest: withSec(st.dRest) || '60 sec',
  i: st.dIcon || 'h',
  areas: st.dAreas || [],
  ...(equipmentKnown(model) ? { equipment: st.dEquip || [] } : {}),
  ...(musclesKnown(model) ? { muscles: st.dMuscles && st.dMuscles.length ? st.dMuscles : null } : {}),
});

// A toggle per target area, given the ones picked; `set` gets the new list.
export const areaToggles = (picked: string[], set: (list: string[]) => void) =>
  TARGET_AREAS.map((name) => {
    const on = picked.includes(name);
    return { name, on, toggle: () => set(on ? picked.filter((a) => a !== name) : picked.concat([name])) };
  });

// The equipment list in its groups, a toggle each, given what's picked; `set` gets the new list, kept in the list's
// order so the same picks compare equal however they were made.
export const equipmentToggles = (picked: string[], set: (list: string[]) => void) =>
  EQUIPMENT_GROUPS.map((g) => ({
    label: g.label,
    items: g.items.map((name) => {
      const on = picked.includes(name);
      return { name, on, toggle: () => set(EQUIPMENT.filter((x) => (x === name ? !on : picked.includes(x)))) };
    }),
  }));
