import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ProfileInput } from '../../backend/types';
import { Avatar } from '../../components/Avatar';
import { AppText, TextField } from '../../components/ui';
import { radius, spacing } from '../../theme/theme';
import { useTheme } from '../../theme/useTheme';
import { AVATAR_COLORS, AVATAR_EMOJIS, DISPLAY_NAME_MAX, USERNAME_PATTERN, normalizeUsername } from './avatars';

export function usernameProblem(username: string): string | null {
  if (username.length === 0) return null;
  if (!USERNAME_PATTERN.test(username)) return '3–20 characters: lowercase letters, numbers and underscores.';
  return null;
}

export function isProfileInputValid(value: ProfileInput): boolean {
  const name = value.displayName.trim();
  return USERNAME_PATTERN.test(value.username) && name.length >= 1 && name.length <= DISPLAY_NAME_MAX;
}

interface ProfileFormProps {
  value: ProfileInput;
  onChange: (value: ProfileInput) => void;
  usernameError?: string | null;
  displayNameError?: string | null;
}

/** Display name, username and avatar picker. Used by onboarding and "Edit profile". */
export function ProfileForm({ value, onChange, usernameError, displayNameError }: ProfileFormProps) {
  const theme = useTheme();
  return (
    <View style={styles.form}>
      <View style={styles.preview}>
        <Avatar emoji={value.avatarEmoji} color={value.avatarColor} size={84} />
      </View>

      <TextField
        label="Display name"
        value={value.displayName}
        onChangeText={(displayName) => onChange({ ...value, displayName })}
        placeholder="What friends call you"
        maxLength={DISPLAY_NAME_MAX}
        autoCapitalize="words"
        autoCorrect={false}
        error={displayNameError}
        testID="field-display-name"
      />

      <TextField
        label="Username"
        prefix="@"
        value={value.username}
        onChangeText={(text) => onChange({ ...value, username: normalizeUsername(text).replace(/[^a-z0-9_]/g, '') })}
        placeholder="yourname"
        maxLength={20}
        autoCapitalize="none"
        autoCorrect={false}
        error={usernameError ?? usernameProblem(value.username)}
        hint="Friends can find you by this."
        testID="field-username"
      />

      <View style={styles.group}>
        <AppText variant="label">Avatar</AppText>
        <View style={styles.grid}>
          {AVATAR_EMOJIS.map((emoji) => {
            const selected = emoji === value.avatarEmoji;
            return (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityLabel={`Avatar ${emoji}`}
                accessibilityState={{ selected }}
                onPress={() => onChange({ ...value, avatarEmoji: emoji })}
                style={[
                  styles.emojiCell,
                  { backgroundColor: selected ? theme.primarySoft : theme.surface, borderColor: selected ? theme.primary : theme.border },
                ]}>
                <Text style={styles.emoji} allowFontScaling={false}>
                  {emoji}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.group}>
        <AppText variant="label">Colour</AppText>
        <View style={styles.grid}>
          {AVATAR_COLORS.map((color) => {
            const selected = color === value.avatarColor;
            return (
              <Pressable
                key={color}
                accessibilityRole="button"
                accessibilityLabel={`Colour ${color}`}
                accessibilityState={{ selected }}
                onPress={() => onChange({ ...value, avatarColor: color })}
                style={[styles.swatchRing, { borderColor: selected ? theme.text : 'transparent' }]}>
                <View style={[styles.swatch, { backgroundColor: color }]} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  preview: { alignItems: 'center' },
  group: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  emojiCell: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 24, lineHeight: 30 },
  swatchRing: { width: 42, height: 42, borderRadius: 21, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 30, height: 30, borderRadius: 15 },
});
