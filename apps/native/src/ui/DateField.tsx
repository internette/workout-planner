import { Pressable, Text } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { MON3 } from '@moonshot/core/constants';
import { useTheme } from './theme';

// A date box, as the web's date field: the date as words ("Jan 6, 2027"), and tapping it opens the phone's own date
// picker. `value` and what `onChange` gets are ISO dates (2027-01-06); `min` keeps earlier dates out.

const isoOf = (x: Date) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const dateWords = (iso: string) => {
  const d = fromIso(iso);
  return MON3[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
};

export function DateField({ label, value, onChange, min }: { label: string; value: string; onChange: (iso: string) => void; min?: string }) {
  const t = useTheme();
  const open = () =>
    DateTimePickerAndroid.open({
      value: value ? fromIso(value) : new Date(),
      mode: 'date',
      minimumDate: min ? fromIso(min) : undefined,
      onChange: (e, d) => {
        if (e.type === 'set' && d) onChange(isoOf(d));
      },
    });
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label + ', ' + (value ? dateWords(value) : 'not picked')} onPress={open} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: value ? t.colors.ink : t.colors.muted, fontSize: t.text.base }}>{value ? dateWords(value) : 'Pick a date'}</Text>
    </Pressable>
  );
}
