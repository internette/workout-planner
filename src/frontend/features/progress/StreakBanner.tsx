import { Gem } from '@moonshot/design-system/icons';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { StatusDot } from '@moonshot/design-system/status-dot';
import { streakTitle } from '@/frontend/features/progress/progressParts';

/** Progress: the streak at the top of the week card (spec rules 2, 3 and 5): "18 day streak", its line and this week's
 * shield, then a dot for each recent training day, as the calendar draws them. No card of its own and no key: the
 * Calendar's dots are the same, and each day reads out its name and status. A line under it parts it from the week;
 * `alone` (nothing planned this week, rule 17) drops the line, for a card of its own. */
export function StreakBanner({ v, alone }: { v: PlannerVals; alone?: boolean }) {
  const ticks = v.streakTicks ?? [];
  return (
    <div style={alone ? undefined : { paddingBottom: 'var(--space-4)', marginBottom: 'var(--space-4)', borderBottom: '1px solid var(--color-line)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <Gem size={22} />
        <div style={{ flex: '1', minWidth: '0' }}>
          <Text variant="heading" as="h3" tone="ink" style={{ margin: 0 }}>
            {streakTitle(v.streakCount ?? 0, String(v.streakUnit ?? 'day'))}
          </Text>
          <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-1) 0 0' }}>
            {v.streakNote}
            {v.shieldLine ? ' ' + v.shieldLine.text + '.' : ''}
          </Text>
        </div>
      </div>
      <Text variant="micro" as="div" tone="slate" className="sr-only">
        {v.ticksLabel}
      </Text>
      {v.ticksEmpty ? (
        <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-3) 0 0' }}>
          Finish a day and it lights up here.
        </Text>
      ) : null}
      <ul style={{ display: 'flex', gap: 'var(--space-1)', margin: 'var(--space-3) 0 0', padding: 0, listStyle: 'none' }}>
        {ticks.map((x, i) => (
          <li
            key={i}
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
            <StatusDot status={x.dot} />
            <span className="sr-only">{x.aria}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
