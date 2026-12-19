// After a Chronicle entry is saved: what was written, and what comes next.
// Moved out of PlannerView as it was; it reads the `v` object built in Planner.tsx.
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import { Button } from '@moonshot/design-system/buttons';
import { Check, Gem, Moon, Sparkle, SparkleField } from '@moonshot/design-system/icons';
import { ListRow } from '@moonshot/design-system/list-row';
import type { EarnedRow } from '@/frontend/features/planner/ceremonies';

/** A row of What you earned, with what tapping it opens (the rank ladder, the boss's ceremony, the achievements). */
export type EarnedItem = EarnedRow & { open: () => void };

export function SavedScreen({ v, earned = [] }: { v: PlannerVals; earned?: EarnedItem[] }) {
  return (
    <div
      style={{
        position: 'relative',
        maxWidth: 'var(--layout-form-max)',
        margin: '0 auto',
        padding: 'calc(2 * var(--space-5)) var(--space-5) calc(2 * var(--space-7))',
        textAlign: 'center',
        overflow: 'hidden',
      }}
    >
      <SparkleField />
      <div
        style={{
          width: '96px',
          height: '96px',
          margin: '0 auto',
          borderRadius: 'var(--radius-full)',
          background:
            'var(--gradient-gem-tint)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'pop .5s cubic-bezier(.2,1.5,.4,1) both',
        }}
      >
        <div
          style={{
            width: '66px',
            height: '66px',
            borderRadius: 'var(--radius-full)',
            background: 'var(--color-surface)',
            boxShadow: 'var(--elevation-raised)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Check
            color="var(--color-accent)"
            strokeWidth={2.4}
            size={30}
            style={{ strokeDasharray: '30', animation: 'draw .5s .2s ease-out both' }}
          />
        </div>
      </div>
      <Text variant="title" as="h1" style={{ margin: 'var(--space-6) 0 0' }}>
        {v.savedTitle}
      </Text>
      <Text
        variant="body"
        as="p"
        tone="muted"
        style={{ margin: 'var(--space-3) auto 0', maxWidth: '340px', textWrap: 'pretty' }}
      >
        {v.savedLine}
      </Text>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-2)',
          marginTop: 'var(--space-7)',
          textAlign: 'left',
        }}
      >
        {/* What the workout earned (ranks-and-rewards rule 21c): each row opens its own ceremony or view. */}
        {v.savedFinish && earned.length ? (
          <section aria-label="What you earned" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
            <SectionLabel as="h2" label="What you earned" />
            {earned.map((r) => (
              <ListRow key={r.key} icon={r.key === 'achievements' ? <Sparkle size={18} /> : r.key === 'boss' ? <Moon size={18} /> : <Gem size={18} />} title={r.title} meta={r.meta} onClick={r.open} />
            ))}
          </section>
        ) : null}
        {v.savedFinish ? (
          <ListRow title={v.savedWriteTitle} meta={v.savedWriteMeta} onClick={v.savedWrite} />
        ) : (
          <>
            <ListRow title="Read this entry" meta="Change it any time" onClick={v.readSavedEntry} />
            <ListRow title="Read your Chronicle" meta={v.savedCount} onClick={v.goDiaryList} />
          </>
        )}
        <ListRow title={v.savedNextTitle} meta={v.savedNextMeta} onClick={v.goNextUp} />
        <ListRow title="See your progress" meta="Streak, week and month totals" onClick={v.goSummary} />
      </div>
      <Button tone="neutral" variant="ghost" size="md" onClick={v.backToCalendar} style={{ marginTop: 'var(--space-5)' }}>
        Back to calendar
      </Button>
    </div>
  );
}
