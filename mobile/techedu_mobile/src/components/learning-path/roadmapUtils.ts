import { Palette } from '@/constants/theme';

export const GOAL_OPTIONS = [
  { value: 'TIN_HOC_CO_BAN', label: 'Tin học cơ bản' },
  { value: 'TIN_HOC_NANG_CAO', label: 'Tin học nâng cao' },
  { value: 'PYTHON', label: 'Lập trình Python' },
  { value: 'JAVA', label: 'Lập trình Java' },
  { value: 'SKILL_IMPROVEMENT', label: 'Cải thiện kỹ năng' },
] as const;

export const LEVEL_OPTIONS = [
  { value: 'BEGINNER', label: 'Mới bắt đầu' },
  { value: 'BASIC', label: 'Cơ bản' },
  { value: 'INTERMEDIATE', label: 'Trung bình' },
  { value: 'ADVANCED', label: 'Nâng cao' },
] as const;

export function getStatusMeta(status?: string): {
  label: string;
  tone: 'primary' | 'success' | 'warning' | 'neutral';
} {
  switch ((status || '').toUpperCase()) {
    case 'PAUSED':
      return { label: 'Tạm dừng', tone: 'warning' };
    case 'IN_PROGRESS':
      return { label: 'Đang học', tone: 'primary' };
    case 'COMPLETED':
      return { label: 'Đã hoàn thành', tone: 'success' };
    case 'SKIPPED':
      return { label: 'Đã bỏ qua', tone: 'neutral' };
    case 'NOT_STARTED':
    default:
      return { label: 'Chưa bắt đầu', tone: 'neutral' };
  }
}

export function getItemTypeMeta(itemType?: string): {
  label: string;
  icon: string;
  color: string;
} {
  switch ((itemType || '').toUpperCase()) {
    case 'VIDEO':
      return { label: 'Video bài giảng', icon: 'circle-play', color: Palette.primary };
    case 'DOCUMENT':
      return { label: 'Tài liệu học tập', icon: 'file-pdf', color: '#DC2626' };
    case 'QUIZ':
      return { label: 'Bài trắc nghiệm', icon: 'circle-question', color: '#7C3AED' };
    case 'OFFICE_PRACTICE':
    case 'PRACTICE':
      return { label: 'Bài luyện tập', icon: 'laptop-code', color: '#EA580C' };
    case 'CODING_PRACTICE':
      return { label: 'Bài luyện tập', icon: 'code', color: '#2563EB' };
    case 'ASSESSMENT':
      return { label: 'Bài đánh giá năng lực', icon: 'clipboard-check', color: '#D97706' };
    case 'THEORY_LESSON':
    default:
      return { label: 'Bài giảng lý thuyết', icon: 'book-open', color: Palette.primary };
  }
}

export function getStageVisual(title?: string): { icon: string; color: string; image?: any } {
  const lower = (title || '').toLowerCase();
  if (lower.includes('excel') || lower.includes('bảng tính')) {
    return {
      icon: 'file-excel',
      color: '#16A34A',
      image: require('@/assets/images/courses/excel-icon.svg'),
    };
  }
  if (lower.includes('powerpoint') || lower.includes('ppt') || lower.includes('trình chiếu')) {
    return {
      icon: 'file-powerpoint',
      color: '#F97316',
      image: require('@/assets/images/courses/powerpoint-icon.svg'),
    };
  }
  if (lower.includes('word') || lower.includes('soạn thảo')) {
    return {
      icon: 'file-word',
      color: '#2563EB',
      image: require('@/assets/images/courses/word-icon.svg'),
    };
  }
  if (lower.includes('python') || lower.includes('java') || lower.includes('lập trình')) {
    return {
      icon: 'code',
      color: '#7C3AED',
      image: require('@/assets/images/courses/code-icon.svg'),
    };
  }
  if (lower.includes('đánh giá') || lower.includes('kiểm tra') || lower.includes('thi')) {
    return { icon: 'clipboard-check', color: '#D97706' };
  }
  return { icon: 'graduation-cap', color: Palette.primary };
}

export function formatMinutes(minutes?: number): string {
  const m = Math.max(0, Math.round(Number(minutes || 0)));
  if (m === 0) return 'Chưa xác định';
  if (m < 60) return `~${m} phút`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `~${h}g ${rem}p` : `~${h} giờ`;
}

export function findContinueTarget(stages: any[]): {
  state: 'empty' | 'not_started' | 'in_progress' | 'completed';
  stage: any | null;
  item: any | null;
} {
  if (!Array.isArray(stages) || stages.length === 0) {
    return { state: 'empty', stage: null, item: null };
  }

  let anyCompleted = false;
  let firstUnfinishedStage: any = null;
  let firstUnfinishedItem: any = null;

  for (const st of stages) {
    const items = Array.isArray(st.items) ? st.items : [];
    for (const it of items) {
      if (it.status === 'COMPLETED') {
        anyCompleted = true;
      } else if (it.status !== 'SKIPPED' && !firstUnfinishedItem) {
        firstUnfinishedStage = st;
        firstUnfinishedItem = it;
      }
    }
  }

  if (!firstUnfinishedItem) {
    return {
      state: 'completed',
      stage: stages[stages.length - 1],
      item: null,
    };
  }

  return {
    state: anyCompleted || firstUnfinishedStage?.status === 'IN_PROGRESS' ? 'in_progress' : 'not_started',
    stage: firstUnfinishedStage,
    item: firstUnfinishedItem,
  };
}
