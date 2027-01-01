import { useColorScheme } from 'react-native';
import { nativeTheme } from '@moonshot/design-system/native';

/** The design system's tokens for the phone's light or dark setting. Pink until the color picked in Settings reaches the phone. */
export function useTheme() {
  return nativeTheme(useColorScheme() === 'dark' ? 'dark' : 'light', 'pink');
}
