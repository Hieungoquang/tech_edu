import type { BadgeCatalogItem } from '@/types/api';

export interface BadgeVisual {
  icon:
    | 'shoe-prints'
    | 'book-open'
    | 'dumbbell'
    | 'crown'
    | 'graduation-cap'
    | 'shield-halved'
    | 'circle-check'
    | 'gem'
    | 'award'
    | 'fire'
    | 'bolt'
    | 'comments'
    | 'comment-dots'
    | 'compass'
    | 'layer-group'
    | 'route'
    | 'wrench'
    | 'medal'
    | 'star';
  color: string;
  bg: string;
}

const BADGE_VISUAL_MAP: Record<string, BadgeVisual> = {
  FIRST_LESSON: { icon: 'shoe-prints', color: '#059669', bg: '#ECFDF5' },
  LESSON_10: { icon: 'book-open', color: '#0284C7', bg: '#F0F9FF' },
  LESSON_25: { icon: 'dumbbell', color: '#7C3AED', bg: '#F5F3FF' },
  LESSON_50: { icon: 'crown', color: '#DC2626', bg: '#FEF2F2' },
  COURSE_COMPLETE: { icon: 'graduation-cap', color: '#D97706', bg: '#FFFBEB' },
  FIRST_EXAM: { icon: 'shield-halved', color: '#0369A1', bg: '#F0F9FF' },
  EXAM_PASS: { icon: 'circle-check', color: '#16A34A', bg: '#F0FDF4' },
  EXAM_PERFECT: { icon: 'gem', color: '#B91C1C', bg: '#FEF2F2' },
  EXAM_5_PASS: { icon: 'award', color: '#EA580C', bg: '#FFF7ED' },
  STREAK_3: { icon: 'fire', color: '#F97316', bg: '#FFF7ED' },
  STREAK_7: { icon: 'fire', color: '#DC2626', bg: '#FEF2F2' },
  STREAK_14: { icon: 'bolt', color: '#9333EA', bg: '#FAF5FF' },
  STREAK_30: { icon: 'crown', color: '#CA8A04', bg: '#FEFCE8' },
  FIRST_COMMENT: { icon: 'comment-dots', color: '#6366F1', bg: '#EEF2FF' },
  COMMENT_10: { icon: 'comments', color: '#0891B2', bg: '#ECFEFF' },
  FIRST_ENROLL: { icon: 'compass', color: '#65A30D', bg: '#F7FEE7' },
  ENROLL_3: { icon: 'layer-group', color: '#0D9488', bg: '#F0FDFA' },
  PATH_STAGE_1: { icon: 'route', color: '#EA580C', bg: '#FFF7ED' },
  MISTAKE_FIRST_FIXED: { icon: 'wrench', color: '#2563EB', bg: '#EFF6FF' },
  MISTAKE_10_FIXED: { icon: 'shield-halved', color: '#7C3AED', bg: '#F5F3FF' },
  COMPETENCY_MASTER: { icon: 'star', color: '#16A34A', bg: '#F0FDF4' },
};

export function getBadgeVisual(badge: BadgeCatalogItem): BadgeVisual {
  const code = (badge.code || badge.badgeCode || '').toUpperCase();
  if (BADGE_VISUAL_MAP[code]) return BADGE_VISUAL_MAP[code];
  return { icon: 'medal', color: badge.color || '#EA580C', bg: '#FFF7ED' };
}

export function normalizeBadgeCategory(rawCategory?: string | null): string {
  const c = (rawCategory || '').trim();
  if (!c) return 'Học tập';
  const low = c.toLowerCase();
  if (low === 'streak') return 'Chuỗi ngày học';
  if (low === 'thi thử') return 'Đánh giá kiến thức';
  return c;
}

export function getBadgeTargetRoute(badge: BadgeCatalogItem): {
  label: string;
  route: string;
} {
  const code = (badge.code || badge.badgeCode || '').toUpperCase();
  if (code.startsWith('PATH_')) return { label: 'Mở Lộ trình học tập', route: '/learning-path' };
  if (code.startsWith('MISTAKE_')) return { label: 'Mở Sổ tay lỗi sai', route: '/mistakes' };
  if (code.startsWith('COMPETENCY_')) return { label: 'Mở Hồ sơ năng lực', route: '/competency-profile' };
  if (code.includes('EXAM')) return { label: 'Đến Hồ sơ năng lực', route: '/competency-profile' };
  return { label: 'Đến Khóa học', route: '/(tabs)/courses' };
}

export function getXpActionMeta(actionType?: string | null): {
  label: string;
  icon: 'book-open' | 'circle-check' | 'gem' | 'graduation-cap' | 'medal' | 'fire' | 'comment-dots' | 'bolt';
  color: string;
} {
  switch ((actionType || '').toUpperCase()) {
    case 'LESSON_COMPLETE':
      return { label: 'Hoàn thành bài học', icon: 'book-open', color: '#0284C7' };
    case 'EXAM_PASS':
      return { label: 'Đạt đánh giá', icon: 'circle-check', color: '#16A34A' };
    case 'EXAM_PERFECT':
      return { label: 'Điểm tuyệt đối', icon: 'gem', color: '#DC2626' };
    case 'COURSE_COMPLETE':
      return { label: 'Hoàn thành khóa học', icon: 'graduation-cap', color: '#D97706' };
    case 'BADGE_EARNED':
      return { label: 'Nhận huy hiệu', icon: 'medal', color: '#EA580C' };
    case 'STREAK_BONUS':
      return { label: 'Thưởng chuỗi ngày học', icon: 'fire', color: '#F97316' };
    case 'COMMENT_POST':
      return { label: 'Thảo luận bài học', icon: 'comment-dots', color: '#6366F1' };
    default:
      return { label: 'Hoạt động học tập', icon: 'bolt', color: '#EA580C' };
  }
}

export function formatAchievementDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()} ${hh}:${mi}`;
}
