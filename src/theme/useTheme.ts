import { useColorScheme } from 'react-native';

import { useHydrated } from '../lib/useHydrated';
import { darkPalette, lightPalette, type Palette } from './theme';

/** Dark mode follows the phone's setting. (Pre-rendered web pages start light; see useHydrated.) */
export function useIsDark(): boolean {
  const scheme = useColorScheme();
  const hydrated = useHydrated();
  return hydrated && scheme === 'dark';
}

export function useTheme(): Palette {
  return useIsDark() ? darkPalette : lightPalette;
}
