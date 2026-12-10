// The muscles under each target area, for swapping an exercise for one that works the same ones. An exercise's own
// muscles are picked under its areas in the exercise form; until they are (and for every built-in exercise), they're
// guessed from its name. Stored as a list of muscle names (the muscles column), null when not picked, and missing
// until the muscles migration has run.

export const MUSCLES_BY_AREA: Record<string, string[]> = {
  Arms: ['Biceps', 'Triceps', 'Forearms'],
  Back: ['Lats', 'Upper back', 'Lower back'],
  Chest: ['Chest'],
  Shoulders: ['Front delts', 'Side delts', 'Rear delts'],
  Legs: ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Hips'],
  Core: ['Abs', 'Obliques'],
};

export const areaOfMuscle = (m: string) => Object.keys(MUSCLES_BY_AREA).find((a) => MUSCLES_BY_AREA[a].includes(m)) || '';

// What a name says it works, a rule each, read in this order. A muscle is only guessed where its area is one of the
// exercise's own (so "Hip Circle" in a Legs warm-up is Hips, never Abs).
// Each with what rules it out: a glute kickback isn't a triceps one, a rear delt fly isn't a chest fly.
const RULES: [string, RegExp, RegExp?][] = [
  ['Biceps', /\bcurls?\b|chin-?up/i, /leg curl|wrist curl/i],
  ['Triceps', /tricep|skull|\bdips?\b|pushdown|close-grip push|diamond push|kickback|chaturanga/i, /glute|lat pull/i],
  ['Forearms', /wrist|farmer|\bhang\b|hammer|reverse curl|zottman|carry|finger|tendon|traversing/i],
  ['Lats', /pull-?down|pull-?up|chin-?up|pullover|straight-arm|\blats?\b|scapular pull|hang\b/i],
  ['Upper back', /\brow\b|face pull|rear delt|pull-apart|shrug|scapular|reverse fly|thread the needle|open book|wall slide/i],
  ['Lower back', /back extension|superman|good morning|deadlift|bird dog|locust|pull-through/i],
  ['Chest', /bench press|chest|push-?up|\bfly\b|pec\b|pec deck|floor press|incline.*press|\bdips?\b/i, /rear delt|reverse fly|pike|knees-to-chest/i],
  ['Front delts', /overhead press|shoulder press|front raise|arnold|pike push|seated dumbbell press|band overhead/i],
  ['Side delts', /lateral raise|upright row|arnold/i],
  ['Rear delts', /rear delt|face pull|reverse fly|pull-apart/i],
  ['Quads', /squat|lunge|leg press|leg extension|step-?up|wall sit|box jump|split slide|high knees/i],
  ['Hamstrings', /deadlift|leg curl|hamstring|good morning|glute-ham|pull-through|\brdl\b|leg swing|half splits/i],
  ['Glutes', /glute|hip thrust|bridge|squat|lunge|deadlift|abduction|pull-through|step-?up|lateral walk|good morning/i],
  ['Calves', /calf|calves|ankle/i],
  ['Hips', /\bhips?\b|abduction|adduct|lateral walk|split|pigeon|lizard|frog|butterfly|figure-four|garland|hip flexor/i],
  ['Abs', /crunch|plank|hollow|dead bug|leg raise|knee raise|sit-?up|mountain climber|flutter|heel tap|\babs?\b|boat|bear crawl|toe touch|core/i],
  ['Obliques', /twist|woodchop|pallof|side plank|bicycle|oblique|suitcase|russian/i],
];

/** The muscles an exercise's name suggests, among its areas (any, when it has none). */
export function guessMuscles(name: string, areas: string[] = []): string[] {
  const n = name.replace(/\(.*?\)/g, ' ');
  return RULES.filter(([, re, not]) => re.test(n) && !(not && not.test(n)))
    .map(([m]) => m)
    .filter((m) => !areas.length || areas.includes(areaOfMuscle(m)));
}

/** The muscles an exercise works: its own, where they're picked (under its areas), else guessed from its name. */
export function musclesOf(e: { name: string; areas?: string[]; muscles?: string[] | null }): string[] {
  const areas = e.areas || [];
  const own = (e.muscles || []).filter((m) => !areas.length || areas.includes(areaOfMuscle(m)));
  return own.length ? own : guessMuscles(e.name, areas);
}

/** Whether the database can keep muscles yet (the muscles migration has run). */
export const musclesKnown = (model: { builtins: { muscles?: string[] | null }[] }) =>
  model.builtins.some((e) => e.muscles !== undefined);

/**
 * The muscle chips under each area picked, for the exercise form: each muscle on when it's picked, or, with none
 * picked yet, outlined when it's the guess from the name. `set` gets the new list. The hint says what was guessed.
 */
export function muscleChoice(name: string, areas: string[], picked: string[] | null | undefined, set: (list: string[]) => void) {
  const own = (picked || []).filter((m) => areas.includes(areaOfMuscle(m)));
  const guess = own.length ? [] : guessMuscles(name, areas);
  const groups = Object.keys(MUSCLES_BY_AREA)
    .filter((a) => areas.includes(a) && MUSCLES_BY_AREA[a].length > 1)
    .map((area) => ({
      area,
      chips: MUSCLES_BY_AREA[area].map((m) => {
        const on = own.includes(m);
        return { name: m, on, guess: guess.includes(m), toggle: () => set(on ? own.filter((x) => x !== m) : own.concat([m])) };
      }),
    }));
  const shown = guess.filter((m) => groups.some((g) => g.area === areaOfMuscle(m)));
  const words = shown.length <= 1 ? shown[0] || '' : shown.slice(0, -1).join(', ') + ' and ' + shown[shown.length - 1];
  return { groups, hint: words ? 'Looks like ' + words + '. Tap to keep, or pick others.' : '' };
}
