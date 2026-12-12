export interface MistakeStatusMeta {
  label: string;
  color: string;
  bg: string;
  border: string;
}

export const MISTAKE_STATUS_META: Record<string, MistakeStatusMeta> = {
  UNRESOLVED: {
    label: 'Chưa khắc phục',
    color: '#C2410C',
    bg: '#FFF7ED',
    border: '#FDBA74',
  },
  REOPENED: {
    label: 'Cần ôn lại',
    color: '#B91C1C',
    bg: '#FEF2F2',
    border: '#FCA5A5',
  },
  REVIEWING: {
    label: 'Đang ôn tập',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    border: '#93C5FD',
  },
  RESOLVED: {
    label: 'Đã khắc phục',
    color: '#15803D',
    bg: '#F0FDF4',
    border: '#86EFAC',
  },
};

export function getMistakeStatusMeta(status?: string): MistakeStatusMeta {
  const key = (status || 'UNRESOLVED').toUpperCase();
  return MISTAKE_STATUS_META[key] || MISTAKE_STATUS_META.UNRESOLVED;
}

export function getMistakeTypeLabel(mistakeType?: string, domain?: string): string {
  const t = (mistakeType || '').toUpperCase();
  if (t === 'THEORY_MCQ') return 'Trắc nghiệm lý thuyết';
  if (t === 'WORD_FORMAT') return 'Thực hành Word (Web)';
  if (t === 'EXCEL_FORMULA') return 'Thực hành Excel (Web)';
  if (t === 'PPT_DESIGN') return 'Thực hành PowerPoint (Web)';
  const d = (domain || '').toUpperCase();
  if (d === 'THEORY') return 'Trắc nghiệm lý thuyết';
  if (d === 'OFFICE_WORD') return 'Thực hành Word (Web)';
  if (d === 'OFFICE_EXCEL') return 'Thực hành Excel (Web)';
  if (d === 'OFFICE_POWERPOINT') return 'Thực hành PowerPoint (Web)';
  return 'Câu hỏi kiến thức';
}

export function isWebOnlyOfficeMistake(mistake?: Record<string, any> | null): boolean {
  if (!mistake) return false;
  const d = String(mistake.domain || '').toUpperCase();
  const t = String(mistake.mistakeType || '').toUpperCase();
  return (
    d === 'OFFICE_WORD' ||
    d === 'OFFICE_EXCEL' ||
    d === 'OFFICE_POWERPOINT' ||
    t === 'WORD_FORMAT' ||
    t === 'EXCEL_FORMULA' ||
    t === 'PPT_DESIGN'
  );
}

export function stripHtmlText(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getMistakeDisplayTitle(mistake?: Record<string, any> | null): string {
  if (!mistake) return 'Lỗi sai học tập';
  const rawTitle = String(mistake.title || '').trim();
  const isGenericTechnical =
    !rawTitle ||
    rawTitle.startsWith('Lỗi câu hỏi trắc nghiệm #') ||
    rawTitle.toLowerCase() === 'lỗi kiến thức: tổng hợp';

  if (isGenericTechnical) {
    const desc = stripHtmlText(mistake.shortDescription);
    if (desc) {
      return desc.length > 72 ? `${desc.slice(0, 72)}...` : desc;
    }
    return 'Câu hỏi ôn tập';
  }
  return rawTitle.replace(/^Lỗi kiến thức:\s*/i, '');
}

export function formatMistakeDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()} ${hh}:${mi}`;
}

export function safeParseJsonArray<T = any>(raw?: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
