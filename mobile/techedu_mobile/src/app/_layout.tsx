import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CollapsibleGroupedSidebar } from '@/components/ui/sidebar';
import { Colors, Fonts, Palette } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { SettingsProvider, useSettings } from '@/context/SettingsContext';
import { useResponsive } from '@/hooks/use-responsive';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const { resolvedColorScheme, t } = useSettings();
  const { isTablet } = useResponsive();
  const segments = useSegments();
  const router = useRouter();
  const theme = Colors[resolvedColorScheme];
  const inAuthGroup = segments[0] === '(auth)';
  const showSidebar = isTablet && Boolean(user) && !inAuthGroup;

  const [fontsLoaded, fontError] = useFonts({
    Lexend: require('../../assets/fonts/Lexend.ttf'),
  });
  const appReady = !isLoading && (fontsLoaded || Boolean(fontError));

  useEffect(() => {
    if (appReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [appReady]);

  useEffect(() => {
    if (!appReady) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!user && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (user && inAuthGroup) {
      router.replace('/');
    }
  }, [user, appReady, segments, router]);

  if (!appReady) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.background,
        }}>
        <ActivityIndicator size="large" color={Palette.primary} />
      </View>
    );
  }

  return (
    <ThemeProvider value={resolvedColorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={resolvedColorScheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: theme.background }}>
        {showSidebar ? <CollapsibleGroupedSidebar /> : null}
        <View style={{ flex: 1 }}>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: theme.surface },
              headerTintColor: theme.text,
              headerTitleStyle: { fontFamily: Fonts?.sans, fontWeight: '700' },
              headerShadowVisible: false,
              headerBackTitle: t('back'),
              contentStyle: { backgroundColor: theme.background },
            }}>
            <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)/register" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)/forgot-password" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: t('navHome') }} />
            <Stack.Screen name="course/[id]" options={{ title: 'Chi tiết khóa học' }} />
            <Stack.Screen name="classroom/[id]" options={{ title: 'Chi tiết lớp học' }} />
            <Stack.Screen name="lesson/[id]" options={{ title: 'Bài học' }} />
            <Stack.Screen name="exam/[id]" options={{ title: 'Đánh giá năng lực' }} />
            <Stack.Screen name="ai-tutor" options={{ title: t('navAiTutor') }} />
            <Stack.Screen name="learning-path" options={{ title: 'Lộ trình học tập' }} />
            <Stack.Screen name="competency-profile" options={{ title: 'Hồ sơ năng lực' }} />
            <Stack.Screen name="mistakes" options={{ title: 'Sổ tay lỗi sai' }} />
            <Stack.Screen name="notifications" options={{ title: t('navNotifications') }} />
            <Stack.Screen name="achievements" options={{ title: t('navAchievements') }} />
            <Stack.Screen name="certificates" options={{ title: t('navCertificates') }} />
            <Stack.Screen name="settings" options={{ title: t('settingsTitle') }} />
          </Stack>
        </View>
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
