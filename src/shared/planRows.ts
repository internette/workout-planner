import type { SupabaseClient } from '@supabase/supabase-js';
import { PLAN_READS, planRowsFrom, type PlanRowKey, type PlanRows, type ReadAnswer } from '@moonshot/core/plan/reads';

/**
 * Reads the rows the plan is built from (@moonshot/core/plan/reads, the same list the phone app reads). The app reads
 * with the person's own sign-in, and row-level security keeps it to their rows. The server reads with the service
 * role key, so it passes `owner`, the person it verified, and each of their own tables is filtered to them.
 */
export async function readPlanRows(db: SupabaseClient, owner?: string): Promise<PlanRows> {
  const answers = await Promise.all(
    PLAN_READS.map(async (read): Promise<[PlanRowKey, ReadAnswer]> => {
      let q: any = db.from(read.table).select(read.select ?? '*');
      if (owner && read.own) q = q.eq('user_id', owner);
      for (const { column, value } of read.eq ?? []) q = q.eq(column, value);
      for (const { column, ascending } of read.order ?? []) q = q.order(column, { ascending });
      if (read.limit) q = q.limit(read.limit);
      const { data, error } = await q;
      return [read.key, { data, error }];
    }),
  );
  return planRowsFrom(Object.fromEntries(answers) as Record<PlanRowKey, ReadAnswer>);
}
