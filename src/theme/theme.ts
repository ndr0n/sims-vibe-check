import { Platform } from 'react-native';

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  onPrimary: string;
  danger: string;
  dangerSoft: string;
  success: string;
  warning: string;
  track: string;
  knob: string;
  overlay: string;
}

export const lightPalette: Palette = {
  background: '#F5F4FB',
  surface: '#FFFFFF',
  surfaceAlt: '#EEECF8',
  border: '#E2DFF0',
  text: '#1B1A2B',
  textMuted: '#6B6980',
  primary: '#6C5CE7',
  primarySoft: '#ECE9FD',
  onPrimary: '#FFFFFF',
  danger: '#D63031',
  dangerSoft: '#FDECEC',
  success: '#1F9D63',
  warning: '#C77700',
  track: '#E6E3F2',
  knob: '#FFFFFF',
  overlay: 'rgba(20, 18, 40, 0.45)',
};

export const darkPalette: Palette = {
  background: '#100F17',
  surface: '#1B1A26',
  surfaceAlt: '#252334',
  border: '#302E42',
  text: '#F3F2FA',
  textMuted: '#A19FB5',
  primary: '#8F82F5',
  primarySoft: '#2A2648',
  onPrimary: '#FFFFFF',
  danger: '#FF6B6B',
  dangerSoft: '#3A1F24',
  success: '#3DD68C',
  warning: '#F5A623',
  track: '#2C2A3D',
  knob: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

/** Rounded system font for headings where the platform has one. */
export const headingFont: string | undefined = Platform.select({
  ios: 'ui-rounded',
  default: undefined,
});

/** Content never grows wider than this (tablets, web). */
export const MAX_CONTENT_WIDTH = 560;
