import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';

import { AuthProvider, useAuth } from '@/auth/auth-context';
import { useAutoSync } from '@/sync/ride-sync';
import { SettingsProvider, useSettings } from '@/theme/settings-context';
import { fontAssets } from '@/theme/typography';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <ThemedApp />
      </AuthProvider>
    </SettingsProvider>
  );
}

function ThemedApp() {
  const { colors, scheme, ready } = useSettings();
  const { session, ready: authReady } = useAuth();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const loaded = ready && authReady && (fontsLoaded || !!fontError);
  const signedIn = !!session;
  useAutoSync(session?.user.id ?? null); // upload finished rides in the background

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  // Navigation colours follow the app theme, so screen transitions never flash white.
  const navTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accent,
        background: colors.bg,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [scheme, colors]);

  if (!loaded) return null;

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        {/* The app itself — only when signed in */}
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="ride/[id]" />
          <Stack.Screen name="settings" />
          <Stack.Screen
            name="record"
            options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'slide_from_bottom' }}
          />
        </Stack.Protected>
        {/* Sign in / create account — only when signed out */}
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
