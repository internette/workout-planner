// A Spellbook address for a workout or exercise that isn’t there (deleted, or someone else’s).
// Moved out of PlannerView as it was; it reads the `v` object built in Planner.tsx.
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { BackBar, PageHeader } from '@moonshot/design-system/page-header';
import { Button } from '@moonshot/design-system/buttons';

export function NotInSpellbook({ v }: { v: PlannerVals }) {
  return (
    <div>
      <BackBar label="Spellbook" onBack={v.goArsenal} />
      <PageHeader
        level="inner"
        title="Not in your Spellbook"
        intro={
          v.isProgram || v.isProgramEdit
            ? 'This program has been deleted, or the link is to someone else’s Spellbook.'
            : v.isTemplate
            ? 'This workout has been deleted, or the link is to someone else’s Spellbook.'
            : 'This exercise has been deleted, or the link is to someone else’s Spellbook.'
        }
      />
      <Button tone="primary" size="md" onClick={v.goArsenal} style={{ marginTop: 'var(--space-5)' }}>
        Go to your Spellbook
      </Button>
    </div>
  );
}
