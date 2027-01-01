import { Pressable, Text, View } from 'react-native';
import { useTheme } from './theme';

/** A row of options in one tray, as the design system's SegmentedControl draws it (brand tone, equal widths): a white
 * tray, the selected option in the accent. `tabs`: the options switch a view, so each is a tab. */
export function SegmentedControl<T extends string>({ label, options, value, onChange, tabs }: { label: string; options: T[]; value: T; onChange: (v: T) => void; tabs?: boolean }) {
  const t = useTheme();
  return (
    <View
      accessibilityRole={tabs ? 'tablist' : 'radiogroup'}
      accessibilityLabel={label}
      style={{ flexDirection: 'row', gap: t.space[1], padding: t.space[1], borderRadius: t.radius.md, backgroundColor: t.colors.surface, boxShadow: t.elevation.raised }}
    >
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole={tabs ? 'tab' : 'radio'}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o)}
            style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.sm, backgroundColor: on ? t.colors.accent : 'transparent' }}
          >
            <Text style={{ color: on ? t.colors.surface : t.colors.muted, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
