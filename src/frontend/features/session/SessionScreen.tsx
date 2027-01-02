// A session on the calendar: its exercises or ride, the timer, and finishing it.
// Moved out of PlannerView as it was; it reads the `v` object built in Planner.tsx.
import { FormActions } from '@moonshot/design-system/form-actions';
import { BackBar, PageHeader } from '@moonshot/design-system/page-header';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { t } from '@/frontend/features/planner/viewHelpers';
import { Card } from '@moonshot/design-system/card';
import { StatRow } from '@moonshot/design-system/stat';
import { Row } from '@moonshot/design-system/layout';
import { Text } from '@moonshot/design-system/typography';
import { Chip, ChipGroup } from '@moonshot/design-system/chip';
import { Button, IconButton, Pressable } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Calendar, ChevronDown, ChevronRight, Clock, Close, Pencil, Repeat } from '@moonshot/design-system/icons';
import { Popover } from '@moonshot/design-system/popover';
import { Dialog } from '@moonshot/design-system/dialog';
import { TextField } from '@moonshot/design-system/text-field';
import { NeedsLine } from '@/frontend/components/NeedsLine';
import { FinishDialog } from '@/frontend/features/session/FinishDialog';
import { SwapSheet } from '@/frontend/features/session/SwapSheet';
import { LeaveWorkoutDialog } from '@/frontend/features/session/LeaveWorkoutDialog';
import { RideSessionCard } from '@/frontend/features/session/RideSessionCard';
import { MoonwalkCard } from '@/frontend/features/moonwalk/MoonwalkCard';
import { SessionExerciseRow } from '@/frontend/features/session/SessionExerciseRow';
import { WorkoutCard } from '@/frontend/features/session/WorkoutCard';
import { ExerciseSheet, LogSheet } from '@/frontend/features/session/ExerciseSheet';
import { RestartDialog } from '@/frontend/features/calendar/RestartDialog';
import { BossCard } from '@/frontend/features/boss/BossCard';

const dayLine = {
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--space-2)',
  minHeight: '44px',
  marginTop: 'var(--space-4)',
  padding: 'var(--space-2) 0',
  borderTop: '1px solid var(--color-line)',
  borderBottom: '1px solid var(--color-line)',
} as const;

/** "Saturday, Dec 5" in the heading font, with "Today" or how far off it is in the theme color. */
function DayLineText({ day }: { day: { label: string; rel: string; lighter?: string } }) {
  return (
    <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '0 var(--space-2)', minWidth: 0 }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', alignSelf: 'center' }}>
        <Calendar color="var(--color-accent-deep)" size={16} />
        <Text variant="subheading" as="span" style={{ whiteSpace: 'nowrap' }}>
          {day.label}
        </Text>
      </span>
      {day.rel ? (
        <Text variant="body" weight="semibold" tone="accent" as="span">
          {day.rel}
        </Text>
      ) : null}
      {day.lighter ? (
        <Text variant="small" tone="slate" as="span" style={{ flexBasis: '100%' }}>
          {day.lighter}
        </Text>
      ) : null}
    </span>
  );
}

export function SessionScreen({ v }: { v: PlannerVals }) {
  // The program link, the chips and the needs line: under the date line, or below the exercises while it's under way.
  const details = (
    <>
      {v.eProgram ? (
        v.eProgram.open ? (
          <Pressable
            onClick={v.eProgram.open}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)', minHeight: '44px', marginTop: 'var(--space-1)'}}
          >
            <Text variant="body" weight="semibold" tone="accent">
              {v.eProgram.label}
            </Text>
            <ChevronRight color="var(--color-accent-deep)" size={15} />
          </Pressable>
        ) : (
          <Text variant="body" weight="semibold" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
            {v.eProgram.label}
          </Text>
        )
      ) : null}
      <ChipGroup style={{ marginTop: 'var(--space-5)' }}>
        <Chip
          icon={<Clock color="var(--color-muted)" size={15} />}
          onClick={v.editTook}
          title={v.editTook ? 'Change what you recorded' : undefined}
          // Only a finished session's time can be changed; the ▾ says when it can.
          trailing={v.editTook ? <ChevronDown color="var(--color-muted)" strokeWidth={2.2} size={14} /> : undefined}
        >
          {t(v.eTime)}
        </Chip>
        {v.inSeries ? (
          <>
            {/* Opens a panel saying when it repeats, with End series: a × on the chip read as removing a tag. */}
            <Popover
              open={!!v.seriesOpen}
              onClose={v.closeSeries}
              width={240}
              top={44}
              pad="sm"
              as="span"
              content={
                <>
                  <Text variant="body" tone="ink" as="p" style={{ margin: 0 }}>
                    {v.seriesRepeats}
                  </Text>
                  <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 var(--space-3)' }}>
                    Ending it takes the repeats still ahead off the calendar.
                  </Text>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-2)' }}>
                    {v.makeProgram ? (
                      <Button tone="secondary" size="sm" onClick={v.makeProgram} style={{ whiteSpace: 'nowrap' }}>
                        Make this a program
                      </Button>
                    ) : null}
                    <Button tone="danger" variant="ghost" size="sm" onClick={v.endSeries}>
                      End series
                    </Button>
                  </div>
                </>
              }
            >
              <Chip
                tone="accent"
                icon={<Repeat color="var(--color-surface)" size={15} />}
                onClick={v.toggleSeries}
                aria-expanded={!!v.seriesOpen}
                trailing={<ChevronDown color="var(--color-surface)" strokeWidth={2.2} size={14} />}
              >
                Weekly series
              </Chip>
            </Popover>
          </>
        ) : null}
        {(v.areaPills ?? []).map((a, i) => (
          <Chip key={i}>{a}</Chip>
        ))}
      </ChipGroup>
      <NeedsLine text={v.needs} />
    </>
  );
  return (
    <div>
      <LeaveWorkoutDialog v={v} />
      <FinishDialog v={v} />
      <SwapSheet v={v} />
      <BackBar label={v.backLabel} onBack={v.backToDay}>
        <Button tone="secondary" size="sm" onClick={v.goEdit} style={{ whiteSpace: 'nowrap' }}>
          <Pencil color="var(--color-accent-deep)" size={16} />
          Edit
        </Button>
      </BackBar>
      <PageHeader level="inner" icon={v.dayIcoSvg} eyebrow={v.eTypeLabel} title={v.eName} />
      {/* The day on its own line, so it reads as when and not as one more tag. Before the workout starts, it moves it. */}
      {v.moveDay ? (
        <Pressable
          onClick={v.moveDay.open}
          aria-label={'Move workout. On ' + v.sessionDay.aria}
          style={{ ...dayLine, width: '100%', textAlign: 'left' }}
        >
          <DayLineText day={v.sessionDay} />
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)', marginLeft: 'auto', flex: 'none' }}>
            <Text variant="body" weight="semibold" tone="accent">
              Move
            </Text>
            <ChevronDown color="var(--color-accent-deep)" strokeWidth={2.2} size={14} />
          </span>
        </Pressable>
      ) : (
        <div style={dayLine}>
          <DayLineText day={v.sessionDay} />
        </div>
      )}
      {v.liveLayout ? <WorkoutCard v={v} /> : details}
      {/* A day ahead: one line, since the date line above already says when it's planned (live workout rule 42). */}
      {v.isFuture ? (
        <Row gap={3} align="center" justify="between" wrap style={{ marginTop: 'var(--space-3)' }}>
          <Text variant="body" tone="slate">
            Doing it now?
          </Text>
          <Button tone="secondary" size="sm" onClick={v.doItToday}>
            Do it today
          </Button>
        </Row>
      ) : null}
      {v.isMissed ? (
        <Card style={{ marginTop: 'var(--space-4)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
          <div style={{ flex: '1 1 180px', minWidth: 0 }}>
            <Text variant="micro" tone="slate" as="div">
              Not done
            </Text>
            <Text variant="body" tone="ink" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
              {v.missedNote}
            </Text>
          </div>
          {/* Done after all, just not logged: "I did it" logs it as planned. Doing it today instead is the other choice. */}
          <div style={{ flex: '1 1 100%', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <Button tone="primary" size="lg" fullWidth onClick={v.didIt}>
              I did it
            </Button>
            <Button tone="secondary" size="md" fullWidth onClick={v.doItToday}>
              Do it today instead
            </Button>
          </div>
        </Card>
      ) : null}
      {/* The clock, and for a lift its progress, sets and rest (nothing to tick off before its day). Under way, it's
          higher up, right under the date line. */}
      {v.liveLayout ? null : <WorkoutCard v={v} />}
      {/* Today's session: each tick hits the boss being fought. */}
      {v.bossOnSession ? <BossCard v={v} live /> : null}
      <RestartDialog v={v} />
      {v.moveDay ? (
        <Dialog
          open={v.moveDay.isOpen}
          onClose={v.moveDay.cancel}
          title={v.moveDay.title}
          actions={
            <>
              <Button tone="neutral" variant="ghost" size="md" onClick={v.moveDay.cancel}>
                Cancel
              </Button>
              <Button tone="primary" size="md" onClick={v.moveDay.save} disabled={!v.moveDay.canSave}>
                Move it
              </Button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
            <TextField label="Day" type="date" value={v.moveDay.date} onChange={v.moveDay.setDate} />
            <Text variant="body" tone="muted" as="p" style={{ margin: 0 }}>
              {v.moveDay.note}
            </Text>
          </div>
        </Dialog>
      ) : null}
      {v.dayIsRide ? <RideSessionCard v={v} /> : null}
      {v.watchCard ? (
        <Card style={{ marginTop: 'var(--space-4)' }} aria-label={v.watchCard.title}>
          <Text variant="title" as="h2" style={{ margin: 0 }}>
            {v.watchCard.title}
          </Text>
          <StatRow stats={v.watchCard.stats.map((s) => ({ label: s.label, value: s.value + ' ' + s.unit }))} style={{ marginTop: 'var(--space-3)' }} />
          <Text variant="small" tone="muted" as="p" style={{ margin: 'var(--space-3) 0 0' }}>
            {v.watchCard.line}
          </Text>
        </Card>
      ) : null}
      {v.dayIsRide && v.mwShow ? <MoonwalkCard v={v} /> : null}
      {/* A whole exercise just ticked off or unticked: what happened to its sets, with a way to put them back. */}
      {v.dayIsLift && v.tickUndoNote ? (
        <Callout
          tone="success"
          action={
            <span style={{ display: 'flex', gap: 'var(--space-1)' }}>
              <Button tone="secondary" variant="link" size="sm" onClick={v.undoTick}>
                Undo
              </Button>
              <IconButton label="Dismiss" size="md" onClick={v.dismissTickUndo}>
                <Close color="var(--color-muted)" strokeWidth={2.2} size={14} />
              </IconButton>
            </span>
          }
          style={{ marginTop: 'var(--space-4)' }}
        >
          {v.tickUndoNote}
        </Callout>
      ) : null}
      {v.dayIsLift ? (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}
        >
          {(v.exercises ?? []).map((ex, i) => (
            <SessionExerciseRow key={i} exercise={ex} />
          ))}
        </div>
      ) : null}
      {v.liveLayout ? <div style={{ marginTop: 'var(--space-4)' }}>{details}</div> : null}
      {v.exSheet ? <ExerciseSheet sheet={v.exSheet} /> : null}
      {v.logSheet ? <LogSheet sheet={v.logSheet} /> : null}
      {/* Edit is in the top bar; down here, only writing about it. */}
      {!v.isFuture && v.showCta && !v.writeInCard ? (
        <FormActions>
          <Button tone="primary" size="lg" onClick={v.goDiary}>
            {v.ctaLabel}
          </Button>
        </FormActions>
      ) : null}
    </div>
  );
}
