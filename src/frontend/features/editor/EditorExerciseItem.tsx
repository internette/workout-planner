import type { ChangeEvent, ReactNode } from 'react';
import { Button, IconButton } from '@moonshot/design-system/buttons';
import { Chip, ChipGroup } from '@moonshot/design-system/chip';
import { Card } from '@moonshot/design-system/card';
import { Checkbox, TickButton } from '@moonshot/design-system/checkbox';
import { Dialog } from '@moonshot/design-system/dialog';
import { Close, Pencil } from '@moonshot/design-system/icons';
import { SegmentedControl } from '@moonshot/design-system/segmented-control';
import { Stepper } from '@moonshot/design-system/stepper';
import { Label } from '@moonshot/design-system/text-field';
import { Text } from '@moonshot/design-system/typography';
import { AreaChoice } from '@/frontend/components/AreaChoice';
import { IconPicker } from '@/frontend/components/IconPicker';
import { ExerciseName } from '@/frontend/components/ExerciseName';
import { t } from '@/frontend/features/planner/viewHelpers';
import { BAND_LEVELS } from '@/frontend/shared/bands';
import logStyles from '@/frontend/features/session/setlog.module.css';

const COUNTED_BY = [
  { value: 'reps' as const, label: 'Reps' },
  { value: 'time' as const, label: 'Time' },
];

/** An exercise in the editor’s list: its name and numbers, its tick, and the pencil, which opens its sheet (the same
 * sheet as during a workout): its numbers with − and +, Last time, both sides, target areas, icon and removing it.
 * `handle` is the drag handle from ReorderableList. */
export function EditorExerciseItem({ exercise, handle }: { exercise: any; handle: ReactNode }) {
  return (
    <Card pad="sm">
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        {handle}
        <span style={{ flex: '1', minWidth: '0' }}>
          <ExerciseName name={exercise?.name ?? ''} done={!!exercise?.nameDone} />
          {/* Added while editing: it isn't in the workout until Save. */}
          {exercise?.isNew ? (
            <Chip size="xs" tone="soft" style={{ marginTop: 'var(--space-1)', marginLeft: 'var(--space-1)', padding: 'var(--space-1) var(--space-2)' }}>
              New
            </Chip>
          ) : null}
          <Text variant="body" tone="muted" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
            {exercise?.detail}
          </Text>
        </span>
        <IconButton label={exercise?.editAria ?? 'Change'} size="md" onClick={exercise?.toggleExpand} style={{ flex: 'none' }}>
          <Pencil color="var(--color-accent-deep)" size={18} />
        </IconButton>
        {exercise?.showTick ? (
          <TickButton on={!!exercise?.isDone} onToggle={exercise?.toggleDone} label={exercise?.doneAria ?? ''} />
        ) : null}
      </div>
      {exercise?.expanded ? <EditorExerciseSheet exercise={exercise} /> : null}
    </Card>
  );
}

/** One number in the sheet: its name, then − , the number to tap and type in, and +. */
function NumberRow({ label, value, unit, onType, less, more, lessLabel, moreLabel, inputMode = 'numeric' }: {
  label: string;
  value: string;
  unit?: string;
  onType: (text: string) => void;
  less: () => void;
  more: () => void;
  lessLabel: string;
  moreLabel: string;
  inputMode?: 'numeric' | 'decimal';
}) {
  return (
    <div className={logStyles.row}>
      <Text variant="body" tone="slate">
        {label}
      </Text>
      <Stepper
        value={value}
        onChange={onType}
        onLess={less}
        onMore={more}
        label={label + (unit === 'lb' ? ' in pounds' : unit === 'sec' ? ' in seconds' : '')}
        lessLabel={lessLabel}
        moreLabel={moreLabel}
        unit={unit}
        inputMode={inputMode}
      />
    </div>
  );
}

const typed = (fn: ((ev: any) => void) | undefined) => (value: string) => fn?.({ target: { value } } as ChangeEvent<HTMLInputElement>);

/** The exercise's sheet in Edit: the same numbers as the workout page's sheet, each with − and +. Save keeps the
 * changes for Save at the top; Cancel puts it back as it was. */
function EditorExerciseSheet({ exercise }: { exercise: any }) {
  const time = exercise?.time;
  const timed = !!time?.on;
  const st = exercise.steps;
  const ws = exercise.weightStep;
  return (
    <Dialog
      open
      variant="sheet"
      size="md"
      onClose={exercise.sheetCancel}
      title={exercise.name}
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={exercise.sheetCancel}>
            Cancel
          </Button>
          <Button tone="primary" size="md" onClick={exercise.sheetSave}>
            Save
          </Button>
        </>
      }
    >
      {time ? (
        <SegmentedControl
          label="Counted by"
          size="sm"
          tone="quiet"
          fullWidth
          equalWidth
          options={COUNTED_BY}
          value={timed ? 'time' : 'reps'}
          onChange={(v) => time.onSwitch(v === 'time')}
          style={{ marginTop: 'var(--space-4)' }}
        />
      ) : null}
      <div className={logStyles.rows}>
        {exercise.weighted && ws && !timed ? (
          <NumberRow label="Weight" unit="lb" inputMode="decimal" value={exercise.weight ?? ''} onType={typed(exercise.setWeight)} less={ws.less} more={ws.more} lessLabel={ws.step + ' lb lighter'} moreLabel={ws.step + ' lb heavier'} />
        ) : null}
        {timed ? (
          <NumberRow label="Time" unit="sec" value={time.value} onType={typed(time.onChange)} less={() => st.time(-1)} more={() => st.time(1)} lessLabel="5 seconds less" moreLabel="5 seconds more" />
        ) : exercise.noReps ? null : (
          <NumberRow label="Reps" value={exercise.reps ?? ''} onType={typed(exercise.setReps)} less={() => st.reps(-1)} more={() => st.reps(1)} lessLabel="One rep fewer" moreLabel="One rep more" />
        )}
        <NumberRow label="Sets" value={exercise.sets ?? ''} onType={typed(exercise.setSets)} less={() => st.sets(-1)} more={() => st.sets(1)} lessLabel="One set fewer" moreLabel="One set more" />
        <NumberRow label="Rest" unit="sec" value={exercise.rest ?? ''} onType={typed(exercise.setRest)} less={() => st.rest(-1)} more={() => st.rest(1)} lessLabel="15 seconds less rest" moreLabel="15 seconds more rest" />
      </div>
      {exercise?.band ? (
        <>
          <Label style={{ margin: 'var(--space-4) 0 var(--space-2)' }}>Band</Label>
          <ChipGroup label="Band">
            {BAND_LEVELS.map((l) => (
              <Chip key={l} tone="choice" size="md" selected={exercise.band.level === l} onClick={() => exercise.band.onLevel(exercise.band.level === l ? null : l)}>
                {l}
              </Chip>
            ))}
          </ChipGroup>
        </>
      ) : null}
      {exercise?.lastTime ? (
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-4) 0 0', fontVariantNumeric: 'tabular-nums' }}>
          {exercise.lastTime}
        </Text>
      ) : null}
      {/* Both sides keep the same sets, weight and rest unless switched off here. */}
      {exercise?.showSync ? (
        <div style={{ marginTop: 'var(--space-4)' }}>
          <Checkbox switch checked={!!exercise?.synced} onChange={exercise?.setSynced}>
            Same for both sides
          </Checkbox>
        </div>
      ) : null}
      <AreaChoice areas={exercise?.areas ?? []} muscles={exercise?.muscles ?? null} />
      {/* Its icon and removing it, with the rest of its settings. Removing closes the sheet (Undo is under the list). */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginTop: 'var(--space-4)', paddingTop: 'var(--space-3)', borderTop: '1px solid var(--color-line)' }}>
        <IconPicker
          size="sm"
          open={!!exercise?.open}
          onToggle={exercise?.toggle}
          onClose={exercise?.close}
          current={t(exercise?.icoSvg)}
          label={exercise?.iconAria ?? ''}
          icons={exercise?.icons}
        />
        <Text variant="body" tone="muted">Icon</Text>
        <span style={{ marginLeft: 'auto', display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          {exercise?.removeSideLabel ? (
            <Button tone="neutral" variant="ghost" size="sm" onClick={() => { exercise.sheetSave(); exercise.removeSide(); }}>
              {exercise.removeSideLabel}
            </Button>
          ) : null}
          <Button tone="danger" variant="ghost" size="sm" onClick={() => { exercise.sheetSave(); exercise.remove(); }} aria-label={exercise?.removeAria}>
            <Close color="var(--color-danger)" size={16} />
            {exercise?.removeLabel}
          </Button>
        </span>
      </div>
    </Dialog>
  );
}
