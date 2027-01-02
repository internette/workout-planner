import { useRouter } from 'expo-router';
import { Linking, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { WEB_URL } from '../api';
import { useTheme } from './theme';
import { spotRef } from '../tour/spots';

// The navigation along the bottom, as the web's tab bar on a phone: the five places, each its icon over its name, lit
// in the accent tint where you are. A tab the phone doesn't have yet opens the web app there.

export type Tab = 'calendar' | 'chronicle' | 'spellbook' | 'progress' | 'profile';

const TABS: { id: Tab; label: string; route: '/home' | '/chronicle' | '/spellbook' | '/progress' | '/profile' | null; web: string }[] = [
  { id: 'calendar', label: 'Calendar', route: '/home', web: '/calendar' },
  { id: 'chronicle', label: 'Chronicle', route: '/chronicle', web: '/chronicle' },
  { id: 'spellbook', label: 'Spellbook', route: '/spellbook', web: '/spellbook' },
  { id: 'progress', label: 'Progress', route: '/progress', web: '/progress' },
  { id: 'profile', label: 'Profile', route: '/profile', web: '/profile' },
];

function Icon({ id, color }: { id: Tab; color: string }) {
  const common = { fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      {id === 'calendar' ? (
        <G {...common}>
          <Rect x="3" y="5" width="18" height="16" rx="3" />
          <Line x1="3" y1="10" x2="21" y2="10" />
          <Line x1="8" y1="3" x2="8" y2="6" />
          <Line x1="16" y1="3" x2="16" y2="6" />
        </G>
      ) : id === 'chronicle' ? (
        <G {...common}>
          <Path d="M18.5 4.5c-6 1-9.6 5.2-10.8 11.3 5.9-1.1 10-4.9 10.8-11.3z" />
          <Path d="M7.7 15.8 14 9.5" />
          <Path d="M7.7 15.8 5 19.5" />
          <Path d="M6.8 4.2c.31 1.61.99 2.29 2.6 2.6-1.61.31-2.29.99-2.6 2.6-.31-1.61-.99-2.29-2.6-2.6 1.61-.31 2.29-.99 2.6-2.6z" />
          <Path d="M11 20h8" />
        </G>
      ) : id === 'spellbook' ? (
        <G {...common}>
          <Path d="M9.79 5.59A2 2 0 0 1 10.93 4.81L17.24 3.24A2 2 0 0 1 19.66 4.69L22.32 15.37A2 2 0 0 1 20.87 17.79L14.56 19.36A2 2 0 0 1 13.91 19.41" strokeWidth={1.25} />
          <Path d="M13.9 11.24C14.8 10.43 15.11 9.4 15.03 7.81C15.99 9.87 17.12 10.55 19.39 10.43C17.33 11.39 16.65 12.52 16.77 14.79C16.05 13.24 15.23 12.47 13.9 12.24Z" fill={color} stroke="none" />
          <Rect x="2.5" y="6.5" width="10.5" height="15" rx="2" strokeWidth={1.75} />
          <G transform="translate(7.75 14) rotate(-40)">
            <Path d="M-1.79 0h3.58" strokeWidth={2.13} />
            <G fill={color} stroke="none">
              <Rect x="1.68" y="-2.74" width="1.68" height="5.49" rx=".62" />
              <Rect x="3.08" y="-1.74" width="1.4" height="3.47" rx=".5" />
              <Rect x="-3.36" y="-2.74" width="1.68" height="5.49" rx=".62" />
              <Rect x="-4.48" y="-1.74" width="1.4" height="3.47" rx=".5" />
            </G>
          </G>
        </G>
      ) : id === 'progress' ? (
        <G {...common}>
          <Line x1="5" y1="20" x2="5" y2="13" />
          <Line x1="12" y1="20" x2="12" y2="8" />
          <Line x1="19" y1="20" x2="19" y2="4" />
        </G>
      ) : (
        <G {...common}>
          <Circle cx="12" cy="8.5" r="3.6" />
          <Path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" />
        </G>
      )}
    </Svg>
  );
}

export function TabBar({ current }: { current: Tab }) {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Main"
      style={{ flexDirection: 'row', gap: t.space[1], paddingHorizontal: t.space[1], paddingTop: t.space[2], paddingBottom: t.space[2] + insets.bottom, backgroundColor: t.colors.surface, borderTopWidth: 1, borderTopColor: t.colors.line, boxShadow: t.elevation.hairline }}
    >
      {TABS.map((tab) => {
        const on = tab.id === current;
        return (
          <Pressable
            key={tab.id}
            // On the Calendar, the tour lights up four of the tabs (phone-app spec, rule 56).
            ref={current === 'calendar' && tab.id !== 'calendar' ? spotRef(tab.id) : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tab.label}
            onPress={() => (on ? null : tab.route ? router.replace(tab.route) : Linking.openURL(WEB_URL + tab.web))}
            style={{ flex: 1, minWidth: 0, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: t.space[1], borderRadius: t.radius.md, backgroundColor: on ? t.colors.accentTint : 'transparent' }}
          >
            <Icon id={tab.id} color={on ? t.colors.accentDeep : t.colors.muted} />
            <Text numberOfLines={1} style={{ fontSize: t.text.sm, fontWeight: on ? t.weight.bold : t.weight.medium, color: on ? t.colors.accentDeep : t.colors.muted }}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
