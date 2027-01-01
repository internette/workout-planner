import { IconTile } from '@moonshot/design-system/icon-tile';
import { TickButton } from '@moonshot/design-system/checkbox';
import { Card } from '@moonshot/design-system/card';
import { Text } from '@moonshot/design-system/typography';
import { Pips } from '@moonshot/design-system/status-dot';
import { ExerciseName } from '@/frontend/components/ExerciseName';
import { Button, IconButton, Pressable } from '@moonshot/design-system/buttons';
import { ChevronDown, Pencil, Swap } from '@moonshot/design-system/icons';
import { Stepper } from '@moonshot/design-system/stepper';
import logStyles from './setlog.module.css';
import { keepTogether } from '@moonshot/core/session/keepTogether';

/** An exercise on the session page, with its tick, and on today's session how far through its sets it is. */
export function SessionExerciseRow({ exercise }: { exercise: any }) {
  const past = exercise?.pastLog;
  const head = (
    <>
      <ExerciseName name={exercise?.name ?? ''} done={!!exercise?.nameDone} />
      <Text variant="body" tone="muted" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
        {keepTogether(exercise?.detail ?? '')}
        {exercise?.bestNote ? (
          <span style={{ color: 'var(--color-accent-deep)', fontWeight: 'var(--font-weight-semibold)', whiteSpace: 'nowrap' }}>
            {' · '}
            <span aria-hidden="true">✦ </span>
            {exercise?.bestNote}
          </span>
        ) : null}
      </Text>
    </>
  );
  return (
    <Card
      pad="sm"
      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-3)' }}
    >
      <IconTile as="span" size="xs" variant="flat">{exercise?.icoSvg}</IconTile>
      {past ? (
        // A session gone by: the name and line open its sets to fill in.
        <Pressable onClick={past.toggle} aria-expanded={past.isOpen} aria-label={past.toggleAria} style={{ minWidth: '0', flex: '1 1 0', textAlign: 'left', minHeight: '44px' }}>
          {head}
          <Text variant="body" weight="semibold" tone="accent" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)', marginTop: 'var(--space-1)' }}>
            {past.isOpen ? 'Close' : exercise?.isDone ? 'Change sets' : 'Log sets'}
            <ChevronDown color="var(--color-accent-deep)" strokeWidth={2.2} size={14} style={past.isOpen ? { transform: 'rotate(180deg)' } : undefined} />
          </Text>
        </Pressable>
      ) : (
        <span style={{ minWidth: '0', flex: '1 1 0' }}>{head}</span>
      )}
      {/* Today: change it in its sheet, or fix its done sets once finished. The numbers are in the line above. */}
      {exercise?.edit ? (
        <IconButton label={exercise.edit.aria} size="md" onClick={exercise.edit.open} style={{ marginLeft: 'auto', flex: 'none' }}>
          <Pencil color="var(--color-accent-deep)" size={18} />
        </IconButton>
      ) : null}
      {/* Not done yet, today: swap it for another exercise (its machine is taken). */}
      {exercise?.swap ? (
        <IconButton label={exercise.swapAria} size="md" onClick={exercise.swap} style={{ marginLeft: exercise?.edit ? undefined : 'auto', flex: 'none' }}>
          <Swap color="var(--color-accent-deep)" size={18} />
        </IconButton>
      ) : null}
      {exercise?.showTick ? (
        <TickButton on={!!exercise?.isDone} onToggle={exercise?.toggleDone} label={exercise?.doneAria ?? ''} />
      ) : null}
      {exercise?.showSets ? (
        <div style={{ flex: '1 1 100%', display: 'flex', alignItems: 'center', gap: 'var(--space-3)', paddingLeft: 'calc(34px + var(--space-3))' }}>
          <Pips pips={exercise.setPips as boolean[]} />
          <Text variant="body" tone="slate" style={{ flex: '1 1 auto', fontVariantNumeric: 'tabular-nums' }}>
            {exercise.setsLabel}
          </Text>
        </div>
      ) : null}
      {past && past.isOpen ? (
        <div style={{ flex: '1 1 100%' }}>
          <div className={logStyles.rows}>
            {/* A set at a time: its name, then its weight and reps a row each, at the full 44px size (side by side they
                didn't fit a phone). */}
            {past.rows.map((r: any, i: number) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', paddingTop: i ? 'var(--space-3)' : 0, borderTop: i ? '1px solid var(--color-line)' : undefined }}>
                <Text variant="body" weight="semibold" tone="ink">
                  {r.label}
                </Text>
                {r.weight ? (
                  <div className={logStyles.row}>
                    <Text variant="body" tone="slate">
                      Weight
                    </Text>
                    <PastStepper f={r.weight} unit="lb" inputMode="decimal" />
                  </div>
                ) : null}
                {r.reps ? (
                  <div className={logStyles.row}>
                    <Text variant="body" tone="slate">
                      Reps
                    </Text>
                    <PastStepper f={r.reps} inputMode="numeric" />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
            <Button tone="neutral" variant="ghost" size="md" onClick={past.cancel}>
              Cancel
            </Button>
            <Button tone="primary" size="md" onClick={past.save}>
              Save sets
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/** One set's weight or reps on a past session: − , the number to tap and type in, and +. */
function PastStepper({ f, unit, inputMode }: { f: any; unit?: string; inputMode: 'decimal' | 'numeric' }) {
  return (
    <Stepper
      value={f.value}
      onChange={f.onChange}
      onLess={f.less}
      onMore={f.more}
      label={f.label}
      lessLabel={f.lessAria}
      moreLabel={f.moreAria}
      unit={unit}
      inputMode={inputMode}
    />
  );
}
