import { FontAwesome6 } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { LessonItem } from '@/types/api';

interface ChapterSection {
  key: string;
  title: string;
  completedCount: number;
  totalCount: number;
  data: LessonItem[];
  rawData: LessonItem[];
}

export function groupLessonsByChapter(lessons: LessonItem[]): {
  key: string;
  title: string;
  completedCount: number;
  totalCount: number;
  lessons: LessonItem[];
}[] {
  const map = new Map<string, LessonItem[]>();
  for (const lesson of lessons) {
    const ch = (lesson.chapterTitle || '').trim() || 'Nội dung khóa học';
    const arr = map.get(ch);
    if (arr) arr.push(lesson);
    else map.set(ch, [lesson]);
  }
  return Array.from(map.entries()).map(([title, items], idx) => ({
    key: `ch-${idx}-${title}`,
    title,
    completedCount: items.filter((l) => l.completed).length,
    totalCount: items.length,
    lessons: items,
  }));
}

export function ChapterAccordionList({
  lessons,
  selectedLessonId,
  onSelectLesson,
  ListHeaderComponent,
  contentContainerStyle,
}: {
  lessons: LessonItem[];
  selectedLessonId?: number | null;
  onSelectLesson: (lesson: LessonItem) => void;
  ListHeaderComponent?: React.ReactElement;
  contentContainerStyle?: object;
}) {
  const theme = useTheme();
  const chapters = useMemo(() => groupLessonsByChapter(lessons), [lessons]);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  // Auto-expand the chapter containing the currently selected lesson
  useEffect(() => {
    if (chapters.length === 0) return;
    const activeChapter =
      chapters.find((ch) => ch.lessons.some((l) => l.id === selectedLessonId)) ||
      chapters[0];
    setExpanded((prev) => ({
      ...prev,
      [activeChapter.key]: true,
    }));
  }, [chapters, selectedLessonId]);

  const sections: ChapterSection[] = useMemo(
    () =>
      chapters.map((ch) => {
        const isOpen = Boolean(expanded[ch.key]);
        return {
          key: ch.key,
          title: ch.title,
          completedCount: ch.completedCount,
          totalCount: ch.totalCount,
          rawData: ch.lessons,
          data: isOpen ? ch.lessons : [],
        };
      }),
    [chapters, expanded]
  );

  // Global index lookup so lesson numbers stay 1..N across chapters
  const indexMap = useMemo(() => {
    const m = new Map<number, number>();
    lessons.forEach((l, idx) => m.set(l.id, idx + 1));
    return m;
  }, [lessons]);

  const toggleChapter = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => String(item.id)}
      stickySectionHeadersEnabled={false}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={ListHeaderComponent}
      contentContainerStyle={[{ paddingBottom: Spacing.xl }, contentContainerStyle]}
      renderSectionHeader={({ section }) => {
        const isOpen = Boolean(expanded[section.key]);
        const allDone =
          section.totalCount > 0 && section.completedCount === section.totalCount;
        return (
          <Pressable
            onPress={() => toggleChapter(section.key)}
            style={({ pressed }) => [
              styles.chapterHeader,
              {
                backgroundColor: theme.surfaceSoft,
                borderColor: theme.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <FontAwesome6
              name={isOpen ? 'chevron-down' : 'chevron-right'}
              size={12}
              color={Palette.primary}
              solid
            />
            <Text style={[styles.chapterTitle, { color: theme.ink }]}>
              {section.title}
            </Text>
            <View
              style={[
                styles.chapterCountPill,
                {
                  backgroundColor: allDone ? theme.successSoft : theme.backgroundElement,
                },
              ]}>
              <Text
                style={[
                  styles.chapterCountText,
                  { color: allDone ? theme.success : theme.textSecondary },
                ]}>
                {section.completedCount}/{section.totalCount}
              </Text>
            </View>
          </Pressable>
        );
      }}
      renderItem={({ item: lesson }) => {
        const isSelected = selectedLessonId === lesson.id;
        const orderNum = indexMap.get(lesson.id) ?? 1;
        return (
          <Pressable
            onPress={() => onSelectLesson(lesson)}
            style={({ pressed }) => [
              styles.lessonRow,
              {
                backgroundColor: isSelected ? theme.primarySoft : theme.surface,
                borderColor: isSelected ? Palette.primary : theme.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <View
              style={[
                styles.lessonIndex,
                {
                  backgroundColor: lesson.completed
                    ? theme.successSoft
                    : isSelected
                      ? Palette.primary
                      : theme.backgroundElement,
                },
              ]}>
              {lesson.completed ? (
                <FontAwesome6 name="check" size={12} color={theme.success} solid />
              ) : isSelected ? (
                <FontAwesome6 name="play" size={10} color="#FFFFFF" solid />
              ) : (
                <Text style={[styles.lessonIndexText, { color: theme.textSecondary }]}>
                  {orderNum}
                </Text>
              )}
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.lessonTitle,
                  { color: isSelected ? Palette.primaryDark : theme.text },
                  isSelected && { fontWeight: '700' },
                ]}>
                {lesson.title}
              </Text>
              <View style={styles.metaRow}>
                {lesson.videoUrl ? (
                  <View style={styles.metaTag}>
                    <FontAwesome6 name="circle-play" size={11} color={Palette.primary} regular />
                    <Text style={[styles.metaText, { color: Palette.primary }]}>Video</Text>
                  </View>
                ) : null}
                {lesson.pdfUrl ? (
                  <View style={styles.metaTag}>
                    <FontAwesome6 name="file-pdf" size={11} color="#DC2626" solid />
                    <Text style={[styles.metaText, { color: '#DC2626' }]}>PDF</Text>
                  </View>
                ) : null}
                {lesson.hasQuiz || lesson.hasPractice ? (
                  <View style={styles.metaTag}>
                    <FontAwesome6 name="globe" size={11} color={Palette.warningDark} solid />
                    <Text style={[styles.metaText, { color: Palette.warningDark }]}>
                      Kiểm tra (Web)
                    </Text>
                  </View>
                ) : null}
                {lesson.duration && lesson.duration > 0 ? (
                  <Text style={[styles.metaText, { color: theme.textMuted }]}>
                    {lesson.duration} phút
                  </Text>
                ) : null}
              </View>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  chapterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginTop: 10,
    marginBottom: 6,
  },
  chapterTitle: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  chapterCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  chapterCountText: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '700',
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: 6,
    marginLeft: 6,
  },
  lessonIndex: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonIndexText: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '700',
  },
  lessonTitle: {
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  metaTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '600',
  },
});
