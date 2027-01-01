import type { SupabaseClient } from '@supabase/supabase-js';
import type { Model } from '@moonshot/core/types';
import { planFromRows } from '@moonshot/core/plan/build';
import { PLAN_READS, planRowsFrom, type PlanRowKey, type PlanRows, type ReadAnswer } from '@moonshot/core/plan/reads';

// The phone's plan, built exactly as the web app builds it (docs/specs/phone-app.md, rule 13): the same reads and the
// same rules, from @moonshot/core/plan. Only running the reads is the phone's own, with its database client.

/** Reads the rows the plan is built from, as the person who signed in (row-level security keeps them to their rows). */
export async function readPlanRows(db: SupabaseClient): Promise<PlanRows> {
  const answers = await Promise.all(
    PLAN_READS.map(async (read): Promise<[PlanRowKey, ReadAnswer]> => {
      let q: any = db.from(read.table).select(read.select ?? '*');
      for (const { column, value } of read.eq ?? []) q = q.eq(column, value);
      for (const { column, ascending } of read.order ?? []) q = q.order(column, { ascending });
      if (read.limit) q = q.limit(read.limit);
      const { data, error } = await q;
      return [read.key, { data, error }];
    }),
  );
  return planRowsFrom(Object.fromEntries(answers) as Record<PlanRowKey, ReadAnswer>);
}

/** The plan as of `today`, read fresh. The fixes it finds in old data are saved back in the background, as on the web.
 * `accent`: today's pink as a hex, from the design system's phone tokens. */
export async function loadPlan(db: SupabaseClient, today: Date, accent: string): Promise<Model> {
  const { model, fixes } = planFromRows(await readPlanRows(db), today, accent);
  if (fixes.length) Promise.all(fixes.map((f) => db.from(f.table).update(f.patch).eq('id', f.id))).catch(() => {});
  return model;
}
