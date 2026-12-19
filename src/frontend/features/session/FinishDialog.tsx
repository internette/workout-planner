import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Dialog } from '@moonshot/design-system/dialog';
import { Sparkle } from '@moonshot/design-system/icons';
import { StatRow } from '@moonshot/design-system/stat';
import { TextField } from '@moonshot/design-system/text-field';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { FinishReadiness, FinishTrial } from '@/frontend/features/progress/MoveUpCard';

/**
 * Finishing a session, as a sheet: what was done (time, sets, pounds lifted, a new best) and the time in one line with
 * Change. Save records it and goes straight to writing about it in the Chronicle (see chronicle/afterFinish.ts). Correcting a time already recorded is the plain "Change your time" dialog.
 */
export function FinishDialog({ v }: { v: PlannerVals }) {
  const sheet = !!v.finishSheet;
  return (
    <Dialog
      open={!!v.finishOpen}
      onClose={v.cancelFinish}
      title={v.finishTitle}
      variant={sheet ? 'sheet' : undefined}
      description={v.finishNote || undefined}
      actions={
        <>
          {v.canUnfinish ? (
            <Button tone="neutral" variant="ghost" size="md" onClick={v.unfinish} style={{ marginRight: 'auto' }}>
              Mark not done
            </Button>
          ) : null}
          <Button tone="neutral" variant="ghost" size="md" onClick={v.cancelFinish}>
            {v.finishCancelLabel}
          </Button>
          <Button tone="primary" size={sheet ? 'lg' : 'md'} onClick={v.saveFinish} disabled={!v.canSaveFinish}>
            {v.finishSaveLabel}
          </Button>
        </>
      }
    >
      {sheet && v.finishStats?.length ? <StatRow stats={v.finishStats} style={{ marginTop: 'var(--space-4)' }} /> : null}
      {sheet && v.finishBest ? (
        <Callout tone="success" icon={<Sparkle size={14} />} style={{ marginTop: 'var(--space-4)', alignItems: 'flex-start' }}>
          <Text variant="strong" weight="semibold" as="p" style={{ margin: 0, color: 'var(--color-accent-deep)' }}>
            {v.finishBest}
          </Text>
          <ul style={{ listStyle: 'none', margin: 'var(--space-1) 0 0', padding: 0 }}>
            {(v.finishBests ?? []).map((b) => (
              <li key={b.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-3)', color: 'var(--color-ink)' }}>
                <span style={{ minWidth: 0 }}>{b.name}</span>
                <span style={{ flex: 'none', fontVariantNumeric: 'tabular-nums' }}>{b.value}</span>
              </li>
            ))}
          </ul>
        </Callout>
      ) : null}
      {/* Readiness: a check this workout made Ready, with Move up; or one that got closer. */}
      {sheet ? <FinishTrial v={v} /> : null}
      {sheet ? <FinishReadiness v={v} /> : null}
      {v.finishEditTime ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
          {v.finishIsRide ? (
            <TextField
              label="Distance"
              labelNote="(miles)"
              inputMode="decimal"
              containerStyle={{ flex: '1 1 100%', minWidth: '0' }}
              value={v.finishDist}
              onChange={v.setFinishDist}
            />
          ) : null}
          <TextField
            label="Hours"
            inputMode="numeric"
            containerStyle={{ flex: '1 1 90px', minWidth: '0' }}
            value={v.finishHrs}
            onChange={v.setFinishHrs}
          />
          <TextField
            label="Minutes"
            inputMode="numeric"
            containerStyle={{ flex: '1 1 90px', minWidth: '0' }}
            value={v.finishMins}
            onChange={v.setFinishMins}
            onBlur={v.rollFinishMins}
          />
          {v.finishIsRide ? (
            <TextField
              label="Elevation"
              labelNote="(feet)"
              inputMode="numeric"
              containerStyle={{ flex: '1 1 100%', minWidth: '0' }}
              value={v.finishElev}
              onChange={v.setFinishElev}
            />
          ) : null}
        </div>
      ) : (
        // The time from the timer, in a line, with Change to open its hours and minutes.
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-3)',
            marginTop: 'var(--space-4)',
            paddingTop: 'var(--space-2)',
            borderTop: '1px solid var(--color-line)',
          }}
        >
          <Text variant="body" tone="slate">
            {v.finishTimeLine}
          </Text>
          <Button tone="secondary" variant="ghost" size="sm" onClick={v.openFinishTime} aria-label={'Change the time. ' + v.finishTimeLine} style={{ marginRight: 'calc(-1 * var(--space-3))' }}>
            Change
          </Button>
        </div>
      )}
    </Dialog>
  );
}
