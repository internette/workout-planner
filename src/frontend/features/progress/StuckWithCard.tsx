import { Card } from '@moonshot/design-system/card';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** Progress: changes to your training that lasted, longest-kept first. */
export function StuckWithCard({ v }: { v: PlannerVals }) {
  const list = v.stuckWith ?? [];
  return (
    <section style={{ marginTop: 'var(--space-6)' }}>
      <SectionLabel as="h2" label="What you stuck with" tone="ink" />
      <Card style={{ marginTop: 'var(--space-2)' }}>
        {list.length ? (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {list.map((x, i) => (
              <li
                key={x.name}
                style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--space-1) var(--space-3)', padding: 'var(--space-3) 0', borderTop: i ? '1px solid var(--color-line)' : undefined }}
              >
                <Text variant="strong" tone="ink">
                  {x.name}
                </Text>
                <Text variant="small" tone="accent" weight="semibold">
                  {x.line}
                </Text>
              </li>
            ))}
          </ul>
        ) : (
          <Text variant="body" as="p" tone="muted" style={{ margin: 0 }}>
            Something new you keep up for three weeks shows up here.
          </Text>
        )}
      </Card>
    </section>
  );
}
