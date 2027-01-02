import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Text, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';
import { nativeTheme } from '@moonshot/design-system/native';
import { Button } from './Button';
import { useTheme } from './theme';

/**
 * The transformation for a big moment, such as reaching a new rank, as the design system's Celebration: night falls,
 * sparkles spiral in, the gem forms in the rank's color, a flash, then the eyebrow, the title, the line under it and
 * Continue. Night is the same deep ink in light and dark. With reduced motion it shows the finished card.
 */
export function Celebration({ open, eyebrow, title, detail, gem, onClose, actionLabel = 'Continue' }: { open: boolean; eyebrow: string; title: string; detail: string; gem: string; onClose: () => void; actionLabel?: string }) {
  return (
    <Modal visible={open} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      {open ? <Stage eyebrow={eyebrow} title={title} detail={detail} gem={gem} onClose={onClose} actionLabel={actionLabel} /> : null}
    </Modal>
  );
}

const SPARKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
const TWINKLES = [
  { x: -110, y: -70, size: 14 },
  { x: 92, y: -40, size: 11 },
  { x: -86, y: 38, size: 10 },
  { x: 70, y: 60, size: 13 },
];

/** A four-pointed sparkle. */
function Sparkle({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={color} />
    </Svg>
  );
}

function Stage({ eyebrow, title, detail, gem, onClose, actionLabel }: { eyebrow: string; title: string; detail: string; gem: string; onClose: () => void; actionLabel: string }) {
  const t = useTheme();
  // Night and its words stay the same deep ink and white in light and dark, as on the web.
  const fixed = nativeTheme('light').colors;
  const [still, setStill] = useState<boolean | null>(null);
  const night = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const gemIn = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const words = useRef(new Animated.Value(0)).current;
  const twinkle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => setStill(false));
  }, []);
  useEffect(() => {
    if (still == null) return;
    AccessibilityInfo.announceForAccessibility(eyebrow + '. ' + title + '. ' + detail);
    if (still) {
      [night, gemIn, words].forEach((v) => v.setValue(1));
      return;
    }
    const at = (ms: number, v: Animated.Value, to: number, duration: number, easing = Easing.out(Easing.quad)) =>
      Animated.sequence([Animated.delay(ms), Animated.timing(v, { toValue: to, duration, easing, useNativeDriver: true })]);
    const run = Animated.parallel([
      at(0, night, 1, 450),
      at(100, spin, 1, 1250, Easing.bezier(0.6, 0, 0.35, 1)),
      at(1150, gemIn, 1, 750, Easing.bezier(0.2, 1.4, 0.4, 1)),
      Animated.sequence([Animated.delay(1550), Animated.timing(flash, { toValue: 1, duration: 180, useNativeDriver: true }), Animated.timing(flash, { toValue: 0, duration: 370, useNativeDriver: true })]),
      at(1800, words, 1, 700),
    ]);
    run.start();
    const loop = Animated.loop(Animated.sequence([Animated.timing(twinkle, { toValue: 1, duration: 1100, useNativeDriver: true }), Animated.timing(twinkle, { toValue: 0, duration: 1100, useNativeDriver: true })]));
    const later = setTimeout(() => loop.start(), 1900);
    return () => {
      run.stop();
      loop.stop();
      clearTimeout(later);
    };
  }, [still]); // eslint-disable-line react-hooks/exhaustive-deps

  const sparkColors = [t.colors.accent, fixed.periwinkle, fixed.teal, fixed.surface];
  const rise = (from: number) => ({ opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });
  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: fixed.ink, opacity: night }} />
      {/* The sparkles, the gem and the flash, centred a little above the middle. */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ position: 'absolute', left: 0, right: 0, top: '42%', alignItems: 'center' }}>
        {still
          ? null
          : SPARKS.map((a, i) => {
              const rad = (a * Math.PI) / 180;
              const far = 260;
              return (
                <Animated.View
                  key={a}
                  style={{
                    position: 'absolute',
                    opacity: spin.interpolate({ inputRange: [0, 0.15, 0.85, 1], outputRange: [0, 1, 1, 0] }),
                    transform: [
                      { translateX: spin.interpolate({ inputRange: [0, 1], outputRange: [Math.cos(rad) * far - 9, -9] }) },
                      { translateY: spin.interpolate({ inputRange: [0, 1], outputRange: [Math.sin(rad) * far - 9, -9] }) },
                      { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', 180 + i * 20 + 'deg'] }) },
                    ],
                  }}
                >
                  <Sparkle size={18} color={sparkColors[i % sparkColors.length]} />
                </Animated.View>
              );
            })}
        <Animated.View style={{ position: 'absolute', width: 96, height: 96, marginTop: -48, opacity: gemIn, transform: [{ scale: gemIn.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }}>
          <Svg width={96} height={96} viewBox="0 0 100 100">
            <Polygon points="50,0 100,35 50,100 0,35" fill={gem} />
            {/* Facets: a light top face and a darker lower right face over the rank's own color. */}
            <Polygon points="50,0 100,35 0,35" fill={fixed.surface} fillOpacity={0.35} />
            <Polygon points="100,35 50,100 62,35" fill={fixed.ink} fillOpacity={0.2} />
          </Svg>
        </Animated.View>
        {TWINKLES.map((s, i) => (
          <Animated.View key={i} style={{ position: 'absolute', opacity: still ? 0.8 : twinkle, transform: [{ translateX: s.x }, { translateY: s.y }] }}>
            <Sparkle size={s.size} color={fixed.surface} />
          </Animated.View>
        ))}
      </View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: fixed.surface, opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.7] }) }} />
      <View style={{ position: 'absolute', left: t.space[4], right: t.space[4], top: '42%', marginTop: 96, alignItems: 'center', gap: t.space[3] }}>
        <Animated.Text style={[{ color: fixed.surface, opacity: 0.85, fontSize: t.text.sm, fontWeight: t.weight.bold, letterSpacing: 1.5, textTransform: 'uppercase' }, rise(12)]}>{eyebrow}</Animated.Text>
        <Animated.Text accessibilityRole="header" style={[{ color: fixed.surface, fontSize: t.text['3xl'], fontWeight: t.weight.bold, textAlign: 'center' }, rise(16)]}>
          {title}
        </Animated.Text>
        <Animated.View style={rise(16)}>
          <Text style={{ color: fixed.surface, opacity: 0.85, fontSize: t.text.base, textAlign: 'center' }}>{detail}</Text>
        </Animated.View>
        <Animated.View style={[{ marginTop: t.space[4], alignSelf: 'stretch', maxWidth: 320, width: '100%' }, rise(12)]}>
          <Button size="lg" label={actionLabel} onPress={onClose} />
        </Animated.View>
      </View>
    </View>
  );
}
