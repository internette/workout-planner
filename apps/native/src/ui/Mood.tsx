import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { MOODS, RPE_WORDS, type MoodName } from '@moonshot/core/chronicle/afterFinish';
import { useTheme } from './theme';

// The design system's MoodRating and StarRating, drawn for the phone as the web draws them: four faces, Happy to Mad,
// each on its color with its name beneath (the others step back once one is picked), and five soft stars filled with
// the gem gradient.

export function Face({ mood, size, color }: { mood: MoodName; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      {mood === 'Mad' ? (
        <>
          <Line x1="7.4" y1="8.4" x2="10.6" y2="10.2" />
          <Line x1="16.6" y1="8.4" x2="13.4" y2="10.2" />
        </>
      ) : (
        <>
          <Circle cx="9" cy="10" r="1.1" fill={color} stroke="none" />
          <Circle cx="15" cy="10" r="1.1" fill={color} stroke="none" />
        </>
      )}
      {mood === 'Happy' ? <Path d="M8.5 14.5c1.1 1.7 5.9 1.7 7 0" /> : mood === 'Neutral' ? <Line x1="8.5" y1="15" x2="15.5" y2="15" /> : <Path d="M8.5 16c1.1-1.7 5.9-1.7 7 0" />}
    </Svg>
  );
}

export function MoodRating({ value, onChange }: { value: MoodName | null; onChange: (m: MoodName) => void }) {
  const t = useTheme();
  const colors: Record<MoodName, string> = { Happy: t.colors.accent, Neutral: t.colors.slate, Sad: t.colors.periwinkle, Mad: t.colors.danger };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="How did it feel?" style={{ flexDirection: 'row', justifyContent: 'center', gap: t.space[3] }}>
      {MOODS.map((m) => {
        const on = value === m;
        return (
          <Pressable key={m} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={m} onPress={() => onChange(m)} style={{ alignItems: 'center', gap: t.space[1], padding: t.space[1] }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: t.radius.full,
                backgroundColor: colors[m],
                alignItems: 'center',
                justifyContent: 'center',
                opacity: value && !on ? t.alpha[4] : 1,
                boxShadow: on ? `0 0 0 2px ${t.colors.canvas}, 0 0 0 4px ${colors[m]}` : undefined,
              }}
            >
              <Face mood={m} size={34} color={t.colors.canvas} />
            </View>
            <Text style={{ fontSize: t.text.base, fontWeight: on ? t.weight.bold : t.weight.medium, color: on ? t.colors.ink : t.colors.muted }}>{m}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Star({ on, size }: { on: boolean; size: number }) {
  const t = useTheme();
  const paint = on ? 'url(#gem)' : t.colors.accentFaint;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {on ? (
        <Defs>
          <LinearGradient id="gem" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={t.colors.accent} />
            <Stop offset="55%" stopColor={t.colors.periwinkle} />
            <Stop offset="100%" stopColor={t.colors.teal} />
          </LinearGradient>
        </Defs>
      ) : null}
      <Polygon points="12,3.2 14.6,8.9 20.8,9.6 16.2,13.8 17.5,19.9 12,16.8 6.5,19.9 7.8,13.8 3.2,9.6 9.4,8.9" fill={paint} stroke={paint} strokeWidth={2.6} strokeLinejoin="round" />
    </Svg>
  );
}

export function StarRating({ value, onChange, readOnly }: { value: number; onChange?: (n: number) => void; readOnly?: boolean }) {
  const t = useTheme();
  // Read back on a saved entry: small stars with the effort named beside them, nothing to tap.
  if (readOnly)
    return (
      <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: 2 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} on={n <= value} size={18} />
        ))}
      </View>
    );
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="How hard did it feel?" style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -t.space[1] }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} accessibilityRole="radio" accessibilityState={{ checked: n === value }} accessibilityLabel={n + ' of 5, ' + RPE_WORDS[n - 1]} onPress={() => onChange && onChange(n)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Star on={n <= value} size={36} />
        </Pressable>
      ))}
      {value ? <Text style={{ marginLeft: t.space[2], fontSize: t.text.lg, fontWeight: t.weight.semibold, color: t.colors.accentDeep }}>{RPE_WORDS[value - 1]}</Text> : null}
    </View>
  );
}
