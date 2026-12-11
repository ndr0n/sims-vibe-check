import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ReportProvider } from '@/features/safety/ReportProvider';
import { AuthProvider } from '@/state/AuthProvider';
import { queryClient } from '@/state/queryClient';
import { fonts, headingFont } from '@/theme/theme';
import { useIsDark, useTheme } from '@/theme/useTheme';

// On phones, keep the launch screen up until the lettering has loaded, so
// text never appears in one typeface and then jumps to another.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const theme = useTheme();
  const dark = useIsDark();
  const [fontsLoaded, fontsError] = useFonts({
    [fonts.body]: Nunito_600SemiBold,
    [fonts.bold]: Nunito_700Bold,
    [fonts.heavy]: Nunito_800ExtraBold,
    [fonts.black]: Nunito_900Black,
  });
  // If the typeface cannot be loaded, carry on with the phone's own.
  const fontsSettled = fontsLoaded || fontsError !== null;
  useEffect(() => {
    if (fontsSettled) SplashScreen.hide();
  }, [fontsSettled]);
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

  // The website never waits here: its pages are prepared ahead of time and
  // must come out the same in the browser.
  if (Platform.OS !== 'web' && !fontsSettled) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider value={navigationTheme}>
            <ReportProvider>
              <Stack
                screenOptions={{
                  headerShown: false,
                  headerTitleStyle: { fontFamily: headingFont, color: theme.text },
                  headerTintColor: theme.primary,
                  headerBackButtonDisplayMode: 'minimal',
                  headerShadowVisible: false,
                  headerStyle: { backgroundColor: theme.backgroundTop },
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
