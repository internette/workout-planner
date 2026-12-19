import { useId, type ChangeEvent, type CSSProperties } from 'react';
import { Button, Pressable } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Card } from '@moonshot/design-system/card';
import { Dialog } from '@moonshot/design-system/dialog';
import { DisclosureRow } from '@moonshot/design-system/disclosure';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { Check, ChevronRight, Pencil, Repeat, Sparkle, Swap } from '@moonshot/design-system/icons';
import { Stepper } from '@moonshot/design-system/stepper';
import { Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { SessionProgress } from '@/frontend/components/SessionProgress';
import { ExerciseName } from '@/frontend/components/ExerciseName';
import { Pips } from '@moonshot/design-system/status-dot';
import { Countdown } from '@moonshot/design-system/countdown';
import { endCue } from '@/frontend/features/live/cue';
import styles from './hold.module.css';
import logStyles from './setlog.module.css';
import { setCardButton } from './sets';
import bestStyles from './best.module.css';

const divider: CSSProperties = { border: 0, borderTop: '1px solid var(--color-line)', margin: 'var(--space-4) 0' };

/**
 * The session being done, in one card: its clock (start, pause, finish), then for a lift how far through it is, with
 * the set up next and "Done set" while the workout is going ("Start set" for a timed one, then its time counting down),
 * or, between sets, the rest counting down.
 */
export function WorkoutCard({ v }: { v: PlannerVals }) {
  const progress = v.dayIsLift && !v.isFuture;
  if (!v.showTimer && !progress) return null;
  // For a few seconds after a rest or timed set runs out, the card glows and says so (screen readers hear it from the
  // page's announcement instead).
  const cue = progress && !v.holdShown && !v.restShown ? endCue() : null;
  return (
    <Card style={{ marginTop: 'var(--space-4)', ...(cue ? { boxShadow: '0 0 0 3px var(--color-accent), 0 0 22px color-mix(in srgb, var(--color-accent) 35%, transparent)' } : null) }}>
      {v.showTimer ? <TimerSection v={v} /> : null}
      {v.showTimer && progress ? <hr style={divider} /> : null}
      {progress ? (
        <SessionProgress bare label={v.progLabel} pct={v.progPct ?? 0} allDone={!!v.allDone} note={v.progNote ?? ''}>
          {cue ? (
            // The design system's notice, hidden from screen readers (the page's announcement says it).
            <div aria-hidden="true" style={{ marginTop: 'var(--space-4)' }}>
              <Callout tone="success" icon={<Check color="var(--color-accent-deep)" strokeWidth={2.4} size={16} />}>
                {cue.label}
              </Callout>
            </div>
          ) : null}
          {/* The set just done, once the rest is over (or there wasn't one): still there to change or undo until the
              next Done set. */}
          {v.lastSet && !v.lastSet.resting && !v.holdShown && !v.restShown && !v.fixSet ? <JustDoneLine last={v.lastSet} top /> : null}
          {v.holdShown ? (
            <HoldSection v={v} />
          ) : v.restShown ? (
            <RestSection v={v} />
          ) : v.setNow && !v.fixSet ? (
            <NextSet now={v.setNow} />
          ) : null}
          {v.fixSet ? <FixSet f={v.fixSet} /> : null}
          {v.finishNow ? (
            <Button tone="primary" size="lg" fullWidth onClick={v.finishNow} style={{ marginTop: 'var(--space-4)' }}>
              Finish workout
            </Button>
          ) : v.writeInCard ? (
            <Button tone="primary" size="lg" fullWidth onClick={v.goDiary} style={{ marginTop: 'var(--space-4)' }}>
              {v.ctaLabel}
            </Button>
          ) : null}
        </SessionProgress>
      ) : null}
    </Card>
  );
}

/** The session's clock, with start, pause and finish, and starting over while it's stopped (never mid-set). */
function TimerSection({ v }: { v: PlannerVals }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)', minHeight: '32px' }}>
        <Text variant="micro" tone="slate">
          Workout timer
        </Text>
        {/* Clears the ticks and starts the clock from zero (asking first when there's something to lose). */}
        {v.canRestart ? (
          <Button tone="neutral" variant="ghost" size="sm" onClick={v.restartWorkout} style={{ marginRight: 'calc(-1 * var(--space-2))' }}>
            <Repeat color="var(--color-muted)" size={15} />
            Start over
          </Button>
        ) : null}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
        <div>
          <Text variant="title" as="div" style={{ margin: '0', fontVariantNumeric: 'tabular-nums' }}>
            {v.timerLabel}
          </Text>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button
            // The set card's big button (Done set, Start set or Resume) is the one pink button when there is one.
            tone={v.canFinish || v.timerButtonLabel === 'Pause' || v.setNow?.onDone || v.setNow?.onStart || v.setNow?.onResume ? 'secondary' : 'primary'}
            size="md"
            onClick={v.timerButtonAction}
          >
            {v.timerButtonLabel}
          </Button>
          {/* With everything done, the big Finish workout below takes over. */}
          {v.canFinish && !v.finishNow ? (
            <Button tone="primary" size="md" onClick={v.openFinish}>
              Finish
            </Button>
          ) : null}
        </div>
      </div>
    </>
  );
}

/** The set up next: which exercise, how far through its sets, and "Done set" (full width, under it) while the workout
 * is going. While it's going, what the set will be logged as sits after "Set 2 of 3" ("40 lb × 8" and the pencil),
 * with what was lifted last time under it; tapped, the exercise's sheet opens to change every set still to do. */
function NextSet({ now }: { now: NonNullable<PlannerVals['setNow']> }) {
  const log = now.log;
  const head = (
    <span style={{ display: 'block', minWidth: 0 }}>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
        <ExerciseName name={now.name} />
        {/* Its machine taken: another exercise for today, from a sheet. */}
        {now.swap ? (
          <Button tone="secondary" variant="ghost" size="sm" onClick={now.swap} aria-label={now.swapAria} style={{ flex: 'none', marginRight: 'calc(-1 * var(--space-2))' }}>
            <Swap color="var(--color-accent-deep)" size={16} />
            Swap
          </Button>
        ) : null}
      </span>
      <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2)', marginTop: 'var(--space-1)' }}>
        <Pips pips={now.pips} />
        <Text variant="body" tone="slate" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {now.label}
          {log ? ' ·' : ''}
        </Text>
        {log ? (
          <button type="button" className={logStyles.chip} onClick={log.open} aria-label={log.chipAria}>
            {log.chip}
            <Pencil color="var(--color-accent-deep)" size={16} />
          </button>
        ) : null}
      </span>
      {now.lastTime ? (
        now.openHistory ? (
          // Opens the exercise's History.
          <Pressable
            onClick={now.openHistory}
            aria-label={now.lastTime + '. Open history'}
            style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', minHeight: '44px', marginBlock: '-6px', textAlign: 'left' }}
          >
            <Text variant="body" tone="muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {now.lastTime}
            </Text>
            <ChevronRight color="var(--color-accent-deep)" strokeWidth={2.2} size={14} style={{ flex: 'none' }} />
          </Pressable>
        ) : (
          <Text variant="body" tone="muted" style={{ display: 'block', marginTop: 'var(--space-1)', fontVariantNumeric: 'tabular-nums' }}>
            {now.lastTime}
          </Text>
        )
      ) : null}
    </span>
  );
  // "Done set" (or "Start set") is always the card's full-width button under the set, so it never moves and never
  // sits beside the "40 lb × 8" chip. Changing the numbers happens in the sheet, over the page.
  const button = setCardButton({ canDone: !!now.onDone, canStart: !!now.onStart, canResume: !!now.onResume });
  return (
    <div style={{ marginTop: 'var(--space-4)' }}>
      {head}
      {button === 'done' ? (
        <Button tone="primary" size="lg" fullWidth onClick={now.onDone} aria-label={now.doneAria} style={{ marginTop: 'var(--space-4)' }}>
          Done set
        </Button>
      ) : button === 'start' ? (
        <Button tone="primary" size="lg" fullWidth onClick={now.onStart} aria-label={now.startAria} style={{ marginTop: 'var(--space-4)' }}>
          Start set
        </Button>
      ) : button === 'resume' ? (
        <Button tone="primary" size="lg" fullWidth onClick={now.onResume} style={{ marginTop: 'var(--space-4)' }}>
          Resume
        </Button>
      ) : null}
      {log && log.sheet ? <ExerciseSheet name={now.name} lastTime={now.lastTime} sheet={log.sheet} /> : null}
    </div>
  );
}

type Sheet = NonNullable<NonNullable<NonNullable<PlannerVals['setNow']>['log']>['sheet']>;

/** An exercise's sheet (rule 28): its sets still to do, Weight and Reps, Last time, and Save, which changes every set
 * still to do; with "Same for both sides" for an exercise done a side at a time, and, in a program, "Use in later
 * workouts too". */
function ExerciseSheet({ name, lastTime, sheet }: { name: string; lastTime: string; sheet: Sheet }) {
  const moreId = useId();
  return (
    <Dialog
      open
      variant="sheet"
      size="md"
      onClose={sheet.cancel}
      title={name}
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
      {sheet.check ? (
        <Callout tone="warning" style={{ marginTop: 'var(--space-4)' }}>
          {sheet.check}
        </Callout>
      ) : null}
      {lastTime ? (
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-4) 0 0', fontVariantNumeric: 'tabular-nums' }}>
          {lastTime}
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

type LogField = NonNullable<Sheet['weight']>;

/** The next set's weight or reps: its name, then − , the number to tap and type in, and +. */
function LogRow({ label, unit, inputMode, f }: { label: string; unit?: string; inputMode: 'decimal' | 'numeric'; f: LogField | NonNullable<Sheet['time']> }) {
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

/** A timed set: after "Start set", a few seconds to get ready (big, counting 5 to 1), then its time counting down in
 * a ring, with "+30 sec" and "Done set" to end it early. Its last three seconds pulse. At 0:00 it's done, as if "Done
 * set" were pressed. */
function HoldSection({ v }: { v: PlannerVals }) {
  if (v.holdLead > 0)
    return (
      <section aria-label="Set" style={{ marginTop: 'var(--space-4)', textAlign: 'center' }}>
        <Text variant="micro" tone="slate" as="div">
          {v.holdSet}
          {v.holdPaused ? ' · Paused' : ''}
        </Text>
        <Text variant="micro" tone="slate" as="div" style={{ marginTop: 'var(--space-3)' }}>
          Get ready
        </Text>
        {/* Keyed by the second, so each number pops in. Read out once, when the set is started. */}
        <div key={v.holdLead} className={styles.lead} aria-hidden="true" style={{ margin: 'var(--space-2) 0' }}>
          {v.holdLead}
        </div>
        <Text variant="subheading" as="div">
          {v.holdName}
        </Text>
        <Text variant="body" tone="muted" as="div" style={{ marginTop: 'var(--space-1)' }}>
          {v.holdLine}
        </Text>
        {/* A quiet way out before the time starts. */}
        <Button tone="neutral" variant="ghost" size="sm" onClick={v.holdCancel} style={{ marginTop: 'var(--space-3)' }}>
          Cancel
        </Button>
      </section>
    );
  return (
    <section aria-label="Set" style={{ marginTop: 'var(--space-4)' }}>
      <Text variant="micro" tone="slate" as="div">
        {v.holdSet}
        {v.holdPaused ? ' · Paused' : ''}
      </Text>
      <Countdown tone="work" pct={v.holdPct} label={v.holdLabel} total={v.holdTotalLabel} secLeft={v.holdSecLeft} eyebrow="Now" name={v.holdName} line={v.holdLine} />
      {/* The same full-width button as a lift's Done set, with +30 sec under it, full width too. */}
      <Button tone="primary" size="lg" fullWidth onClick={v.holdDone} style={{ marginTop: 'var(--space-4)' }}>
        Done set
      </Button>
      <Button tone="secondary" size="md" fullWidth onClick={v.holdMore} style={{ marginTop: 'var(--space-2)' }}>
        +30 sec
      </Button>
    </section>
  );
}

/** The rest between sets, counting down in the same ring as a timed set (periwinkle, not pink), with what's up next. */
function RestSection({ v }: { v: PlannerVals }) {
  return (
    <section aria-label="Rest" style={{ marginTop: 'var(--space-4)' }}>
      <Text variant="micro" tone="slate" as="div">
        {v.restPaused ? 'Rest · Paused' : 'Rest'}
      </Text>
      <Countdown
        tone="rest"
        pct={v.restPct}
        label={v.restLabel}
        total={v.restTotalLabel}
        secLeft={v.restSecLeft}
        eyebrow="Up next"
        name={v.restNextName}
        line={v.restNextLine}
      />
      {/* The same full-width button as a lift's Done set, with +30 sec under it, full width too. */}
      <Button tone="primary" size="lg" fullWidth onClick={v.restSkip} style={{ marginTop: 'var(--space-4)' }}>
        Skip rest
      </Button>
      <Button tone="secondary" size="md" fullWidth onClick={v.restMore} style={{ marginTop: 'var(--space-2)' }}>
        +30 sec
      </Button>
      {/* The set just done, to fix a slip (a typo, a rep miscounted) or take it back before the next one. A new best
          says so, in a pink strip with a few sparkles that twinkle once; still under reduced motion. No sound, no buzz. */}
      {v.lastSet?.resting && v.lastSet.best ? (
        <div className={bestStyles.wrap}>
          <span aria-hidden="true" className={bestStyles.spark} style={{ left: '-4px', top: '-8px' }}>✦</span>
          <span aria-hidden="true" className={bestStyles.spark} style={{ right: '72px', top: '-10px', color: 'var(--color-periwinkle)', animationDelay: '0.25s' }}>✦</span>
          <span aria-hidden="true" className={bestStyles.spark} style={{ left: '42%', bottom: '-10px', color: 'var(--color-teal)', animationDelay: '0.5s' }}>✦</span>
          <Callout tone="success" icon={<Sparkle size={16} />} action={<JustDoneActions last={v.lastSet} edge="calc(-1 * var(--space-2))" />}>
            <span className={bestStyles.sr}>{v.lastSet.best.aria}</span>
            <span aria-hidden="true">
              <Text variant="strong" weight="semibold" as="span" style={{ display: 'block', color: 'var(--color-accent-deep)' }}>
                New best
              </Text>
              <Text variant="body" tone="ink" as="span" style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                {v.lastSet.label} {v.lastSet.value} · {v.lastSet.best.was}
              </Text>
            </span>
          </Callout>
        </div>
      ) : v.lastSet?.resting ? (
        <JustDoneLine last={v.lastSet} />
      ) : null}
    </section>
  );
}

/** A set already done, opened to change: its weight and reps, a row each, then Save set or Cancel. */
function FixSet({ f }: { f: NonNullable<PlannerVals['fixSet']> }) {
  return (
    <section aria-label="Change set" style={{ marginTop: 'var(--space-4)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--color-line)' }}>
      <Text variant="subheading" as="h3" style={{ margin: 0 }}>
        {f.title}
      </Text>
      <div className={logStyles.rows}>
        {f.weight ? <LogRow label="Weight" unit="lb" inputMode="decimal" f={f.weight} /> : null}
        {f.reps ? <LogRow label="Reps" inputMode="numeric" f={f.reps} /> : null}
      </div>
      {f.check ? (
        <Callout tone="warning" style={{ marginTop: 'var(--space-4)' }}>
          {f.check}
        </Callout>
      ) : null}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
        <Button tone="neutral" variant="ghost" size="md" onClick={f.cancel}>
          Cancel
        </Button>
        <Button tone="primary" size="md" onClick={f.save}>
          Save set
        </Button>
      </div>
    </section>
  );
}

type JustDone = NonNullable<PlannerVals['lastSet']>;

/** Change (not for a timed set) and Undo for the set just done. */
function JustDoneActions({ last, edge }: { last: JustDone; edge: string }) {
  return (
    <span style={{ display: 'flex', gap: 'var(--space-1)', marginRight: edge }}>
      {last.change ? (
        <Button tone="secondary" variant="ghost" size="sm" onClick={last.change} aria-label={last.changeAria}>
          Change
        </Button>
      ) : null}
      <Button tone="secondary" variant="ghost" size="sm" onClick={last.undo} aria-label={last.undoAria}>
        Undo
      </Button>
    </span>
  );
}

/** The set just done on one line: "Set 1: 40 lb × 8" under the rest, or "Just done, set 1: 40 lb × 8" at the top of the
 * set card (`top`), with Change and Undo. */
function JustDoneLine({ last, top }: { last: JustDone; top?: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--space-1) var(--space-3)',
        marginTop: 'var(--space-4)',
        ...(top
          ? { paddingBottom: 'var(--space-2)', borderBottom: '1px solid var(--color-line)' }
          : { paddingTop: 'var(--space-2)', borderTop: '1px solid var(--color-line)' }),
      }}
    >
      <Text variant="body" tone="slate" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {last.label}{' '}
        <Text variant="body" weight="semibold" tone="ink">
          {last.value}
        </Text>
      </Text>
      <JustDoneActions last={last} edge="calc(-1 * var(--space-3))" />
    </div>
  );
}
