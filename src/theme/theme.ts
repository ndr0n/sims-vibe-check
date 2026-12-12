/**
 * The look of the app in one place: colours for day and night, lettering,
 * shapes, shadows and gloss.
 *
 * The style is a life-simulation game's control panel, drawn for this app: a
 * soft sky behind chunky white panels that sit on a darker lower edge, deep
 * blue title plates and a matching bar of tabs, fresh green meters that slide
 * to yellow and red, round icon badges and friendly rounded lettering.
 *
 * It is this app's own design. It borrows only what many games of the kind
 * share (meters, status notes, thought bubbles, portraits) and does not reuse
 * any product's artwork, icons, typeface, wording or mood marker.
 */

export interface Palette {
  /** Solid colour behind everything (also the fallback where gradients are not drawn). */
  background: string;
  /** The page background runs from this at the top… */
  backgroundTop: string;
  /** …to this at the bottom. */
  backgroundBottom: string;
  /** Panels and cards. */
  surface: string;
  /** The thin outline of a panel (invisible by day, where the shadow is enough). */
  panelBorder: string;
  /** The darker lower edge a panel sits on, which makes it a chunky tile. */
  panelEdge: string;
  /** Title plates and the bar of tabs run from this deeper blue… */
  chromeTop: string;
  /** …to this. */
  chromeBottom: string;
  /** The darker edge under them. */
  chromeEdge: string;
  /** Lettering and icons on them. */
  onChrome: string;
  /** The raised button of the tab you are on… */
  chromeActive: string;
  /** …and its icon and label. */
  onChromeActive: string;
  /** The coloured panel at the top of the main screen runs from this… */
  heroTop: string;
  /** …to this. */
  heroBottom: string;
  onHero: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  /** Top of a primary button's gradient. */
  primaryLight: string;
  /** The darker lower edge of a primary button, and pressed states. */
  primaryDark: string;
  primarySoft: string;
  onPrimary: string;
  danger: string;
  dangerSoft: string;
  success: string;
  warning: string;
  /** The empty part of a meter. */
  track: string;
  knob: string;
  overlay: string;
  /** Colour of soft drop shadows under panels and buttons. */
  shadow: string;
}

export const lightPalette: Palette = {
  background: '#E2F2FC',
  backgroundTop: '#C3E5FF',
  backgroundBottom: '#EAF8EE',
  surface: '#FFFFFF',
  panelBorder: '#FFFFFF',
  panelEdge: '#B3D4EC',
  chromeTop: '#2493EC',
  chromeBottom: '#1273CC',
  chromeEdge: '#0C5AA6',
  onChrome: '#FFFFFF',
  chromeActive: '#FFFFFF',
  onChromeActive: '#0B6DBB',
  heroTop: '#45B4FF',
  heroBottom: '#1583DC',
  onHero: '#FFFFFF',
  surfaceAlt: '#EAF5FD',
  border: '#CFE5F5',
  text: '#12344D',
  textMuted: '#5B7A90',
  primary: '#1492E6',
  primaryLight: '#4DB8FF',
  primaryDark: '#0B6DBB',
  primarySoft: '#DDF0FF',
  onPrimary: '#FFFFFF',
  danger: '#DE4437',
  dangerSoft: '#FFE8E4',
  success: '#17A257',
  warning: '#C27500',
  track: '#DCEAF4',
  knob: '#FFFFFF',
  overlay: 'rgba(10, 40, 70, 0.45)',
  shadow: 'rgba(20, 90, 150, 0.16)',
};

export const darkPalette: Palette = {
  background: '#0C2437',
  backgroundTop: '#0A2038',
  backgroundBottom: '#0E2C36',
  surface: '#15324C',
  panelBorder: '#24486A',
  panelEdge: '#071827',
  chromeTop: '#1D5A93',
  chromeBottom: '#144372',
  chromeEdge: '#0B2C4E',
  onChrome: '#FFFFFF',
  chromeActive: '#4DB5FB',
  onChromeActive: '#04213A',
  heroTop: '#1F76BC',
  heroBottom: '#16528C',
  onHero: '#FFFFFF',
  surfaceAlt: '#1C3D5A',
  border: '#27496A',
  text: '#EAF6FF',
  textMuted: '#9FBBD0',
  primary: '#3FAEFA',
  primaryLight: '#6EC6FF',
  primaryDark: '#1A7CC6',
  primarySoft: '#17405F',
  onPrimary: '#04213A',
  danger: '#FF7B6E',
  dangerSoft: '#46252B',
  success: '#4BDD8A',
  warning: '#F7B23B',
  track: '#0D2539',
  knob: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.6)',
  shadow: 'rgba(0, 0, 0, 0.35)',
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
  sm: 10,
  md: 16,
  lg: 24,
  pill: 999,
} as const;

/**
 * Lettering: Nunito, a rounded open-source typeface, loaded in src/app/_layout.tsx.
 * Each weight is its own family name, which is the one way that works the same
 * on iPhone, Android and the web. Use these instead of `fontWeight`.
 */
export const fonts = {
  body: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

/** For navigation bar titles. */
export const headingFont: string = fonts.heavy;

/** How strong the glossy highlight on meters and buttons is (0 switches it off). */
export const GLOSS = 0.32;

/** A top-to-bottom gradient, with the same meaning on phones and the web. */
export function verticalGradient(top: string, bottom: string): string {
  return `linear-gradient(180deg, ${top} 0%, ${bottom} 100%)`;
}

/** How far a panel stands above its lower edge. */
export const PANEL_DEPTH = 4;

/**
 * What sits under a panel: a solid lower edge, then a soft shadow. Pass
 * `edge` for panels that are not white (the blue portrait panel).
 */
export function panelShadow(palette: Palette, edge: string = palette.panelEdge): string {
  return `0px ${PANEL_DEPTH}px 0px ${edge}, 0px ${PANEL_DEPTH + 6}px 20px ${palette.shadow}`;
}

/** A smaller shadow for buttons, badges and other raised pieces. */
export function raisedShadow(palette: Palette): string {
  return `0px 3px 8px ${palette.shadow}`;
}

/** Content never grows wider than this (tablets, web). */
export const MAX_CONTENT_WIDTH = 560;
