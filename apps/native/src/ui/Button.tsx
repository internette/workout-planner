import { ActivityIndicator, Pressable, Text } from 'react-native';
import { useTheme } from './theme';

// The button levels, drawn as the web's Button draws them: solid (the one main action), outlined (every other action)
// and quiet (a grey link, such as Start over under the main button). The design system's phone components come
// later; this stays until they do.
export function Button({
  label,
  onPress,
  variant = 'solid',
  size = 'lg',
  busy,
  disabled,
  a11y,
}: {
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'outline' | 'quiet';
  size?: 'sm' | 'lg';
  busy?: boolean;
  disabled?: boolean;
  /** What a screen reader says, when it's more than the label ("Done: Squat, set 2 of 3"). */
  a11y?: string;
}) {
  const t = useTheme();
  const solid = variant === 'solid';
  const quiet = variant === 'quiet';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y || label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: quiet ? t.space[2] : t.space[5],
        borderRadius: t.radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: t.space[2],
        alignSelf: quiet ? 'center' : 'stretch',
        backgroundColor: solid ? (pressed ? t.colors.accentHover : t.colors.accent) : quiet ? 'transparent' : pressed ? t.colors.mist : t.colors.surface,
        borderWidth: solid || quiet ? 0 : 1.5,
        borderColor: t.colors.accent,
        opacity: disabled && !busy ? t.alpha[5] : 1,
      })}
    >
      {busy ? <ActivityIndicator color={solid ? t.colors.surface : t.colors.accent} /> : null}
      <Text
        style={{
          color: solid ? t.colors.surface : quiet ? t.colors.slate : t.colors.accentDeep,
          fontSize: size === 'sm' || quiet ? t.text.base : t.text.lg,
          fontWeight: t.weight.semibold,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
