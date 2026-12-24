// The numbers: Progress's own page for how far you've come and the numbers behind the check-in (docs/specs/progress.md,
// How it works): Personal bests and All time first, then Lifts, What you stuck with, Muscles and Effort with Take a
// lighter week, How it feels, and Past check-ins. Back returns to Progress.
import { BackBar, PageHeader } from '@moonshot/design-system/page-header';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { CoachBalance, CoachLifts, PastCheckIns } from '@/frontend/features/coach/CoachSections';
import { AllTimeCard } from './AllTimeCard';
import { PersonalBestsCard } from './PersonalBestsCard';
import { StuckWithCard } from './StuckWithCard';
import { MoodSplitCard } from '@/frontend/features/profile/MoodSplitCard';

export function NumbersScreen({ v }: { v: PlannerVals }) {
  return (
    <div>
      <BackBar label={v.backLabel} onBack={v.goBack} />
      <PageHeader level="inner" title="The numbers" intro="Your bests, your all-time numbers and what’s behind your weekly check-in, counted from your workouts." />
      <PersonalBestsCard v={v} />
      <AllTimeCard v={v} />
      <CoachLifts v={v} />
      <StuckWithCard v={v} />
      <CoachBalance v={v} />
      <MoodSplitCard v={v} style={{ marginTop: 'var(--space-4)' }} />
      <PastCheckIns />
    </div>
  );
}
