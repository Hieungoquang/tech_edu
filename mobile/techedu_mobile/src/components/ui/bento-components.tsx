import { FontAwesome6 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { BENTO_CARD_THEMES, Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import type { CourseSummary } from '@/types/api';

/**
 * Real learner enrollment pill (uses actual enrolledCount from backend DB, zero fake data)
 */
export function LearnerCountPill({
  count = 0,
  darkText = false,
}: {
  count?: number;
  darkText?: boolean;
}) {
  return (
    <View
      style={[
        styles.learnerPill,
        {
          backgroundColor: darkText
            ? 'rgba(18, 20, 23, 0.1)'
            : 'rgba(255, 255, 255, 0.18)',
        },
      ]}>
      <FontAwesome6
        name="users"
        size={12}
        color={darkText ? '#121417' : '#FFFFFF'}
        solid
      />
      <Text
        style={[
          styles.learnerPillText,
          { color: darkText ? '#121417' : '#FFFFFF' },
        ]}>
        {count} học viên
      </Text>
    </View>
  );
}

/**
 * Top Bar matching BrightPath:
 * Brand ("TechEdu") left | Pill Search with Coral Circle right-center | Bell + User Avatar/Name far right
 */
export function BentoTopBar({
  searchValue,
  onSearchChange,
  onSearchSubmit,
  unreadNotifications = 0,
  subtitle,
  greetingTitle,
  greetingDate,
}: {
  searchValue?: string;
  onSearchChange?: (text: string) => void;
  onSearchSubmit?: () => void;
  unreadNotifications?: number;
  subtitle?: string;
  greetingTitle?: string;
  greetingDate?: string;
}) {
  const theme = useTheme();
  const router = useRouter();
  const { isWideContent } = useResponsive();

  const searchBar = onSearchChange ? (
    <View
      style={[
        styles.searchPill,
        { backgroundColor: theme.surfaceSoft },
        !isWideContent && { maxWidth: undefined, width: '100%', flex: undefined },
      ]}>
      <TextInput
        value={searchValue}
        onChangeText={onSearchChange}
        onSubmitEditing={onSearchSubmit}
        placeholder="Tìm kiếm..."
        placeholderTextColor={theme.textMuted}
        style={[styles.searchInput, { color: theme.ink }]}
      />
      <Pressable
        onPress={onSearchSubmit}
        style={({ pressed }) => [
          styles.searchCircleBtn,
          { opacity: pressed ? 0.85 : 1 },
        ]}>
        <FontAwesome6 name="magnifying-glass" size={15} color="#FFFFFF" solid />
      </Pressable>
    </View>
  ) : null;

  return (
    <View style={{ marginBottom: Spacing.lg, gap: 12 }}>
      <View style={styles.topBar}>
        {/* Left: Greeting + Date (Home) OR Brand Wordmark */}
        <View style={[styles.topLeft, greetingTitle ? { flexShrink: 1 } : null]}>
          {greetingTitle ? (
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.greetingTitle, { color: theme.ink }]}>
                {greetingTitle}
              </Text>
              {greetingDate ? (
                <Text style={[styles.greetingDate, { color: theme.textMuted }]}>
                  {greetingDate}
                </Text>
              ) : null}
            </View>
          ) : (
            <Text style={[styles.wordmark, { color: theme.ink }]}>
              <Text style={{ color: Palette.orange }}>Tech</Text>Edu
            </Text>
          )}
        </View>

        {/* Pill Search Bar inline only when content area is wide */}
        {isWideContent ? searchBar ?? <View style={{ flex: 1 }} /> : <View style={{ flex: 1 }} />}

        {/* Notification Bell */}
        <View style={styles.topRight}>
          <Pressable
            onPress={() => router.push('/notifications')}
            style={({ pressed }) => [
              styles.bellBtn,
              { opacity: pressed ? 0.7 : 1 },
            ]}>
            <FontAwesome6 name="bell" size={19} color={theme.ink} regular />
            {unreadNotifications > 0 ? <View style={styles.bellDot} /> : null}
          </Pressable>
        </View>
      </View>

      {/* Full-width Pill Search Bar on Phone & Portrait Tablet */}
      {!isWideContent ? searchBar : null}
    </View>
  );
}

function getBentoCardTheme(course: CourseSummary, colorIndex: number) {
  const key = `${course.category || ''} ${course.title || ''}`.toLowerCase();
  if (key.includes('excel')) {
    return {
      bg: '#16A34A',
      pillBg: 'rgba(255, 255, 255, 0.2)',
      pillText: '#FFFFFF',
      titleColor: '#FFFFFF',
      mutedColor: 'rgba(255, 255, 255, 0.82)',
      trackBg: 'rgba(255, 255, 255, 0.22)',
      fillBg: '#FFFFFF',
      ctaBg: '#FFFFFF',
      ctaText: '#15803D',
    };
  }
  if (key.includes('powerpoint') || key.includes('ppt')) {
    return {
      bg: '#2B84D8',
      pillBg: 'rgba(255, 255, 255, 0.2)',
      pillText: '#FFFFFF',
      titleColor: '#FFFFFF',
      mutedColor: 'rgba(255, 255, 255, 0.85)',
      trackBg: 'rgba(255, 255, 255, 0.24)',
      fillBg: '#FFFFFF',
      ctaBg: '#FFFFFF',
      ctaText: '#165996',
    };
  }
  if (key.includes('word')) {
    return {
      bg: '#2563EB',
      pillBg: 'rgba(255, 255, 255, 0.2)',
      pillText: '#FFFFFF',
      titleColor: '#FFFFFF',
      mutedColor: 'rgba(255, 255, 255, 0.82)',
      trackBg: 'rgba(255, 255, 255, 0.22)',
      fillBg: '#FFFFFF',
      ctaBg: '#FFFFFF',
      ctaText: '#1D4ED8',
    };
  }
  return BENTO_CARD_THEMES[colorIndex % BENTO_CARD_THEMES.length];
}

/**
 * Vibrant Colored Bento Course Card (Excel Blue / PowerPoint Orange / Word Green / Bento fallback)
 */
export function BentoCourseCard({
  course,
  colorIndex = 0,
  onPress,
  style,
}: {
  course: CourseSummary;
  colorIndex?: number;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const cardTheme = getBentoCardTheme(course, colorIndex);
  const progress = Math.max(0, Math.min(100, course.progressPct || 0));
  const realLearners = course.enrolledCount ?? 0;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.bentoCard,
        {
          backgroundColor: cardTheme.bg,
          opacity: pressed ? 0.92 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
        style,
      ]}>
      {/* Top row: Category pill + Bookmark */}
      <View style={styles.cardTopRow}>
        <View style={[styles.catPill, { backgroundColor: cardTheme.pillBg, flexShrink: 1 }]}>
          <Text style={[styles.catPillText, { color: cardTheme.pillText }]}>
            {course.category || 'CNTT'}
          </Text>
        </View>
        <FontAwesome6
          name="bookmark"
          size={18}
          color={cardTheme.titleColor}
          solid={Boolean(course.enrolled)}
          regular={!course.enrolled}
        />
      </View>

      {/* Course Title */}
      <Text style={[styles.cardTitle, { color: cardTheme.titleColor }]}>
        {course.title}
      </Text>

      {/* Progress label + bar */}
      <View style={styles.progressSection}>
        <View style={styles.progressLabels}>
          <Text style={[styles.progressText, { color: cardTheme.mutedColor }]}>Tiến độ</Text>
          <Text style={[styles.progressText, { color: cardTheme.mutedColor, fontWeight: '700' }]}>
            {course.completedLessons || 0}/{course.totalLessons || 0} bài học
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: cardTheme.trackBg }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: cardTheme.fillBg,
                width: `${progress}%`,
              },
            ]}
          />
        </View>
      </View>

      {/* Bottom row: Real enrolled count + CTA button */}
      <View style={styles.cardBottomRow}>
        <LearnerCountPill
          count={realLearners}
          darkText={cardTheme.titleColor === '#111111'}
        />
        <View style={[styles.limeCta, { backgroundColor: cardTheme.ctaBg }]}>
          <Text style={[styles.limeCtaText, { color: cardTheme.ctaText }]}>
            {course.enrolled ? 'Tiếp tục' : 'Vào học'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    fontFamily: 'Lexend',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  greetingTitle: {
    fontFamily: 'Lexend',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  greetingDate: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  searchPill: {
    flex: 1,
    maxWidth: 340,
    height: 44,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 18,
    paddingRight: 5,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 14,
  },
  searchCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.orange,
  },
  userPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 16,
    fontWeight: '800',
  },
  userName: {
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '700',
    maxWidth: 145,
  },
  userHandle: {
    fontFamily: 'Lexend',
    fontSize: 12,
    maxWidth: 145,
  },
  // Bento Course Card
  bentoCard: {
    borderRadius: 24,
    padding: 20,
    minHeight: 226,
    justifyContent: 'space-between',
    gap: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  catPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.full,
    maxWidth: '78%',
  },
  catPillText: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '700',
  },
  cardTitle: {
    fontFamily: 'Lexend',
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 26,
  },
  progressSection: {
    gap: 8,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
  },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  learnerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  learnerPillText: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '700',
  },
  limeCta: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 14,
  },
  limeCtaText: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
