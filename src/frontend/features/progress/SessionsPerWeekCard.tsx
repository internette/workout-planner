import { Pressable } from '@moonshot/design-system/buttons';
import { Chip } from '@moonshot/design-system/chip';
import { Card } from '@moonshot/design-system/card';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { KindTag, kindOf } from '@/frontend/components/KindTag';

/** Progress: sessions per week as a bar chart, and, once a week's bar is picked, that week's sessions. `bare` drops the
 * card, for inside All time. */
export function SessionsPerWeekCard({ v, bare }: { v: PlannerVals; bare?: boolean }) {
  const Box = bare ? 'div' : Card;
  return (
    <Box style={bare ? { marginTop: 'var(--space-5)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--color-line)' } : { marginTop: 'var(--space-4)' }}>
      <SectionLabel label="Sessions per week" aside={v.chartRangeLabel} />
      {v.chartCaption ? (
        <Text variant="body" as="p" tone="muted" style={{ margin: 'var(--space-2) 0 0' }}>
          {v.chartCaption}
        </Text>
      ) : null}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          // No gap: each week's column is tappable edge to edge (the space between bars is inside each column).
          height: '132px',
          // Room for the tallest bar's count under the label when there's no caption.
          marginTop: v.chartCaption ? '14px' : '30px',
        }}
      >
        {(v.weeklyBars ?? []).map((b, i) => (
          <Pressable key={i}
            onClick={b?.pick}
            aria-label={b?.aria}
            aria-pressed={b?.on}
            style={{
              flex: '1',
              minWidth: '0',
              minHeight: '44px',
              // The 4 px between bars, inside each column's tap area rather than between them.
              padding: '0 var(--space-1)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              alignItems: 'center',
              gap: 'var(--space-1)',
            }}
            title={b?.tip}
          >
            <span style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-bold)', color: b?.on ? 'var(--color-accent-deep)' : 'var(--color-muted)' }}>{b?.count}</span>
            <div
              style={{
                width: '100%',
                height: b?.height + 'px',
                borderRadius: 'var(--radius-xs)',
                transition: 'background .2s',
                background: b?.on ? 'linear-gradient(180deg,var(--color-accent) 0%,var(--color-periwinkle) 100%)' : 'color-mix(in srgb, var(--color-accent) var(--alpha-3), transparent)',
              }}
            ></div>
            <span
              style={{
                whiteSpace: 'pre-line',
                textAlign: 'center',
                lineHeight: 'var(--leading-tight)',
                height: '2.4em',
                fontSize: 'var(--text-sm)',
                fontWeight: b?.on ? 'var(--font-weight-bold)' : 'var(--font-weight-medium)',
                color: b?.on ? 'var(--color-accent-deep)' : 'var(--color-muted)',
              }}
            >
              {b?.week}
            </span>
          </Pressable>
        ))}
      </div>
      {v.barPicked ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
            marginTop: 'var(--space-5)',
            paddingTop: 'var(--space-4)',
            borderTop: '1px solid var(--color-line)',
          }}
        >
          {(v.weekSessions ?? []).map((w, i) => (
            <Pressable
              key={i}
              onClick={w?.open}
              wash="accent"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 'var(--space-3)',
                padding: 'var(--space-3) var(--space-3)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--color-canvas)',
                width: '100%',
              }}
            >
              <Text variant="micro" tone="muted" style={{ flex: 'none', width: '56px' }}>
                {w?.day}
              </Text>
              <span
                style={{
                  flex: '1 1 140px',
                  minWidth: '0',
                  fontSize: 'var(--text-base)',
                  fontWeight: 'var(--font-weight-semibold)',
                  color: 'var(--color-ink)',
                }}
              >
                {w?.name}
                <KindTag inline kind={kindOf(w)} />
              </span>
              <Chip size="xs" tone={w?.statusTone}>{w?.statusLabel}</Chip>
            </Pressable>
          ))}
          {v.weekEmpty ? (
            <Text variant="body" as="p" tone="muted" style={{ margin: '0' }}>
              A rest week. Nothing was planned.
            </Text>
          ) : null}
        </div>
      ) : null}
    </Box>
  );
}
