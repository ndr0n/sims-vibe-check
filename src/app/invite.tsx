import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { errorMessage } from '@/backend/errors';
import { AppMark } from '@/components/AppMark';
import { AppText, Banner, Button, Card, EmptyState, Loading, Screen } from '@/components/ui';
import { FoundUserCard } from '@/features/friends/FoundUserCard';
import { cleanFriendCode, formatFriendCode } from '@/features/profile/avatars';
import { APP_NAME, APP_STORE_URL, PLAY_STORE_URL } from '@/lib/config';
import { appInviteUrl, setPendingInvite } from '@/lib/links';
import { useHydrated } from '@/lib/useHydrated';
import { useAuth } from '@/state/AuthProvider';
import { spacing } from '@/theme/theme';

/**
 * Where invite links land: …/invite?code=ABCD2345
 *  - signed in: shows the person, with a button to send a request
 *  - in the app, signed out: remembers the code and goes to sign-in
 *  - on the website: offers to open the app (or get it)
 */
export default function InviteScreen() {
  const params = useLocalSearchParams<{ code?: string | string[] }>();
  const code = cleanFriendCode(params.code);
  const router = useRouter();
  const { status, backend } = useAuth();
  // The pre-rendered web page does not know the code in the address yet.
  const hydrated = useHydrated();

  const lookup = useQuery({
    queryKey: ['invite', code],
    queryFn: () => backend.findUser(code),
    enabled: status === 'ready' && code !== '',
    staleTime: 0,
  });

  if (!hydrated) return <Loading />;

  if (code === '') {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <EmptyState
          icon="link-variant"
          title="This invite link isn't valid"
          message="Ask your friend to send it again, or add them by username instead.">
          <Button title={`Open ${APP_NAME}`} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </EmptyState>
      </Screen>
    );
  }

  if (status === 'loading') return <Loading />;

  if (status === 'ready') {
    return (
      <Screen edges={['left', 'right', 'bottom']} testID="screen-invite">
        <AppText variant="heading">You&apos;ve been invited</AppText>
        {lookup.isPending ? <Loading /> : null}
        {lookup.isError ? <Banner tone="danger" text={errorMessage(lookup.error)} /> : null}
        {lookup.data ? <FoundUserCard user={lookup.data} /> : null}
        {lookup.isSuccess && !lookup.data ? (
          <Banner text="Nobody has this friend code any more. Ask your friend for a new link." />
        ) : null}
        <Button
          title="Done"
          variant="secondary"
          testID="button-invite-done"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/friends'))}
        />
      </Screen>
    );
  }

  const continueInApp = () => {
    setPendingInvite(code);
    router.replace(status === 'needsProfile' ? '/onboarding' : '/sign-in');
  };

  return (
    <Screen edges={['left', 'right', 'bottom']} testID="screen-invite">
      <View style={styles.hero}>
        <AppMark size={88} />
        <AppText variant="title" center>
          A friend invited you to {APP_NAME}
        </AppText>
        <AppText muted center>
          See how each other is really doing, live.
        </AppText>
      </View>

      <Card>
        <AppText variant="caption" center>
          Their friend code
        </AppText>
        <AppText variant="title" center selectable style={styles.code}>
          {formatFriendCode(code)}
        </AppText>
      </Card>

      {Platform.OS === 'web' ? (
        <View style={styles.actions}>
          <Button title={`Open in ${APP_NAME}`} onPress={() => void Linking.openURL(appInviteUrl(code))} />
          {APP_STORE_URL ? (
            <Button
              title="Download on the App Store"
              icon="apple"
              variant="secondary"
              onPress={() => void Linking.openURL(APP_STORE_URL)}
            />
          ) : null}
          {PLAY_STORE_URL ? (
            <Button
              title="Get it on Google Play"
              icon="google-play"
              variant="secondary"
              onPress={() => void Linking.openURL(PLAY_STORE_URL)}
            />
          ) : null}
          <AppText variant="caption" center>
            Don&apos;t have the app yet? Install it, sign in, then open this link again or type the code under Add a
            friend.
          </AppText>
        </View>
      ) : (
        <View style={styles.actions}>
          <Button title="Sign in to add them" onPress={continueInApp} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  code: { letterSpacing: 2 },
  actions: { gap: spacing.sm },
});
