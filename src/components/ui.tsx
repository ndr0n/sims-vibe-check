/**
 * Small shared building blocks: text, buttons, cards, fields, page layout.
 */

import type { ReactNode } from 'react';
import {
  ActivityIndicator,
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

import { MAX_CONTENT_WIDTH, headingFont, radius, spacing } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { Icon, type IconName } from './Icon';

// --- Text ------------------------------------------------------------------

type TextVariant = 'title' | 'heading' | 'body' | 'label' | 'caption';

const textStyles: Record<TextVariant, TextStyle> = {
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', fontFamily: headingFont },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700', fontFamily: headingFont },
  body: { fontSize: 16, lineHeight: 23 },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18 },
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
  const colors: Record<ButtonVariant, { background: string; text: string; border: string }> = {
    primary: { background: theme.primary, text: theme.onPrimary, border: theme.primary },
    secondary: { background: theme.surface, text: theme.text, border: theme.border },
    danger: { background: theme.dangerSoft, text: theme.danger, border: theme.dangerSoft },
    ghost: { background: 'transparent', text: theme.primary, border: 'transparent' },
  };
  const tone = colors[variant];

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
        { backgroundColor: tone.background, borderColor: tone.border },
        pressed && styles.pressed,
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
      style={({ pressed }) => [styles.iconButton, { backgroundColor: theme.surfaceAlt }, pressed && styles.pressed]}>
      <Icon name={icon} size={22} color={color ?? theme.text} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: theme.danger }]}>
          <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// --- Containers ------------------------------------------------------------

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, style]}>{children}</View>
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

export function Screen({ children, scroll = true, edges = ['top', 'left', 'right'], contentStyle, testID }: ScreenProps) {
  const theme = useTheme();
  const content = <View style={[styles.content, contentStyle]}>{children}</View>;
  return (
    <SafeAreaView edges={edges} style={[styles.screen, { backgroundColor: theme.background }]} testID={testID}>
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
  );
}

export function Centered({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.centered, { backgroundColor: theme.background }]}>{children}</View>;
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

export function TextField({ label, hint, error, prefix, style, ...rest }: TextFieldProps) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View
        style={[
          styles.inputWrap,
          { backgroundColor: theme.surface, borderColor: error ? theme.danger : theme.border },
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
          style={[styles.input, { color: theme.text }, style]}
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
    success: { background: theme.surfaceAlt, text: theme.success, icon: 'check' },
  };
  const chosen = tones[tone];
  return (
    <View style={[styles.banner, { backgroundColor: chosen.background }]} accessibilityRole="alert">
      <Icon name={icon ?? chosen.icon} size={18} color={chosen.text} />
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
      <View style={[styles.emptyIcon, { backgroundColor: theme.primarySoft }]}>
        <Icon name={icon} size={32} color={theme.primary} />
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
      <Icon name={icon} size={22} color={color} />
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
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonSmall: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.sm },
  buttonText: { fontSize: 16, fontWeight: '700' },
  buttonTextSmall: { fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  inactive: { opacity: 0.45 },
  iconButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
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
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.md },
  field: { gap: spacing.xs },
  inputWrap: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputPrefix: { marginRight: 2 },
  input: { flex: 1, fontSize: 16, paddingVertical: spacing.md, minWidth: 0 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  bannerText: { flex: 1 },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptyActions: { marginTop: spacing.md, gap: spacing.sm, alignSelf: 'stretch' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  listRowTitle: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth },
  sectionTitle: { fontWeight: '700', letterSpacing: 0.6, marginBottom: -spacing.sm, marginTop: spacing.sm },
});
