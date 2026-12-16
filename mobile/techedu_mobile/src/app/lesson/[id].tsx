import { FontAwesome6 } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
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
import { Badge, EmptyState } from '@/components/ui/common';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { mobileApi } from '@/services/api';
import type { CourseDetail, LessonItem } from '@/types/api';

export default function LessonReaderScreen() {
  const { id, courseId } = useLocalSearchParams<{ id: string; courseId?: string }>();
  const lessonId = Number(id);
  const parsedCourseId = courseId ? Number(courseId) : 0;
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();

  const isLandscape = width > height;
  const isTablet = width >= 768;
  const isLandscapeTablet = isTablet && isLandscape && width >= 900;

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [lesson, setLesson] = useState<LessonItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [fullscreenMode, setFullscreenMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const loadLesson = useCallback(async () => {
    setLoading(true);
    try {
      if (parsedCourseId) {
        const data = await mobileApi.getCourseDetail(parsedCourseId);
        setCourse(data);
        const found = data.lessons.find((l) => l.id === lessonId) ?? data.lessons[0] ?? null;
        setLesson(found);
      } else {
        const list = await mobileApi.getCourses();
        for (const c of list) {
          const detail = await mobileApi.getCourseDetail(c.id);
          const found = detail.lessons.find((l) => l.id === lessonId);
          if (found) {
            setCourse(detail);
            setLesson(found);
            break;
          }
        }
      }
    } catch {
      // handled by empty state
    } finally {
      setLoading(false);
    }
  }, [lessonId, parsedCourseId]);

  useEffect(() => {
    loadLesson();
  }, [loadLesson]);

  const { currentIndex, prevLesson, nextLesson } = useMemo(() => {
    if (!course || !lesson) return { currentIndex: -1, prevLesson: null, nextLesson: null };
    const idx = course.lessons.findIndex((l) => l.id === lesson.id);
    return {
      currentIndex: idx,
      prevLesson: idx > 0 ? course.lessons[idx - 1] : null,
      nextLesson: idx >= 0 && idx < course.lessons.length - 1 ? course.lessons[idx + 1] : null,
    };
  }, [course, lesson]);

  const handleComplete = async () => {
    if (!lesson) return;
    if (!user) {
      Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để lưu tiến độ học.');
      return;
    }
    setCompleting(true);
    try {
      await mobileApi.completeLesson(lesson.id);
      setLesson((prev) => (prev ? { ...prev, completed: true } : prev));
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
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể hoàn thành bài học');
    } finally {
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: 'Bài học' }} />
        <ActivityIndicator size="large" color={Palette.primary} />
      </View>
    );
  }

  if (!lesson || !course) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: 'Bài học' }} />
        <EmptyState
          icon="file-lines"
          title="Không tìm thấy bài học"
          actionLabel="Quay lại"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  return (
    <View style={[styles.workspaceRoot, { backgroundColor: theme.background }]}>
      <Stack.Screen options={{ title: lesson.title, headerShown: !fullscreenMode }} />

      <View style={{ flex: 1 }}>
        {/* Toolbar */}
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
            <Pressable
              onPress={() => setDrawerOpen(true)}
              style={[styles.toolBtn, { borderColor: theme.border, backgroundColor: theme.surfaceSoft }]}>
              <FontAwesome6 name="list" size={13} color={Palette.primary} solid />
              <Text style={[styles.toolBtnText, { color: theme.ink }]}>
                Bài {currentIndex + 1}/{course.lessons.length}
              </Text>
            </Pressable>
            {lesson.chapterTitle ? (
              <Text style={[styles.toolbarChapter, { color: theme.textMuted }]} numberOfLines={1}>
                {lesson.chapterTitle}
              </Text>
            ) : null}
          </View>

          <View style={styles.toolbarRight}>
            <Pressable
              onPress={() => setFullscreenMode((v) => !v)}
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

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            padding: isTablet ? Spacing.xl : Spacing.md,
            paddingBottom: 32,
          }}>
          <View style={{ width: '100%', maxWidth: 860, alignSelf: 'center', gap: Spacing.md }}>
            <View style={styles.badgeRow}>
              <Badge
                label={lesson.completed ? 'Đã hoàn thành' : `Bài ${currentIndex + 1}`}
                tone={lesson.completed ? 'success' : 'primary'}
                icon={lesson.completed ? 'circle-check' : 'book-open'}
              />
              <Badge label={course.category} tone="neutral" />
            </View>

            <Text style={[styles.title, { color: theme.ink }]}>{lesson.title}</Text>
            {lesson.description ? (
              <Text style={[styles.desc, { color: theme.textSecondary }]}>{lesson.description}</Text>
            ) : null}

            <LessonWorkspaceTabs lesson={lesson} courseId={course.id} />
          </View>
        </ScrollView>

        {/* Floating Clippy AI Assistant (như trên web LessonPlayerPage) */}
        {!aiOpen ? (
          <ClippyFloatingLauncher
            courseId={course.id}
            lessonId={lesson.id}
            contextTitle={lesson.title}
            bottomOffset={Math.max(insets.bottom, 10) + 56}
          />
        ) : null}

        {/* Fixed Bottom Navigation */}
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
            onPress={() => prevLesson && setLesson(prevLesson)}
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
            disabled={lesson.completed || completing}
            onPress={handleComplete}
            style={[
              styles.completeBtn,
              {
                backgroundColor: lesson.completed ? theme.successSoft : Palette.primary,
                borderColor: lesson.completed ? theme.success : Palette.primary,
              },
            ]}>
            {completing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <FontAwesome6
                  name={lesson.completed ? 'check-double' : 'circle-check'}
                  size={14}
                  color={lesson.completed ? theme.success : '#FFFFFF'}
                  solid
                />
                <Text
                  style={[
                    styles.completeBtnText,
                    { color: lesson.completed ? theme.success : '#FFFFFF' },
                  ]}>
                  {lesson.completed ? 'Đã hoàn thành' : 'Đánh dấu hoàn thành'}
                </Text>
              </>
            )}
          </Pressable>

          <Pressable
            disabled={!nextLesson}
            onPress={() => nextLesson && setLesson(nextLesson)}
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
      </View>

      {isLandscapeTablet && aiOpen ? (
        <View style={styles.rightAiPane}>
          <LessonAiPanel
            courseId={course.id}
            lessonId={lesson.id}
            lessonTitle={lesson.title}
            chapterTitle={lesson.chapterTitle}
            onClose={() => setAiOpen(false)}
          />
        </View>
      ) : null}

      <Modal visible={drawerOpen} transparent animationType="slide" onRequestClose={() => setDrawerOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
          <View
            style={[
              styles.sheetContainer,
              { backgroundColor: theme.background, paddingBottom: Math.max(insets.bottom, 12) },
            ]}>
            <View style={[styles.sheetHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.sheetTitle, { color: theme.ink }]}>
                Danh sách bài học ({course.lessons.length})
              </Text>
              <Pressable onPress={() => setDrawerOpen(false)} hitSlop={10}>
                <FontAwesome6 name="xmark" size={18} color={theme.textSecondary} solid />
              </Pressable>
            </View>
            <ChapterAccordionList
              lessons={course.lessons}
              selectedLessonId={lesson.id}
              onSelectLesson={(item) => {
                setLesson(item);
                setDrawerOpen(false);
              }}
              contentContainerStyle={{ padding: Spacing.md }}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={!isLandscapeTablet && aiOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAiOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <Pressable style={{ height: 70 }} onPress={() => setAiOpen(false)} />
          <View style={[styles.aiSheetContainer, { paddingBottom: Math.max(insets.bottom, 0) }]}>
            <LessonAiPanel
              courseId={course.id}
              lessonId={lesson.id}
              lessonTitle={lesson.title}
              chapterTitle={lesson.chapterTitle}
              onClose={() => setAiOpen(false)}
            />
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
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  title: {
    fontFamily: 'Lexend',
    fontSize: 23,
    fontWeight: '800',
    lineHeight: 30,
  },
  desc: {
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
  sheetTitle: {
    fontFamily: 'Lexend',
    fontSize: 15,
    fontWeight: '800',
  },
  aiSheetContainer: {
    flex: 1,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
});
