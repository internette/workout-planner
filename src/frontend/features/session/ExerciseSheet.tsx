import { useId, type ChangeEvent } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { Dialog } from '@moonshot/design-system/dialog';
import { DisclosureRow } from '@moonshot/design-system/disclosure';
import { Stepper } from '@moonshot/design-system/stepper';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import logStyles from './setlog.module.css';

// One sheet for changing an exercise during today's workout (docs/specs/live-workout.md, rules 28 and 30), opened by
// the pencil on the set card or in the exercise list; and the sheet that fixes a finished exercise's done sets.

type Sheet = NonNullable<PlannerVals['exSheet']>;
type LogSheetVals = NonNullable<PlannerVals['logSheet']>;

/** An exercise's sheet (rule 28): its sets still to do, Weight and Reps, Last time, and Save, which changes every set
 * still to do; with "Same for both sides" for an exercise done a side at a time, and, in a program, "Use in later
 * workouts too". */
export function ExerciseSheet({ sheet }: { sheet: Sheet }) {
  const moreId = useId();
  return (
    <Dialog
      open
      variant="sheet"
      size="md"
      onClose={sheet.cancel}
      title={sheet.name}
      description={sheet.sub}
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={sheet.cancel}>
            Cancel
          </Button>
          <Button tone="primary" size="md" onClick={sheet.save}>
            Save
          </Button>
        </>
      }
    >
      <div className={logStyles.rows}>
        {sheet.time ? <LogRow label="Time" unit="sec" inputMode="numeric" f={sheet.time} /> : null}
        {sheet.weight ? <LogRow label="Weight" unit="lb" inputMode="decimal" f={sheet.weight} /> : null}
        {sheet.reps ? <LogRow label="Reps" inputMode="numeric" f={sheet.reps} /> : null}
      </div>
      {/* How many sets and the rest: one line until opened, since they change less often. */}
      <DisclosureRow open={sheet.more.open} onToggle={sheet.more.toggle} controls={moreId} variant="divided" style={{ marginTop: 'var(--space-2)' }}>
        <Text variant="body" tone="slate">
          {sheet.more.line}
        </Text>
      </DisclosureRow>
      {sheet.more.open ? (
        <div id={moreId} className={logStyles.rows}>
          {sheet.more.sets ? <LogRow label="Sets" inputMode="numeric" f={sheet.more.sets} /> : null}
          {sheet.more.rest ? <LogRow label="Rest" unit="sec" inputMode="numeric" f={sheet.more.rest} /> : null}
        </div>
      ) : null}
      {/* Started: its done sets, to fix what was logged. Saved with the rest. */}
      {sheet.fix ? (
        <>
          <Button tone="secondary" variant="ghost" size="md" onClick={sheet.fix.toggle} aria-expanded={sheet.fix.open} style={{ marginTop: 'var(--space-2)', marginLeft: 'calc(-1 * var(--space-2))' }}>
            {sheet.fix.label}
          </Button>
          {sheet.fix.open ? <FixRows rows={sheet.fix.rows} /> : null}
        </>
      ) : null}
      {sheet.check ? (
        <Callout tone="warning" style={{ marginTop: 'var(--space-4)' }}>
          {sheet.check}
        </Callout>
      ) : null}
      {sheet.lastTime ? (
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-4) 0 0', fontVariantNumeric: 'tabular-nums' }}>
          {sheet.lastTime}
        </Text>
      ) : null}
      {sheet.both ? (
        <div style={{ marginTop: 'var(--space-4)' }}>
          <Checkbox switch checked={sheet.both.on} onChange={sheet.both.set} description={sheet.both.description}>
            Same for both sides
          </Checkbox>
        </div>
      ) : null}
      {sheet.later ? (
        <div style={{ marginTop: 'var(--space-4)' }}>
          <Checkbox switch checked={sheet.later.on} onChange={sheet.later.set} description={sheet.later.description}>
            Use in later workouts too
          </Checkbox>
        </div>
      ) : null}
    </Dialog>
  );
}

type FixRow = LogSheetVals['rows'][number];

/** Done sets, a set at a time: its name, then its weight and reps a row each. */
function FixRows({ rows }: { rows: FixRow[] }) {
  return (
    <div className={logStyles.rows}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', paddingTop: i ? 'var(--space-3)' : 0, borderTop: i ? '1px solid var(--color-line)' : undefined }}>
          <Text variant="body" weight="semibold" tone="ink">
            {r.label}
          </Text>
          {r.weight ? (
            <div className={logStyles.row}>
              <Text variant="body" tone="slate">
                Weight
              </Text>
              <Stepper value={r.weight.value} onChange={r.weight.onChange} onLess={r.weight.less} onMore={r.weight.more} label={r.weight.label} lessLabel={r.weight.lessAria} moreLabel={r.weight.moreAria} unit="lb" inputMode="decimal" />
            </div>
          ) : null}
          {r.reps ? (
            <div className={logStyles.row}>
              <Text variant="body" tone="slate">
                Reps
              </Text>
              <Stepper value={r.reps.value} onChange={r.reps.onChange} onLess={r.reps.less} onMore={r.reps.more} label={r.reps.label} lessLabel={r.reps.lessAria} moreLabel={r.reps.moreAria} inputMode="numeric" />
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** A finished exercise's done sets (rule 30): "Save sets" fixes only what was logged. */
export function LogSheet({ sheet }: { sheet: LogSheetVals }) {
  return (
    <Dialog
      open
      variant="sheet"
      size="md"
      onClose={sheet.cancel}
      title={sheet.name}
      description={sheet.sub}
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={sheet.cancel}>
            Cancel
          </Button>
          <Button tone="primary" size="md" onClick={sheet.save}>
            Save sets
          </Button>
        </>
      }
    >
      <FixRows rows={sheet.rows} />
    </Dialog>
  );
}

type LogField = { value: string; onChange: (ev: { target: { value: string } }) => void; less: () => void; more: () => void; lessAria: string; moreAria: string };

/** The next set's weight or reps: its name, then − , the number to tap and type in, and +. */
export function LogRow({ label, unit, inputMode, f }: { label: string; unit?: string; inputMode: 'decimal' | 'numeric'; f: LogField }) {
  return (
    <div className={logStyles.row}>
      <Text variant="body" tone="slate">
        {label}
      </Text>
      <Stepper
        value={f.value}
        onChange={(value) => f.onChange({ target: { value } } as ChangeEvent<HTMLInputElement>)}
        onLess={f.less}
        onMore={f.more}
        label={label + (unit === 'lb' ? ' in pounds' : unit === 'sec' ? ' in seconds' : '')}
        lessLabel={f.lessAria}
        moreLabel={f.moreAria}
        unit={unit}
        inputMode={inputMode}
      />
    </div>
  );
}

