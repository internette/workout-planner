import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../ui/theme";
import { Body, Micro, Subheading } from "../ui/Type";

// A clock running out, as the design system's Countdown draws it on the web: a ring with the time left inside ("0:50",
// "of 1:00"), and what it's for beside it. The accent for a timed set, periwinkle for a rest. Not read out each second.
// Its last three seconds pulse (not with reduced motion) and the time turns the deep accent.

const R = 84;
const C = 2 * Math.PI * R;

export function Countdown({
  pct,
  label,
  total,
  secLeft,
  tone,
  eyebrow,
  name,
  line,
}: {
  pct: number;
  label: string;
  total: string;
  secLeft: number;
  tone: "work" | "rest";
  eyebrow: string;
  name: string;
  line: string;
}) {
  const t = useTheme();
  const last = secLeft > 0 && secLeft <= 3;
  const beat = useRef(new Animated.Value(1)).current;
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => undefined);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setStill,
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!last || still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, {
          toValue: 1.05,
          duration: 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(beat, {
          toValue: 1,
          duration: 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      beat.setValue(1);
    };
  }, [last, still, beat]);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: t.space[4],
        marginTop: t.space[3],
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: 116, height: 116 }}
      >
        <Animated.View style={{ transform: [{ scale: beat }] }}>
          <Svg
            viewBox="0 0 196 196"
            width={116}
            height={116}
            style={{ transform: [{ rotate: "-90deg" }] }}
          >
            <Circle
              cx={98}
              cy={98}
              r={R}
              fill="none"
              stroke={t.colors.mist}
              strokeWidth={14}
            />
            <Circle
              cx={98}
              cy={98}
              r={R}
              fill="none"
              stroke={tone === "work" ? t.colors.accent : t.colors.periwinkle}
              strokeWidth={14}
              strokeLinecap="round"
              strokeDasharray={`${C}`}
              strokeDashoffset={C * (1 - Math.max(0, Math.min(100, pct)) / 100)}
            />
          </Svg>
        </Animated.View>
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: last ? t.colors.accentDeep : t.colors.ink,
              fontSize: t.text["3xl"],
              fontWeight: t.weight.bold,
              fontVariant: ["tabular-nums"],
              lineHeight: t.lineHeight(t.text["3xl"], "tight"),
            }}
          >
            {label}
          </Text>
          <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>
            of {total}
          </Text>
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Micro>{eyebrow}</Micro>
        <Subheading style={{ marginTop: t.space[1] }}>{name}</Subheading>
        {line ? (
          <Body tone="muted" style={{ marginTop: t.space[1] }}>
            {line}
          </Body>
        ) : null}
      </View>
    </View>
  );
}

/** The dots for an exercise's sets: filled for each one done. */
export function Pips({ pips }: { pips: boolean[] }) {
  const t = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: "row", gap: t.space[1] }}
    >
      {pips.map((on, i) => (
        <View
          key={i}
          style={{
            width: 8,
            height: 8,
            borderRadius: t.radius.full,
            backgroundColor: on ? t.colors.accent : "transparent",
            borderWidth: 1.5,
            borderColor: on ? t.colors.accent : t.colors.outline,
          }}
        />
      ))}
    </View>
  );
}
