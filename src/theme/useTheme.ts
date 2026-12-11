import { useColorScheme } from 'react-native';

import { darkPalette, lightPalette, type Palette } from './theme';

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? darkPalette : lightPalette;
}

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}
