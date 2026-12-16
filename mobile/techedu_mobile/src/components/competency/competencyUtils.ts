export interface CompetencyLevelMeta {
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  border: string;
  icon: 'circle-check' | 'triangle-exclamation' | 'circle-minus';
}

export const COMPETENCY_LEVEL_META: Record<string, CompetencyLevelMeta> = {
  NOT_ASSESSED: {
    label: 'Chưa đánh giá',
    shortLabel: 'Chưa đánh giá',
    color: '#64748B',
    bg: '#F1F5F9',
    border: '#CBD5E1',
    icon: 'circle-minus',
  },
  NEEDS_IMPROVEMENT: {
    label: 'Cần cải thiện',
    shortLabel: 'Cần cải thiện',
    color: '#1D6FB8',
    bg: '#F0F7FF',
    border: '#7CC4FA',
    icon: 'triangle-exclamation',
  },
  BASIC: {
    label: 'Cơ bản (Cần cải thiện)',
    shortLabel: 'Cơ bản',
    color: '#1D6FB8',
    bg: '#F0F7FF',
    border: '#7CC4FA',
    icon: 'triangle-exclamation',
  },
  INTERMEDIATE: {
    label: 'Trung bình khá',
    shortLabel: 'Trung bình khá',
    color: '#D97706',
    bg: '#FFFBEB',
    border: '#FCD34D',
    icon: 'triangle-exclamation',
  },
  PROFICIENT: {
    label: 'Đạt ngưỡng (Thành thạo)',
    shortLabel: 'Đạt ngưỡng',
    color: '#16A34A',
    bg: '#F0FDF4',
    border: '#86EFAC',
    icon: 'circle-check',
  },
  EXCELLENT: {
    label: 'Xuất sắc',
    shortLabel: 'Xuất sắc',
    color: '#15803D',
    bg: '#DCFCE7',
    border: '#4ADE80',
    icon: 'circle-check',
  },
};

export function getCompetencyLevelMeta(level?: string | null): CompetencyLevelMeta {
  const key = (level || 'NOT_ASSESSED').toUpperCase();
  return COMPETENCY_LEVEL_META[key] || COMPETENCY_LEVEL_META.NOT_ASSESSED;
}

export function getDataSufficiencyLabel(sufficiency?: string | null): string {
  switch ((sufficiency || '').toUpperCase()) {
    case 'SUFFICIENT':
      return 'Đủ dữ liệu đánh giá';
    case 'PARTIAL':
      return 'Kết quả tạm thời (thiếu minh chứng)';
    default:
      return 'Chưa đủ dữ liệu đánh giá';
  }
}

export function getEvidenceSourceLabel(sourceType?: string | null): string {
  switch ((sourceType || '').toUpperCase()) {
    case 'ASSESSMENT_THEORY':
      return 'Đánh giá năng lực (Lý thuyết)';
    case 'ASSESSMENT_PRACTICAL':
      return 'Thực hành đánh giá (đồng bộ Web)';
    case 'OFFICE_PRACTICAL':
      return 'Bài thực hành Office (đồng bộ Web)';
    case 'QUIZ_PRACTICE':
      return 'Luyện tập / Ôn tập lỗi sai';
    case 'CODING':
      return 'Thực hành lập trình (đồng bộ Web)';
    default:
      return 'Minh chứng đánh giá';
  }
}

export interface SkillVisual {
  icon: 'file-word' | 'file-excel' | 'file-powerpoint' | 'laptop-code' | 'microchip' | 'globe' | 'award';
  color: string;
  bg: string;
}

export function getSkillVisual(code?: string | null, name?: string | null): SkillVisual {
  const txt = `${code || ''} ${name || ''}`.toUpperCase();
  if (txt.includes('WORD')) {
    return { icon: 'file-word', color: '#2563EB', bg: '#EFF6FF' };
  }
  if (txt.includes('EXCEL')) {
    return { icon: 'file-excel', color: '#16A34A', bg: '#F0FDF4' };
  }
  if (txt.includes('POWERPOINT') || txt.includes('PPT')) {
    return { icon: 'file-powerpoint', color: '#1D6FB8', bg: '#F0F7FF' };
  }
  if (txt.includes('PYTHON') || txt.includes('JAVA') || txt.includes('PROG')) {
    return { icon: 'laptop-code', color: '#7C3AED', bg: '#F5F3FF' };
  }
  if (txt.includes('NETWORK') || txt.includes('MẠNG') || txt.includes('INTERNET')) {
    return { icon: 'globe', color: '#0284C7', bg: '#F0F9FF' };
  }
  return { icon: 'microchip', color: '#1D6FB8', bg: '#F0F7FF' };
}

export function isWebOnlyPracticalSkill(code?: string | null, name?: string | null): boolean {
  const txt = `${code || ''} ${name || ''}`.toUpperCase();
  return (
    txt.includes('WORD') ||
    txt.includes('EXCEL') ||
    txt.includes('POWERPOINT') ||
    txt.includes('PPT') ||
    txt.includes('PYTHON') ||
    txt.includes('JAVA')
  );
}

export function isCodingGroup(group?: Record<string, any> | null): boolean {
  if (!group) return false;
  const txt = `${group.code || ''} ${group.name || ''}`.toUpperCase();
  return txt.includes('LAP_TRINH') || txt.includes('PROGRAM') || txt.includes('CODING') || txt.includes('LẬP TRÌNH');
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}
