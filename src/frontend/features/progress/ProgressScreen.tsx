// Progress: your training. The streak, the week in review (Saturday and Sunday), this week, readiness, sessions per week, all time, personal bests and counts, with a
// row to Profile, where the game is.
// Moved out of PlannerView as it was; it reads the `v` object built in Planner.tsx.
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { AllTimeCard } from '@/frontend/features/progress/AllTimeCard';
import { CountCard } from '@/frontend/features/progress/CountCard';
import { StreakBanner } from '@/frontend/features/progress/StreakBanner';
import { ThisWeekCard } from '@/frontend/features/progress/ThisWeekCard';
import { PlanWeekCard } from '@/frontend/features/progress/PlanWeekCard';
import { WeekReviewCard } from '@/frontend/features/progress/WeekReviewCard';
import { ListRow } from '@moonshot/design-system/list-row';
import { PageHeader } from '@moonshot/design-system/page-header';
import { CoachCard } from '@/frontend/features/progress/CoachCard';
import { CoachBalance, CoachLifts, PastCheckIns } from '@/frontend/features/coach/CoachSections';
import { ReadinessCard } from '@/frontend/features/progress/ReadinessCard';
import { StuckWithCard } from '@/frontend/features/progress/StuckWithCard';
import { PersonalBestsCard } from '@/frontend/features/progress/PersonalBestsCard';
import { SessionsPerWeekCard } from '@/frontend/features/progress/SessionsPerWeekCard';

export function ProgressScreen({ v }: { v: PlannerVals }) {
  return (
    <div>
      <PageHeader title="Progress" intro={v.summarySub} />
      <StreakBanner v={v} />
      {/* Saturday: this week in review, in This week's place. Sunday: last week in review, then This week. */}
      <WeekReviewCard v={v} />
      {v.showThisWeek ? (
        <div style={{ display: 'flex', marginTop: v.weekReview ? 'var(--space-4)' : 'var(--space-7)' }}>
          {/* Nothing planned from today on: ways to plan the week instead. */}
          {v.planWeek ? <PlanWeekCard v={v} /> : <ThisWeekCard v={v} />}
        </div>
      ) : null}
      {/* Readiness: hidden until it's loaded, and when the checks can't be read. */}
      <ReadinessCard v={v} />
      {/* The weekly coach check-in: hidden when the coach is off or not set up. */}
      <CoachCard v={v} style={{ marginTop: 'var(--space-4)' }} />
      {/* The numbers behind the check-in, counted in the app: Lifts, then what stuck, Muscles and Effort. */}
      <CoachLifts v={v} />
      <StuckWithCard v={v} />
      <CoachBalance v={v} />
      <SessionsPerWeekCard v={v} />
      <AllTimeCard v={v} />
      {/* The game (quests, bosses, achievements) lives on Profile; one row goes there. */}
      <div style={{ marginTop: 'var(--space-4)' }}>
        <ListRow title="Quests, bosses and achievements" meta="On your Profile" onClick={v.goProfile} />
      </div>
      <PersonalBestsCard v={v} style={{ marginTop: 'var(--space-4)' }} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
        <CountCard label="Chronicle" count={v.loggedCount} unit={v.loggedUnit} onClick={v.openChronicle} />
        <CountCard label={v.monthLabel} count={v.monthDone} unit={v.monthDoneUnit} onClick={v.openMonth} />
      </div>
      <PastCheckIns />
    </div>
  );
}
