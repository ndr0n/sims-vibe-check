import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { errorMessage } from '@/backend/errors';
import { Icon } from '@/components/Icon';
import { AppText, Banner, Button, Card, Screen } from '@/components/ui';
import { APP_NAME } from '@/lib/config';
import { confirm } from '@/lib/confirm';
import { getAppleAuthorizationCode } from '@/lib/nativeSignIn';
import { useAuth } from '@/state/AuthProvider';
import { spacing } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

const DELETED = [
  'Your profile, username and avatar',
  'Your needs levels',
  'Your friendships, requests and block list',
  'Your sign-in for this app',
];

export default function DeleteAccountScreen() {
  const theme = useTheme();
  const { backend, user, signOut } = useAuth();
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const deleteAccount = async () => {
    const yes = await confirm({
      title: 'Delete your account?',
      message: 'This is permanent and cannot be undone.',
      confirmLabel: 'Delete account',
      destructive: true,
    });
    if (!yes) return;

    setWorking(true);
    setProblem(null);
    try {
      let appleAuthorizationCode: string | undefined;
      if (user?.provider === 'apple' && Platform.OS === 'ios') {
        // Apple asks apps to revoke their access on deletion, which needs one
        // more confirmation from the person.
        let code: string | null = null;
        try {
          code = await getAppleAuthorizationCode();
        } catch {
          // Apple's sheet failed for a technical reason: delete anyway.
          code = '';
        }
        if (code === null) {
          setProblem('Deletion cancelled. Confirm with Apple to finish deleting your account.');
          return;
        }
        appleAuthorizationCode = code || undefined;
      }
      await backend.deleteAccount({ appleAuthorizationCode });
      await signOut();
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setWorking(false);
    }
  };

  return (
    <Screen edges={['left', 'right']} testID="screen-delete-account">
      <AppText variant="heading">Delete your {APP_NAME} account</AppText>
      <AppText muted>This removes everything below straight away. It can&apos;t be undone.</AppText>

      <Card>
        {DELETED.map((line) => (
          <View key={line} style={styles.line}>
            <Icon name="close" size={18} color={theme.danger} />
            <AppText style={styles.lineText}>{line}</AppText>
          </View>
        ))}
      </Card>

      <AppText variant="caption">
        Reports of abuse are kept for up to a year so we can deal with repeat problems. A report about you keeps the
        username and display name you had at the time, but is no longer connected to an account.
      </AppText>

      {problem ? <Banner tone="danger" text={problem} /> : null}

      <Button
        title="Delete my account"
        variant="danger"
        icon="trash-can-outline"
        onPress={() => void deleteAccount()}
        loading={working}
        testID="button-confirm-delete"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  lineText: { flex: 1 },
});
