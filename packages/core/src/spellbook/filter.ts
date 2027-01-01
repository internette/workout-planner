// Narrowing the Spellbook's lists: a search, target areas, equipment and (workouts only) a kind
// (docs/specs/spellbook.md, rules 2, 4 and 5).

export type SpellbookFilter = { q: string; areas: string[]; equipment: string[]; kind: string };

type Kinded = { warmup?: boolean; stretch?: boolean; yoga?: boolean };

/** Anything that targets at least one of the chosen areas. */
export const inAreas = (f: SpellbookFilter, areas: string[] | undefined) => !f.areas.length || (areas || []).some((a) => f.areas.includes(a));

/** An exercise that needs nothing but what was ticked (a bodyweight one, or one whose equipment isn't known, always). */
export const canDo = (f: SpellbookFilter, e: { equipment?: string[] | null }) =>
  !f.equipment.length || e.equipment == null || e.equipment.every((x) => f.equipment.includes(x));

/** A warm-up is listed under Warm-ups and under its kind too (a warm-up stretch under Stretches). Workouts are the plain
 * ones: neither a stretch nor yoga, and not a warm-up. */
export const inKind = (kind: string, w: Kinded) =>
  kind === 'all' ||
  (kind === 'warmups' ? !!w.warmup : kind === 'stretches' ? !!w.stretch : kind === 'yoga' ? !!w.yoga : !w.warmup && !w.stretch && !w.yoga);

/** A workout the filter keeps: its kind, its areas, every exercise doable, and the search in its name or an exercise's. */
export const workoutMatches = (
  f: SpellbookFilter,
  w: Kinded & { name: string; areas?: string[]; exercises: string[] },
  list: { equipment?: string[] | null }[],
) =>
  inKind(f.kind, w) &&
  inAreas(f, w.areas) &&
  list.every((e) => canDo(f, e)) &&
  (!f.q || w.name.toLowerCase().includes(f.q) || w.exercises.some((n) => n.toLowerCase().includes(f.q)));

/** An exercise the filter keeps. */
export const exerciseMatches = (f: SpellbookFilter, e: { name: string; areas?: string[]; equipment?: string[] | null }) =>
  inAreas(f, e.areas) && canDo(f, e) && (!f.q || e.name.toLowerCase().includes(f.q));

const areaList = (list: string[]) => (list.length === 1 ? list[0] : list.slice(0, -1).join(', ') + ' or ' + list[list.length - 1]);

/** What an empty list says: what was searched and filtered for. `typed` is the search as typed. */
export const emptyListText = (f: SpellbookFilter, typed: string, things: string) =>
  (f.q && f.areas.length
    ? 'No ' + things + ' match “' + typed.trim() + '” for ' + areaList(f.areas)
    : f.areas.length
      ? 'No ' + things + ' target ' + areaList(f.areas)
      : f.q
        ? 'No ' + things + ' match “' + typed.trim() + '”'
        : 'No ' + things) + (f.equipment.length ? ' with the equipment you ticked.' : '.');
