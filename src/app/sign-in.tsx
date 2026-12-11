import * as AppleAuthentication from 'expo-apple-authentication';
import { Link, Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { errorCode, errorMessage } from '@/backend/errors';
import { AppMark } from '@/components/AppMark';
import { GoogleLogo } from '@/components/GoogleLogo';
import { AppText, Banner, Button, Loading, Screen, TextField } from '@/components/ui';
import { isAgeBlocked } from '@/lib/ageGate';
import { APP_NAME, BACKEND_MODE, IS_DEMO, MINIMUM_AGE } from '@/lib/config';
import { isAppleSignInAvailable, signInWithApple, signInWithGoogle } from '@/lib/nativeSignIn';
import { useHydrated } from '@/lib/useHydrated';
import { useAuth } from '@/state/AuthProvider';
import { radius, spacing } from '@/theme/theme';
import { useIsDark, useTheme } from '@/theme/useTheme';

export default function SignInScreen() {
  const theme = useTheme();
  const dark = useIsDark();
  const { status, backend } = useAuth();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [showEmail, setShowEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Read from this device's storage, which a pre-rendered web page cannot see yet.
  const hydrated = useHydrated();
  const [blockedAtStart] = useState(() => isAgeBlocked());
  const ageBlocked = hydrated && blockedAtStart;

  useEffect(() => {
    let active = true;
    void isAppleSignInAvailable().then((available) => {
      if (active) setAppleAvailable(available);
    });
    return () => {
      active = false;
    };
  }, []);

  if (status === 'loading') return <Loading />;
  if (status === 'ready' || status === 'error') return <Redirect href="/" />;
  if (status === 'needsProfile') return <Redirect href="/onboarding" />;

  const attempt = async (key: string, work: () => Promise<void>) => {
    setWorking(key);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      // Backing out of a sign-in sheet is not an error worth showing.
      if (errorCode(error) !== 'sign_in_cancelled') setProblem(errorMessage(error));
    } finally {
      setWorking(null);
    }
  };

  const busy = working !== null;
  // Google sign-in runs through the system browser and back into the app,
  // which only exists in a real phone build.
  const showGoogle = Platform.OS !== 'web';

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.content} testID="screen-sign-in">
      <View style={styles.hero}>
        <AppMark size={96} />
        <AppText variant="title" center>
          {APP_NAME}
        </AppText>
        <AppText muted center>
          Set your needs. See how your friends are really doing, live.
        </AppText>
      </View>

      {ageBlocked ? (
        <Banner tone="danger" text={`You need to be ${MINIMUM_AGE} or older to use ${APP_NAME}.`} />
      ) : BACKEND_MODE === 'unconfigured' ? (
        <Banner
          tone="danger"
          text="This build isn't connected to a server yet. Fill in supabaseUrl and supabasePublishableKey in app.json (see docs/SETUP.md), then build again."
        />
      ) : IS_DEMO ? (
        <View style={styles.actions}>
          <Banner text="Demo mode: explore with sample friends. Nothing is saved or shared." />
          <Button
            title="Explore the demo"
            onPress={() => void attempt('demo', () => backend.signInWithPassword('demo', 'demo'))}
            loading={working === 'demo'}
            testID="button-demo-sign-in"
          />
        </View>
      ) : (
        <View style={styles.actions}>
          {appleAvailable ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={
                dark
                  ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                  : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
              }
              cornerRadius={radius.md}
              style={styles.appleButton}
              onPress={() => {
                if (!busy) void attempt('apple', () => signInWithApple(backend));
              }}
            />
          ) : null}

          {showGoogle ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              disabled={busy}
              onPress={() => void attempt('google', () => signInWithGoogle(backend))}
              style={({ pressed }) => [
                styles.googleButton,
                { backgroundColor: theme.surface, borderColor: theme.border },
                (pressed || busy) && styles.dimmed,
              ]}>
              <GoogleLogo />
              <AppText variant="label" style={styles.googleText}>
                {working === 'google' ? 'Opening Google…' : 'Continue with Google'}
              </AppText>
            </Pressable>
          ) : null}

          {showEmail ? (
            <View style={styles.emailForm}>
              <TextField
                label="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="username"
                autoComplete="email"
                testID="field-email"
              />
              <TextField
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                textContentType="password"
                autoComplete="current-password"
                onSubmitEditing={() => void attempt('email', () => backend.signInWithPassword(email, password))}
                testID="field-password"
              />
              <Button
                title="Sign in"
                onPress={() => void attempt('email', () => backend.signInWithPassword(email, password))}
                loading={working === 'email'}
                disabled={busy || email.trim() === '' || password === ''}
                testID="button-email-sign-in"
              />
            </View>
          ) : (
            <Button
              title="Sign in with a tester account"
              variant="ghost"
              small
              onPress={() => setShowEmail(true)}
              testID="button-show-email"
            />
          )}
        </View>
      )}

      {problem ? <Banner tone="danger" text={problem} /> : null}

      <AppText variant="caption" center style={styles.legal}>
        By continuing you agree to the{' '}
        <Link href="/legal/terms" style={{ color: theme.primary }}>
          Terms of use
        </Link>{' '}
        and{' '}
        <Link href="/legal/privacy" style={{ color: theme.primary }}>
          Privacy policy
        </Link>
        . You must be {MINIMUM_AGE} or older.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'center', gap: spacing.xl },
  hero: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  actions: { gap: spacing.md },
  appleButton: { width: '100%', height: 50 },
  googleButton: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  googleText: { fontSize: 16 },
  dimmed: { opacity: 0.6 },
  emailForm: { gap: spacing.md },
  legal: { marginTop: spacing.sm },
});
