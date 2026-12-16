import { FontAwesome6 } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { usePathname, useRouter } from 'expo-router';
import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getCourseVisual, MaxContentWidth, Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import type { CourseSummary } from '@/types/api';

const WEB_NAV_LINKS = [
  { name: 'index', href: '/' as const, label: 'Trang chủ' },
  { name: 'courses', href: '/(tabs)/courses' as const, label: 'Học tập' },
  { name: 'classrooms', href: '/(tabs)/classrooms' as const, label: 'Lớp học' },
  { name: 'profile', href: '/(tabs)/profile' as const, label: 'Hồ sơ' },
];

/**
 * Exact TechEdu Brand Mark matching fe_web/public/images/logo.svg + Header.jsx
 */
export function TechEduBrand({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.brandRow}>
      <View style={styles.brandMark}>
        <FontAwesome6 name="graduation-cap" size={compact ? 17 : 19} color="#FFFFFF" solid />
      </View>
      <View style={styles.brandCopy}>
        <Text style={[styles.brandStrong, { color: theme.ink, fontSize: compact ? 18 : 20 }]}>
          Tech<Text style={{ color: Palette.primary }}>Edu</Text>
        </Text>
        <Text style={[styles.brandSmall, { color: theme.textMuted }]}>LEARNING HUB</Text>
      </View>
    </View>
  );
}

/**
 * 100% Web-matched Site Header (.site-header in Header.jsx):
 * - On iPad/Tablet: Logo left + Horizontal .main-nav center with 3px #0284c7 active underline + Actions right
 * - On Phone: Logo left + Search/Notif/Login actions right (bottom tabs handle nav)
 */
export function WebSiteHeader({
  unreadNotifications = 0,
}: {
  unreadNotifications?: number;
  showBrand?: boolean;
  title?: string;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const { isTablet } = useResponsive();
  const avatarInitial = (user?.fullName || user?.userName || 'K').charAt(0).toUpperCase();

  const isNavActive = (name: string) => {
    if (name === 'index') return pathname === '/' || pathname === '/index';
    return pathname.startsWith(`/${name}`);
  };

  return (
    <View
      style={[
        styles.siteHeader,
        {
          backgroundColor: theme.surface,
          borderBottomColor: theme.border,
          paddingTop: Math.max(insets.top + 6, 12),
        },
      ]}>
      <View style={[styles.headerInner, { maxWidth: MaxContentWidth }]}>
        <Pressable onPress={() => router.replace('/')}>
          <TechEduBrand compact={!isTablet} />
        </Pressable>

        {/* Horizontal Web Main Nav on iPad/Tablet */}
        {isTablet ? (
          <View style={styles.mainNav}>
            {WEB_NAV_LINKS.map((item) => {
              const active = isNavActive(item.name);
              return (
                <Pressable
                  key={item.name}
                  onPress={() => router.replace(item.href)}
                  style={styles.mainNavLink}>
                  <Text
                    style={[
                      styles.mainNavText,
                      { color: active ? Palette.primary : theme.textSecondary },
                      active && { fontWeight: '700' },
                    ]}>
                    {item.label}
                  </Text>
                  {active ? <View style={styles.mainNavUnderline} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* Right Nav Actions */}
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.replace('/(tabs)/courses')}
            style={({ pressed }) => [
              styles.webIconBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <FontAwesome6 name="magnifying-glass" size={16} color={theme.textMuted} solid />
          </Pressable>

          <Pressable
            onPress={() => router.push('/notifications')}
            style={({ pressed }) => [
              styles.webIconBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <FontAwesome6 name="bell" size={17} color={theme.textMuted} regular />
            {unreadNotifications > 0 ? (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </Text>
              </View>
            ) : null}
          </Pressable>

          {user ? (
            <Pressable
              onPress={() => router.replace('/(tabs)/profile')}
              style={styles.headerUserPill}>
              <View style={styles.headerAvatar}>
                <Text style={styles.headerAvatarText}>{avatarInitial}</Text>
              </View>
              {isTablet ? (
                <Text style={[styles.headerUserName, { color: theme.ink }]}>
                  {user.fullName || user.userName}
                </Text>
              ) : null}
            </Pressable>
          ) : (
            <Pressable
              onPress={() => router.push('/(auth)/login')}
              style={({ pressed }) => [
                styles.headerLoginBtn,
                { opacity: pressed ? 0.85 : 1 },
              ]}>
              <Text style={styles.headerLoginText}>Đăng nhập</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * Floating AI Chat Widget Button matching fe_web/src/components/AiChatWidget.jsx
 */
export function FloatingAiButton() {
  const router = useRouter();
  const { isTablet } = useResponsive();
  return (
    <Pressable
      onPress={() => router.push('/ai-tutor')}
      style={({ pressed }) => [
        styles.floatingAi,
        {
          bottom: isTablet ? 26 : 74,
          right: isTablet ? 26 : 16,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}>
      <FontAwesome6 name="wand-magic-sparkles" size={17} color="#FFFFFF" solid />
      <Text style={styles.floatingAiText}>AI Tutor</Text>
    </Pressable>
  );
}

/**
 * Exact Course Card matching fe_web/src/pages/home/HomePage.jsx (.course-card.cl-course-item)
 */
export function WebCourseCard({
  course,
  onPress,
  style,
}: {
  course: CourseSummary;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const vis = getCourseVisual(course.category);
  const isCompleted = course.enrolled && course.progressPct >= 100;
  const cleanDesc =
    course.description &&
    course.description.trim() &&
    course.description.trim().toUpperCase() !== 'DEMO MÔ TẢ'
      ? course.description
      : 'Hệ thống bài giảng lý thuyết trọng tâm kết hợp bài tập thực hành chuẩn kỹ năng CNTT.';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.courseCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          opacity: pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.992 : 1 }],
        },
        style,
      ]}>
      {/* Pastel Course Cover */}
      <View
        style={[
          styles.courseCover,
          {
            backgroundColor: isDark ? theme.bannerBg : vis.bg,
            borderBottomColor: isDark ? theme.bannerBorder : vis.border,
          },
        ]}>
        <View style={styles.coverLeft}>
            <View
              style={[
                styles.coverIconBox,
                {
                  backgroundColor: isDark ? theme.surface : '#FFFFFF',
                  borderColor: isDark ? theme.border : 'rgba(15,23,42,0.06)',
                },
              ]}>
              <Image
                source={
                  vis.iconName === 'file-word'
                    ? require('@/assets/images/courses/word-icon.svg')
                    : vis.iconName === 'file-excel'
                      ? require('@/assets/images/courses/excel-icon.svg')
                      : vis.iconName === 'file-powerpoint'
                        ? require('@/assets/images/courses/powerpoint-icon.svg')
                        : require('@/assets/images/courses/code-icon.svg')
                }
                style={{ width: 32, height: 32 }}
                contentFit="contain"
              />
            </View>
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.coverCategory, { color: isDark ? theme.text : '#334155' }]}>
              {course.category || 'Khóa học CNTT'}
            </Text>
            {isCompleted ? (
              <View style={[styles.statusPill, { backgroundColor: Palette.successPill }]}>
                <FontAwesome6 name="check" size={11} color={Palette.successText} solid />
                <Text style={[styles.statusPillText, { color: Palette.successText }]}>
                  Đã hoàn thành
                </Text>
              </View>
            ) : course.enrolled ? (
              <View style={[styles.statusPill, { backgroundColor: Palette.primarySoft }]}>
                <FontAwesome6 name="circle-play" size={11} color={Palette.primaryHover} regular />
                <Text style={[styles.statusPillText, { color: Palette.primaryHover }]}>
                  Đang học · {course.progressPct}%
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: isDark ? theme.surface : '#FFFFFF',
                    borderWidth: 1,
                    borderColor: theme.border,
                  },
                ]}>
                <Text style={[styles.statusPillText, { color: theme.textMuted }]}>
                  Chưa đăng ký
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Course Body */}
      <View style={styles.courseBody}>
        <View style={styles.bodyTopMeta}>
          <View style={[styles.levelBadge, { backgroundColor: theme.backgroundElement }]}>
            <Text style={[styles.levelBadgeText, { color: theme.textSecondary }]}>
              {course.level || 'Cơ bản'}
            </Text>
          </View>
          <View style={styles.lessonCountWrap}>
            <FontAwesome6 name="file-lines" size={12} color={Palette.primary} regular />
            <Text style={[styles.lessonCountText, { color: theme.textMuted }]}>
              {course.totalLessons || 0} bài học
            </Text>
          </View>
        </View>

        <Text style={[styles.courseTitle, { color: theme.ink }]}>
          {course.title}
        </Text>
        <Text style={[styles.courseDesc, { color: theme.textMuted }]}>
          {cleanDesc}
        </Text>

        <View style={styles.instructorRow}>
          <FontAwesome6 name="user" size={12} color={theme.textMuted} regular />
          <Text style={[styles.instructorText, { color: theme.textMuted }]}>
            {course.instructor || 'Giảng viên TechEdu'}
          </Text>
        </View>

        <View style={[styles.courseFooter, { borderTopColor: theme.border }]}>
          <Text style={styles.freeLabel}>Miễn phí</Text>
          <View style={styles.ctaWrap}>
            <Text style={styles.ctaText}>
              {course.enrolled ? 'Tiếp tục học' : 'Xem khóa học'}
            </Text>
            <FontAwesome6 name="arrow-right" size={12} color={Palette.primary} solid />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/**
 * Exact Course Preview Modal matching HomePage.jsx (lines 1228-1371)
 */
export function WebCoursePreviewModal({
  course,
  onClose,
  onStartLearning,
}: {
  course: CourseSummary | null;
  onClose: () => void;
  onStartLearning: (course: CourseSummary) => void;
}) {
  const theme = useTheme();
  if (!course) return null;

  return (
    <Modal
      visible={Boolean(course)}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={[styles.modalDialog, { backgroundColor: theme.surface }]}
          onPress={(e) => e.stopPropagation()}>
          {/* Sky-blue Header */}
          <View
            style={[
              styles.modalHero,
              { backgroundColor: theme.bannerBg, borderBottomColor: '#93C5FD' },
            ]}>
            <Pressable
              onPress={onClose}
              style={[
                styles.modalCloseBtn,
                { borderColor: theme.bannerBorder },
              ]}>
              <FontAwesome6 name="xmark" size={16} color={theme.bannerText} solid />
            </Pressable>

            <View style={styles.modalBadgeRow}>
              <View style={[styles.modalLevelBadge, { borderColor: theme.bannerBorder }]}>
                <Text style={styles.modalLevelText}>{course.level || 'Cơ bản'}</Text>
              </View>
              <Text style={[styles.modalCatText, { color: theme.bannerSub }]}>
                {course.category || 'KHÓA HỌC'}
              </Text>
            </View>
            <Text style={[styles.modalTitle, { color: theme.bannerText }]}>{course.title}</Text>
          </View>

          {/* Body */}
          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={styles.modalBody}>
            <View
              style={[
                styles.modalStatsBar,
                { backgroundColor: theme.bannerBg, borderColor: theme.border },
              ]}>
              <View style={styles.modalStatCol}>
                <Text style={[styles.modalStatLabel, { color: theme.textMuted }]}>Bài học</Text>
                <Text style={[styles.modalStatVal, { color: theme.ink }]}>
                  {course.totalLessons || 0} bài
                </Text>
              </View>
              <View style={styles.modalStatCol}>
                <Text style={[styles.modalStatLabel, { color: theme.textMuted }]}>Tiến độ</Text>
                <Text style={[styles.modalStatVal, { color: theme.ink }]}>
                  {course.enrolled ? `${course.progressPct}%` : 'Mới'}
                </Text>
              </View>
              <View style={styles.modalStatCol}>
                <Text style={[styles.modalStatLabel, { color: theme.textMuted }]}>Giảng viên</Text>
                <Text style={[styles.modalStatVal, { color: theme.ink }]}>
                  {course.instructor || 'TechEdu'}
                </Text>
              </View>
            </View>

            <Text style={[styles.modalSectionTitle, { color: theme.ink }]}>
              Giới thiệu khóa học
            </Text>
            <Text style={[styles.modalDesc, { color: theme.textSecondary }]}>
              {course.description && course.description.trim()
                ? course.description
                : 'Hệ thống bài giảng lý thuyết trọng tâm kết hợp bài tập thực hành chuẩn kỹ năng CNTT.'}
            </Text>
          </ScrollView>

          {/* Footer */}
          <View style={[styles.modalFooter, { borderTopColor: theme.border }]}>
            <Pressable
              onPress={onClose}
              style={[styles.modalOutlineBtn, { borderColor: theme.border }]}>
              <Text style={[styles.modalOutlineText, { color: theme.textSecondary }]}>Thoát</Text>
            </Pressable>
            <Pressable
              onPress={() => onStartLearning(course)}
              style={styles.modalPrimaryBtn}>
              <Text style={styles.modalPrimaryText}>Vào học ngay</Text>
              <FontAwesome6 name="arrow-right" size={14} color="#FFFFFF" solid />
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * Exact Site Footer matching fe_web/src/components/Footer.jsx
 */
export function WebFooter() {
  const theme = useTheme();
  const router = useRouter();
  const { isTablet } = useResponsive();

  return (
    <View
      style={[
        styles.footer,
        {
          backgroundColor: theme.bannerBg,
          borderTopColor: '#7DD3FC',
        },
      ]}>
      <View style={[styles.footerInner, { maxWidth: MaxContentWidth }]}>
        <View style={[styles.footerGrid, isTablet && { flexDirection: 'row' }]}>
          <View style={[styles.footerCol, isTablet && { flex: 1.5 }]}>
            <TechEduBrand />
            <Text style={[styles.footerDesc, { color: theme.bannerText }]}>
              Nền tảng học tập CNTT &amp; Tin học văn phòng toàn diện tích hợp Trợ lý AI Tutor,
              luyện thi chứng chỉ, bài tập lập trình và lớp học trực tuyến.
            </Text>
          </View>

          <View style={[styles.footerCol, isTablet && { flex: 1 }]}>
            <Text style={[styles.footerHeading, { color: theme.bannerText }]}>
              Học tập &amp; Luyện thi
            </Text>
            <Pressable onPress={() => router.replace('/(tabs)/courses')}>
              <Text style={[styles.footerLink, { color: theme.bannerSub }]}>Khóa học CNTT</Text>
            </Pressable>
            <Pressable onPress={() => router.replace('/(tabs)/classrooms')}>
              <Text style={[styles.footerLink, { color: theme.bannerSub }]}>
                Lớp học &amp; Thử thách Code
              </Text>
            </Pressable>
            <Pressable onPress={() => router.push('/ai-tutor')}>
              <Text style={[styles.footerLink, { color: theme.bannerSub }]}>Trợ lý AI Tutor</Text>
            </Pressable>
          </View>

          <View style={[styles.footerCol, isTablet && { flex: 1 }]}>
            <Text style={[styles.footerHeading, { color: theme.bannerText }]}>
              Hỗ trợ học viên
            </Text>
            <View style={styles.footerInfoRow}>
              <FontAwesome6 name="envelope" size={13} color={Palette.primary} solid />
              <Text style={[styles.footerInfoText, { color: theme.bannerText }]}>
                support@techedu.vn
              </Text>
            </View>
            <View style={styles.footerInfoRow}>
              <FontAwesome6 name="phone" size={13} color={Palette.primary} solid />
              <Text style={[styles.footerInfoText, { color: theme.bannerText }]}>1900 6868</Text>
            </View>
            <View style={styles.footerInfoRow}>
              <FontAwesome6 name="location-dot" size={13} color={Palette.primary} solid />
              <Text style={[styles.footerInfoText, { color: theme.bannerText }]}>
                Thủ Dầu Một, Bình Dương
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.footerBottom, { borderTopColor: '#7DD3FC' }]}>
          <Text style={[styles.footerCopy, { color: theme.bannerSub }]}>
            © {new Date().getFullYear()} TechEdu Learning Hub. All rights reserved.
          </Text>
          <Text style={[styles.footerCopy, { color: theme.bannerSub }]}>
            Đồ án Tốt nghiệp — Hệ thống học tập CNTT tích hợp AI
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCopy: {
    justifyContent: 'center',
  },
  brandStrong: {
    fontWeight: '800',
    letterSpacing: -0.4,
    lineHeight: 22,
  },
  brandSmall: {
    fontFamily: 'Lexend',
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  siteHeader: {
    borderBottomWidth: 1,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  headerInner: {
    width: '100%',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  mainNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    gap: 6,
    height: 56,
  },
  mainNavLink: {
    height: '100%',
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  mainNavText: {
    fontFamily: 'Lexend',
    fontSize: 14.5,
    fontWeight: '600',
  },
  mainNavUnderline: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 0,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: Palette.primary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  webIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 9.5,
    fontWeight: '800',
  },
  headerUserPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '800',
  },
  headerUserName: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '700',
    maxWidth: 130,
  },
  headerLoginBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLoginText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '700',
  },
  floatingAi: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Palette.orange,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 99,
    ...Platform.select({
      ios: {
        shadowColor: '#FF5722',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  floatingAiText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '800',
  },
  courseCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  courseCover: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  coverLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  coverIconBox: {
    width: 56,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverCategory: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  statusPillText: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '700',
  },
  courseBody: {
    padding: 16,
  },
  bodyTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  levelBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  levelBadgeText: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '700',
  },
  lessonCountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  lessonCountText: {
    fontFamily: 'Lexend',
    fontSize: 12,
    fontWeight: '600',
  },
  courseTitle: {
    fontFamily: 'Lexend',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    marginBottom: 6,
  },
  courseDesc: {
    fontFamily: 'Lexend',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  instructorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 12,
  },
  instructorText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
  },
  courseFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  freeLabel: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '700',
    color: Palette.success,
  },
  ctaWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ctaText: {
    fontFamily: 'Lexend',
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primary,
  },
  // Preview Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalDialog: {
    width: '100%',
    maxWidth: 560,
    borderRadius: 16,
    overflow: 'hidden',
  },
  modalHero: {
    padding: 22,
    borderBottomWidth: 1,
    position: 'relative',
  },
  modalCloseBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  modalBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    paddingRight: 36,
  },
  modalLevelBadge: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  modalLevelText: {
    fontFamily: 'Lexend',
    fontSize: 11,
    fontWeight: '700',
    color: Palette.primary,
  },
  modalCatText: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  modalTitle: {
    fontFamily: 'Lexend',
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 27,
  },
  modalBody: {
    padding: 20,
    gap: 14,
  },
  modalStatsBar: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  modalStatCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  modalStatLabel: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
  },
  modalStatVal: {
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '700',
  },
  modalSectionTitle: {
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '700',
  },
  modalDesc: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    lineHeight: 21,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
  },
  modalOutlineBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  modalOutlineText: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '600',
  },
  modalPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  modalPrimaryText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '700',
  },
  // Footer
  footer: {
    marginTop: 28,
    borderTopWidth: 1,
    paddingTop: 32,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    width: '100%',
  },
  footerInner: {
    width: '100%',
  },
  footerGrid: {
    gap: 24,
    paddingBottom: 24,
  },
  footerCol: {
    gap: 8,
  },
  footerDesc: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    lineHeight: 21,
    marginTop: 4,
    maxWidth: 340,
  },
  footerHeading: {
    fontFamily: 'Lexend',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  footerLink: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '500',
    paddingVertical: 2,
  },
  footerInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerInfoText: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
  },
  footerBottom: {
    borderTopWidth: 1,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  footerCopy: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
  },
});
