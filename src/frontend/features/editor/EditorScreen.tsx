// The workout editor: building a new workout, or changing a session or a saved one.
// Moved out of PlannerView as it was; it reads the `v` object built in Planner.tsx.
import { FormActions } from '@moonshot/design-system/form-actions';
import { BackBar } from '@moonshot/design-system/page-header';
import { WeekdayToggles } from '@moonshot/design-system/weekday-toggles';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { t } from '@/frontend/features/planner/viewHelpers';
import { Card } from '@moonshot/design-system/card';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { ReorderableList } from '@moonshot/design-system/reorderable-list';
import { Stat } from '@moonshot/design-system/stat';
import { Text } from '@moonshot/design-system/typography';
import { Chip, ChipGroup } from '@moonshot/design-system/chip';
import { TextArea } from '@moonshot/design-system/text-field';
import { Button, IconButton } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { ChevronDown, Clock, Close, Plus, Repeat } from '@moonshot/design-system/icons';
import { WorkoutIcon } from '@/frontend/shared/icons';
import { RepeatWeekly } from '@/frontend/components/RepeatWeekly';
import { SessionProgress } from '@/frontend/components/SessionProgress';
import { AddExercisePanel } from '@/frontend/features/editor/AddExercisePanel';
import { CopyToDays } from '@/frontend/features/editor/CopyToDays';
import { LastNumbersDialog } from '@/frontend/components/LastNumbersDialog';
import { DatePicker } from '@/frontend/features/editor/DatePicker';
import { EditorExerciseItem } from '@/frontend/features/editor/EditorExerciseItem';
import { EditorHeader } from '@/frontend/features/editor/EditorHeader';
import { LeaveEditorDialog } from '@/frontend/features/editor/LeaveEditorDialog';
import { RideActualCard } from '@/frontend/features/editor/RideActualCard';
import { RidePlanFields } from '@/frontend/features/editor/RidePlanFields';

export function EditorScreen({ v }: { v: PlannerVals }) {
  return (
    <div style={{ position: 'relative' }}>
      <LeaveEditorDialog v={v} />
      <BackBar label={v.backLabel} onBack={v.tryLeave} />
      <EditorHeader v={v} />
      <ChipGroup style={{ marginTop: 'var(--space-5)' }}>
        {v.showDate ? (
        <DatePicker v={v} />
        ) : null}
        {v.repeatOn ? (
          <Chip tone="accent" icon={<Repeat color="var(--color-surface)" size={15} />}>
            Weekly
          </Chip>
        ) : null}
        <Chip icon={<Clock color="var(--color-muted)" size={17} />}>{t(v.eTime)}</Chip>
        {v.editType ? (
          // Goes back to "What kind of workout?" to change it.
          <Chip
            icon={<WorkoutIcon name={v.editType.icon} color="var(--color-muted)" size={17} />}
            onClick={v.openRetype}
            trailing={<ChevronDown color="var(--color-muted)" strokeWidth={2.2} size={14} />}
            aria-label={'Type: ' + v.editType.label + '. Change it'}
          >
            {v.editType.label}
          </Chip>
        ) : null}
      </ChipGroup>
      {v.canUseSaved ? (
        <Button tone="secondary" size="md" onClick={v.useSaved} style={{ marginTop: 'var(--space-3)' }}>
          {v.useSavedLabel}
        </Button>
      ) : null}
      {v.isCreating ? (
        <Card pad="sm" style={{ marginTop: 'var(--space-4)' }}>
          <Checkbox switch checked={!!v.scheduleOn} onChange={v.setSchedule} description={v.scheduleNote}>
            Add to calendar
          </Checkbox>
          {v.showRepeatDays ? <RepeatDays v={v} /> : null}
          {v.daysNote ? (
            <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
              {v.daysNote}
            </Text>
          ) : null}
          {v.showLogDone ? (
            <div style={{ marginTop: 'var(--space-4)', paddingTop: 'var(--space-3)', borderTop: '1px solid var(--color-line)' }}>
              <Checkbox switch checked={!!v.logDoneOn} onChange={v.setLogDone}>
                Log it as done
              </Checkbox>
            </div>
          ) : null}
          {v.scheduleOn ? (
            <div
              style={{
                marginTop: 'var(--space-4)',
                paddingTop: 'var(--space-3)',
                borderTop: '1px solid var(--color-line)',
              }}
            >
              <RepeatWeekly
                on={!!v.repeatOn}
                onChange={v.setRepeat}
                note={v.repeatNote}
                weeks={v.repeatWeeks}
                onWeeks={v.setRepeatWeeks}
              />
            </div>
          ) : null}
        </Card>
      ) : (
        <>
          {v.inSeries ? (
            <Card pad="sm" style={{ marginTop: 'var(--space-4)' }}>
              <Text variant="body" tone="muted" as="p" style={{ margin: 0 }}>
                {v.seriesNote}
              </Text>
            </Card>
          ) : null}
          {v.canRepeat ? (
            <Card pad="sm" style={{ marginTop: 'var(--space-4)' }}>
              <RepeatWeekly
                on={!!v.repeatOn}
                onChange={v.setRepeat}
                note={v.repeatNote}
                weeks={v.repeatWeeks}
                onWeeks={v.setRepeatWeeks}
              >
                {v.showRepeatDays ? <RepeatDays v={v} /> : null}
              </RepeatWeekly>
            </Card>
          ) : null}
          {v.copy ? <CopyToDays copy={v.copy} /> : null}
          <LastNumbersDialog ask={v.copyAsk} />
        </>
      )}
      {/* Whether it's a warm-up, whatever its kind: a workout, a stretch or yoga can each be one. */}
      {v.warmupShown ? (
        <Card pad="sm" style={{ marginTop: 'var(--space-4)' }}>
          <Checkbox switch checked={!!v.warmupOn} onChange={v.setWarmup}>
            Warm-up
          </Checkbox>
          <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
            Listed before the other workouts on its day, and tagged as a warm-up.
          </Text>
        </Card>
      ) : null}
      {v.ridePlanStatic ? (
        <div style={{ marginTop: 'var(--space-5)' }}>
          <div
            style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 'var(--space-2)' }}
          >
            <Text variant="micro" tone="slate">
              {v.rideWord === 'run' ? 'Run plan' : 'Ride plan'}
            </Text>
            <Text variant="small" tone="muted" weight="medium" style={{ marginLeft: 'auto' }}>
              {v.rideLockNote}
            </Text>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-5)', marginTop: 'var(--space-3)' }}>
            <Stat label="Distance" value={v.planDistText} />
            <Stat label="Duration" value={v.planDurText} />
            <Stat label="Elevation" value={v.planElevText} />
            <Stat label="Target effort" value={v.rideZone} />
          </div>
        </div>
      ) : null}
      {v.ridePlanEdit ? <RidePlanFields v={v} /> : null}
      {v.ridePlanStatic ? <RideActualCard v={v} /> : null}
      {v.isLift ? (
        <Card style={{ marginTop: 'var(--space-4)' }}>
          <Text variant="micro" as="div" tone="slate">
            Target areas
          </Text>
          {v.hasTargetAreas ? (
            <ChipGroup style={{ marginTop: 'var(--space-4)' }}>
              {(v.targetAreaPills ?? []).map((name, i) => (
                <Chip key={i} size="md">{name}</Chip>
              ))}
            </ChipGroup>
          ) : (
            <Text variant="body" tone="muted" style={{ display: 'block', marginTop: 'var(--space-3)' }}>
              Give an exercise below a target area to see it here.
            </Text>
          )}
        </Card>
      ) : null}
      {v.hasProgress ? (
        <SessionProgress label={v.progLabel} pct={v.progPct ?? 0} allDone={!!v.allDone} note={v.progNote ?? ''} />
      ) : null}
      {v.isLift ? (
        <ReorderableList
          items={(v.exercises ?? []) as any[]}
          getKey={(ex, i) => ex?.name ?? String(i)}
          handleLabel={(ex) => ex?.moveAria ?? ''}
          onMove={(from, to) => v.exercises?.[from]?.moveTo(to)}
          style={{ marginTop: 'var(--space-4)' }}
          renderItem={(ex, _, handle) => (
              <EditorExerciseItem exercise={ex} handle={handle} />
          )}
        />
      ) : null}
      {/* Just taken out of the list: says so, with a way to put it back. */}
      {v.isLift && v.undoNote ? (
        <Callout
          tone="success"
          action={
            <span style={{ display: 'flex', gap: 'var(--space-1)' }}>
              <Button tone="secondary" variant="ghost" size="sm" onClick={v.undoRemove}>
                Undo
              </Button>
              <IconButton label="Dismiss" size="md" onClick={v.dismissUndo}>
                <Close color="var(--color-muted)" strokeWidth={2.2} size={14} />
              </IconButton>
            </span>
          }
          style={{ marginTop: 'var(--space-4)' }}
        >
          {v.undoNote}
        </Callout>
      ) : null}
      {v.isLift ? (
        <Button
          tone="secondary"
          size="lg"
          fullWidth
          onClick={v.openAdd}
          aria-expanded={!!v.addOpen}
          aria-controls={v.addOpen ? 'add-exercise' : undefined}
          data-add-exercise
          style={{ marginTop: 'var(--space-4)' }}
        >
          <Plus color="var(--color-accent-deep)" size={19} />
          Add exercise
        </Button>
      ) : null}
      {v.addOpen ? <AddExercisePanel v={v} /> : null}
      <div style={{ marginTop: 'var(--space-6)' }}>
        <Text variant="micro" tone="muted" style={{ display: 'block', marginBottom: 'var(--space-3)' }}>
          Workout notes
        </Text>
        <TextArea
          aria-label="Workout notes"
          rows={3}
          placeholder="Cues, targets, anything to remember…"
          value={v.eNotes}
          onChange={v.setNotes}
        />
      </div>
      <FormActions>
        {v.saveHint ? (
          <Text id="workout-save-hint" variant="body" tone="muted" as="p" style={{ margin: '0 auto 0 0', flex: '1 1 200px' }}>
            {v.saveHint}
          </Text>
        ) : null}
        {/* Cancel and save side by side; Delete apart, under them, so it isn't next to the button you mean. */}
        <Button tone="neutral" variant="ghost" size="lg" onClick={v.footerSecondary} style={{ flex: 'none' }}>
          Cancel
        </Button>
        <Button tone="primary" size="lg" onClick={v.saveWorkout}
          aria-disabled={!!v.saveBlocked || undefined}
          aria-describedby={v.saveHint ? 'workout-save-hint' : undefined}
          style={{ flex: '1 1 auto' }}>
          {v.eSaveLabel}
        </Button>
        {v.canDeleteSession ? (
          <Button tone="danger" variant="ghost" size="md" onClick={v.deleteSession} style={{ flex: '1 1 100%', marginTop: 'var(--space-4)' }}>
            Delete this session
          </Button>
        ) : null}
      </FormActions>
    </div>
  );
}

/** "On" and the week's days to pick from, under "Add to calendar" or a session's "Repeat weekly". */
function RepeatDays({ v }: { v: PlannerVals }) {
  return (
    <div style={{ marginTop: 'var(--space-4)' }}>
      <Text variant="micro" as="div" tone="slate" aria-hidden="true" style={{ marginBottom: 'var(--space-2)' }}>
        On
      </Text>
      <WeekdayToggles label="Days it goes on" days={v.repeatDays ?? []} onToggle={v.toggleRepeatDay} />
    </div>
  );
}
