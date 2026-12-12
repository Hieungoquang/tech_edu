export const GOAL_OPTIONS = [
  { value: 'TIN_HOC_CO_BAN', label: 'Tin học cơ bản' },
  { value: 'TIN_HOC_NANG_CAO', label: 'Tin học nâng cao' },
  { value: 'PYTHON', label: 'Lập trình Python' },
  { value: 'JAVA', label: 'Lập trình Java' },
  { value: 'SKILL_IMPROVEMENT', label: 'Cải thiện một kỹ năng cụ thể' },
];

export const LEVEL_OPTIONS = [
  { value: 'BEGINNER', label: 'Mới bắt đầu' },
  { value: 'BASIC', label: 'Cơ bản' },
  { value: 'INTERMEDIATE', label: 'Trung bình' },
  { value: 'ADVANCED', label: 'Nâng cao' },
];

export const STATUS_META = {
  NOT_STARTED: { label: 'Chưa bắt đầu', badge: 'lp-badge-slate', icon: 'fa-regular fa-circle' },
  IN_PROGRESS: { label: 'Đang học', badge: 'lp-badge-orange', icon: 'fa-solid fa-fire' },
  COMPLETED: { label: 'Hoàn thành', badge: 'lp-badge-green', icon: 'fa-solid fa-circle-check' },
  PAUSED: { label: 'Tạm dừng', badge: 'lp-badge-amber', icon: 'fa-solid fa-circle-pause' },
  SKIPPED: { label: 'Đã bỏ qua', badge: 'lp-badge-blue', icon: 'fa-solid fa-forward' },
};

export const ITEM_TYPE_META = {
  THEORY_LESSON: { label: 'Bài giảng', icon: 'fa-solid fa-book-open', color: '#ea580c', bg: '#fff7ed' },
  VIDEO: { label: 'Video bài giảng', icon: 'fa-solid fa-circle-play', color: '#ea580c', bg: '#fff7ed' },
  DOCUMENT: { label: 'Tài liệu', icon: 'fa-solid fa-file-lines', color: '#0284c7', bg: '#e0f2fe' },
  QUIZ: { label: 'Trắc nghiệm', icon: 'fa-solid fa-list-check', color: '#7c3aed', bg: '#f3e8ff' },
  OFFICE_PRACTICE: { label: 'Thực hành Office', icon: 'fa-solid fa-file-excel', color: '#15803d', bg: '#dcfce7' },
  CODING_PRACTICE: { label: 'Thực hành lập trình', icon: 'fa-solid fa-code', color: '#2563eb', bg: '#dbeafe' },
  ASSESSMENT: { label: 'Đánh giá năng lực', icon: 'fa-solid fa-clipboard-check', color: '#b45309', bg: '#fef3c7' },
};

export const REC_TYPE_LABELS = {
  REMEDIAL: 'Bổ sung củng cố',
  ADVANCE: 'Nâng cao kiến thức',
  SKIP_OPTIONAL: 'Rút gọn chặng tùy chọn',
  TEMPLATE_SUGGESTION: 'Đề xuất lộ trình mẫu',
  ENTRY_ASSESSMENT: 'Đánh giá đầu vào',
};

export function getGoalLabel(goalType) {
  return GOAL_OPTIONS.find((g) => g.value === goalType)?.label || 'Chưa thiết lập';
}

export function getItemLink(item) {
  if (!item) return '/courses';
  if (item.lessonId) return `/lessons/${item.lessonId}`;
  if (item.practiceTaskId) return `/practice/tasks/${item.practiceTaskId}`;
  if (item.codingProblemId) return `/coding-practice/${item.codingProblemId}`;
  if (item.assessmentExamId) return `/assessments/${item.assessmentExamId}/info`;
  if (item.courseId) return `/courses/${item.courseId}`;
  return '/courses';
}

export function getRecommendationLink(rec) {
  if (!rec) return null;
  if (rec.suggestedLessonId) return `/lessons/${rec.suggestedLessonId}`;
  if (rec.suggestedPracticeTaskId) return `/practice/tasks/${rec.suggestedPracticeTaskId}`;
  if (rec.suggestedCodingProblemId) return `/coding-practice/${rec.suggestedCodingProblemId}`;
  if (rec.suggestedAssessmentId) return `/assessments/${rec.suggestedAssessmentId}/info`;
  if (rec.suggestedCourseId) return `/courses/${rec.suggestedCourseId}`;
  return null;
}

export function getActivityLink(act) {
  if (!act) return '/courses';
  if (act.lessonId) return `/lessons/${act.lessonId}`;
  if (act.assessmentExamId) return `/assessments/${act.assessmentExamId}/info`;
  if (act.courseId) return `/courses/${act.courseId}`;
  return '/courses';
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMinutes(mins) {
  const m = Number(mins || 0);
  if (m < 60) return `${m} phút`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h} giờ ${rem} phút` : `${h} giờ`;
}
