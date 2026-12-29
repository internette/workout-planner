import { Button, IconButton } from '@moonshot/design-system/buttons';
import { Check, Close } from '@moonshot/design-system/icons';
import { Callout } from '@moonshot/design-system/callout';
import type { PlannerVals } from '@/frontend/features/planner/store/types';

/** A notice after something happened elsewhere, e.g. a plan added to the calendar. */
export function NoticeBanner({ v }: { v: PlannerVals }) {
  return (
    <Callout
      tone="success"
      icon={<Check color="var(--color-accent-deep)" strokeWidth={2.4} size={16} />}
      action={
        <>
          {/* Puts back what it says was done (a program pushed back a week). */}
          {v.noticeUndo ? (
            <Button tone="secondary" variant="link" size="sm" onClick={v.noticeUndo} style={{ minHeight: '44px' }}>
              Undo
            </Button>
          ) : null}
          <IconButton label="Dismiss" size="md" onClick={v.dismissNotice}>
            <Close color="var(--color-muted)" strokeWidth={2.2} size={14} />
          </IconButton>
        </>
      }
      style={{ marginBottom: 'var(--space-4)' }}
    >
      {v.notice}
    </Callout>
  );
}
