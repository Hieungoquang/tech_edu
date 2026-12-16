import { FontAwesome6 } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChapterAccordionList } from '@/components/learning/ChapterAccordionList';
import { LessonAiPanel } from '@/components/learning/LessonAiPanel';
import { LessonWorkspaceTabs } from '@/components/learning/LessonWorkspaceTabs';
import { ClippyFloatingLauncher } from '@/components/ui/clippy-launcher';
import {
  Badge,
  Card,
  EmptyState,
  PrimaryButton,
  ProgressBar,
} from '@/components/ui/common';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type { CourseDetail, LessonItem } from '@/types/api';

export default function CourseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const courseId = Number(id);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();

  const isLandscape = width > height;
  const isTablet = width >= 768;
  const isLandscapeTablet = isTablet && isLandscape && width >= 900;

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<LessonItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Workspace UI controls
  const [listCollapsed, setListCollapsed] = useState(false);
  const [fullscreenMode, setFullscreenMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const loadCourse = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await mobileApi.getCourseDetail(courseId);
      setCourse(data);
      setSelectedLesson((prev) => {
        if (prev) {
          const updated = data.lessons.find((l) => l.id === prev.id);
          if (updated) return updated;
        }
        return data.lessons.find((l) => !l.completed) ?? data.lessons[0] ?? null;
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Không tải được khóa học');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadCourse();
  }, [loadCourse]);

  const handleEnroll = async () => {
    if (!user) {
      Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để đăng ký khóa học.');
      return;
    }
    setEnrolling(true);
    try {
      await mobileApi.enrollCourse(courseId);
      await loadCourse();
      Alert.alert('Thành công', 'Đã đăng ký khóa học!');
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Đăng ký thất bại');
    } finally {
      setEnrolling(false);
    }
  };

  const handleCompleteLesson = async (lesson: LessonItem) => {
    if (!user) {
      Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để lưu tiến độ.');
      return;
    }
    setCompletingId(lesson.id);
    try {
      await mobileApi.completeLesson(lesson.id);
      setCourse((prev) =>
        prev
          ? {
              ...prev,
              lessons: prev.lessons.map((l) =>
                l.id === lesson.id ? { ...l, completed: true } : l
              ),
            }
          : prev
      );
      setSelectedLesson((prev) =>
        prev && prev.id === lesson.id ? { ...prev, completed: true } : prev
      );
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể đánh dấu hoàn thành');
    } finally {
      setCompletingId(null);
    }
  };

  const { currentIndex, prevLesson, nextLesson } = useMemo(() => {
    const list = course?.lessons ?? [];
    if (!selectedLesson || list.length === 0) {
      return { currentIndex: -1, prevLesson: null, nextLesson: null };
    }
    const idx = list.findIndex((l) => l.id === selectedLesson.id);
    return {
      currentIndex: idx,
      prevLesson: idx > 0 ? list[idx - 1] : null,
      nextLesson: idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null,
    };
  }, [course, selectedLesson]);

  const completedCount = useMemo(
    () => (course?.lessons ?? []).filter((l) => l.completed).length,
    [course]
  );
  const totalCount = course?.lessons.length ?? 0;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  if (loading && !course) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: 'Đang tải...' }} />
        <ActivityIndicator size="large" color={Palette.primary} />
      </View>
    );
  }

  if (error || !course) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: 'Khóa học' }} />
        <EmptyState
          icon="circle-exclamation"
          title="Không thể mở khóa học"
          subtitle={error ?? 'Khóa học không tồn tại.'}
          actionLabel="Thử lại"
          onAction={loadCourse}
        />
      </View>
    );
  }

  const courseHeaderCard = (
    <Card style={{ marginBottom: Spacing.sm }}>
      <View style={styles.badgeRow}>
        <Badge label={course.category} tone="primary" />
        {course.enrolled ? (
          <Badge label="Đã đăng ký" tone="success" icon="circle-check" />
        ) : null}
      </View>
      <Text style={[styles.courseTitle, { color: theme.text }]}>{course.title}</Text>
      <Text style={[styles.instructor, { color: theme.textSecondary }]}>
        Giảng viên: {course.instructor}
      </Text>
      {course.enrolled ? (
        <View style={{ marginTop: Spacing.md, gap: 6 }}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressText, { color: theme.textSecondary }]}>
              Hoàn thành {completedCount}/{totalCount} bài
            </Text>
            <Text style={[styles.progressPct, { color: Palette.primary }]}>{progressPct}%</Text>
          </View>
          <ProgressBar progress={progressPct} />
        </View>
      ) : (
        <PrimaryButton
          title="Đăng ký khóa học miễn phí"
          icon="circle-plus"
          loading={enrolling}
          onPress={handleEnroll}
          style={{ marginTop: Spacing.md }}
        />
      )}
    </Card>
  );

  const showSidebarList = isLandscapeTablet && !listCollapsed && !fullscreenMode;

  return (
    <View style={[styles.workspaceRoot, { backgroundColor: theme.background }]}>
      <Stack.Screen options={{ title: course.title, headerShown: !fullscreenMode }} />

      {/* 1. LEFT: Chapter Accordion List (28% on Landscape Tablet) */}
      {showSidebarList ? (
        <View
          style={[
            styles.leftPane,
            {
              width: '28%',
              minWidth: 240,
              maxWidth: 340,
              borderRightColor: theme.border,
              backgroundColor: theme.background,
            },
          ]}>
          <View style={[styles.paneHeader, { borderBottomColor: theme.border }]}>
            <Text style={[styles.paneTitle, { color: theme.ink }]} numberOfLines={1}>
              Chương trình học ({totalCount})
            </Text>
            <Pressable
              onPress={() => setListCollapsed(true)}
              accessibilityLabel="Thu gọn danh sách bài học"
              hitSlop={8}
              style={[styles.iconChip, { borderColor: theme.border, backgroundColor: theme.surface }]}>
              <FontAwesome6 name="angles-left" size={12} color={theme.textSecondary} solid />
            </Pressable>
          </View>

          <ChapterAccordionList
            lessons={course.lessons}
            selectedLessonId={selectedLesson?.id}
            onSelectLesson={(lesson) => setSelectedLesson(lesson)}
            ListHeaderComponent={courseHeaderCard}
            contentContainerStyle={{ padding: Spacing.md }}
          />
        </View>
      ) : null}

      {/* 2. CENTER: Lesson Reading & Tabs Workspace (72% or 100%) */}
      <View style={styles.centerPane}>
        {/* Workspace Toolbar */}
        <View
          style={[
            styles.toolbar,
            {
              backgroundColor: theme.surface,
              borderBottomColor: theme.border,
              paddingTop: fullscreenMode ? Math.max(insets.top + 8, 14) : 10,
            },
          ]}>
          <View style={styles.toolbarLeft}>
            {isLandscapeTablet ? (
              listCollapsed || fullscreenMode ? (
                <Pressable
                  onPress={() => {
                    setFullscreenMode(false);
                    setListCollapsed(false);
                  }}
                  style={[styles.toolBtn, { borderColor: theme.border, backgroundColor: theme.surfaceSoft }]}>
                  <FontAwesome6 name="list" size={13} color={Palette.primary} solid />
                  <Text style={[styles.toolBtnText, { color: theme.ink }]}>Bài học</Text>
                </Pressable>
              ) : null
            ) : (
              <Pressable
                onPress={() => setDrawerOpen(true)}
                style={[styles.toolBtn, { borderColor: theme.border, backgroundColor: theme.surfaceSoft }]}>
                <FontAwesome6 name="list" size={13} color={Palette.primary} solid />
                <Text style={[styles.toolBtnText, { color: theme.ink }]}>
                  Bài {currentIndex >= 0 ? `${currentIndex + 1}/${totalCount}` : totalCount}
                </Text>
              </Pressable>
            )}

            {selectedLesson?.chapterTitle ? (
              <Text style={[styles.toolbarChapter, { color: theme.textMuted }]} numberOfLines={1}>
                {selectedLesson.chapterTitle}
              </Text>
            ) : null}
          </View>

          <View style={styles.toolbarRight}>
            <Pressable
              onPress={() => setFullscreenMode((v) => !v)}
              accessibilityLabel={fullscreenMode ? 'Thoát toàn màn hình' : 'Đọc toàn màn hình'}
              style={[styles.toolBtn, { borderColor: theme.border, backgroundColor: theme.surface }]}>
              <FontAwesome6
                name={fullscreenMode ? 'compress' : 'expand'}
                size={13}
                color={theme.textSecondary}
                solid
              />
            </Pressable>
          </View>
        </View>

        {/* Scrollable Content */}
        {selectedLesson ? (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.contentScroll,
              { paddingHorizontal: isTablet ? Spacing.xl : Spacing.md },
            ]}>
            <View style={{ maxWidth: 860, width: '100%', alignSelf: 'center', gap: Spacing.md }}>
              <View style={styles.badgeRow}>
                <Badge
                  label={selectedLesson.completed ? 'Đã hoàn thành' : `Bài ${currentIndex + 1}`}
                  tone={selectedLesson.completed ? 'success' : 'primary'}
                  icon={selectedLesson.completed ? 'circle-check' : 'book-open'}
                />
                {selectedLesson.duration && selectedLesson.duration > 0 ? (
                  <Badge label={`${selectedLesson.duration} phút`} tone="neutral" icon="clock" />
                ) : null}
              </View>

              <Text style={[styles.readerTitle, { color: theme.ink }]}>
                {selectedLesson.title}
              </Text>
              {selectedLesson.description ? (
                <Text style={[styles.readerDesc, { color: theme.textSecondary }]}>
                  {selectedLesson.description}
                </Text>
              ) : null}

              <LessonWorkspaceTabs lesson={selectedLesson} courseId={course.id} />
            </View>
          </ScrollView>
        ) : (
          <View style={styles.center}>
            <EmptyState
              icon="book-open"
              title="Chưa có bài học nào"
              subtitle="Giảng viên đang cập nhật nội dung cho khóa học này."
            />
          </View>
        )}

        {/* Floating Clippy AI Assistant (như trên web LessonPlayerPage) */}
        {selectedLesson && !aiOpen ? (
          <ClippyFloatingLauncher
            courseId={course.id}
            lessonId={selectedLesson.id}
            contextTitle={selectedLesson.title}
            bottomOffset={Math.max(insets.bottom, 10) + 56}
          />
        ) : null}

        {/* Fixed Bottom Lesson Navigation Bar */}
        {selectedLesson ? (
          <View
            style={[
              styles.bottomNav,
              {
                backgroundColor: theme.surface,
                borderTopColor: theme.border,
                paddingBottom: Math.max(insets.bottom, 10),
              },
            ]}>
            <Pressable
              disabled={!prevLesson}
              onPress={() => prevLesson && setSelectedLesson(prevLesson)}
              style={[
                styles.navBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                  opacity: prevLesson ? 1 : 0.4,
                },
              ]}>
              <FontAwesome6 name="arrow-left" size={13} color={theme.ink} solid />
              <Text style={[styles.navBtnText, { color: theme.ink }]}>Bài trước</Text>
            </Pressable>

            <Pressable
              disabled={selectedLesson.completed || completingId === selectedLesson.id}
              onPress={() => handleCompleteLesson(selectedLesson)}
              style={[
                styles.completeBtn,
                {
                  backgroundColor: selectedLesson.completed ? theme.successSoft : Palette.primary,
                  borderColor: selectedLesson.completed ? theme.success : Palette.primary,
                },
              ]}>
              {completingId === selectedLesson.id ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <FontAwesome6
                    name={selectedLesson.completed ? 'check-double' : 'circle-check'}
                    size={14}
                    color={selectedLesson.completed ? theme.success : '#FFFFFF'}
                    solid
                  />
                  <Text
                    style={[
                      styles.completeBtnText,
                      { color: selectedLesson.completed ? theme.success : '#FFFFFF' },
                    ]}>
                    {selectedLesson.completed ? 'Đã hoàn thành' : 'Đánh dấu hoàn thành'}
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable
              disabled={!nextLesson}
              onPress={() => nextLesson && setSelectedLesson(nextLesson)}
              style={[
                styles.navBtn,
                {
                  borderColor: nextLesson ? Palette.primary : theme.border,
                  backgroundColor: nextLesson ? theme.primarySoft : theme.surface,
                  opacity: nextLesson ? 1 : 0.4,
                },
              ]}>
              <Text
                style={[
                  styles.navBtnText,
                  { color: nextLesson ? Palette.primaryDark : theme.ink },
                ]}>
                Bài tiếp theo
              </Text>
              <FontAwesome6
                name="arrow-right"
                size={13}
                color={nextLesson ? Palette.primaryDark : theme.ink}
                solid
              />
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* 3. RIGHT: AI Tutor Side Panel on Landscape Tablet */}
      {isLandscapeTablet && aiOpen && selectedLesson ? (
        <View style={styles.rightAiPane}>
          <LessonAiPanel
            courseId={course.id}
            lessonId={selectedLesson.id}
            lessonTitle={selectedLesson.title}
            chapterTitle={selectedLesson.chapterTitle}
            onClose={() => setAiOpen(false)}
          />
        </View>
      ) : null}

      {/* Bottom Sheet Drawer for Lesson List on Phone & Portrait Tablet */}
      <Modal
        visible={drawerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDrawerOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
          <View
            style={[
              styles.sheetContainer,
              {
                backgroundColor: theme.background,
                paddingBottom: Math.max(insets.bottom, 12),
              },
            ]}>
            <View style={[styles.sheetHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.paneTitle, { color: theme.ink }]}>
                Danh sách bài học ({totalCount})
              </Text>
              <Pressable onPress={() => setDrawerOpen(false)} hitSlop={10}>
                <FontAwesome6 name="xmark" size={18} color={theme.textSecondary} solid />
              </Pressable>
            </View>
            <ChapterAccordionList
              lessons={course.lessons}
              selectedLessonId={selectedLesson?.id}
              onSelectLesson={(lesson) => {
                setSelectedLesson(lesson);
                setDrawerOpen(false);
              }}
              ListHeaderComponent={courseHeaderCard}
              contentContainerStyle={{ padding: Spacing.md }}
            />
          </View>
        </View>
      </Modal>

      {/* Bottom Sheet Modal for AI Tutor on Phone & Portrait Tablet */}
      <Modal
        visible={!isLandscapeTablet && aiOpen && Boolean(selectedLesson)}
        transparent
        animationType="slide"
        onRequestClose={() => setAiOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <Pressable style={{ height: 70 }} onPress={() => setAiOpen(false)} />
          <View style={[styles.aiSheetContainer, { paddingBottom: Math.max(insets.bottom, 0) }]}>
            {selectedLesson ? (
              <LessonAiPanel
                courseId={course.id}
                lessonId={selectedLesson.id}
                lessonTitle={selectedLesson.title}
                chapterTitle={selectedLesson.chapterTitle}
                onClose={() => setAiOpen(false)}
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  workspaceRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  leftPane: {
    borderRightWidth: 1,
    flexGrow: 0,
    flexShrink: 0,
  },
  paneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  paneTitle: {
    fontFamily: 'Lexend',
    fontSize: 15,
    fontWeight: '800',
    flex: 1,
  },
  iconChip: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPane: {
    flex: 1,
  },
  rightAiPane: {
    width: '32%',
    minWidth: 300,
    maxWidth: 380,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolbarChapter: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  toolBtnText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '700',
  },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.sm,
  },
  aiBtnText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '700',
  },
  floatingAiBtn: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#111111',
    borderWidth: 1.5,
    borderColor: Palette.primary,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: Radius.full,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  floatingAiText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '800',
  },
  contentScroll: {
    paddingTop: Spacing.lg,
    paddingBottom: 32,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  courseTitle: {
    fontFamily: 'Lexend',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 23,
    marginTop: 8,
  },
  instructor: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    marginTop: 4,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '500',
  },
  progressPct: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '700',
  },
  readerTitle: {
    fontFamily: 'Lexend',
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 32,
  },
  readerDesc: {
    fontFamily: 'Lexend',
    fontSize: 14.5,
    lineHeight: 22,
  },
  bottomNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 42,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  navBtnText: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '700',
  },
  completeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  completeBtnText: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '700',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    height: '78%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  aiSheetContainer: {
    flex: 1,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
});
