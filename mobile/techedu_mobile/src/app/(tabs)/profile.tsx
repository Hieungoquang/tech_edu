import { FontAwesome6 } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  EditProfileModal,
  getRoleLabel,
  resolveAvatarUri,
} from '@/components/profile/EditProfileModal';
import { PrimaryButton } from '@/components/ui/common';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';

export default function ProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 640;
  const { user, serverUrl, logout, updateLocalUser } = useAuth();
  const { resolvedColorScheme, t } = useSettings();
  const isDark = resolvedColorScheme === 'dark';

  const [stats, setStats] = useState<{
    enrolledCoursesCount: number;
    completedLessonsCount: number;
    earnedBadgesCount: number;
    certificatesCount: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const loadProfileData = useCallback(
    async (isRefresh = false) => {
      if (!user) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await mobileApi.getMobileProfile();
        if (res?.stats) setStats(res.stats);
        if (res?.user) await updateLocalUser(res.user);
      } catch {
        // Keep existing cached user if offline
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, updateLocalUser]
  );

  useFocusEffect(
    useCallback(() => {
      loadProfileData();
    }, [loadProfileData])
  );

  const handleLogout = () => {
    Alert.alert(t('navLogout'), 'Bạn có chắc muốn đăng xuất khỏi TechEdu? Tiến độ học tập của bạn vẫn được lưu an toàn.', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: t('navLogout'),
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  const avatarUri = resolveAvatarUri(user?.avatarUrl, serverUrl);

  const overviewStats = [
    {
      label: 'Khóa học đã đăng ký',
      value: stats?.enrolledCoursesCount ?? 0,
      icon: 'book-open' as const,
      color: '#1D6FB8',
      bg: '#F0F7FF',
      route: '/(tabs)/courses',
    },
    {
      label: 'Bài học hoàn thành',
      value: stats?.completedLessonsCount ?? 0,
      icon: 'circle-check' as const,
      color: '#16A34A',
      bg: '#F0FDF4',
      route: '/(tabs)/courses',
    },
    {
      label: 'Huy hiệu đã đạt',
      value: stats?.earnedBadgesCount ?? 0,
      icon: 'medal' as const,
      color: '#D97706',
      bg: '#FFFBEB',
      route: '/achievements',
    },
    {
      label: 'Chứng chỉ đã cấp',
      value: stats?.certificatesCount ?? 0,
      icon: 'award' as const,
      color: '#2563EB',
      bg: '#EFF6FF',
      route: '/certificates',
    },
  ];

  const accountItems = [
    {
      title: 'Thông tin cá nhân',
      sub: 'Cập nhật họ tên, số điện thoại và ảnh đại diện',
      icon: 'user-pen' as const,
      color: '#1D6FB8',
      bg: '#F0F7FF',
      onPress: () => setEditOpen(true),
    },
    {
      title: 'Mật khẩu và bảo mật',
      sub: 'Đổi mật khẩu và kiểm tra phương thức đăng nhập',
      icon: 'shield-halved' as const,
      color: '#2563EB',
      bg: '#EFF6FF',
      onPress: () => router.push({ pathname: '/settings', params: { section: 'security' } }),
    },
    {
      title: 'Cài đặt ứng dụng',
      sub: t('settingsMenuSub'),
      icon: 'gear' as const,
      color: '#64748B',
      bg: '#F1F5F9',
      onPress: () => router.push('/settings'),
    },
  ];

  const journeyItems = [
    {
      title: t('navCompetencyProfile'),
      sub: 'Theo dõi điểm năng lực, minh chứng và đề xuất AI',
      icon: 'chart-pie' as const,
      color: '#2563EB',
      bg: '#EFF6FF',
      onPress: () => router.push('/competency-profile'),
    },
    {
      title: t('navAchievements'),
      sub: 'Bộ sưu tập huy hiệu, chuỗi ngày học và điểm XP',
      icon: 'medal' as const,
      color: '#D97706',
      bg: '#FFFBEB',
      onPress: () => router.push('/achievements'),
    },
    {
      title: t('navCertificates'),
      sub: 'Chứng chỉ hoàn thành khóa học và mã xác thực QR',
      icon: 'award' as const,
      color: '#16A34A',
      bg: '#F0FDF4',
      onPress: () => router.push('/certificates'),
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: Math.max(insets.top + 12, 20),
          paddingBottom: 88,
          paddingHorizontal: isCompact ? 12 : 24,
          alignItems: 'center',
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadProfileData(true)} tintColor={Palette.primary} />
        }
      >
        <View style={{ width: '100%', maxWidth: 880, gap: 16 }}>
          {/* Single Page Title + Short Description */}
          <View>
            <Text style={[styles.pageTitle, { color: theme.ink }]}>{t('profileTitle')}</Text>
            <Text style={{ fontSize: 13.5, color: theme.textSecondary, marginTop: 3 }}>
              {t('profileSubtitle')}
            </Text>
          </View>

          {/* Pastel Orange Profile Header */}
          <View
            style={[
              styles.profileHeaderCard,
              {
                backgroundColor: isDark ? '#291A0E' : '#F0F7FF',
                borderColor: isDark ? '#134878' : '#7CC4FA',
              },
            ]}
          >
            <View style={[styles.userRow, isCompact && { flexDirection: 'column', alignItems: 'flex-start' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImg} contentFit="cover" />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: Palette.primary }]}>
                    <Text style={styles.avatarText}>
                      {(user?.fullName || 'K').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}

                <View style={{ flex: 1 }}>
                  <Text style={[styles.userName, { color: isDark ? '#FFFFFF' : '#111111' }]}>
                    {user ? user.fullName : 'Khách (Chưa đăng nhập)'}
                  </Text>
                  <Text style={[styles.userEmail, { color: isDark ? '#BAE0FD' : '#0F385E' }]}>
                    {user ? user.email : 'Đăng nhập để đồng bộ tiến độ học tập'}
                  </Text>
                  {user?.phone ? (
                    <Text style={{ fontSize: 12.5, color: isDark ? '#7CC4FA' : '#134878', marginTop: 2 }}>
                      {user.phone}
                    </Text>
                  ) : null}
                  {user ? (
                    <View style={styles.rolePill}>
                      <Text style={styles.rolePillText}>{getRoleLabel(user.role)}</Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {user ? (
                <Pressable
                  onPress={() => setEditOpen(true)}
                  style={({ pressed }) => [styles.editBtn, { opacity: pressed ? 0.9 : 1 }]}
                >
                  <FontAwesome6 name="pen-to-square" size={13} color="#FFFFFF" solid />
                  <Text style={styles.editBtnText}>{t('editProfile')}</Text>
                </Pressable>
              ) : null}
            </View>

            {!user ? (
              <View style={styles.authBtns}>
                <PrimaryButton
                  title="Đăng nhập"
                  icon="right-to-bracket"
                  onPress={() => router.push('/(auth)/login')}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  title="Đăng ký"
                  variant="outline"
                  onPress={() => router.push('/(auth)/register')}
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
          </View>

          {/* Study Overview */}
          {user ? (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={[styles.groupHeading, { color: theme.text }]}>{t('studyOverview')}</Text>
                {loading && !stats ? <ActivityIndicator size="small" color={Palette.primary} /> : null}
              </View>
              <View style={styles.statsGrid}>
                {overviewStats.map((st) => (
                  <Pressable
                    key={st.label}
                    onPress={() => router.push(st.route as any)}
                    style={({ pressed }) => [
                      styles.statCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                        minWidth: isCompact ? '47%' : 180,
                        opacity: pressed ? 0.9 : 1,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={[styles.statIconWrap, { backgroundColor: st.bg }]}>
                        <FontAwesome6 name={st.icon} size={14} color={st.color} solid />
                      </View>
                      <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text }}>{st.value}</Text>
                    </View>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.textSecondary, marginTop: 8 }}>
                      {st.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {/* Group 1: Account Management */}
          {user ? (
            <View>
              <Text style={[styles.groupHeading, { color: theme.text, marginBottom: 8 }]}>
                {t('accountManagement')}
              </Text>
              <View style={[styles.menuCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                {accountItems.map((item, idx) => (
                  <React.Fragment key={item.title}>
                    {idx > 0 ? <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} /> : null}
                    <Pressable onPress={item.onPress} style={styles.menuItem}>
                      <View style={[styles.menuIcon, { backgroundColor: item.bg }]}>
                        <FontAwesome6 name={item.icon} size={16} color={item.color} solid />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.menuTitle, { color: theme.text }]}>{item.title}</Text>
                        <Text style={[styles.menuSub, { color: theme.textMuted }]}>{item.sub}</Text>
                      </View>
                      <FontAwesome6 name="chevron-right" size={13} color={theme.textMuted} solid />
                    </Pressable>
                  </React.Fragment>
                ))}
              </View>
            </View>
          ) : null}

          {/* Group 2: Learning Journey */}
          <View>
            <Text style={[styles.groupHeading, { color: theme.text, marginBottom: 8 }]}>
              {t('learningJourney')}
            </Text>
            <View style={[styles.menuCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              {journeyItems.map((item, idx) => (
                <React.Fragment key={item.title}>
                  {idx > 0 ? <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} /> : null}
                  <Pressable onPress={item.onPress} style={styles.menuItem}>
                    <View style={[styles.menuIcon, { backgroundColor: item.bg }]}>
                      <FontAwesome6 name={item.icon} size={16} color={item.color} solid />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.menuTitle, { color: theme.text }]}>{item.title}</Text>
                      <Text style={[styles.menuSub, { color: theme.textMuted }]}>{item.sub}</Text>
                    </View>
                    <FontAwesome6 name="chevron-right" size={13} color={theme.textMuted} solid />
                  </Pressable>
                </React.Fragment>
              ))}
            </View>
          </View>

          {/* Logout Button at Bottom */}
          {user ? (
            <Pressable
              onPress={handleLogout}
              style={({ pressed }) => [styles.logoutBtn, { opacity: pressed ? 0.88 : 1 }]}
            >
              <FontAwesome6 name="right-from-bracket" size={15} color="#DC2626" solid />
              <Text style={styles.logoutBtnText}>{t('navLogout')}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <EditProfileModal
        visible={editOpen}
        user={user}
        serverUrl={serverUrl}
        onClose={() => setEditOpen(false)}
        onSaved={async (updated) => {
          await updateLocalUser(updated);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pageTitle: { fontFamily: 'Lexend', fontSize: 24, fontWeight: '900', letterSpacing: -0.3 },
  profileHeaderCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: 64, height: 64, borderRadius: 32 },
  avatarText: { color: '#FFFFFF', fontFamily: 'Lexend', fontSize: 25, fontWeight: '900' },
  userName: { fontFamily: 'Lexend', fontSize: 18, fontWeight: '800' },
  userEmail: { fontFamily: 'Lexend', fontSize: 13, marginTop: 2 },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: '#1D6FB8',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  rolePillText: { color: '#FFFFFF', fontFamily: 'Lexend', fontSize: 11.5, fontWeight: '700' },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  editBtnText: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Lexend', fontSize: 13 },
  authBtns: { flexDirection: 'row', gap: 10, marginTop: 14 },

  groupHeading: { fontFamily: 'Lexend', fontSize: 15.5, fontWeight: '800' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  statIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  menuCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontFamily: 'Lexend', fontSize: 14.5, fontWeight: '700' },
  menuSub: { fontFamily: 'Lexend', fontSize: 12, marginTop: 2, lineHeight: 17 },
  divider: { height: 1, marginLeft: 66 },

  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 4,
  },
  logoutBtnText: { color: '#DC2626', fontFamily: 'Lexend', fontSize: 14.5, fontWeight: '800' },
});
