// Progress: your training, in three named parts (docs/specs/progress.md, How it works).
// Your week: the week in review (Saturday and Sunday) and This week, with the streak at the top of the first.
// Up next: the coach's check-in, then readiness.
// Look back: one card of rows to The numbers (bests, all time and the coach's numbers), the Chronicle and Profile.
// It reads the `v` object built in Planner.tsx.
import type { ReactNode } from 'react';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { StreakBanner } from '@/frontend/features/progress/StreakBanner';
import { ThisWeekCard } from '@/frontend/features/progress/ThisWeekCard';
import { WeekReviewCard } from '@/frontend/features/progress/WeekReviewCard';
import { Card } from '@moonshot/design-system/card';
import { ListRow } from '@moonshot/design-system/list-row';
import { PageHeader } from '@moonshot/design-system/page-header';
import { Text } from '@moonshot/design-system/typography';
import { CoachCard } from '@/frontend/features/progress/CoachCard';
import { ReadinessCard } from '@/frontend/features/progress/ReadinessCard';
import { numbersMeta, weekCards } from '@/frontend/features/progress/progressParts';

/** One of the page's three parts: its name, then its cards, 16px apart. */
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} style={{ marginTop: 'var(--space-7)' }}>
      <Text variant="subheading" as="h2" tone="ink" style={{ margin: 0 }}>
        {title}
      </Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', marginTop: 'var(--space-3)' }}>{children}</div>
    </section>
  );
}

const line = { borderTop: '1px solid var(--color-line)' };

export function ProgressScreen({ v }: { v: PlannerVals }) {
  // Nothing planned this week (rule 17): no This week card, and the streak stands alone in its gem card.
  const { thisWeek: weekShown, streakIn: streakHome } = weekCards({ review: !!v.weekReview, showThisWeek: !!v.showThisWeek, plannedThisWeek: !!v.wkHas });
  const streak = <StreakBanner v={v} />;
  return (
    <div>
      <PageHeader title="Progress" intro={v.summarySub} />
      <Part title="Your week">
        {/* Saturday: this week in review, in This week's place. Sunday: last week in review, then This week. The
            streak sits at the top of the first of them. */}
        <WeekReviewCard v={v} top={streakHome === 'review' ? streak : null} />
        {weekShown ? (
          <div style={{ display: 'flex' }}>
            <ThisWeekCard v={v} top={streakHome === 'week' ? streak : null} />
          </div>
        ) : null}
        {streakHome === 'alone' ? (
          <Card pad="sm" variant="gem">
            <StreakBanner v={v} alone />
          </Card>
        ) : null}
      </Part>
      <Part title="Up next">
        {/* The weekly coach check-in: hidden when the coach is off or not set up. */}
        <CoachCard v={v} />
        {/* Readiness: hidden until it's loaded, and when the checks can't be read. */}
        <ReadinessCard v={v} />
      </Part>
      <Part title="Look back">
        <Card pad="none" style={{ padding: '0 var(--space-4)' }}>
          <ListRow variant="plain" title="The numbers" meta={numbersMeta(!!v.coach)} onClick={v.goNumbers} />
          <div style={line}>
            <ListRow variant="plain" title="Chronicle" meta={v.loggedCount + ' ' + v.loggedUnit} onClick={v.openChronicle} />
          </div>
          {/* The game (quests, bosses, achievements) lives on Profile. */}
          <div style={line}>
            <ListRow variant="plain" title="Quests, bosses and achievements" meta="On your Profile" onClick={v.goProfile} />
          </div>
        </Card>
      </Part>
    </div>
  );
}
