import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BentoCourseCard, BentoTopBar } from '@/components/ui/bento-components';
import { EmptyState } from '@/components/ui/common';
import { WebCoursePreviewModal } from '@/components/ui/web-components';
import { MaxContentWidth, Palette, Radius, Spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type { CourseSummary } from '@/types/api';

export default function CoursesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isTablet, columns, horizontalPadding } = useResponsive();

  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [onlyEnrolled, setOnlyEnrolled] = useState(false);
  const [previewCourse, setPreviewCourse] = useState<CourseSummary | null>(null);

  const loadCourses = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await mobileApi.getCourses();
      setCourses(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Không thể tải danh sách khóa học.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCourses();
    }, [loadCourses])
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    courses.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return ['all', ...Array.from(set)];
  }, [courses]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (onlyEnrolled && !c.enrolled) return false;
      if (selectedCategory !== 'all' && c.category !== selectedCategory) return false;
      if (
        kw &&
        !c.title.toLowerCase().includes(kw) &&
        !c.description.toLowerCase().includes(kw) &&
        !c.instructor.toLowerCase().includes(kw)
      ) {
        return false;
      }
      return true;
    });
  }, [courses, search, selectedCategory, onlyEnrolled]);

  const cardWidthPercent = columns === 3 ? '31.9%' : columns === 2 ? '48.6%' : '100%';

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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadCourses(true)}
            tintColor={Palette.orange}
          />
        }>
        <View style={{ width: '100%', maxWidth: MaxContentWidth }}>
          <BentoTopBar searchValue={search} onSearchChange={setSearch} />

          {/* Header & Filter Pills */}
          <View
            style={[
              styles.headerRow,
              !isTablet && { flexDirection: 'column', alignItems: 'flex-start' },
            ]}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: theme.ink }]}>Tất cả khóa học</Text>
              <Pressable
                onPress={() => setOnlyEnrolled((v) => !v)}
                style={[
                  styles.enrolledChip,
                  onlyEnrolled
                    ? { backgroundColor: Palette.orange, borderColor: Palette.orange }
                    : { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                ]}>
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: onlyEnrolled ? '#FFFFFF' : theme.textSecondary,
                  }}>
                  Đang học
                </Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}>
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setSelectedCategory(cat)}
                    style={[
                      styles.chip,
                      active
                        ? { backgroundColor: Palette.blue, borderColor: Palette.blue }
                        : { backgroundColor: theme.surface, borderColor: Palette.blue },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? '#FFFFFF' : Palette.blue },
                      ]}>
                      {cat === 'all' ? 'Tất cả' : cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {loading && courses.length === 0 ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={Palette.blue} />
            </View>
          ) : error ? (
            <EmptyState
              icon="triangle-exclamation"
              title="Không tải được khóa học"
              subtitle={error}
              actionLabel="Thử lại"
              onAction={() => loadCourses()}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon="magnifying-glass"
              title="Không tìm thấy khóa học phù hợp"
              subtitle="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc danh mục."
              actionLabel="Xóa bộ lọc"
              onAction={() => {
                setSearch('');
                setSelectedCategory('all');
                setOnlyEnrolled(false);
              }}
            />
          ) : (
            <View style={styles.grid}>
              {filtered.map((course, idx) => (
                <BentoCourseCard
                  key={course.id}
                  course={course}
                  colorIndex={idx}
                  style={{ width: cardWidthPercent }}
                  onPress={() => setPreviewCourse(course)}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <WebCoursePreviewModal
        course={previewCourse}
        onClose={() => setPreviewCourse(null)}
        onStartLearning={(c) => {
          setPreviewCourse(null);
          router.push({ pathname: '/course/[id]', params: { id: String(c.id) } });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    marginBottom: Spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: 'Lexend',
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  enrolledChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '600',
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
});
