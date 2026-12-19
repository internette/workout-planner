import type { ReactNode } from 'react';
import { vars } from '@moonshot/design-system/colors';
import { Check, Sparkle } from '@moonshot/design-system/icons';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** The Day view’s quest for the day: all of it, kept compact so the workouts start close under it. The day's other
 * lines (today's charm, the streak row) sit at its foot as `children`, so the day is one card. */
export function QuestCard({ v, children }: { v: PlannerVals; children?: ReactNode }) {
  return (
    <section
      aria-label="Today’s quest"
      style={{
        position: 'relative',
        marginTop: 'var(--space-4)',
        padding: 'var(--space-3) var(--space-4)',
        borderRadius: 'var(--radius-lg)',
        background:
          'var(--gradient-gem-tint)',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)' }}>
      <span
        style={{
          position: 'absolute',
          right: 'var(--space-5)',
          top: 'var(--space-3)',
          animation: 'twinkle 4.6s ease-in-out infinite',
        }}
      >
        <Sparkle size={10} color={vars.teal} glow={5} />
      </span>
      <span
        style={{
          width: '32px',
          height: '32px',
          flex: 'none',
          borderRadius: 'var(--radius-sm)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...(v.questDone ? { background: 'var(--gradient-gem)' } : { background: 'var(--color-surface)', boxShadow: 'var(--elevation-hairline)' }),
        }}
      >
        {v.questDone ? (
          <Check color="var(--color-surface)" strokeWidth={2.6} size={16} />
        ) : null}
        {v.questOpen ? (
          <Sparkle size={16} color={vars.accent} />
        ) : null}
      </span>
      {/* Beside the icon at any width: on a narrow phone the text wraps rather than dropping under it. */}
      <div style={{ flex: '1 1 0', minWidth: '0' }}>
        <Text variant="micro" as="div" tone="accent">
          {v.questEyebrow}
        </Text>
        <Text
          variant="subheading"
          as="h2"
          tone={v.questCleared ? 'muted' : 'ink'}
          style={{ margin: 'var(--space-1) 0 0', textDecoration: v.questCleared ? 'line-through' : undefined }}
        >
          {v.questTitle}
        </Text>
        <Text
          variant="body"
          as="div"
          tone="slate"
          style={{
            marginTop: 'var(--space-1)',
            textWrap: 'pretty',
          }}
        >
          {v.questNote}
        </Text>
      </div>
      </div>
      {children}
    </section>
  );
}
