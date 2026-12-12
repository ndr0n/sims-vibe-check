/**
 * Small shared building blocks: text, buttons, panels, fields, page layout.
 *
 * The look (colours, lettering, shadows) comes from src/theme/theme.ts.
 */

import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { alpha, tint } from '../theme/color';
import { MAX_CONTENT_WIDTH, fonts, panelShadow, radius, raisedShadow, spacing, verticalGradient } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { Icon, type IconName } from './Icon';

// --- Text ------------------------------------------------------------------

type TextVariant = 'title' | 'heading' | 'body' | 'label' | 'caption';

const textStyles: Record<TextVariant, TextStyle> = {
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.black },
  heading: { fontSize: 20, lineHeight: 26, fontFamily: fonts.heavy },
  body: { fontSize: 16, lineHeight: 23, fontFamily: fonts.body },
  label: { fontSize: 15, lineHeight: 20, fontFamily: fonts.heavy },
  caption: { fontSize: 13, lineHeight: 18, fontFamily: fonts.body },
};

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  muted?: boolean;
  color?: string;
  center?: boolean;
}

export function AppText({ variant = 'body', muted = false, color, center = false, style, ...rest }: AppTextProps) {
  const theme = useTheme();
  return (
    <Text
      {...rest}
      style={[
        textStyles[variant],
        { color: color ?? (muted || variant === 'caption' ? theme.textMuted : theme.text) },
        center && styles.center,
        style,
      ]}
    />
  );
}

// --- Buttons ---------------------------------------------------------------

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  small = false,
  style,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const inactive = disabled || loading;
  // Buttons are pills that sit on a darker lower edge and sink onto it when pressed.
  const colors: Record<ButtonVariant, { top: string; bottom: string; text: string; border: string; edge: string | null }> = {
    primary: {
      top: theme.primaryLight,
      bottom: theme.primary,
      text: theme.onPrimary,
      border: 'transparent',
      edge: theme.primaryDark,
    },
    secondary: { top: theme.surface, bottom: theme.surface, text: theme.text, border: theme.border, edge: theme.border },
    danger: {
      top: theme.dangerSoft,
      bottom: theme.dangerSoft,
      text: theme.danger,
      border: 'transparent',
      edge: alpha(theme.danger, 0.28),
    },
    ghost: { top: 'transparent', bottom: 'transparent', text: theme.primary, border: 'transparent', edge: null },
  };
  const tone = colors[variant];
  const depth = small ? 3 : 4;
  const shine = variant === 'primary' ? ', inset 0px 1px 0px rgba(255, 255, 255, 0.45)' : '';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: tone.bottom, borderColor: tone.border, borderWidth: variant === 'secondary' ? 2 : 0 },
        tone.top !== tone.bottom && { backgroundImage: verticalGradient(tone.top, tone.bottom) },
        tone.edge !== null && {
          marginBottom: depth,
          boxShadow: `0px ${pressed ? 1 : depth}px 0px ${tone.edge}${shine}`,
          transform: [{ translateY: pressed ? depth - 1 : 0 }],
        },
        tone.edge === null && pressed && styles.pressed,
        inactive && styles.inactive,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={tone.text} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={small ? 16 : 20} color={tone.text} /> : null}
          <Text style={[small ? styles.buttonTextSmall : styles.buttonText, { color: tone.text }]} numberOfLines={1}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  badge?: number;
  testID?: string;
}

export function IconButton({ icon, label, onPress, color, badge, testID }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: theme.surface, borderColor: theme.panelBorder, boxShadow: raisedShadow(theme) },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={24} color={color ?? theme.primary} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: theme.danger }]}>
          <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

interface IconBadgeProps {
  icon: IconName;
  /** A `#rrggbb` colour. */
  color: string;
  size?: number;
  /** A pale disc with a coloured icon, instead of a coloured disc with a white icon. */
  soft?: boolean;
}

/** A round badge with an icon in it. */
export function IconBadge({ icon, color, size = 40, soft = false }: IconBadgeProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.iconBadge,
        { width: size, height: size, borderRadius: size / 2 },
        soft
          ? { backgroundColor: alpha(color, 0.16) }
          : {
              backgroundColor: color,
              backgroundImage: verticalGradient(tint(color, 0.3), color),
              boxShadow: `${raisedShadow(theme)}, inset 0px 1px 0px rgba(255, 255, 255, 0.5)`,
            },
      ]}>
      <Icon name={icon} size={Math.round(size * 0.54)} color={soft ? color : '#FFFFFF'} />
    </View>
  );
}

// --- Containers ------------------------------------------------------------

interface CardProps {
  children: ReactNode;
  /** Applies to the panel, or to its body when the panel has a title plate. */
  style?: StyleProp<ViewStyle>;
  /** Gives the panel a title plate along its top edge, like a window in a game. */
  title?: string;
  titleIcon?: IconName;
  /** Sits at the right-hand end of the title plate. */
  titleAside?: ReactNode;
  /** A strip along the bottom of a titled panel, for a status line. */
  footer?: ReactNode;
}

/** A chunky white panel that sits on a darker lower edge. */
export function Card({ children, style, title, titleIcon, titleAside, footer }: CardProps) {
  const theme = useTheme();
  const frame = { backgroundColor: theme.surface, borderColor: theme.panelBorder, boxShadow: panelShadow(theme) };
  if (title === undefined) return <View style={[styles.card, frame, style]}>{children}</View>;
  return (
    <View style={[styles.cardFrame, frame]}>
      <View
        style={[
          styles.plate,
          {
            backgroundColor: theme.chromeBottom,
            backgroundImage: verticalGradient(theme.chromeTop, theme.chromeBottom),
            boxShadow: `inset 0px 2px 0px rgba(255, 255, 255, 0.28), inset 0px -2px 0px ${theme.chromeEdge}`,
          },
        ]}>
        {titleIcon ? <Icon name={titleIcon} size={18} color={theme.onChrome} /> : null}
        <Text style={[styles.plateText, { color: theme.onChrome }]} numberOfLines={1} accessibilityRole="header">
          {title.toUpperCase()}
        </Text>
        {titleAside}
      </View>
      <View style={[styles.cardBody, style]}>{children}</View>
      {footer ? (
        <View style={[styles.cardFooter, { backgroundColor: theme.surfaceAlt, borderTopColor: theme.border }]}>{footer}</View>
      ) : null}
    </View>
  );
}

interface ScreenProps {
  children: ReactNode;
  /** Set false for screens that manage their own scrolling. */
  scroll?: boolean;
  /** Safe-area edges to pad. Screens under a navigation header skip 'top'. */
  edges?: readonly Edge[];
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/** The soft sky that sits behind every page. */
function useBackdrop(): ViewStyle {
  const theme = useTheme();
  return {
    backgroundColor: theme.background,
    backgroundImage: verticalGradient(theme.backgroundTop, theme.backgroundBottom),
  };
}

export function Screen({ children, scroll = true, edges = ['top', 'left', 'right'], contentStyle, testID }: ScreenProps) {
  const backdrop = useBackdrop();
  const content = <View style={[styles.content, contentStyle]}>{children}</View>;
  return (
    <View style={[styles.screen, backdrop]} testID={testID}>
      <SafeAreaView edges={edges} style={styles.screen}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </SafeAreaView>
    </View>
  );
}

export function Centered({ children }: { children: ReactNode }) {
  const backdrop = useBackdrop();
  return <View style={[styles.centered, backdrop]}>{children}</View>;
}

export function Loading({ label }: { label?: string }) {
  const theme = useTheme();
  return (
    <Centered>
      <ActivityIndicator size="large" color={theme.primary} />
      {label ? (
        <AppText muted style={styles.loadingLabel}>
          {label}
        </AppText>
      ) : null}
    </Centered>
  );
}

// --- Inputs ----------------------------------------------------------------

interface TextFieldProps extends TextInputProps {
  label: string;
  hint?: string;
  error?: string | null;
  prefix?: string;
}

/** On the web, hide the browser's own focus outline: the field's border shows focus instead. */
const noBrowserOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

export function TextField({ label, hint, error, prefix, style, onFocus, onBlur, ...rest }: TextFieldProps) {
  const theme = useTheme();
  // The field being typed in gets a blue border (in place of the browser's own boxy outline on the web).
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: theme.surface,
            borderColor: error ? theme.danger : focused ? theme.primary : theme.border,
          },
        ]}>
        {prefix ? (
          <AppText muted style={styles.inputPrefix}>
            {prefix}
          </AppText>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={theme.textMuted}
          {...rest}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, noBrowserOutline, { color: theme.text }, style]}
        />
      </View>
      {error ? (
        <AppText variant="caption" color={theme.danger}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption">{hint}</AppText>
      ) : null}
    </View>
  );
}

// --- Messages --------------------------------------------------------------

type BannerTone = 'info' | 'danger' | 'success';

export function Banner({ text, tone = 'info', icon }: { text: string; tone?: BannerTone; icon?: IconName }) {
  const theme = useTheme();
  const tones: Record<BannerTone, { background: string; text: string; icon: IconName }> = {
    info: { background: theme.primarySoft, text: theme.text, icon: 'information-outline' },
    danger: { background: theme.dangerSoft, text: theme.danger, icon: 'alert-circle-outline' },
    success: { background: alpha(theme.success, 0.14), text: theme.success, icon: 'check-circle-outline' },
  };
  const chosen = tones[tone];
  return (
    <View style={[styles.banner, { backgroundColor: chosen.background }]} accessibilityRole="alert">
      <Icon name={icon ?? chosen.icon} size={20} color={tone === 'info' ? theme.primary : chosen.text} />
      <AppText variant="caption" color={chosen.text} style={styles.bannerText}>
        {text}
      </AppText>
    </View>
  );
}

interface EmptyStateProps {
  icon: IconName;
  title: string;
  message: string;
  children?: ReactNode;
}

export function EmptyState({ icon, title, message, children }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <IconBadge icon={icon} color={theme.primary} size={76} />
      </View>
      <AppText variant="heading" center>
        {title}
      </AppText>
      <AppText muted center>
        {message}
      </AppText>
      {children ? <View style={styles.emptyActions}>{children}</View> : null}
    </View>
  );
}

interface ListRowProps {
  icon: IconName;
  title: string;
  onPress: () => void;
  danger?: boolean;
  value?: string;
  testID?: string;
}

export function ListRow({ icon, title, onPress, danger = false, value, testID }: ListRowProps) {
  const theme = useTheme();
  const color = danger ? theme.danger : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.listRow, pressed && styles.pressed]}>
      <IconBadge icon={icon} color={danger ? theme.danger : theme.primary} size={36} soft />
      <AppText color={color} style={styles.listRowTitle}>
        {title}
      </AppText>
      {value ? <AppText variant="caption">{value}</AppText> : null}
      <Icon name="chevron-right" size={22} color={theme.textMuted} />
    </Pressable>
  );
}

export function Divider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <AppText variant="caption" style={styles.sectionTitle}>
      {children.toUpperCase()}
    </AppText>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  screen: { flex: 1 },
  scrollContent: { flexGrow: 1, alignItems: 'center' },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
    alignSelf: 'center',
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  loadingLabel: { marginTop: spacing.sm },
  button: {
    minHeight: 50,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonSmall: { minHeight: 38, paddingHorizontal: spacing.lg },
  buttonText: { fontSize: 16, lineHeight: 22, fontFamily: fonts.heavy },
  buttonTextSmall: { fontSize: 14, lineHeight: 20, fontFamily: fonts.heavy },
  pressed: { opacity: 0.7 },
  inactive: { opacity: 0.45 },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, lineHeight: 14, fontFamily: fonts.black },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.md },
  cardFrame: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  cardBody: { padding: spacing.lg, gap: spacing.md },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
  },
  plate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  plateText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 1.2,
    fontFamily: fonts.black,
    textShadowColor: 'rgba(0, 30, 70, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 0,
  },
  field: { gap: spacing.xs },
  inputWrap: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputPrefix: { marginRight: 2 },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: fonts.body,
    paddingVertical: spacing.md,
    minWidth: 0,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
  },
  bannerText: { flex: 1, fontFamily: fonts.bold },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  emptyIcon: { marginBottom: spacing.sm },
  emptyActions: { marginTop: spacing.md, gap: spacing.sm, alignSelf: 'stretch' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm + 2 },
  listRowTitle: { flex: 1, fontFamily: fonts.bold },
  divider: { height: 1 },
  sectionTitle: {
    fontFamily: fonts.heavy,
    letterSpacing: 0.8,
    marginBottom: -spacing.sm,
    marginTop: spacing.sm,
    marginLeft: spacing.xs,
  },
});
