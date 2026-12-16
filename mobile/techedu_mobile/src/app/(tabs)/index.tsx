import { FontAwesome6 } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BentoCourseCard,
  BentoTopBar,
} from '@/components/ui/bento-components';
import { Card, EmptyState, PrimaryButton } from '@/components/ui/common';
import { MaxContentWidth, Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type {
  ClassroomItem,
  CourseSummary,
  DashboardData,
  MockExamSummary,
} from '@/types/api';

function getGreetingPrefix(hour: number): string {
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

function formatVietnameseDate(date: Date): string {
  const days = [
    'Chủ nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ];
  const dayName = days[date.getDay()];
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dayName}, ${dd}/${mm}/${date.getFullYear()}`;
}

export default function DashboardScreen() {
  const theme = useTheme();
  const isDark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { width, isTablet, isLargeTablet, isWideContent, columns, statColumns, horizontalPadding } =
    useResponsive();

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [exams, setExams] = useState<MockExamSummary[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [dashRes, coursesRes, examsRes] = await Promise.all([
        mobileApi.getDashboard(),
        mobileApi.getCourses(),
        mobileApi.getExams(),
      ]);
      setDashboard(dashRes);
      setCourses(coursesRes);
      setExams(examsRes);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Không thể tải dữ liệu trang chủ.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const greetingInfo = useMemo(() => {
    const now = new Date();
    const displayName = user?.fullName || user?.userName || 'Học viên';
    return {
      title: `${getGreetingPrefix(now.getHours())}, ${displayName}`,
      date: formatVietnameseDate(now),
    };
  }, [user]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    courses.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return ['all', ...Array.from(set)];
  }, [courses]);

  const filteredCourses = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (selectedCategory !== 'all' && c.category !== selectedCategory) return false;
      if (
        kw &&
        !c.title.toLowerCase().includes(kw) &&
        !c.category.toLowerCase().includes(kw) &&
        !c.instructor.toLowerCase().includes(kw)
      ) {
        return false;
      }
      return true;
    });
  }, [courses, search, selectedCategory]);

  // Active courses (enrolled first) for horizontal swipeable carousel
  const topCourses = useMemo(() => {
    return [
      ...filteredCourses.filter((c) => c.enrolled),
      ...filteredCourses.filter((c) => !c.enrolled),
    ];
  }, [filteredCourses]);

  const upcomingClassrooms: ClassroomItem[] = useMemo(
    () => (dashboard?.upcomingClassrooms ?? []).slice(0, 2),
    [dashboard]
  );

  const readyExams: MockExamSummary[] = useMemo(() => exams.slice(0, 4), [exams]);

  const enrolledCount =
    dashboard?.enrolledCount ?? courses.filter((c) => c.enrolled).length;
  const completedLessonsCount = dashboard?.completedLessonsCount ?? 0;
  const examCount = dashboard?.examCount ?? 0;
  const xpValue = dashboard?.xp ?? 0;
  const levelValue = dashboard?.level ?? 1;
  const streakValue = dashboard?.streak ?? 0;

  const cardWidthPercent = columns === 3 ? '31.9%' : columns === 2 ? '48.6%' : '100%';
  const statWidthPercent = statColumns === 4 ? '23.8%' : '48.2%';
  const xpSubtitle = dashboard
    ? `Cấp ${levelValue} · ${xpValue} XP${streakValue > 0 ? ` · 🔥${streakValue}` : ''}`
    : undefined;

  const handleOpenClassroom = (cls: ClassroomItem) => {
    if (cls.meetingUrl) {
      WebBrowser.openBrowserAsync(cls.meetingUrl).catch(() =>
        Alert.alert('Lỗi', 'Không thể mở liên kết lớp học.')
      );
    } else {
      router.replace('/(tabs)/classrooms');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: Math.max(insets.top + 14, 22),
          paddingBottom: isTablet ? 36 : 90,
          paddingHorizontal: horizontalPadding,
          alignItems: 'center',
        }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={Palette.orange}
          />
        }>
        <View style={{ width: '100%', maxWidth: MaxContentWidth }}>
          {/* 1. Top Bar: Greeting + Date | Pill Search | Bell + User */}
          <BentoTopBar
            greetingTitle={greetingInfo.title}
            greetingDate={greetingInfo.date}
            searchValue={search}
            onSearchChange={setSearch}
            onSearchSubmit={() => {
              if (search.trim()) router.replace('/(tabs)/courses');
            }}
            unreadNotifications={dashboard?.unreadNotifications ?? 0}
            subtitle={xpSubtitle}
          />

          {/* 4-Card Compact Stats Row */}
          <View style={styles.statsGrid}>
            <Pressable
              onPress={() => router.replace('/(tabs)/courses')}
              style={({ pressed }) => [
                styles.statCard,
                {
                  width: statWidthPercent,
                  backgroundColor: theme.surfaceSoft,
                  borderColor: theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <View style={[styles.statIconBox, { backgroundColor: isDark ? '#292524' : '#111111' }]}>
                <FontAwesome6 name="book-open" size={16} color="#4A9DEC" solid />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statValue, { color: theme.ink }]}>{enrolledCount}</Text>
                <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                  Khóa đang học
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.replace('/(tabs)/courses')}
              style={({ pressed }) => [
                styles.statCard,
                {
                  width: statWidthPercent,
                  backgroundColor: theme.surfaceSoft,
                  borderColor: theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <View style={[styles.statIconBox, { backgroundColor: '#E0EFFE' }]}>
                <FontAwesome6 name="list-check" size={16} color="#1D6FB8" solid />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statValue, { color: theme.ink }]}>{completedLessonsCount}</Text>
                <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                  Bài đã hoàn thành
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push('/achievements')}
              style={({ pressed }) => [
                styles.statCard,
                {
                  width: statWidthPercent,
                  backgroundColor: theme.surfaceSoft,
                  borderColor: theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <View style={[styles.statIconBox, { backgroundColor: '#FEF3C7' }]}>
                <FontAwesome6 name="award" size={16} color="#D97706" solid />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statValue, { color: theme.ink }]}>{examCount}</Text>
                <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                  Đề thi đã làm
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push('/achievements')}
              style={({ pressed }) => [
                styles.statCard,
                {
                  width: statWidthPercent,
                  backgroundColor: isDark ? '#292524' : '#F0F7FF',
                  borderColor: '#4A9DEC',
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <View style={[styles.statIconBox, { backgroundColor: '#4A9DEC' }]}>
                <FontAwesome6 name="trophy" size={16} color="#111111" solid />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statValue, { color: theme.ink }]}>{xpValue} XP</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                  <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                    Cấp {levelValue}{streakValue > 0 ? ' ·' : ' · Thành tích'}
                  </Text>
                  {streakValue > 0 ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <FontAwesome6 name="fire" size={11} color="#1D6FB8" solid />
                      <Text style={[styles.statLabel, { color: '#1D6FB8', fontWeight: '700' }]}>
                        {streakValue}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          </View>

          {/* Error Banner */}
          {error ? (
            <Card
              style={{
                backgroundColor: theme.dangerSoft,
                borderColor: theme.danger,
                marginBottom: Spacing.lg,
              }}>
              <View style={styles.errorRow}>
                <FontAwesome6 name="triangle-exclamation" size={18} color={theme.danger} solid />
                <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
              </View>
              <View style={styles.errorActions}>
                <PrimaryButton
                  title="Thử lại"
                  onPress={() => loadData()}
                  variant="outline"
                  style={{ minHeight: 38 }}
                />
                <PrimaryButton
                  title="Cài đặt Server"
                  onPress={() => router.push('/settings')}
                  variant="ghost"
                  style={{ minHeight: 38 }}
                />
              </View>
            </Card>
          ) : null}

          {loading && courses.length === 0 ? (
            <View style={styles.loaderWrap}>
              <ActivityIndicator size="large" color={Palette.orange} />
              <Text style={[styles.loaderText, { color: theme.textMuted }]}>
                Đang tải bảng điều khiển học tập...
              </Text>
            </View>
          ) : (
            <>
              {/* 2. Middle Section: Single Row of Active Courses (Max 3) */}
              <View
                style={[
                  styles.coursesHeader,
                  !isWideContent && { flexDirection: 'column', alignItems: 'flex-start' },
                ]}>
                <View style={styles.coursesTitleRow}>
                  <Text style={[styles.sectionTitle, { color: theme.ink }]}>Khóa học của tôi</Text>
                  <Pressable
                    onPress={() => router.replace('/(tabs)/courses')}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      opacity: pressed ? 0.7 : 1,
                    })}>
                    <Text style={styles.viewAllLink}>Xem tất cả</Text>
                    <FontAwesome6 name="arrow-right" size={12} color={Palette.primaryDark} solid />
                  </Pressable>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterPillsRow}>
                  {categories.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => setSelectedCategory(cat)}
                        style={[
                          styles.filterPill,
                          active
                            ? { backgroundColor: Palette.blue, borderColor: Palette.blue }
                            : { backgroundColor: theme.surface, borderColor: theme.border },
                        ]}>
                        <Text
                          style={[
                            styles.filterPillText,
                            { color: active ? '#FFFFFF' : theme.ink },
                          ]}>
                          {cat === 'all' ? 'Tất cả' : cat}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {topCourses.length === 0 ? (
                <Card style={{ marginBottom: Spacing.xl }}>
                  <EmptyState
                    icon="folder-open"
                    title="Chưa có khóa học phù hợp"
                    subtitle="Thử xóa từ khóa tìm kiếm hoặc chọn danh mục khác."
                    actionLabel="Xem tất cả"
                    onAction={() => {
                      setSearch('');
                      setSelectedCategory('all');
                    }}
                  />
                </Card>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  decelerationRate="fast"
                  contentContainerStyle={styles.coursesCarousel}>
                  {topCourses.map((course, idx) => (
                    <BentoCourseCard
                      key={course.id}
                      course={course}
                      colorIndex={idx}
                      style={{
                        width: isTablet ? 310 : Math.min(310, Math.max(255, width - horizontalPadding * 2 - 28)),
                      }}
                      onPress={() =>
                        router.push({
                          pathname: '/course/[id]',
                          params: { id: String(course.id) },
                        })
                      }
                    />
                  ))}
                </ScrollView>
              )}

              {/* 3. Upcoming Live Classrooms & Practice Exams */}
              <View style={styles.bottomBento}>
                <View
                  style={[
                    styles.schedulePanel,
                    { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                  ]}>
                  <View style={styles.panelHeader}>
                    <View style={styles.panelTitleGroup}>
                      <View style={styles.panelBadgeIcon}>
                        <FontAwesome6 name="calendar-days" size={15} color="#4A9DEC" solid />
                      </View>
                      <Text style={[styles.panelTitle, { color: theme.ink }]}>
                        Lớp trực tuyến &amp; Đề thi thử
                      </Text>
                    </View>
                    <Pressable onPress={() => router.replace('/(tabs)/classrooms')}>
                      <Text style={styles.viewAllLink}>Xem lớp học</Text>
                    </Pressable>
                  </View>

                  {upcomingClassrooms.length === 0 && readyExams.length === 0 ? (
                    <EmptyState
                      icon="calendar-days"
                      title="Chưa có lịch học hay đề thi nào"
                      subtitle="Bạn có thể khám phá thêm các lớp học trực tuyến đang diễn ra."
                      actionLabel="Xem lớp học"
                      onAction={() => router.replace('/(tabs)/classrooms')}
                    />
                  ) : (
                    <View style={{ gap: 10 }}>
                      {/* Live / Upcoming Classrooms */}
                      {upcomingClassrooms.map((cls) => {
                        const isLive = cls.status === 'LIVE';
                        return (
                          <Pressable
                            key={`cls-${cls.id}`}
                            onPress={() => handleOpenClassroom(cls)}
                            style={({ pressed }) => [
                              styles.activityRow,
                              {
                                backgroundColor: theme.surface,
                                borderColor: isLive ? '#4A9DEC' : theme.border,
                                opacity: pressed ? 0.85 : 1,
                              },
                            ]}>
                            <View
                              style={[
                                styles.activityIcon,
                                { backgroundColor: isLive ? '#4A9DEC' : '#111111' },
                              ]}>
                              <FontAwesome6
                                name="video"
                                size={16}
                                color={isLive ? '#111111' : '#4A9DEC'}
                                solid
                              />
                            </View>
                            <View style={{ flex: 1, gap: 3 }}>
                              <View style={styles.activityTagRow}>
                                <View
                                  style={[
                                    styles.miniTag,
                                    { backgroundColor: isLive ? '#FEE2E2' : '#E0EFFE' },
                                  ]}>
                                  <Text
                                    style={[
                                      styles.miniTagText,
                                      { color: isLive ? '#DC2626' : '#165996' },
                                    ]}>
                                    {isLive ? '● ĐANG LIVE' : 'LỚP TRỰC TUYẾN'}
                                  </Text>
                                </View>
                                {cls.scheduleText ? (
                                  <Text
                                    style={[styles.activityMetaSmall, { color: theme.textMuted }]}>
                                    {cls.scheduleText}
                                  </Text>
                                ) : null}
                              </View>
                              <Text
                                style={[styles.activityTitle, { color: theme.ink }]}>
                                {cls.title}
                              </Text>
                              <Text
                                style={[styles.activitySub, { color: theme.textMuted }]}>
                                GV: {cls.instructorName || 'Giảng viên TechEdu'}
                              </Text>
                            </View>
                            <View style={styles.joinBtn}>
                              <Text style={styles.joinBtnText}>Vào lớp</Text>
                            </View>
                          </Pressable>
                        );
                      })}

                      {/* Ready Mock Exams */}
                      {readyExams.map((ex) => (
                        <Pressable
                          key={`ex-${ex.id}`}
                          onPress={() =>
                            router.push({ pathname: '/exam/[id]', params: { id: String(ex.id) } })
                          }
                          style={({ pressed }) => [
                            styles.activityRow,
                            {
                              backgroundColor: theme.surface,
                              borderColor: theme.border,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}>
                          <View
                            style={[
                              styles.activityIcon,
                              { backgroundColor: isDark ? '#292524' : '#F0F7FF' },
                            ]}>
                            <FontAwesome6 name="file-lines" size={16} color="#2B84D8" solid />
                          </View>
                          <View style={{ flex: 1, gap: 3 }}>
                            <View style={styles.activityTagRow}>
                              <View style={[styles.miniTag, { backgroundColor: isDark ? '#292524' : '#F3F4F6' }]}>
                                <Text style={[styles.miniTagText, { color: theme.textSecondary }]}>
                                  {ex.category || 'ĐỀ THI THỬ'}
                                </Text>
                              </View>
                              <Text style={[styles.activityMetaSmall, { color: theme.textMuted }]}>
                                {ex.totalQuestions} câu · {ex.durationMinutes} phút
                              </Text>
                            </View>
                            <Text
                              style={[styles.activityTitle, { color: theme.ink }]}>
                              {ex.title}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.examBtn,
                              { backgroundColor: isDark ? '#4A9DEC' : '#111111' },
                            ]}>
                            <Text
                              style={[
                                styles.examBtnText,
                                { color: isDark ? '#111111' : '#FFFFFF' },
                              ]}>
                              Thi ngay
                            </Text>
                          </View>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>

                {/* Quick Links: Achievements & Certificates */}
                <View
                  style={{
                    flexDirection: isWideContent ? 'row' : 'column',
                    gap: 10,
                  }}>
                  <Pressable
                    onPress={() => router.push('/achievements')}
                    style={({ pressed }) => [
                      styles.lbPrimaryBtn,
                      {
                        flex: isWideContent ? 1 : undefined,
                        backgroundColor: isDark ? '#4A9DEC' : '#111111',
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}>
                    <FontAwesome6
                      name="medal"
                      size={15}
                      color={isDark ? '#111111' : '#4A9DEC'}
                      solid
                    />
                    <Text
                      style={[
                        styles.lbPrimaryBtnText,
                        { color: isDark ? '#111111' : '#FFFFFF' },
                      ]}>
                      Xem Thành tích &amp; Huy hiệu
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push('/certificates')}
                    style={({ pressed }) => [
                      styles.lbSecondaryBtn,
                      {
                        flex: isWideContent ? 1 : undefined,
                        backgroundColor: theme.surfaceSoft,
                        borderWidth: 1,
                        borderColor: theme.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}>
                    <FontAwesome6
                      name="award"
                      size={15}
                      color={isDark ? '#FFFFFF' : '#111111'}
                      solid
                    />
                    <Text
                      style={[
                        styles.lbSecondaryBtnText,
                        { color: isDark ? '#FFFFFF' : '#111111' },
                      ]}>
                      Chứng chỉ của tôi
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Học tập thông minh AI (Gọn trên Phone, 3 cột trên Tablet) */}
              <View style={{ marginTop: 22 }}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: theme.text, marginBottom: 10 }}>
                  Học tập thông minh (AI)
                </Text>
                <View style={{ flexDirection: isWideContent ? 'row' : 'column', gap: 12 }}>
                  {[
                    { title: 'Lộ trình học tập', sub: 'Timeline cá nhân hóa LLM + RAG', icon: 'route' as const, route: '/learning-path', color: '#2B84D8' },
                    { title: 'Hồ sơ năng lực', sub: 'Phân tích kỹ năng đa nguồn', icon: 'chart-pie' as const, route: '/competency-profile', color: '#2563EB' },
                    { title: 'Sổ tay lỗi sai', sub: 'Ôn tập & giải thích lỗi thông minh', icon: 'book-medical' as const, route: '/mistakes', color: '#1D6FB8' },
                  ].map((item) => (
                    <Pressable
                      key={item.route}
                      onPress={() => router.push(item.route as any)}
                      style={({ pressed }) => ({
                        flex: isWideContent ? 1 : undefined,
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                        borderWidth: 1,
                        borderRadius: Radius.lg,
                        padding: 14,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        opacity: pressed ? 0.85 : 1,
                      })}>
                      <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: `${item.color}18`, alignItems: 'center', justifyContent: 'center' }}>
                        <FontAwesome6 name={item.icon} size={18} color={item.color} solid />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '800', fontSize: 14.5, color: theme.text }}>{item.title}</Text>
                        <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>{item.sub}</Text>
                      </View>
                      <FontAwesome6 name="chevron-right" size={14} color={theme.textSecondary} solid />
                    </Pressable>
                  ))}
                </View>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  statIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontFamily: 'Lexend',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statLabel: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 13,
    lineHeight: 19,
  },
  errorActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: Spacing.sm,
  },
  loaderWrap: {
    alignItems: 'center',
    paddingVertical: 70,
    gap: 12,
  },
  loaderText: {
    fontFamily: 'Lexend',
    fontSize: 14,
  },
  coursesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: Spacing.md,
  },
  coursesTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 14,
  },
  sectionTitle: {
    fontFamily: 'Lexend',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  filterPillsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  filterPillText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '600',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: Spacing.lg,
  },
  coursesCarousel: {
    flexDirection: 'row',
    gap: 14,
    paddingRight: 4,
    marginBottom: Spacing.lg,
  },
  bottomBento: {
    gap: 14,
  },
  schedulePanel: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  panelTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  panelBadgeIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: {
    fontFamily: 'Lexend',
    fontSize: 17.5,
    fontWeight: '800',
  },
  viewAllLink: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '700',
    color: Palette.orange,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  miniTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  miniTagText: {
    fontFamily: 'Lexend',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  activityMetaSmall: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '600',
  },
  activityTitle: {
    fontFamily: 'Lexend',
    fontSize: 14.5,
    fontWeight: '700',
  },
  activitySub: {
    fontFamily: 'Lexend',
    fontSize: 12,
  },
  joinBtn: {
    backgroundColor: '#4A9DEC',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  joinBtnText: {
    color: '#111111',
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '800',
  },
  examBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  examBtnText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '800',
  },
  // Right Column: Top 5 Leaderboard Card
  leaderboardCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    justifyContent: 'space-between',
    gap: 16,
  },
  lbHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  lbEyebrow: {
    fontFamily: 'Lexend',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  lbTitle: {
    fontFamily: 'Lexend',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },
  myRankPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  myRankText: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '800',
  },
  lbEmpty: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  lbEmptyText: {
    fontFamily: 'Lexend',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  lbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '800',
  },
  lbName: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '700',
  },
  lbSub: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '500',
  },
  lbXp: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '800',
  },
  lbActions: {
    gap: 8,
    marginTop: 4,
  },
  lbPrimaryBtn: {
    height: 44,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  lbPrimaryBtnText: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '800',
  },
  lbSecondaryBtn: {
    height: 40,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  lbSecondaryBtnText: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '700',
  },
});
