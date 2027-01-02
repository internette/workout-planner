// Pushing a whole week back from the Calendar's Week view (docs/specs/calendar.md, rules 16a–16e): what moves where.
// Pure, so it can be tested; the data layer does the saving (pushWeek in data/planner/programs.ts).

const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const isoOf = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addDays = (iso: string, n: number) => {
  const d = fromIso(iso);
  return isoOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};

/** A workout on the calendar, as the push needs it. */
export type WeekPushEntry = {
  id: string;
  iso: string;
  name: string;
  /** Done (finished) workouts never move. */
  done: boolean;
  /** Put there by a program's run: the run's id. */
  runId?: string | null;
  /** Part of a weekly repeat. */
  repeat?: boolean;
};

/**
 * What pushing the week from `weekStartIso` (its first day) back `weeks` weeks does. Every workout of the week still to
 * do keeps its weekday, `weeks` weeks later:
 * - one-off workouts move (`moves`);
 * - a program's workouts move with the rest of their program (`runs`: push each run from its first such workout; its
 *   later weeks move too, and those show in `moves` for this week's workouts);
 * - a weekly repeat already has next week's, so this week's is skipped (`skips`).
 */
export function weekPushPlan(entries: WeekPushEntry[], weekStartIso: string, weeks: number) {
  const weekEnd = addDays(weekStartIso, 6);
  const open = entries
    .filter((e) => !e.done && e.iso >= weekStartIso && e.iso <= weekEnd)
    .sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0));
  const runs: { runId: string; from: string }[] = [];
  const moves: { id: string; name: string; from: string; to: string }[] = [];
  const skips: { id: string; name: string; iso: string }[] = [];
  for (const e of open) {
    if (e.runId) {
      if (!runs.some((r) => r.runId === e.runId)) runs.push({ runId: e.runId, from: e.iso });
      moves.push({ id: e.id, name: e.name, from: e.iso, to: addDays(e.iso, weeks * 7) });
    } else if (e.repeat) skips.push({ id: e.id, name: e.name, iso: e.iso });
    else moves.push({ id: e.id, name: e.name, from: e.iso, to: addDays(e.iso, weeks * 7) });
  }
  // One-off workouts the data layer moves itself; a program's move with its run.
  const oneOffs = moves.filter((m) => !open.find((e) => e.id === m.id)?.runId).map((m) => m.id);
  return { moves, runs, skips, oneOffs };
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Thu, Dec 24": a day as the push sheet and its notice say it. */
export const pushDayText = (iso: string) => {
  const d = fromIso(iso);
  return DOW[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate();
};
const weeksText = (weeks: number) => (weeks === 1 ? 'a week' : weeks + ' weeks');

/**
 * The Push this week back sheet's words (calendar spec, rule 16e), shared by the web's sheet and the phone's: what
 * moves where, how many, when each program now ends, and which repeats are skipped. `runs`: the programs it pushes,
 * with the day each ends now.
 */
export function weekPushSheet(plan: ReturnType<typeof weekPushPlan>, weeks: number, runs: { name: string; end: string }[]) {
  const count = plan.moves.length;
  const wt = weeksText(weeks);
  return {
    saveLabel: 'Push back ' + wt,
    moves: plan.moves.map((m) => ({ key: m.id, name: m.name, from: pushDayText(m.from), to: pushDayText(m.to) })),
    summary: count ? count + (count === 1 ? ' workout moves ' : ' workouts move ') + wt + ' later.' : 'Nothing to move this week.',
    programs: runs.map((r) => {
      const e = fromIso(r.end);
      return '“' + r.name + '” moves its later weeks too, so it ends ' + pushDayText(addDays(r.end, weeks * 7)) + ' instead of ' + MON[e.getMonth()] + ' ' + e.getDate() + '.';
    }),
    skips: plan.skips.length
      ? plan.skips.map((x) => x.name + ' on ' + pushDayText(x.iso)).join(' and ') +
        (plan.skips.length === 1 ? ' repeats every week, so this week’s is skipped.' : ' repeat every week, so this week’s are skipped.')
      : '',
    canSave: count > 0 || plan.skips.length > 0,
  };
}

/** The notice once it's pushed: how far, and the next workout still to do. `first`: the earliest day anything moved to. */
export function weekPushNotice(plan: ReturnType<typeof weekPushPlan>, weeks: number, r: { count: number; skipped: unknown[]; first: string | null }) {
  if (!r.count && !r.skipped.length) return 'Nothing this week is left to push, so nothing moved.';
  const next = r.first ? plan.moves.find((m) => m.to === r.first) : null;
  return 'This week is ' + weeksText(weeks) + ' later now.' + (next ? ' Next up: ' + next.name + ' on ' + pushDayText(next.to) + '.' : '');
}
