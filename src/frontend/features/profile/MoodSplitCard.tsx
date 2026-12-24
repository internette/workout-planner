import { Card } from '@moonshot/design-system/card';
import { ProgressBar } from '@moonshot/design-system/progress-bar';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** The numbers: how sessions felt, all time, from the moods in Chronicle entries. */
export function MoodSplitCard({ v, style }: { v: PlannerVals; style?: React.CSSProperties }) {
  return (
    <Card style={style}>
      <SectionLabel label="How it feels" aside={v.allTimeLabel} />
      {v.moodEmpty ? (
        <Text variant="strong" as="p" tone="muted" style={{ margin: 'var(--space-3) 0 0' }}>
          Write about a session in the Chronicle and your moods gather here.
        </Text>
      ) : null}
      <div
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-5)' }}
      >
        {(v.moodSplit ?? []).map((m, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <span style={{ width: '10px', height: '10px', flex: 'none', borderRadius: 'var(--radius-full)', background: m?.color }}></span>
            <Text variant="strong" tone="ink" style={{ flex: 'none', width: '66px' }}>
              {m?.name}
            </Text>
            <ProgressBar value={m?.barPct ?? 0} track="mist" fill={m?.color} style={{ flex: '1' }} />
            <Text variant="figure" tone="slate" style={{ flex: 'none', width: '30px', textAlign: 'right' }}>
              {m?.pct}
            </Text>
          </div>
        ))}
      </div>
    </Card>
  );
}
