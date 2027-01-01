// Loading everything the planner shows, in one go. Which rows are read and how they become the plan are shared with
// the phone app and the server (@moonshot/core/plan); here they're read with the page's own client.

import { colors } from '@moonshot/design-system/colors';
import type { Model } from '@moonshot/core/types';
import { planFromRows } from '@moonshot/core/plan/build';
import type { PlanRows } from '@moonshot/core/plan/reads';
import { readPlanRows } from '@/shared/planRows';
import { supabase } from '../supabase';

export type { PlanRows };

/** Everything the planner shows, as the database has it: what `buildModel` makes the plan from. Plain data, so it can
 * be kept on the device (see offlinePlan.ts) and the plan built again from it with no connection. */
export const fetchPlanRows = (): Promise<PlanRows> => readPlanRows(supabase);

export async function loadModel(today: Date): Promise<Model> {
  return buildModel(await fetchPlanRows(), today);
}

/** The plan from its rows, as of `today`. `live`: the rows were just read, so the fixes it finds can be saved back
 * (rows kept on the device may be out of date, and there may be no connection). */
export function buildModel(rows: PlanRows, today: Date, live = true): Model {
  const { model, fixes } = planFromRows(rows, today, colors.accent);
  // Saved in the background: until they are, the next load finds the same fixes again.
  if (live && fixes.length) Promise.all(fixes.map((f) => supabase.from(f.table).update(f.patch).eq('id', f.id))).catch(() => {});
  return model;
}
