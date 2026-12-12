import { Card } from '@moonshot/design-system/card';
import { Stat } from '@moonshot/design-system/stat';
import { Text } from '@moonshot/design-system/typography';
import { GoalCheckIn } from '@/frontend/features/progress/GoalsCard';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Progress on Saturday and Sunday: the week in review, with a tile for each kind of win the week had, then the
 * check-in on your own goals. */
export function WeekReviewCard({ v }: { v: PlannerVals }) {
  const r = v.weekReview;
  if (!r) return null;
  return (
    <Card as="section" variant="tint" aria-label={r.eyebrow} style={{ marginTop: 'var(--space-7)' }}>
      <Text variant="micro" as="div" tone="accent">
        {r.eyebrow}
      </Text>
      <Text variant="heading" as="h2" style={{ margin: 'var(--space-2) 0 0' }}>
        {r.title}
      </Text>
      {r.note ? (
        <Text variant="body" as="p" tone="slate" style={{ margin: 'var(--space-2) 0 0' }}>
          {r.note}
        </Text>
      ) : null}
      {r.wins.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
          {r.wins.map((w) => (
            <Card key={w.label} pad="sm">
              <Stat label={w.label} value={w.value} note={w.note} />
            </Card>
          ))}
        </div>
      ) : null}
      {/* Your own goals: how close are you? Once a weekend each, with Skip. */}
      <GoalCheckIn v={v} />
    </Card>
  );
}
