import { IconTile } from '@moonshot/design-system/icon-tile';
import { Card } from '@moonshot/design-system/card';
import { Text } from '@moonshot/design-system/typography';
import { DoneTick } from '@/frontend/components/DoneTick';
import { SetPips } from '@/frontend/components/SetPips';
import { ExerciseName } from '@/frontend/components/ExerciseName';
import { Button, Pressable } from '@moonshot/design-system/buttons';
import { ChevronDown } from '@moonshot/design-system/icons';
import { Stepper } from '@moonshot/design-system/stepper';
import logStyles from './setlog.module.css';

/** An exercise on the session page, with its tick, and on today's session how far through its sets it is. */
export function SessionExerciseRow({ exercise }: { exercise: any }) {
  const past = exercise?.pastLog;
  const head = (
    <>
      <ExerciseName name={exercise?.name ?? ''} done={!!exercise?.nameDone} />
      <Text variant="body" tone="muted" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
        {exercise?.detail}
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
        <Pressable onClick={past.toggle} aria-expanded={past.isOpen} aria-label={past.toggleAria} style={{ minWidth: '0', flex: '1 1 auto', textAlign: 'left', minHeight: '44px' }}>
          {head}
          <Text variant="body" weight="semibold" tone="accent" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)', marginTop: 'var(--space-1)' }}>
            {past.isOpen ? 'Close' : exercise?.isDone ? 'Change sets' : 'Log sets'}
            <ChevronDown color="var(--color-pink-deep)" strokeWidth={2.2} size={14} style={past.isOpen ? { transform: 'rotate(180deg)' } : undefined} />
          </Text>
        </Pressable>
      ) : (
        <span style={{ minWidth: '0', flex: '1 1 auto' }}>{head}</span>
      )}
      {exercise?.showTick ? (
        <DoneTick done={!!exercise?.isDone} onToggle={exercise?.toggleDone} label={exercise?.doneAria ?? ''} />
      ) : null}
      {exercise?.showSets ? (
        <div style={{ flex: '1 1 100%', display: 'flex', alignItems: 'center', gap: 'var(--space-3)', paddingLeft: 'calc(34px + var(--space-3))' }}>
          <SetPips pips={exercise.setPips as boolean[]} />
          <Text variant="body" tone="slate" style={{ flex: '1 1 auto', fontVariantNumeric: 'tabular-nums' }}>
            {exercise.setsLabel}
          </Text>
        </div>
      ) : null}
      {past && past.isOpen ? (
        <div style={{ flex: '1 1 100%' }}>
          <div className={logStyles.rows}>
            {past.rows.map((r: any, i: number) => (
              <div key={i} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2) var(--space-3)' }}>
                <Text variant="body" tone="slate" style={{ flex: '0 0 auto', minWidth: '44px' }}>
                  {r.label}
                </Text>
                <span style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', justifyContent: 'flex-end' }}>
                  {r.weight ? <PastStepper f={r.weight} unit="lb" inputMode="decimal" /> : null}
                  {r.reps ? <PastStepper f={r.reps} inputMode="numeric" /> : null}
                </span>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
            <Button type="neutral" ghost size="md" onClick={past.cancel}>
              Cancel
            </Button>
            <Button type="primary" size="md" onClick={past.save}>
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
      size="sm"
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
