import { FontAwesome6 } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { ClippyFloatingLauncher } from '@/components/ui/clippy-launcher';
import { Fonts, Palette } from '@/constants/theme';
import { type TranslationKey, useSettings } from '@/context/SettingsContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';

type TabRouteName = 'index' | 'courses' | 'classrooms' | 'profile';

const PHONE_TABS: {
  name: TabRouteName;
  labelKey: TranslationKey;
  icon: string;
}[] = [
  { name: 'index', labelKey: 'navHome', icon: 'house' },
  { name: 'courses', labelKey: 'navCourses', icon: 'book-open' },
  { name: 'classrooms', labelKey: 'navClassrooms', icon: 'video' },
  { name: 'profile', labelKey: 'navProfile', icon: 'user' },
];

export default function TabsLayout() {
  const theme = useTheme();
  const { t } = useSettings();
  const { isTablet } = useResponsive();

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={styles.content}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: Palette.primary,
            tabBarInactiveTintColor: theme.textMuted,
            tabBarStyle: isTablet
              ? { display: 'none' }
              : {
                  backgroundColor: theme.tabBar,
                  borderTopColor: theme.border,
                  borderTopWidth: 1,
                  height: 64,
                  paddingBottom: 8,
                  paddingTop: 6,
                },
            tabBarLabelStyle: {
              fontFamily: Fonts?.sans,
              fontSize: 11,
              fontWeight: '600',
            },
          }}>
          {PHONE_TABS.map((item) => (
            <Tabs.Screen
              key={item.name}
              name={item.name}
              options={{
                title: t(item.labelKey),
                tabBarIcon: ({ focused, size }) => (
                  <FontAwesome6
                    name={item.icon}
                    size={Math.max(18, size - 4)}
                    color={focused ? Palette.primary : theme.textMuted}
                    solid
                  />
                ),
              }}
            />
          ))}
        </Tabs>

        <ClippyFloatingLauncher />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
