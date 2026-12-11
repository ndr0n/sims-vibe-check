import * as Linking from 'expo-linking';
import { Link, Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppMark } from '@/components/AppMark';
import { Icon, type IconName } from '@/components/Icon';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { APP_NAME, APP_STORE_URL, PLAY_STORE_URL } from '@/lib/config';
import { useAuth } from '@/state/AuthProvider';
import { spacing } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

const POINTS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'chart-bar', title: 'Eight needs, one glance', text: 'Hunger, energy, fun, social and more. Slide each bar to match how you feel.' },
  { icon: 'account-heart', title: 'Friends see it live', text: 'Change a bar and your friends see it move straight away.' },
  { icon: 'lock-outline', title: 'Only people you accept', text: 'Nobody sees your needs until you approve their request.' },
];

/** The public home page of the website. The app itself never shows this. */
export default function WelcomeScreen() {
  const theme = useTheme();
  const { status } = useAuth();

  if (status === 'ready') return <Redirect href="/" />;
  if (status === 'needsProfile') return <Redirect href="/onboarding" />;

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} testID="screen-welcome">
      <View style={styles.hero}>
        <AppMark size={104} />
        <AppText variant="title" center>
          {APP_NAME}
        </AppText>
        <AppText muted center>
          Set your needs. See how your friends are really doing, live.
        </AppText>
      </View>

      {APP_STORE_URL || PLAY_STORE_URL ? (
        <View style={styles.stores}>
          {APP_STORE_URL ? (
            <Button title="Download on the App Store" icon="apple" onPress={() => void Linking.openURL(APP_STORE_URL)} />
          ) : null}
          {PLAY_STORE_URL ? (
            <Button
              title="Get it on Google Play"
              icon="google-play"
              variant="secondary"
              onPress={() => void Linking.openURL(PLAY_STORE_URL)}
            />
          ) : null}
        </View>
      ) : null}

      <Card>
        {POINTS.map((point) => (
          <View key={point.title} style={styles.point}>
            <View style={[styles.pointIcon, { backgroundColor: theme.primarySoft }]}>
              <Icon name={point.icon} size={22} color={theme.primary} />
            </View>
            <View style={styles.pointText}>
              <AppText variant="label">{point.title}</AppText>
              <AppText variant="caption">{point.text}</AppText>
            </View>
          </View>
        ))}
      </Card>

      <View style={styles.footer}>
        <Link href="/legal/privacy" style={{ color: theme.primary }}>
          Privacy policy
        </Link>
        <Link href="/legal/terms" style={{ color: theme.primary }}>
          Terms of use
        </Link>
        <Link href="/legal/delete-account" style={{ color: theme.primary }}>
          Delete your account
        </Link>
        <Link href="/sign-in" style={{ color: theme.textMuted }}>
          Tester sign-in
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  stores: { gap: spacing.sm },
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pointIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pointText: { flex: 1, gap: 2 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.lg, rowGap: spacing.sm },
});
