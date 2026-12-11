import { Link, Redirect } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { errorCode, errorMessage } from '@/backend/errors';
import type { ProfileInput } from '@/backend/types';
import { Icon } from '@/components/Icon';
import { AppText, Banner, Button, Card, Loading, Screen, TextField } from '@/components/ui';
import { ProfileForm, isProfileInputValid } from '@/features/profile/ProfileForm';
import { AVATAR_COLORS, AVATAR_EMOJIS } from '@/features/profile/avatars';
import { markUnderAge } from '@/lib/ageGate';
import { APP_NAME, MINIMUM_AGE } from '@/lib/config';
import { ageInYears } from '@/lib/time';
import { useAuth } from '@/state/AuthProvider';
import { spacing } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function digits(text: string, max: number): string {
  return text.replace(/[^0-9]/g, '').slice(0, max);
}

export default function OnboardingScreen() {
  const theme = useTheme();
  const { status, backend, setProfile, signOut } = useAuth();
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [value, setValue] = useState<ProfileInput>(() => ({
    username: '',
    displayName: '',
    avatarEmoji: pick(AVATAR_EMOJIS),
    avatarColor: pick(AVATAR_COLORS),
  }));
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<{ code: string; text: string } | null>(null);

  if (status === 'loading') return <Loading />;
  if (status === 'signedOut') return <Redirect href="/sign-in" />;
  if (status === 'ready' || status === 'error') return <Redirect href="/" />;

  const dateEntered = day.length > 0 && month.length > 0 && year.length === 4;
  const age = dateEntered ? ageInYears(Number(year), Number(month), Number(day)) : null;
  const dateProblem = dateEntered && age === null ? "That doesn't look like a real date." : null;
  const canSubmit = age !== null && agreed && isProfileInputValid(value);

  const submit = async () => {
    if (age === null) return;
    setWorking(true);
    setProblem(null);
    try {
      if (age < MINIMUM_AGE) {
        // Too young: keep nothing. Remove the sign-in that was just created
        // and remember (on this device only) not to offer sign-up again today.
        markUnderAge();
        await backend.deleteAccount().catch(() => undefined);
        await signOut();
        return;
      }
      const profile = await backend.createProfile({
        ...value,
        displayName: value.displayName.trim(),
        ageConfirmed: true,
        termsAccepted: agreed,
      });
      setProfile(profile);
    } catch (error) {
      setProblem({ code: errorCode(error), text: errorMessage(error) });
    } finally {
      setWorking(false);
    }
  };

  const usernameCodes = ['username_taken', 'invalid_username'];
  const fieldSpecific = problem !== null && [...usernameCodes, 'invalid_display_name'].includes(problem.code);

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} testID="screen-onboarding">
      <View style={styles.intro}>
        <AppText variant="title">Welcome to {APP_NAME}</AppText>
        <AppText muted>Set up your profile. It takes a minute.</AppText>
      </View>

      <Card>
        <AppText variant="label">When were you born?</AppText>
        <View style={styles.dateRow}>
          <View style={styles.dateSmall}>
            <TextField
              label="Day"
              value={day}
              onChangeText={(text) => setDay(digits(text, 2))}
              keyboardType="number-pad"
              placeholder="DD"
              testID="field-birth-day"
            />
          </View>
          <View style={styles.dateSmall}>
            <TextField
              label="Month"
              value={month}
              onChangeText={(text) => setMonth(digits(text, 2))}
              keyboardType="number-pad"
              placeholder="MM"
              testID="field-birth-month"
            />
          </View>
          <View style={styles.dateLarge}>
            <TextField
              label="Year"
              value={year}
              onChangeText={(text) => setYear(digits(text, 4))}
              keyboardType="number-pad"
              placeholder="YYYY"
              testID="field-birth-year"
            />
          </View>
        </View>
        {dateProblem ? (
          <AppText variant="caption" color={theme.danger}>
            {dateProblem}
          </AppText>
        ) : (
          <AppText variant="caption">Only used to check your age. It isn&apos;t saved.</AppText>
        )}
      </Card>

      <Card>
        <ProfileForm
          value={value}
          onChange={(next) => {
            setValue(next);
            setProblem(null);
          }}
          usernameError={problem && usernameCodes.includes(problem.code) ? problem.text : null}
          displayNameError={problem?.code === 'invalid_display_name' ? problem.text : null}
        />
      </Card>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        accessibilityLabel="I agree to the terms of use and privacy policy"
        onPress={() => setAgreed((current) => !current)}
        style={styles.agree}
        testID="checkbox-terms">
        <Icon
          name={agreed ? 'checkbox-marked' : 'checkbox-blank-outline'}
          size={24}
          color={agreed ? theme.primary : theme.textMuted}
        />
        <AppText variant="caption" style={styles.agreeText}>
          I agree to the{' '}
          <Link href="/legal/terms" style={{ color: theme.primary }}>
            Terms of use
          </Link>{' '}
          and{' '}
          <Link href="/legal/privacy" style={{ color: theme.primary }}>
            Privacy policy
          </Link>
          . I won&apos;t use offensive names or harass anyone; accounts that do are removed.
        </AppText>
      </Pressable>

      {problem && !fieldSpecific ? <Banner tone="danger" text={problem.text} /> : null}

      <Button
        title="Create my profile"
        onPress={() => void submit()}
        loading={working}
        disabled={!canSubmit}
        testID="button-create-profile"
      />
      <Button title="Sign out" variant="ghost" small onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.xs },
  dateRow: { flexDirection: 'row', gap: spacing.sm },
  dateSmall: { flex: 2 },
  dateLarge: { flex: 3 },
  agree: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  agreeText: { flex: 1 },
});
