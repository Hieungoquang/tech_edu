import { FontAwesome6 } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  findUpcomingClassroom,
  formatScheduleInfo,
  getClassroomStatusMeta,
  getClassroomSubjectVisual,
  getPlatformLabel,
  loadSavedReminders,
  resolveClassroomStatus,
  toggleSavedReminder,
} from '@/components/classrooms/classroomUtils';
import { Badge, EmptyState, PrimaryButton } from '@/components/ui/common';
import { MaxContentWidth, Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type { ClassroomItem } from '@/types/api';

type StatusFilter = 'ALL' | 'UPCOMING' | 'LIVE' | 'ENDED';

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả lớp học' },
  { key: 'UPCOMING', label: 'Sắp diễn ra' },
  { key: 'LIVE', label: 'Đang diễn ra' },
  { key: 'ENDED', label: 'Đã kết thúc' },
];

async function openMeetingLink(url?: string | null) {
  if (!url) {
    Alert.alert('Thông báo', 'Lớp học chưa có liên kết phòng họp.');
    return;
  }
  try {
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
      return;
    }
  } catch {
    // fallback
  }
  await WebBrowser.openBrowserAsync(url);
}

export default function OnlineClassroomsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();

  const isLandscape = width > height;
  const isTablet = width >= 768;
  const contentWidth = isTablet ? width - 252 : width;
  const numColumns =
    isTablet && isLandscape && contentWidth >= 820 ? 3 : isTablet ? 2 : 1;
  const horizontalPadding = isTablet ? 22 : 16;

  const [classrooms, setClassrooms] = useState<ClassroomItem[]>([]);
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [reminders, setReminders] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      let list: ClassroomItem[] = [];
      try {
        const res = await mobileApi.getWebClassrooms();
        list = res.classrooms || [];
      } catch {
        list = await mobileApi.getClassrooms();
      }
      setClassrooms(list);
      const saved = await loadSavedReminders();
      setReminders(saved);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Không thể tải danh sách lớp học trực tuyến.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const upcomingClass = useMemo(() => findUpcomingClassroom(classrooms), [classrooms]);

  const filteredClassrooms = useMemo(() => {
    if (filter === 'ALL') return classrooms;
    return classrooms.filter((c) => resolveClassroomStatus(c) === filter);
  }, [classrooms, filter]);

  const handleJoinNow = async (cls: ClassroomItem) => {
    if (!user) {
      Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để tham gia lớp học.');
      return;
    }
    setJoiningId(cls.id);
    try {
      const res = await mobileApi.joinClassroom(cls.id);
      await openMeetingLink(res.meetingUrl || cls.meetingUrl);
    } catch (e: unknown) {
      if (cls.meetingUrl && cls.accessType !== 'PRIVATE' && !cls.isLocked) {
        await openMeetingLink(cls.meetingUrl);
      } else {
        Alert.alert(
          'Không thể tham gia',
          e instanceof Error ? e.message : 'Vui lòng kiểm tra quyền truy cập ở trang chi tiết.'
        );
      }
    } finally {
      setJoiningId(null);
    }
  };

  const handleToggleReminder = async (cls: ClassroomItem) => {
    const next = await toggleSavedReminder(cls.id);
    setReminders(next);
    const active = Boolean(next[cls.id]);
    Alert.alert(
      active ? 'Đã bật nhắc lịch' : 'Đã tắt nhắc lịch',
      active
        ? `Hệ thống sẽ nhắc bạn tham gia lớp "${cls.title}".`
        : `Đã hủy nhắc lịch cho lớp "${cls.title}".`
    );
  };

  const renderUpcomingSection = () => {
    if (!upcomingClass) {
      return (
        <View
          style={[
            styles.upcomingEmpty,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}>
          <FontAwesome6 name="calendar-days" size={18} color={theme.textMuted} solid />
          <View style={{ flex: 1 }}>
            <Text style={[styles.upcomingEmptyTitle, { color: theme.ink }]}>
              Buổi học sắp tới
            </Text>
            <Text style={[styles.upcomingEmptySub, { color: theme.textMuted }]}>
              Hiện chưa có buổi học nào sắp diễn ra.
            </Text>
          </View>
        </View>
      );
    }

    const statusMeta = getClassroomStatusMeta(upcomingClass);
    const visual = getClassroomSubjectVisual(upcomingClass.subject, upcomingClass.title);
    const sched = formatScheduleInfo(upcomingClass);
    const platform = getPlatformLabel(upcomingClass.platform);
    const isReminded = Boolean(reminders[upcomingClass.id]);

    return (
      <View
        style={[
          styles.upcomingCard,
          { backgroundColor: theme.surfaceSoft, borderColor: Palette.primaryBorder },
        ]}>
        <View style={styles.upcomingHeader}>
          <Badge
            label={statusMeta.key === 'LIVE' ? 'Đang diễn ra' : 'Buổi học sắp tới'}
            tone={statusMeta.key === 'LIVE' ? 'primary' : 'warning'}
            icon={statusMeta.key === 'LIVE' ? 'video' : 'clock'}
          />
          <Text style={[styles.upcomingPlatform, { color: Palette.primaryDark }]}>
            {platform}
          </Text>
        </View>

        <View style={styles.upcomingBody}>
          <View style={[styles.subjectBox, { backgroundColor: visual.bg }]}>
            <Image source={visual.image} style={{ width: 28, height: 28 }} contentFit="contain" />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.upcomingTitle, { color: theme.ink }]}>
              {upcomingClass.title}
            </Text>
            <Text style={[styles.upcomingMeta, { color: theme.textSecondary }]}>
              Giảng viên: {upcomingClass.instructorName || 'Giảng viên TechEdu'}
            </Text>
            <Text style={[styles.upcomingMeta, { color: theme.textMuted }]}>
              {sched.dateLabel}
              {sched.timeLabel ? ` · ${sched.timeLabel}` : ''}
            </Text>
          </View>
        </View>

        <View style={styles.upcomingActions}>
          {statusMeta.key === 'LIVE' ? (
            <PrimaryButton
              title="Tham gia ngay"
              icon="video"
              loading={joiningId === upcomingClass.id}
              onPress={() => handleJoinNow(upcomingClass)}
              style={{ flex: 1, minHeight: 40 }}
            />
          ) : (
            <PrimaryButton
              title={isReminded ? 'Đã nhắc lịch' : 'Nhắc lịch'}
              icon="bell"
              variant={isReminded ? 'outline' : 'solid'}
              onPress={() => handleToggleReminder(upcomingClass)}
              style={{ flex: 1, minHeight: 40 }}
            />
          )}
          <PrimaryButton
            title="Xem chi tiết"
            variant="outline"
            onPress={() =>
              router.push({ pathname: '/classroom/[id]', params: { id: String(upcomingClass.id) } })
            }
            style={{ minHeight: 40, paddingHorizontal: 16 }}
          />
        </View>
      </View>
    );
  };

  const renderHeader = () => (
    <View style={{ gap: Spacing.md, marginBottom: Spacing.md }}>
      <View style={{ gap: 4 }}>
        <Text style={[styles.pageTitle, { color: theme.ink }]}>Lớp học trực tuyến</Text>
        <Text style={[styles.pageSub, { color: theme.textSecondary }]}>
          Theo dõi lịch học trực tuyến, nhận nhắc lịch và tham gia phòng học cùng giảng viên.
        </Text>
      </View>

      {renderUpcomingSection()}

      {/* Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[
                styles.filterChip,
                active
                  ? { backgroundColor: Palette.primary, borderColor: Palette.primary }
                  : { backgroundColor: theme.surface, borderColor: theme.border },
              ]}>
              <Text
                style={[
                  styles.filterText,
                  { color: active ? '#FFFFFF' : theme.textSecondary },
                ]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderCard = ({ item: cls }: { item: ClassroomItem }) => {
    const statusMeta = getClassroomStatusMeta(cls);
    const visual = getClassroomSubjectVisual(cls.subject, cls.title);
    const sched = formatScheduleInfo(cls);
    const platform = getPlatformLabel(cls.platform);
    const isCancelled = statusMeta.key === 'CANCELLED';
    const isReminded = Boolean(reminders[cls.id]);

    return (
      <Pressable
        onPress={() =>
          router.push({ pathname: '/classroom/[id]', params: { id: String(cls.id) } })
        }
        style={({ pressed }) => [
          styles.classCard,
          {
            flex: numColumns > 1 ? 1 : undefined,
            backgroundColor: theme.surface,
            borderColor: statusMeta.key === 'LIVE' ? Palette.primary : theme.border,
            opacity: isCancelled ? 0.65 : pressed ? 0.9 : 1,
          },
        ]}>
        {/* Card Header: Subject Icon + Status Badge */}
        <View style={styles.cardTop}>
          <View style={[styles.subjectBoxSmall, { backgroundColor: visual.bg }]}>
            <Image source={visual.image} style={{ width: 22, height: 22 }} contentFit="contain" />
          </View>
          <Badge label={statusMeta.label} tone={statusMeta.tone} />
        </View>

        {/* Class Title (normal case) */}
        <Text style={[styles.cardTitle, { color: theme.ink }]}>{cls.title}</Text>

        {/* Instructor, Schedule, Platform */}
        <View style={styles.cardMetaList}>
          <View style={styles.cardMetaRow}>
            <FontAwesome6 name="chalkboard-user" size={12} color={theme.textMuted} solid />
            <Text style={[styles.cardMetaText, { color: theme.textSecondary }]}>
              {cls.instructorName || 'Giảng viên TechEdu'}
            </Text>
          </View>
          <View style={styles.cardMetaRow}>
            <FontAwesome6 name="calendar-days" size={12} color={theme.textMuted} solid />
            <Text style={[styles.cardMetaText, { color: theme.textMuted }]}>
              {sched.dateLabel}
              {sched.timeLabel ? ` · ${sched.timeLabel}` : ''}
            </Text>
          </View>
          <View style={styles.cardMetaRow}>
            <FontAwesome6 name="video" size={12} color={Palette.primary} solid />
            <Text style={[styles.cardMetaText, { color: theme.textSecondary, fontWeight: '600' }]}>
              {platform}
            </Text>
          </View>
        </View>

        {/* Bottom CTA */}
        <View style={styles.cardFooter}>
          {isCancelled ? (
            <View style={[styles.disabledBtn, { borderColor: theme.border }]}>
              <Text style={{ color: theme.textMuted, fontSize: 13, fontWeight: '600' }}>
                Đã hủy
              </Text>
            </View>
          ) : statusMeta.key === 'LIVE' ? (
            <PrimaryButton
              title="Tham gia ngay"
              icon="video"
              loading={joiningId === cls.id}
              onPress={() => handleJoinNow(cls)}
              style={{ minHeight: 40 }}
            />
          ) : statusMeta.key === 'UPCOMING' ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <PrimaryButton
                title={isReminded ? 'Đã nhắc' : 'Nhắc lịch'}
                icon="bell"
                variant="outline"
                onPress={() => handleToggleReminder(cls)}
                style={{ flex: 1, minHeight: 38 }}
              />
              <PrimaryButton
                title="Chi tiết"
                onPress={() =>
                  router.push({ pathname: '/classroom/[id]', params: { id: String(cls.id) } })
                }
                style={{ flex: 1, minHeight: 38 }}
              />
            </View>
          ) : (
            <PrimaryButton
              title="Xem chi tiết"
              variant="outline"
              onPress={() =>
                router.push({ pathname: '/classroom/[id]', params: { id: String(cls.id) } })
              }
              style={{ minHeight: 38 }}
            />
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <FlatList
        key={`grid-${numColumns}`}
        data={loading && classrooms.length === 0 ? [] : filteredClassrooms}
        keyExtractor={(item) => String(item.id)}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? { gap: 12 } : undefined}
        contentContainerStyle={{
          paddingTop: Math.max(insets.top + 12, 20),
          paddingBottom: isTablet ? 80 : 104,
          paddingHorizontal: horizontalPadding,
          maxWidth: MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
          gap: 12,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadAll(true)}
            tintColor={Palette.primary}
          />
        }
        ListHeaderComponent={renderHeader()}
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={Palette.primary} />
            </View>
          ) : error ? (
            <EmptyState
              icon="triangle-exclamation"
              title="Không tải được lớp học trực tuyến"
              subtitle={error}
              actionLabel="Thử lại"
              onAction={() => loadAll()}
            />
          ) : (
            <EmptyState
              icon="video-slash"
              title="Chưa có lớp học phù hợp"
              subtitle="Thử chọn bộ lọc khác hoặc quay lại sau khi giảng viên mở lớp mới."
            />
          )
        }
        renderItem={renderCard}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontFamily: 'Lexend',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  pageSub: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    lineHeight: 20,
  },
  upcomingEmpty: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  upcomingEmptyTitle: {
    fontFamily: 'Lexend',
    fontSize: 14.5,
    fontWeight: '700',
  },
  upcomingEmptySub: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    marginTop: 2,
  },
  upcomingCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  upcomingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  upcomingPlatform: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '700',
  },
  upcomingBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  subjectBox: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingTitle: {
    fontFamily: 'Lexend',
    fontSize: 16.5,
    fontWeight: '800',
    lineHeight: 22,
  },
  upcomingMeta: {
    fontFamily: 'Lexend',
    fontSize: 13,
    lineHeight: 18,
  },
  upcomingActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  filterText: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '600',
  },
  classCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
    justifyContent: 'space-between',
    minHeight: 218,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subjectBoxSmall: {
    width: 38,
    height: 38,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: 'Lexend',
    fontSize: 15.5,
    fontWeight: '800',
    lineHeight: 21,
  },
  cardMetaList: {
    gap: 5,
    flex: 1,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardMetaText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    flex: 1,
  },
  cardFooter: {
    marginTop: 4,
  },
  disabledBtn: {
    minHeight: 38,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
