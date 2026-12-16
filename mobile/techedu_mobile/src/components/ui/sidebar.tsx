import { FontAwesome6 } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TechEduBrand } from '@/components/ui/web-components';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { type TranslationKey, useSettings } from '@/context/SettingsContext';
import { useTheme } from '@/hooks/use-theme';

interface SidebarNavItem {
  id: string;
  labelKey: TranslationKey;
  icon: string;
  href:
    | '/'
    | '/(tabs)/courses'
    | '/(tabs)/classrooms'
    | '/(tabs)/profile'
    | '/ai-tutor'
    | '/learning-path'
    | '/competency-profile'
    | '/mistakes'
    | '/achievements'
    | '/certificates'
    | '/settings';
  matchPrefix: string;
}

const SIDEBAR_GROUPS: { titleKey: TranslationKey; items: SidebarNavItem[] }[] = [
  {
    titleKey: 'groupLearning',
    items: [
      { id: 'index', labelKey: 'navHome', icon: 'house', href: '/', matchPrefix: '/' },
      { id: 'courses', labelKey: 'navCourses', icon: 'book-open', href: '/(tabs)/courses', matchPrefix: '/courses' },
      { id: 'learning-path', labelKey: 'navLearningPath', icon: 'route', href: '/learning-path', matchPrefix: '/learning-path' },
      { id: 'competency-profile', labelKey: 'navCompetencyProfile', icon: 'chart-pie', href: '/competency-profile', matchPrefix: '/competency-profile' },
      { id: 'mistakes', labelKey: 'navMistakes', icon: 'book-medical', href: '/mistakes', matchPrefix: '/mistakes' },
      { id: 'classrooms', labelKey: 'navClassrooms', icon: 'video', href: '/(tabs)/classrooms', matchPrefix: '/classrooms' },
    ],
  },
  {
    titleKey: 'groupSupport',
    items: [
      { id: 'achievements', labelKey: 'navAchievements', icon: 'medal', href: '/achievements', matchPrefix: '/achievements' },
      { id: 'certificates', labelKey: 'navCertificates', icon: 'award', href: '/certificates', matchPrefix: '/certificates' },
    ],
  },
  {
    titleKey: 'groupSystem',
    items: [
      { id: 'profile', labelKey: 'navProfile', icon: 'user', href: '/(tabs)/profile', matchPrefix: '/profile' },
      { id: 'settings', labelKey: 'navSettings', icon: 'gear', href: '/settings', matchPrefix: '/settings' },
    ],
  },
];

export function CollapsibleGroupedSidebar() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useSettings();
  const [collapsed, setCollapsed] = useState(false);

  const isActive = (matchPrefix: string) => {
    if (matchPrefix === '/') return pathname === '/' || pathname === '/index';
    if (matchPrefix === '/courses') {
      return (
        pathname.startsWith('/courses') ||
        pathname.startsWith('/course/') ||
        pathname.startsWith('/lesson/')
      );
    }
    if (matchPrefix === '/classrooms') {
      return pathname.startsWith('/classrooms') || pathname.startsWith('/classroom/');
    }
    return pathname.startsWith(matchPrefix);
  };

  const handleNavigate = (item: SidebarNavItem) => {
    if (isActive(item.matchPrefix) && pathname === item.matchPrefix) return;
    router.navigate(item.href as any);
  };

  const initial = (user?.fullName || user?.userName || 'U').charAt(0).toUpperCase();
  const roleLabel =
    user?.role === 'ADMIN'
      ? 'Quản trị viên'
      : user?.role === 'INSTRUCTOR'
        ? 'Giảng viên'
        : 'Học viên';

  return (
    <View
      style={[
        styles.sidebar,
        {
          width: collapsed ? 76 : 252,
          backgroundColor: theme.sidebar,
          borderRightColor: theme.border,
          paddingTop: Math.max(insets.top + Spacing.md, Spacing.lg),
          paddingBottom: Math.max(insets.bottom + Spacing.md, Spacing.lg),
        },
      ]}>
      {/* Brand (nhấn vào logo để thu gọn / mở rộng thanh menu) */}
      <View
        style={[
          styles.sidebarTop,
          collapsed && styles.sidebarTopCollapsed,
          { borderBottomColor: theme.borderSubtle },
        ]}>
        {collapsed ? (
          <Pressable
            onPress={() => setCollapsed(false)}
            accessibilityLabel="Mở rộng thanh menu"
            style={({ pressed }) => [
              styles.compactLogo,
              { opacity: pressed ? 0.8 : 1 },
            ]}>
            <FontAwesome6 name="graduation-cap" size={18} color="#FFFFFF" solid />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => setCollapsed(true)}
            accessibilityLabel="Thu gọn thanh menu"
            style={({ pressed }) => [
              { flex: 1, opacity: pressed ? 0.8 : 1 },
            ]}>
            <TechEduBrand compact />
          </Pressable>
        )}
      </View>

      {/* Grouped Navigation */}
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingVertical: Spacing.md, gap: Spacing.lg }}>
        {SIDEBAR_GROUPS.map((group) => (
          <View key={group.titleKey} style={{ gap: Spacing.xs }}>
            {!collapsed ? (
              <Text style={[styles.groupTitle, { color: theme.textMuted }]}>
                {t(group.titleKey)}
              </Text>
            ) : (
              <View style={[styles.collapsedDivider, { backgroundColor: theme.borderSubtle }]} />
            )}

            {group.items.map((item) => {
              const active = isActive(item.matchPrefix);
              const label = t(item.labelKey);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => handleNavigate(item)}
                  accessibilityLabel={label}
                  style={({ pressed }) => [
                    styles.navItem,
                    collapsed && styles.navItemCollapsed,
                    active && { backgroundColor: theme.primarySoft },
                    { opacity: pressed ? 0.8 : 1 },
                  ]}>
                  <FontAwesome6
                    name={item.icon}
                    size={17}
                    color={active ? Palette.primary : theme.textSecondary}
                    solid
                  />
                  {!collapsed ? (
                    <Text
                      style={[
                        styles.navLabel,
                        { color: active ? Palette.primary : theme.textSecondary },
                        active && { fontWeight: '700' },
                      ]}>
                      {label}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      {/* Footer: User Card */}
      <View style={[styles.sidebarFooter, { borderTopColor: theme.borderSubtle }]}>
        {user ? (
          <Pressable
            onPress={() => router.navigate('/(tabs)/profile')}
            accessibilityLabel={user.fullName || user.userName}
            style={({ pressed }) => [
              styles.userRow,
              collapsed && styles.userRowCollapsed,
              { backgroundColor: theme.surfaceSoft, opacity: pressed ? 0.85 : 1 },
            ]}>
            <View style={styles.userAvatar}>
              <Text style={styles.userAvatarText}>{initial}</Text>
            </View>
            {!collapsed ? (
              <View style={{ flex: 1 }}>
                <Text style={[styles.userName, { color: theme.ink }]}>
                  {user.fullName || user.userName}
                </Text>
                <Text style={[styles.userRole, { color: theme.textMuted }]}>
                  {roleLabel}
                </Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    borderRightWidth: 1,
    paddingHorizontal: Spacing.md,
  },
  sidebarTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.lg,
    borderBottomWidth: 1,
    gap: Spacing.sm,
  },
  sidebarTopCollapsed: {
    justifyContent: 'center',
  },
  compactLogo: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: {
    fontFamily: 'Lexend',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.xs,
  },
  collapsedDivider: {
    height: 1,
    marginHorizontal: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
  },
  navItemCollapsed: {
    justifyContent: 'center',
    paddingHorizontal: 0,
  },
  navLabel: {
    fontFamily: 'Lexend',
    fontSize: 14.5,
    fontWeight: '600',
    flex: 1,
  },
  sidebarFooter: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    gap: Spacing.sm,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  userRowCollapsed: {
    justifyContent: 'center',
    paddingHorizontal: 0,
  },
  userAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 15,
    fontWeight: '800',
  },
  userName: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '700',
  },
  userRole: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
  },
});
