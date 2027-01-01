import 'server-only';
import { buildModel, type PlanRows } from '@/frontend/data/planner/read';
import { toCheck } from '@/frontend/data/planner/readiness';
import { buildContext } from '@/frontend/features/planner/store/context';
import { progressVals } from '@/frontend/features/progress/model';
import { MONTHS } from '@/frontend/shared/constants';
import type { Check } from '@/frontend/features/progress/readiness';

// The person's training as the app works it out: the same plan model (buildModel) and the same derive stages
// (buildContext, then Progress's values), run on the server from their rows, as of their own today. So the connector
// says exactly what the app shows: the same statuses, streak, bests, rank and XP. Nothing here saves anything: the
// model is built without saving the fixes loading finds (the app saves those itself next time it loads). Server only.

export type Picture = ReturnType<typeof picture>;

/** `todayIso`: the person's date, YYYY-MM-DD. `checkRows`: their readiness rows (null when they can't be read). */
export function picture(rows: PlanRows, todayIso: string, checkRows: any[] | null = null) {
  const [y, m, d] = todayIso.split('-').map(Number);
  // Midday, so the date is the same whatever the server's own time zone.
  const now = new Date(y, m - 1, d, 12);
  const model = buildModel(rows, now, false);
  const checks = checkRows == null ? null : (checkRows.map(toCheck).filter(Boolean) as Check[]);
  // The stages read only the plan, the planner's state and the layout; the planner itself (with its screens) stays in
  // the browser. Its state is as the app has it right after loading: on today, with what the database says was done.
  const state = {
    screen: 'day',
    seg: 'Day',
    day: d,
    month: MONTHS[m - 1],
    yOff: 0,
    done: model.done,
    rideDone: model.rideDone,
    setLog: model.setLog,
    checks,
  };
  const logic = { model, state, viewport: 'narrow', auth: { account: null, signOut: () => undefined }, s: () => undefined, nav: () => undefined } as unknown as Parameters<typeof buildContext>[0];
  const ctx = buildContext(logic, now);
  let progress: ReturnType<typeof progressVals> | null = null;
  return {
    model,
    ctx,
    todayIso,
    /** Their readiness checks, or null when they couldn't be read (or weren't asked for). */
    checks,
    /** Progress's own values, worked out once when first asked for. */
    progress: () => (progress ??= progressVals(ctx)),
  };
}
