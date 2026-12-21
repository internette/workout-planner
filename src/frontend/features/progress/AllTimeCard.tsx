import { Card } from '@moonshot/design-system/card';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { ListRow } from '@moonshot/design-system/list-row';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { SessionsPerWeekCard } from './SessionsPerWeekCard';

/**
 * Progress: the all-time numbers: sessions done, the longest streak and the weekly average. A grid of two rows, so
 * the labels line up along the top (one wrapping to two lines or not) and the values line up under them. Then
 * Sessions per week, and the Chronicle's and this month's counts as rows that open what they count (spec rule 37).
 */
export function AllTimeCard({ v }: { v: PlannerVals }) {
  const stats = v.allTimeStats ?? [];
  return (
    <Card style={{ marginTop: 'var(--space-4)' }}>
      <SectionLabel label="All time" />
      <dl
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(' + stats.length + ', minmax(0, 1fr))',
          gridTemplateRows: 'auto auto',
          gridAutoFlow: 'column',
          columnGap: 'var(--space-3)',
          rowGap: 'var(--space-1)',
          margin: 'var(--space-3) 0 0',
        }}
      >
        {stats.map((s) => [
          <Text key={s.label + '-l'} variant="micro" as="dt" tone="muted" style={{ alignSelf: 'start' }}>
            {s.label}
          </Text>,
          <dd key={s.label + '-v'} style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 'var(--space-1)', alignSelf: 'end' }}>
            <Text variant="heading" tone="ink">
              {s.value}
            </Text>
            <Text variant="small" tone="muted" weight="medium">
              {s.unit}
            </Text>
          </dd>,
        ])}
      </dl>
      <SessionsPerWeekCard v={v} bare />
      <div style={{ marginTop: 'var(--space-4)', borderTop: '1px solid var(--color-line)' }}>
        <ListRow variant="plain" title="Chronicle" meta={v.loggedCount + ' ' + v.loggedUnit} onClick={v.openChronicle} />
        <div style={{ borderTop: '1px solid var(--color-line)' }}>
          <ListRow variant="plain" title={v.monthLabel} meta={v.monthDone + ' ' + v.monthDoneUnit} onClick={v.openMonth} />
        </div>
      </div>
    </Card>
  );
}
