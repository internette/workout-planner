import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Modal, Pressable, Text, useWindowDimensions, View, type HostInstance } from 'react-native';
import { TOUR_END, TOUR_STOPS, stopLabel, stopNext, tourSendOff, tourStep, tourWelcome } from '@moonshot/core/tour/stops';
import { Button } from '../ui/Button';
import { ListRow } from '../ui/ListRow';
import { useTheme } from '../ui/theme';
import { Body, Micro, Subheading } from '../ui/Type';
import { hasSpot, measureSpot, type SpotRect } from './spots';

/**
 * The welcome, the tour and its send-off, as the web's (getting-in spec, rules 6 and 8; phone-app spec, rule 56).
 * Step 0 is the welcome, 1 to 7 the stops, 8 the send-off. A stop darkens the screen around its thing, rings it in the
 * accent and puts its bubble below it in the top half of the screen, above it in the bottom half. Touches on the thing
 * itself go through to it, so tapping it uses it; the Calendar ends the tour when that happens.
 */
export function Tour({
  step,
  name,
  fresh,
  onStep,
  onEnd,
  onCustomize,
  onPlan,
  scrollBy,
}: {
  step: number | null;
  name: string;
  fresh: boolean;
  onStep: (step: number) => void;
  onEnd: () => void;
  onCustomize: () => void;
  onPlan: () => void;
  /** Scrolls the Calendar so a stop's thing comes into view. */
  scrollBy: (dy: number) => void;
}) {
  const t = useTheme();
  const { width: W, height: H } = useWindowDimensions();
  const root = useRef<HostInstance>(null);
  const [rect, setRect] = useState<SpotRect | null>(null);
  const stop = step != null && step >= 1 && step < TOUR_END ? TOUR_STOPS[step - 1] : null;

  // Find the stop's thing, scrolling it into the middle of the screen when it's out of sight, and read the stop out.
  useEffect(() => {
    setRect(null);
    if (!stop) return;
    let gone = false;
    const place = async () => {
      let r = await measureSpot(stop.target);
      const tab = ['chronicle', 'spellbook', 'progress', 'profile'].includes(stop.target);
      if (r && !tab && (r.y + r.height > H * 0.7 || r.y < H * 0.12)) {
        scrollBy(r.y + r.height / 2 - H * 0.4);
        await new Promise((ok) => setTimeout(ok, 350));
        r = await measureSpot(stop.target);
      }
      // The overlay's own place in the window, so the ring lines up whatever sits above it.
      const at = await new Promise<{ x: number; y: number }>((ok) => (root.current ? root.current.measureInWindow((x, y) => ok({ x, y })) : ok({ x: 0, y: 0 })));
      if (!gone) setRect(r ? { ...r, x: r.x - at.x, y: r.y - at.y } : null);
    };
    void place();
    AccessibilityInfo.announceForAccessibility(stopLabel(step!) + '. ' + stop.title + '. ' + stop.body);
    return () => {
      gone = true;
    };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Android's back leaves the tour.
  useEffect(() => {
    if (step == null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onEnd();
      return true;
    });
    return () => sub.remove();
  }, [step, onEnd]);

  if (step == null) return null;
  const go = (from: number, dir: 1 | -1) => onStep(tourStep(from, dir, hasSpot));

  // The welcome and the send-off: a card in the middle of the screen, over a scrim.
  const centred = (children: React.ReactNode) => (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onEnd}>
      <Pressable accessibilityLabel="Close" onPress={onEnd} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.colors.scrim }} />
      <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'center', padding: t.space[4] }}>
        <View accessibilityViewIsModal style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.xl, padding: t.space[5], boxShadow: t.elevation.raised }}>
          <View style={{ width: 72, height: 72, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.full, backgroundColor: t.colors.accentTint }}>
            <Text importantForAccessibility="no" style={{ color: t.colors.accent, fontSize: t.text['2xl'] }}>
              ✦
            </Text>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );

  if (step === 0) {
    const w = tourWelcome(name);
    const act = { customize: onCustomize, tour: () => go(0, 1), app: onEnd };
    return centred(
      <>
        <Micro style={{ color: t.colors.accentDeep, textAlign: 'center', marginTop: t.space[4] }}>{w.eyebrow}</Micro>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, textAlign: 'center', marginTop: t.space[2] }}>
          {w.title}
        </Text>
        <View style={{ gap: t.space[2], marginTop: t.space[4] }}>
          {w.choices.map((c) => (
            <ListRow key={c.key} title={c.title} meta={c.meta} onPress={act[c.key]} />
          ))}
        </View>
        <Body tone="muted" style={{ textAlign: 'center', marginTop: t.space[3] }}>
          {w.foot}
        </Body>
      </>,
    );
  }

  if (step >= TOUR_END) {
    const s = tourSendOff(fresh);
    return centred(
      <>
        <Micro style={{ color: t.colors.accentDeep, textAlign: 'center', marginTop: t.space[4] }}>{s.eyebrow}</Micro>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, textAlign: 'center', marginTop: t.space[2] }}>
          {s.title}
        </Text>
        <Body tone="muted" style={{ textAlign: 'center', marginTop: t.space[2] }}>
          {s.body}
        </Body>
        <View style={{ marginTop: t.space[5], gap: t.space[2] }}>
          {fresh ? (
            <>
              <Button size="lg" label="Plan your first workout" onPress={onPlan} />
              <Button variant="quiet" label="Done" onPress={onEnd} />
            </>
          ) : (
            <Button size="lg" label="Done" onPress={onEnd} />
          )}
        </View>
      </>,
    );
  }

  // A stop: the scrim around the thing (four pieces, so touches on the thing reach it), its ring, and the bubble.
  const pad = 6;
  const hole = rect ? { x: rect.x - pad, y: rect.y - pad, w: rect.width + pad * 2, h: rect.height + pad * 2 } : null;
  const below = rect ? rect.y + rect.height / 2 < H / 2 : true;
  const arrowX = rect ? Math.min(Math.max(rect.x + rect.width / 2 - t.space[4], 28), W - t.space[4] * 2 - 28) : 0;
  const scrim = { position: 'absolute' as const, backgroundColor: t.colors.scrim };
  return (
    <View ref={root} collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {hole ? (
        <>
          <View style={{ ...scrim, left: 0, right: 0, top: 0, height: Math.max(0, hole.y) }} />
          <View style={{ ...scrim, left: 0, right: 0, top: hole.y + hole.h, bottom: 0 }} />
          <View style={{ ...scrim, left: 0, width: Math.max(0, hole.x), top: hole.y, height: hole.h }} />
          <View style={{ ...scrim, left: hole.x + hole.w, right: 0, top: hole.y, height: hole.h }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: t.radius.lg, borderWidth: 3, borderColor: t.colors.accent }} />
        </>
      ) : (
        <View style={{ ...scrim, top: 0, left: 0, right: 0, bottom: 0 }} />
      )}
      {stop && rect ? (
        <View
          style={{
            position: 'absolute',
            left: t.space[4],
            right: t.space[4],
            top: below ? hole!.y + hole!.h + 14 : 0,
          }}
        >
          <Bubble
            below={below}
            arrowX={arrowX}
            holeTop={hole!.y}
            eyebrow={stop.eyebrow}
            title={stop.title}
            body={stop.body}
            step={step}
            onSkip={onEnd}
            onBack={step > 1 ? () => go(step, -1) : null}
            onNext={() => go(step, 1)}
          />
        </View>
      ) : null}
    </View>
  );
}

function Bubble({
  below,
  arrowX,
  holeTop,
  eyebrow,
  title,
  body,
  step,
  onSkip,
  onBack,
  onNext,
}: {
  below: boolean;
  arrowX: number;
  holeTop: number;
  eyebrow: string;
  title: string;
  body: string;
  step: number;
  onSkip: () => void;
  onBack: (() => void) | null;
  onNext: () => void;
}) {
  const t = useTheme();
  const [h, setH] = useState(0);
  // Above the thing, the bubble's bottom sits 14 px over the ring, once its height is known.
  const lift = below ? 0 : holeTop - 14 - h;
  return (
    <View
      accessibilityViewIsModal
      onLayout={(e) => setH(e.nativeEvent.layout.height)}
      style={{ position: below ? 'relative' : 'absolute', left: 0, right: 0, top: below ? 0 : lift, opacity: below || h ? 1 : 0 }}
    >
      <View
        importantForAccessibility="no"
        style={{ position: 'absolute', left: arrowX - 8, [below ? 'top' : 'bottom']: -8, width: 16, height: 16, backgroundColor: t.colors.surface, transform: [{ rotate: '45deg' }] }}
      />
      <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, padding: t.space[4], boxShadow: t.elevation.raised }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Micro style={{ color: t.colors.accentDeep }}>{eyebrow}</Micro>
          <View accessible accessibilityLabel={stopLabel(step)} style={{ flexDirection: 'row', gap: t.space[1] }}>
            {TOUR_STOPS.map((_, i) => (
              <View key={i} style={{ width: 10, height: 10, borderRadius: 2, transform: [{ rotate: '45deg' }], backgroundColor: i < step ? t.colors.accent : t.colors.outline }} />
            ))}
          </View>
        </View>
        <Subheading style={{ marginTop: t.space[2] }}>{title}</Subheading>
        <Body tone="slate" style={{ marginTop: t.space[1] }}>
          {body}
        </Body>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[4] }}>
          <View style={{ marginRight: 'auto' }}>
            <Button variant="quiet" size="sm" label="Skip tour" onPress={onSkip} />
          </View>
          {onBack ? <Button variant="quiet" size="sm" label="‹ Back" a11y="Back" onPress={onBack} /> : null}
          <Button size="sm" label={stopNext(step)} onPress={onNext} />
        </View>
      </View>
    </View>
  );
}
