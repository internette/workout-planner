import { Gem, Shield } from '@moonshot/design-system/icons';
import { Text } from '@moonshot/design-system/typography';
import { t } from '@/frontend/features/planner/viewHelpers';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { StatusDot } from '@moonshot/design-system/status-dot';
import { STATUS_NAMES } from '@/frontend/components/statusNames';

/** Progress: the streak, with each recent training day and its status dot, as the calendar draws them, and this week's
 * streak shield. */
export function StreakBanner({ v }: { v: PlannerVals }) {
  const ticks = v.streakTicks ?? [];
  // The key names only the dots that are showing, in the order a day goes: done, partly, missed, then today's planned.
  const order = ['done', 'partly', 'missed', 'shielded', 'planned'];
  const shown = STATUS_NAMES.filter(([status]) => ticks.some((x) => x.dot === status)).sort(
    (a, b) => order.indexOf(a[0]) - order.indexOf(b[0]),
  );
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 'var(--space-4) var(--space-6)',
        marginTop: 'var(--space-6)',
        padding: 'var(--space-5) var(--space-6)',
        borderRadius: 'var(--radius-lg)',
        background:
          'var(--gradient-gem-tint)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flex: '0 1 auto', minWidth: '0' }}>
        <Gem size={30} />
        <div style={{ minWidth: '0' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-2)' }}>
            <Text variant="display" tone="ink">
              {v.streakCount}
            </Text>
            <Text variant="strong" weight="semibold" tone="accent">
              {t(v.streakUnit)}
              {' streak'}
            </Text>
          </div>
          <Text
            variant="strong"
            as="p"
           
            tone="slate"
            style={{ margin: 'var(--space-2) 0 0' }}
          >
            {v.streakNote}
          </Text>
        </div>
      </div>
      <div style={{ flex: '1 1 180px', minWidth: '0' }}>
        <Text variant="micro" as="div" tone="slate">
          {v.ticksLabel}
        </Text>
        {v.ticksEmpty ? (
          <Text variant="strong" as="p" tone="slate" style={{ margin: 'var(--space-2) 0 0' }}>
            Finish a day and it lights up here.
          </Text>
        ) : null}
        <ul style={{ display: 'flex', gap: 'var(--space-1)', margin: 'var(--space-2) 0 0', padding: 0, listStyle: 'none' }}>
          {ticks.map((x, i) => (
            <li key={i}
              style={{
                flex: '1',
                minWidth: '0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 'var(--space-1)',
                fontFamily: 'var(--font-heading)',
                color: x.today ? 'var(--color-accent-deep)' : 'var(--color-ink)',
              }}
            >
              <span aria-hidden="true" style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-bold)' }}>
                {x.day}
              </span>
              <span
                aria-hidden="true"
                style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 'var(--font-weight-semibold)',
                  color: x.today ? 'var(--color-accent-deep)' : 'var(--color-muted)',
                }}
              >
                {x.num}
              </span>
              <span style={{ marginTop: 'var(--space-1)' }}>
                <StatusDot status={x.dot} />
              </span>
              <span className="sr-only">{x.aria}</span>
            </li>
          ))}
        </ul>
        {shown.length ? (
          <div aria-hidden="true" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1) var(--space-3)', marginTop: 'var(--space-3)' }}>
            {shown.map(([status, name]) => (
              <Text key={status} variant="small" tone="slate" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                <StatusDot status={status} />
                {name}
              </Text>
            ))}
          </div>
        ) : null}
      </div>
      {v.shieldLine ? (
        <div
          style={{
            flex: '1 1 100%',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            padding: 'var(--space-3) var(--space-4)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-surface)',
            boxShadow: '0 0 0 1px var(--color-line)',
          }}
        >
          {/* Solid while it's ready; an outline once this week's is used. */}
          {v.shieldLine.used ? (
            <Shield size={18} color="var(--color-outline)" />
          ) : (
            <span aria-hidden="true" style={{ display: 'flex', flex: 'none' }}>
              <StatusDot status="shielded" size="md" />
            </span>
          )}
          <Text variant="body" as="p" tone="slate" style={{ margin: 0 }}>
            <Text variant="body" as="span" weight="semibold" tone="ink">
              {v.shieldLine.lead}
            </Text>
            {v.shieldLine.rest}
          </Text>
        </div>
      ) : null}
    </div>
  );
}
