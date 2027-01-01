import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { DayStatus } from '@moonshot/core/calendar/header';
import { useTheme } from './theme';

/** Where a day or a session stands, as the web's StatusDot draws it: done a filled dot, planned a ring, missed a hollow
 * diamond, shielded a small shield, partly done a half-filled dot, a rest day a short dash. Hidden from screen readers: the words say it. */
export function StatusDot({ status, selected = false }: { status: DayStatus; selected?: boolean }) {
  const t = useTheme();
  const ink = selected ? t.colors.surface : t.colors.slate;
  const common = { importantForAccessibility: 'no-hide-descendants' as const, accessibilityElementsHidden: true };
  if (status === 'done') return <View {...common} style={{ width: 6, height: 6, borderRadius: t.radius.full, backgroundColor: ink }} />;
  if (status === 'partly')
    return (
      <View {...common} style={{ width: 8, height: 8, borderRadius: t.radius.full, borderWidth: 1.5, borderColor: ink, overflow: 'hidden', flexDirection: 'row' }}>
        <View style={{ flex: 1, backgroundColor: ink }} />
        <View style={{ flex: 1 }} />
      </View>
    );
  // A missed day a streak shield covered: a small solid shield, in the shield's periwinkle.
  if (status === 'shielded')
    return (
      <View {...common}>
        <Svg width={9} height={10} viewBox="0 0 16 18">
          <Path d="M8 1 14.5 3.6v5c0 4.1-2.8 7.1-6.5 8.4C4.3 15.7 1.5 12.7 1.5 8.6v-5Z" fill={selected ? ink : t.colors.periwinkleDeep} />
        </Svg>
      </View>
    );
  if (status === 'missed')
    return <View {...common} style={{ width: 7, height: 7, borderWidth: 1.5, borderColor: selected ? ink : t.colors.muted, transform: [{ rotate: '45deg' }, { scale: 0.86 }] }} />;
  if (status === 'planned')
    return <View {...common} style={{ width: 6, height: 6, borderRadius: t.radius.full, borderWidth: 1.5, borderColor: selected ? ink : t.colors.tealDeep }} />;
  return <View {...common} style={{ width: 8, height: 2, borderRadius: t.radius.full, backgroundColor: selected ? ink : t.colors.outline }} />;
}
