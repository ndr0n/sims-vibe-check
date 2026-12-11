import { Redirect, Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { AppText, Button, Centered, Loading } from '@/components/ui';
import { IS_DEMO } from '@/lib/config';
import { takePendingInvite } from '@/lib/links';
import { useAuth } from '@/state/AuthProvider';
import { LiveProvider } from '@/state/LiveProvider';
import { headingFont } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

/** If an invite link was opened before signing in, show it now. */
function PendingInvite() {
  const router = useRouter();
  useEffect(() => {
    const code = takePendingInvite();
    if (code) router.push({ pathname: '/invite', params: { code } });
  }, [router]);
  return null;
}

/** Everything in this folder needs a signed-in person with a finished profile. */
export default function AppLayout() {
  const { status, errorText, retry, signOut } = useAuth();
  const theme = useTheme();

  if (status === 'loading') return <Loading />;

  if (status === 'error') {
    return (
      <Centered>
        <AppText variant="heading" center>
          Can&apos;t load your profile
        </AppText>
        <AppText muted center>
          {errorText}
        </AppText>
        <Button title="Try again" onPress={retry} />
        <Button title="Sign out" variant="ghost" onPress={() => void signOut()} />
      </Centered>
    );
  }

  if (status === 'signedOut') {
    // The public website shows a landing page; the app goes straight to sign-in.
    return <Redirect href={Platform.OS === 'web' && !IS_DEMO ? '/welcome' : '/sign-in'} />;
  }

  if (status === 'needsProfile') return <Redirect href="/onboarding" />;

  return (
    <LiveProvider>
      <PendingInvite />
      <Stack
        screenOptions={{
          headerTitleStyle: { fontFamily: headingFont, color: theme.text },
          headerTintColor: theme.primary,
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          // The same blue as the top of the page behind it, so the two run together.
          headerStyle: { backgroundColor: theme.backgroundTop },
          contentStyle: { backgroundColor: theme.background },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="friend" options={{ title: '' }} />
        <Stack.Screen name="add-friend" options={{ title: 'Add a friend' }} />
        <Stack.Screen name="edit-profile" options={{ title: 'Edit profile' }} />
        <Stack.Screen name="blocked" options={{ title: 'Blocked people' }} />
        <Stack.Screen name="delete-account" options={{ title: 'Delete account' }} />
      </Stack>
    </LiveProvider>
  );
}
