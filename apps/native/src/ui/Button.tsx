import { ActivityIndicator, Pressable, Text } from 'react-native';
import { useTheme } from './theme';

// The two button levels the first screens need, drawn as the web's Button draws them: solid (the one main action) and
// outlined (every other action). The design system's phone components come later; this stays until they do.
export function Button({
  label,
  onPress,
  variant = 'solid',
  busy,
  disabled,
}: {
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'outline';
  busy?: boolean;
  disabled?: boolean;
}) {
  const t = useTheme();
  const solid = variant === 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: t.space[5],
        borderRadius: t.radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: t.space[2],
        backgroundColor: solid ? (pressed ? t.colors.accentHover : t.colors.accent) : t.colors.surface,
        borderWidth: solid ? 0 : 1.5,
        borderColor: t.colors.accent,
        opacity: disabled && !busy ? t.alpha[5] : 1,
      })}
    >
      {busy ? <ActivityIndicator color={solid ? t.colors.surface : t.colors.accent} /> : null}
      <Text style={{ color: solid ? t.colors.surface : t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{label}</Text>
    </Pressable>
  );
}
