import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { nativeTheme } from '@moonshot/design-system/native';
import { useSettings } from '../data/settings';

/** The design system's tokens for the color and light or dark picked in Settings (the phone's own light or dark until
 * one is picked). */
export function useTheme() {
  const phone = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { theme, accent } = useSettings();
  const mode = theme ?? phone;
  return useMemo(() => nativeTheme(mode, accent), [mode, accent]);
}
