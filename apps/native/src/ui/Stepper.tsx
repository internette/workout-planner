import { Pressable, Text, TextInput, View } from 'react-native';
import { useTheme } from './theme';
import { Body } from './Type';

// A number with − and + and a box to type in, as the web's Stepper draws it: a row with its label at the left
// ("Weight"), the − button, the box with its unit, and the + button. 48px targets.
export function StepperRow({
  label,
  unit,
  value,
  onChange,
  onLess,
  onMore,
  lessAria,
  moreAria,
  decimal,
}: {
  label: string;
  unit?: string;
  value: string;
  onChange: (text: string) => void;
  onLess: () => void;
  onMore: () => void;
  lessAria: string;
  moreAria: string;
  decimal?: boolean;
}) {
  const t = useTheme();
  const btn = (text: string, aria: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={aria}
      onPress={onPress}
      style={({ pressed }) => ({ width: 48, height: 48, borderRadius: t.radius.md, borderWidth: 1.5, borderColor: t.colors.accent, backgroundColor: pressed ? t.colors.mist : t.colors.surface, alignItems: 'center', justifyContent: 'center' })}
    >
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{text}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56, borderBottomWidth: 1, borderBottomColor: t.colors.line, paddingVertical: t.space[1] }}>
      <Body tone="slate" style={{ flex: 1 }}>{label}</Body>
      {btn('−', lessAria, onLess)}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1], minWidth: 88, minHeight: 48, borderWidth: 1, borderColor: t.colors.outline, borderRadius: t.radius.md, paddingHorizontal: t.space[3] }}>
        <TextInput
          accessibilityLabel={label + (unit === 'lb' ? ' in pounds' : unit === 'sec' ? ' in seconds' : '')}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
          value={value}
          onChangeText={onChange}
          style={{ flex: 1, color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold, textAlign: 'right', fontVariant: ['tabular-nums'], padding: 0 }}
        />
        {unit ? <Body tone="muted">{unit}</Body> : null}
      </View>
      {btn('+', moreAria, onMore)}
    </View>
  );
}
