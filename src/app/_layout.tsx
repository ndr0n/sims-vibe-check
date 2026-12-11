import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ReportProvider } from '@/features/safety/ReportProvider';
import { AuthProvider } from '@/state/AuthProvider';
import { queryClient } from '@/state/queryClient';
import { headingFont } from '@/theme/theme';
import { useIsDark, useTheme } from '@/theme/useTheme';

export default function RootLayout() {
  const theme = useTheme();
  const dark = useIsDark();
  const base = dark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.primary,
      background: theme.background,
      card: theme.surface,
      text: theme.text,
      border: theme.border,
      notification: theme.danger,
    },
  };

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider value={navigationTheme}>
            <ReportProvider>
              <Stack
                screenOptions={{
                  headerShown: false,
                  headerTitleStyle: { fontFamily: headingFont, fontWeight: '700' },
                  headerTintColor: theme.primary,
                  headerBackButtonDisplayMode: 'minimal',
                  contentStyle: { backgroundColor: theme.background },
                }}>
                <Stack.Screen name="(app)" />
                <Stack.Screen name="sign-in" />
                <Stack.Screen name="onboarding" />
                <Stack.Screen name="welcome" />
                <Stack.Screen name="invite" options={{ headerShown: true, title: 'Invite' }} />
                <Stack.Screen name="legal/privacy" options={{ headerShown: true, title: 'Privacy policy' }} />
                <Stack.Screen name="legal/terms" options={{ headerShown: true, title: 'Terms of use' }} />
                <Stack.Screen name="legal/delete-account" options={{ headerShown: true, title: 'Delete your account' }} />
                <Stack.Screen name="+not-found" options={{ headerShown: true, title: 'Not found' }} />
              </Stack>
            </ReportProvider>
            <StatusBar style="auto" />
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
