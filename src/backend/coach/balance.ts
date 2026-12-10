import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MUSCLES_BY_AREA, areaOfMuscle, musclesOf } from '@/shared/muscles';

// Muscle balance for the coach: sets per muscle over the last four weeks of done strength work, which muscles are low,
// and the exercises in Moonshot that work each low one, so the coach can suggest adding one to an upcoming workout.
// A set counts for every muscle its exercise works. Warm-ups and stretches don't count as sets; the muscles they reach
// are noted as stretched. Climbing isn't logged as sets but trains the back, biceps and grip, so on a calendar with
// climbing those muscles are never called low, and the coach is told not to add more of them on climbing days.

const WEEKS = 4;
/** Under this many sets a week on average is low. */
const LOW_PER_WEEK = 3;
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CLIMBING_MUSCLES = ['Lats', 'Upper back', 'Biceps', 'Forearms'];
// Harder than a beginner should be handed unless they already do it.
const ADVANCED = /negative|pull-?up|chin-?up|muscle-?up|pistol|handstand|nordic|dragon flag|front lever|weighted/i;

const isClimb = (w: any) => /climb|boulder/i.test(w?.name || '');
const isStrength = (w: any) => !!w && !w.is_warmup && !w.is_stretch && !w.is_yoga && !w.is_run && w.kind !== 'ride';
const weekday = (iso: string) => DOW[new Date(iso + 'T00:00:00Z').getUTCDay()];

export type MuscleBalance = {
  text: string;
  addable: Set<string>;
  low: string[];
};

type In = {
  db: SupabaseClient;
  today: string;
  /** The first day of the look-back. */
  from: string;
  /** Two weeks before today: a muscle with nothing since then is low too. */
  recentFrom: string;
  entries: any[];
  workoutById: Map<string, any>;
  exByWorkout: Map<string, any[]>;
};

const exerciseOf = (x: any) => ({
  name: x.name,
  areas: x.target_areas || [],
  muscles: x.muscles,
});

export async function muscleBalance({
  db,
  today,
  from,
  recentFrom,
  entries,
  workoutById,
  exByWorkout,
}: In): Promise<MuscleBalance> {
  const all = Object.values(MUSCLES_BY_AREA).flat();
  const sets: Record<string, number> = Object.fromEntries(all.map((m) => [m, 0]));
  const recent: Record<string, number> = Object.fromEntries(all.map((m) => [m, 0]));
  const stretched: Record<string, number> = Object.fromEntries(all.map((m) => [m, 0]));
  const climbDays = new Set<string>();
  const climbAhead = new Set<string>();
  const done = new Set<string>();
  let strengthSessions = 0;

  for (const e of entries) {
    const w = workoutById.get(e.workout_id);
    if (!w) continue;
    if (isClimb(w)) {
      if (e.scheduled_date > today) climbAhead.add(weekday(e.scheduled_date));
      else if (e.scheduled_date >= from) climbDays.add(e.scheduled_date);
      continue;
    }
    if (e.status !== 'completed' || e.scheduled_date > today || e.scheduled_date < from) continue;
    const log: Record<string, unknown[]> = e.set_log && typeof e.set_log === 'object' ? e.set_log : {};
    const doneNames: string[] | null = Array.isArray(e.done_exercises) ? e.done_exercises : null;
    const strength = isStrength(w);
    if (strength) strengthSessions++;
    const reached = new Set<string>();
    for (const x of exByWorkout.get(w.id) ?? []) {
      const logged = Array.isArray(log[x.name]) ? log[x.name].length : 0;
      const ticked = doneNames ? doneNames.includes(x.name) : true;
      if (!logged && !ticked) continue;
      const muscles = musclesOf(exerciseOf(x));
      if (!strength) {
        muscles.forEach((m) => reached.add(m));
        continue;
      }
      done.add(x.name);
      const n = logged || Number(x.sets) || 1;
      for (const m of muscles) {
        sets[m] = (sets[m] ?? 0) + n;
        if (e.scheduled_date >= recentFrom) recent[m] = (recent[m] ?? 0) + n;
      }
    }
    reached.forEach((m) => (stretched[m] = (stretched[m] ?? 0) + 1));
  }

  // Climbing counts as on the calendar: it happens whether or not its warm-up gets ticked.
  const climbs = climbDays.size > 0 || climbAhead.size > 0;
  if (!strengthSessions) return { text: '', addable: new Set(), low: [] };

  const perWeek = (m: string) => Math.round((sets[m] / WEEKS) * 10) / 10;
  const low = all
    .filter((m) => !(climbs && CLIMBING_MUSCLES.includes(m)))
    .filter((m) => perWeek(m) < LOW_PER_WEEK || recent[m] === 0)
    .sort((a, b) => sets[a] - sets[b])
    .slice(0, 3);

  // The exercises that could be added for each low muscle: the person's own and the built-in ones, ones they've done
  // first, nothing advanced they haven't done.
  const addable = new Set<string>();
  const ideas: string[] = [];
  if (low.length) {
    const [own, builtin] = await Promise.all([
      db.from('library_exercises').select('*'),
      db.from('builtin_exercises').select('*').order('sort_order'),
    ]);
    const seen = new Set<string>();
    const catalog = [...(own.data ?? []), ...(builtin.data ?? [])].filter((x) => {
      const k = String(x.name).toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const doneKeys = new Set([...done].map((n) => n.toLowerCase()));
    for (const m of low) {
      const fits = catalog
        .filter((x) => musclesOf(exerciseOf(x)).includes(m))
        .filter((x) => doneKeys.has(String(x.name).toLowerCase()) || !ADVANCED.test(x.name))
        .sort(
          (a, b) =>
            Number(doneKeys.has(String(b.name).toLowerCase())) - Number(doneKeys.has(String(a.name).toLowerCase())),
        )
        .slice(0, 8);
      fits.forEach((x) => addable.add(x.name));
      const list = fits.map((x) => {
        const kit = Array.isArray(x.equipment) && x.equipment.length ? x.equipment.join(', ') : 'bodyweight';
        return `${x.name} (${kit}${doneKeys.has(String(x.name).toLowerCase()) ? ', done before' : ''})`;
      });
      ideas.push(`- ${m} (${areaOfMuscle(m)}): ${list.length ? list.join('; ') : 'nothing in Moonshot works it yet'}`);
    }
  }

  const lines = Object.entries(MUSCLES_BY_AREA).flatMap(([area, ms]) =>
    ms.map((m) => {
      let line = `${area} / ${m}: ${sets[m]} sets (${perWeek(m)} a week)`;
      if (!recent[m] && sets[m]) line += ', none in the last 2 weeks';
      if (stretched[m]) line += `, stretched in ${stretched[m]} sessions`;
      if (climbs && CLIMBING_MUSCLES.includes(m)) line += ', also trained by climbing';
      if (low.includes(m)) line += ' — LOW';
      return line;
    }),
  );
  const climbLine = climbs
    ? `Climbing: ${climbDays.size} climbing days in the last ${WEEKS} weeks${climbAhead.size ? `; climbing ahead on ${[...climbAhead].join(', ')}` : ''}. Climbing isn't logged as sets but works the lats, upper back, biceps and grip (forearms).`
    : 'No climbing on the calendar.';

  const text = [
    `## Sets per muscle, last ${WEEKS} weeks of done strength workouts`,
    'A set counts for every muscle its exercise works. Warm-ups and stretches are not counted as sets. Low means under 3 sets a week, or none in the last 2 weeks.',
    climbLine,
    ...lines,
    ...(low.length ? ['', '## Exercises in Moonshot for the low muscles (use these exact names)', ...ideas] : []),
  ].join('\n');
  return { text, addable, low };
}
