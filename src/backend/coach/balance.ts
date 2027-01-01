import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MUSCLES_BY_AREA, areaOfMuscle } from '@moonshot/core/muscles';
import { BALANCE_WEEKS, CLIMBING_MUSCLES, countBalance, exercisesFor, perWeek, type BalanceSession } from '@moonshot/core/muscleBalance';

// Muscle balance for the coach, written out for Claude: sets per muscle over the last four weeks (counted as the
// Progress counts them, in shared/muscleBalance.ts), which muscles are low, and the exercises in Moonshot that work
// each low one, so the coach can suggest adding one to an upcoming workout. On a calendar with climbing, the coach is
// told not to add back, biceps or grip work on climbing days.

const isStrength = (w: any) => !!w && !w.is_warmup && !w.is_stretch && !w.is_yoga && !w.is_run && w.kind !== 'ride';

export type MuscleBalance = { text: string; addable: Set<string>; low: string[] };

type In = {
  db: SupabaseClient;
  today: string;
  entries: any[];
  workoutById: Map<string, any>;
  exByWorkout: Map<string, any[]>;
};

export async function muscleBalance({ db, today, entries, workoutById, exByWorkout }: In): Promise<MuscleBalance> {
  const sessions: BalanceSession[] = entries.flatMap((e) => {
    const w = workoutById.get(e.workout_id);
    if (!w) return [];
    const log: Record<string, unknown[]> = e.set_log && typeof e.set_log === 'object' ? e.set_log : {};
    const doneNames: string[] | null = Array.isArray(e.done_exercises) ? e.done_exercises : null;
    return [
      {
        date: e.scheduled_date,
        workout: w.name,
        done: e.status === 'completed',
        strength: isStrength(w),
        exercises: (exByWorkout.get(w.id) ?? []).map((x) => ({
          name: x.name,
          areas: x.target_areas || [],
          muscles: x.muscles,
          sets: Number(x.sets) || 0,
          logged: Array.isArray(log[x.name]) ? log[x.name].length : 0,
          ticked: doneNames ? doneNames.includes(x.name) : true,
        })),
      },
    ];
  });
  const b = countBalance(sessions, today);
  if (!b.strengthSessions) return { text: '', addable: new Set(), low: [] };

  // The exercises that could be added for each low muscle: the person's own and the built-in ones.
  const addable = new Set<string>();
  const ideas: string[] = [];
  if (b.low.length) {
    const [own, builtin] = await Promise.all([
      db.from('library_exercises').select('*'),
      db.from('builtin_exercises').select('*').order('sort_order'),
    ]);
    const catalog = [...(own.data ?? []), ...(builtin.data ?? [])].map((x) => ({ ...x, areas: x.target_areas || [] }));
    const doneKeys = new Set([...b.done].map((n) => n.toLowerCase()));
    for (const m of b.low) {
      const fits = exercisesFor(m, catalog, b.done);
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
      let line = `${area} / ${m}: ${b.sets[m]} sets (${perWeek(b.sets[m])} a week)`;
      if (!b.recent[m] && b.sets[m]) line += ', none in the last 2 weeks';
      if (b.stretched[m]) line += `, stretched in ${b.stretched[m]} sessions`;
      if (b.climbs && CLIMBING_MUSCLES.includes(m)) line += ', also trained by climbing';
      if (b.low.includes(m)) line += ' — LOW';
      return line;
    }),
  );
  const climbLine = b.climbs
    ? `Climbing: ${b.climbDays} climbing days in the last ${BALANCE_WEEKS} weeks${b.climbAhead.length ? `; climbing ahead on ${b.climbAhead.join(', ')}` : ''}. Climbing isn't logged as sets but works the lats, upper back, biceps and grip (forearms).`
    : 'No climbing on the calendar.';

  const text = [
    `## Sets per muscle, last ${BALANCE_WEEKS} weeks of done strength workouts`,
    'A set counts for every muscle its exercise works. Warm-ups and stretches are not counted as sets. Low means under 3 sets a week, or none in the last 2 weeks.',
    climbLine,
    ...lines,
    ...(b.low.length ? ['', '## Exercises in Moonshot for the low muscles (use these exact names)', ...ideas] : []),
  ].join('\n');
  return { text, addable, low: b.low };
}
