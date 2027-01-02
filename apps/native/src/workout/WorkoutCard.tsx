import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { LiveView } from '@moonshot/core/session/live';
import { splitSide } from '@moonshot/core/sides';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';
import { Body, Micro, Subheading } from '../ui/Type';
import { Countdown, Pips } from './Countdown';

// The workout being done, in one card, as the web's WorkoutCard draws it (live-workout spec): the workout timer with
// Start, Pause or Resume and Finish; then how far through it is, with the set up next and Done set (Start set for a
// timed one, then its time counting down), or between sets the rest counting down, and the set just done with Undo.

export interface CardActions {
  clock: () => void;
  finish: () => void;
  startOver: (() => void) | null;
  done: () => void;
  start: () => void;
  more: () => void;
  skipRest: () => void;
  cancelHold: () => void;
  holdDone: () => void;
  undo: () => void;
  /** The pencil after "Set 2 of 3 · 40 lb × 8": the exercise's sheet. */
  edit: () => void;
  /** Change on the set just done. */
  change: () => void;
  /** Swap, for an exercise not done yet on today's workout. */
  swap: (() => void) | null;
  /** Tapped, "Last time" opens the exercise's page with its History (live-workout rule 12); none when it isn't in the Spellbook. */
  history?: (() => void) | null;
}

/** A ride's or run's card is only its clock (live-workout spec: progress is for a lift). */
export function WorkoutCard({ v, a, glow, fix, timerOnly = false }: { v: LiveView; a: CardActions; glow: string; fix?: ReactNode; timerOnly?: boolean }) {
  const t = useTheme();
  const showProgress = !timerOnly;
  const big = v.setCard && v.setCard.button;
  return (
    <View
      style={{
        backgroundColor: t.colors.surface,
        borderRadius: t.radius.lg,
        padding: t.space[6],
        marginTop: t.space[4],
        boxShadow: glow ? `0 0 0 3px ${t.colors.accent}, 0 0 22px ${t.colors.accentHalf}` : t.elevation.hairline,
      }}
    >
      {v.timer.show ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
            <Micro>Workout timer</Micro>
            {a.startOver ? <Button variant="quiet" size="sm" label="Start over" onPress={a.startOver} /> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3] }}>
            <Text style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, fontVariant: ['tabular-nums'] }}>{v.timer.label}</Text>
            <View style={{ flexDirection: 'row', gap: t.space[2] }}>
              {/* The set card's big button is the one solid button when there is one. */}
              <Button
                size="sm"
                variant={v.timer.canFinish || v.timer.button === 'Pause' || big ? 'outline' : 'solid'}
                label={v.timer.button}
                onPress={a.clock}
              />
              {v.timer.canFinish && !v.finishNow ? <Button size="sm" label="Finish" onPress={a.finish} /> : null}
            </View>
          </View>
          {showProgress ? <View style={{ height: 1, backgroundColor: t.colors.line, marginVertical: t.space[4] }} /> : null}
        </>
      ) : null}
      {timerOnly ? null : (
        <>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Micro>Progress</Micro>
        <Subheading>{v.progress.label}</Subheading>
      </View>
      <View style={{ height: 8, borderRadius: t.radius.full, backgroundColor: t.colors.accentTint, overflow: 'hidden', marginTop: t.space[3] }}>
        <View style={{ width: `${v.progress.pct}%`, height: '100%', backgroundColor: t.colors.accent, borderRadius: t.radius.full }} />
      </View>

      {glow ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginTop: t.space[4], backgroundColor: t.colors.accentTint, borderColor: t.colors.accent, borderWidth: 1, borderRadius: t.radius.md, padding: t.space[3] }}>
          <Body tone="accent" bold>✓ {glow}</Body>
        </View>
      ) : null}

      {v.justDone && v.justDone.top ? <JustDone v={v} undo={a.undo} change={a.change} top /> : null}

      {v.hold ? (
        v.hold.lead > 0 ? (
          <View style={{ marginTop: t.space[4], alignItems: 'center' }}>
            <Micro>{v.hold.set + (v.hold.paused ? ' · Paused' : '')}</Micro>
            <Micro style={{ marginTop: t.space[3] }}>Get ready</Micro>
            <Text accessibilityElementsHidden style={{ color: t.colors.accentDeep, fontSize: t.text['3xl'], fontWeight: t.weight.bold, marginVertical: t.space[2] }}>{v.hold.lead}</Text>
            <Subheading>{v.hold.name}</Subheading>
            <Body tone="muted" style={{ marginTop: t.space[1] }}>{v.hold.line}</Body>
            <Button variant="quiet" size="sm" label="Cancel" onPress={a.cancelHold} />
          </View>
        ) : (
          <View style={{ marginTop: t.space[4] }}>
            <Micro>{v.hold.set + (v.hold.paused ? ' · Paused' : '')}</Micro>
            <Countdown tone="work" pct={v.hold.pct} label={v.hold.label} total={v.hold.totalLabel} secLeft={v.hold.secLeft} eyebrow="Now" name={v.hold.name} line={v.hold.line} />
            <View style={{ marginTop: t.space[4], gap: t.space[2] }}>
              <Button label="Done set" onPress={a.holdDone} />
              <Button variant="outline" label="+30 sec" onPress={a.more} />
            </View>
          </View>
        )
      ) : v.rest ? (
        <View style={{ marginTop: t.space[4] }}>
          <Micro>{v.rest.paused ? 'Rest · Paused' : 'Rest'}</Micro>
          <Countdown tone="rest" pct={v.rest.pct} label={v.rest.label} total={v.rest.totalLabel} secLeft={0} eyebrow="Up next" name={v.rest.nextName} line={v.rest.nextLine} />
          <View style={{ marginTop: t.space[4], gap: t.space[2] }}>
            <Button label="Skip rest" onPress={a.skipRest} />
            <Button variant="outline" label="+30 sec" onPress={a.more} />
          </View>
          {v.justDone && v.justDone.resting ? <JustDone v={v} undo={a.undo} change={a.change} /> : null}
        </View>
      ) : v.setCard ? (
        <View style={{ marginTop: t.space[4] }}>
          <Subheading>{v.setCard.name}</Subheading>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[1] }}>
            <Pips pips={v.setCard.pips} />
            <Body tone="slate">
              {v.setCard.label}
              {v.setCard.logged ? ' · ' : ''}
              {v.setCard.logged ? <Text style={{ color: t.colors.ink, fontWeight: t.weight.bold }}>{v.setCard.logged}</Text> : null}
            </Body>
            {/* The pencil: changes every set still to do, and its sets and rest (rule 28). */}
            <Pressable accessibilityRole="button" accessibilityLabel={'Change ' + v.setCard.name} onPress={a.edit} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: t.colors.accent, fontSize: t.text.lg }}>✎</Text>
            </Pressable>
          </View>
          {v.setCard.lastTime ? (
            a.history ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={v.setCard.lastTime + '. Open history'}
                onPress={a.history}
                style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: t.space[1], alignSelf: 'flex-start' }}
              >
                <Body tone="muted" style={{ fontVariant: ['tabular-nums'] }}>{v.setCard.lastTime}</Body>
                <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.bold }}>›</Text>
              </Pressable>
            ) : (
              <Body tone="muted" style={{ marginTop: t.space[1] }}>{v.setCard.lastTime}</Body>
            )
          ) : null}
          {a.swap ? (
            <Pressable accessibilityRole="button" accessibilityLabel={'Swap ' + splitSide(v.setCard.name).base + ' for another exercise'} onPress={a.swap} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
              <Body tone="accent" bold>⇄ Swap</Body>
            </Pressable>
          ) : null}
          {v.setCard.button ? (
            <View style={{ marginTop: t.space[4] }}>
              <Button
                label={v.setCard.button === 'done' ? 'Done set' : v.setCard.button === 'start' ? 'Start set' : 'Resume'}
                a11y={v.setCard.button === 'done' ? v.setCard.doneAria : v.setCard.button === 'start' ? v.setCard.startAria : undefined}
                onPress={v.setCard.button === 'done' ? a.done : v.setCard.button === 'start' ? a.start : a.clock}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {fix}

      {v.finishNow ? (
        <View style={{ marginTop: t.space[4] }}>
          <Button label="Finish workout" onPress={a.finish} />
        </View>
      ) : null}

      {v.progress.note ? (
        <Body tone={v.progress.allDone ? 'accent' : 'muted'} bold={v.progress.allDone} style={{ marginTop: t.space[3] }}>
          {v.progress.note}
        </Body>
      ) : null}
        </>
      )}
    </View>
  );
}

/** The set just done: "Set 1: 40 lb × 8" under the rest (or "New best"), or "Just done, set 1: 40 lb × 8" at the top of
 * the set card, with Change (not for a timed set) and Undo. */
function JustDone({ v, undo, change, top }: { v: LiveView; undo: () => void; change: () => void; top?: boolean }) {
  const t = useTheme();
  const j = v.justDone!;
  const line = top
    ? { paddingBottom: t.space[2], borderBottomWidth: 1, borderBottomColor: t.colors.line }
    : { paddingTop: t.space[2], borderTopWidth: 1, borderTopColor: t.colors.line };
  const undoLink = (
    <View style={{ flexDirection: 'row', gap: t.space[1] }}>
      {j.change ? (
        <Pressable accessibilityRole="button" accessibilityLabel={j.change.aria} onPress={change} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: t.space[1] }}>
          <Body tone="accent" bold>Change</Body>
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={j.undoAria} onPress={undo} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: t.space[1] }}>
        <Body tone="accent" bold>Undo</Body>
      </Pressable>
    </View>
  );
  if (j.best)
    return (
      <View style={{ marginTop: t.space[4], flexDirection: 'row', alignItems: 'center', gap: t.space[3], backgroundColor: t.colors.accentTint, borderColor: t.colors.accent, borderWidth: 1, borderRadius: t.radius.md, padding: t.space[3] }}>
        <View accessible accessibilityLabel={j.best.aria} style={{ flex: 1 }}>
          <Subheading style={{ color: t.colors.accentDeep }}>✦ New best</Subheading>
          <Body>{j.label} {j.value} · {j.best.was}</Body>
        </View>
        {undoLink}
      </View>
    );
  return (
    <View style={{ marginTop: t.space[4], flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3], ...line }}>
      <Body tone="slate">
        {j.label} <Text style={{ color: t.colors.ink, fontWeight: t.weight.semibold }}>{j.value}</Text>
      </Body>
      {undoLink}
    </View>
  );
}
