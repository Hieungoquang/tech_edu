import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type {
  AchievementsResponse,
  AiChatResponse,
  AuthResponse,
  CertificatesResponse,
  ClassroomItem,
  CourseDetail,
  CourseSummary,
  DashboardData,
  ExamQuestionsResponse,
  ExamSubmitResponse,
  LessonCommentItem,
  LessonNoteItem,
  MobileUser,
  MockExamSummary,
  NotificationItem,
} from '@/types/api';

const STORAGE_SERVER_URL_KEY = '@techedu_server_url';
const DEFAULT_BACKEND_PORT = '8081';
const DEFAULT_CLOUD_API_URL = 'https://techedu-backend-ttt3.onrender.com';
const PRODUCTION_API_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_CLOUD_API_URL).trim().replace(/\/+$/, '');

export const isDevServerOverrideAllowed =
  (typeof __DEV__ !== 'undefined' && __DEV__) ||
  process.env.EXPO_PUBLIC_ALLOW_CUSTOM_SERVER === 'true';

let cachedBaseUrl: string | null = null;
let currentAuthToken: string | null = null;
let onUnauthorizedCallback: ((reason?: string) => void) | null = null;

export function setOnUnauthorizedHandler(handler: ((reason?: string) => void) | null) {
  onUnauthorizedCallback = handler;
}

/**
 * Default backend server URL: points to Render Cloud backend so Web (Vercel) & Mobile share 1 single database (Neon).
 * Developers can still override with a local LAN IP in Settings when needed.
 */
export function getDefaultServerUrl(): string {
  if (PRODUCTION_API_URL) {
    return PRODUCTION_API_URL;
  }
  if (Platform.OS === 'web') {
    return `http://localhost:${DEFAULT_BACKEND_PORT}`;
  }
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:${DEFAULT_BACKEND_PORT}`;
    }
  }

  if (Platform.OS === 'android') {
    return `http://10.0.2.2:${DEFAULT_BACKEND_PORT}`;
  }
  return `http://localhost:${DEFAULT_BACKEND_PORT}`;
}

export function normalizeServerUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed) return getDefaultServerUrl();
  if (!/^https?:\/\//i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  return trimmed;
}

export async function loadServerUrl(): Promise<string> {
  if (!isDevServerOverrideAllowed) {
    cachedBaseUrl = getDefaultServerUrl();
    return cachedBaseUrl;
  }
  if (cachedBaseUrl) return cachedBaseUrl;
  try {
    const saved = await AsyncStorage.getItem(STORAGE_SERVER_URL_KEY);
    if (saved) {
      cachedBaseUrl = normalizeServerUrl(saved);
      return cachedBaseUrl;
    }
  } catch {
    // ignore storage errors
  }
  cachedBaseUrl = getDefaultServerUrl();
  return cachedBaseUrl;
}

export async function saveServerUrl(url: string): Promise<string> {
  if (!isDevServerOverrideAllowed) {
    return getDefaultServerUrl();
  }
  const normalized = normalizeServerUrl(url);
  cachedBaseUrl = normalized;
  await AsyncStorage.setItem(STORAGE_SERVER_URL_KEY, normalized);
  return normalized;
}

export async function resetServerUrl(): Promise<string> {
  const def = getDefaultServerUrl();
  cachedBaseUrl = def;
  await AsyncStorage.removeItem(STORAGE_SERVER_URL_KEY);
  return def;
}

export function setApiAuthToken(token: string | null) {
  currentAuthToken = token && token.trim() ? token.trim() : null;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const baseUrl = await loadServerUrl();
  const url = `${baseUrl}${path}`;
  const { method = 'GET', body, timeoutMs = 15000 } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (currentAuthToken !== null) {
    headers['Authorization'] = `Bearer ${currentAuthToken}`;
  }

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!response.ok) {
      let msg = `Lỗi máy chủ (${response.status})`;
      let accountLocked = false;
      if (json && typeof json === 'object') {
        if ('message' in json && (json as { message?: unknown }).message) {
          msg = String((json as { message: unknown }).message);
        } else if ('error' in json && (json as { error?: unknown }).error) {
          msg = String((json as { error: unknown }).error);
        }
        if ('accountLocked' in json && Boolean((json as { accountLocked?: unknown }).accountLocked)) {
          accountLocked = true;
        }
      }
      if ((response.status === 401 || (response.status === 403 && accountLocked)) && !path.includes('/auth/')) {
        onUnauthorizedCallback?.(msg);
      }
      throw new ApiError(msg, response.status);
    }

    return json as T;
  } catch (err: unknown) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('Kết nối quá hạn. Kiểm tra lại địa chỉ Backend và Wi-Fi cùng mạng.');
    }
    throw new ApiError(
      `Không thể kết nối tới máy chủ (${baseUrl}). Hãy đảm bảo Backend Spring Boot đang chạy và chung mạng Wi-Fi.`
    );
  } finally {
    clearTimeout(timer);
  }
}

export const mobileApi = {
  // Auth
  login: (email: string, password: string) =>
    request<AuthResponse>('/api/mobile/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  register: (fullName: string, email: string, password: string) =>
    request<AuthResponse>('/api/mobile/auth/register', {
      method: 'POST',
      body: { fullName, email, password },
    }),

  logout: () =>
    request<{ success: boolean }>('/api/mobile/auth/logout', {
      method: 'POST',
    }),

  exchangeOAuthTicket: (ticket: string) =>
    request<AuthResponse>(`/api/mobile/auth/oauth2/exchange?ticket=${encodeURIComponent(ticket)}`),

  forgotPasswordSendOtp: (email: string) =>
    request<{ success: boolean; message?: string; error?: string; cooldownSeconds?: number }>(
      '/api/web/auth/forgot-password/send-otp',
      { method: 'POST', body: { email } }
    ),

  forgotPasswordVerify: (
    email: string,
    otp: string,
    newPassword: string,
    confirmPassword: string
  ) =>
    request<{ success?: boolean; message?: string; error?: string }>(
      '/api/web/auth/forgot-password/verify',
      { method: 'POST', body: { email, otp, newPassword, confirmPassword } }
    ),

  // Dashboard
  getDashboard: () => request<DashboardData>('/api/mobile/dashboard'),

  // Courses & Lessons
  getCourses: (params?: { search?: string; category?: string }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.category && params.category !== 'all') query.set('category', params.category);
    const qs = query.toString();
    return request<CourseSummary[]>(`/api/mobile/courses${qs ? `?${qs}` : ''}`);
  },

  getCourseDetail: (courseId: number) =>
    request<CourseDetail>(`/api/mobile/courses/${courseId}`),

  enrollCourse: (courseId: number) =>
    request<{ success: boolean; message: string }>(`/api/mobile/courses/${courseId}/enroll`, {
      method: 'POST',
    }),

  completeLesson: (lessonId: number) =>
    request<{ success: boolean; message: string }>(`/api/mobile/lessons/${lessonId}/complete`, {
      method: 'POST',
    }),

  // Competency Assessments (Unified REST API with Web)
  getAssessmentOverview: (params?: { tab?: string; subjectId?: number; difficulty?: string; keyword?: string }) => {
    const qs = new URLSearchParams();
    if (params?.tab) qs.set('tab', params.tab);
    if (params?.subjectId) qs.set('subjectId', String(params.subjectId));
    if (params?.difficulty) qs.set('difficulty', params.difficulty);
    if (params?.keyword) qs.set('keyword', params.keyword);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ success: boolean; kpis: any; assessments: any[] }>(`/api/assessments/student/overview${suffix}`);
  },

  getAssessmentInfo: (examId: number) =>
    request<{ success: boolean; assessment: any; recentAttempts: any[] }>(`/api/assessments/student/${examId}/info`),

  startAssessment: (examId: number) =>
    request<{ success: boolean; attemptId: number; remainingSeconds: number }>(`/api/assessments/student/${examId}/start`, {
      method: 'POST',
    }),

  getAssessmentRoom: (attemptId: number) =>
    request<{ success: boolean; alreadySubmitted: boolean; attemptId: number; remainingSeconds: number; exam: any; questions: any[] }>(
      `/api/assessments/student/attempts/${attemptId}/room`
    ),

  saveAssessmentAnswer: (
    attemptId: number,
    payload: { questionId: number; selectedOptionIds?: number[]; answerText?: string; flagged?: boolean }
  ) =>
    request<{ success: boolean; savedAt: string }>(`/api/assessments/student/attempts/${attemptId}/answer`, {
      method: 'POST',
      body: payload,
    }),

  submitAssessment: (attemptId: number, autoSubmit = false) =>
    request<{ success: boolean; attemptId: number; totalScore: number; passed: boolean; message: string }>(
      `/api/assessments/student/attempts/${attemptId}/submit`,
      { method: 'POST', body: { autoSubmit } }
    ),

  getAssessmentResult: (attemptId: number) =>
    request<{
      success: boolean;
      inProgress: boolean;
      attempt: any;
      topicBreakdown: any[];
      previousAttempts: any[];
      showAnswers: boolean;
      showDetailedExplanation: boolean;
      answers: any[];
      aiAnalysis: any;
    }>(`/api/assessments/student/attempts/${attemptId}/result`),

  triggerAssessmentAiAnalysis: (attemptId: number, refresh = false) =>
    request<{ success: boolean; aiAnalysis: any }>(
      `/api/assessments/student/attempts/${attemptId}/ai-analysis?refresh=${refresh}`,
      { method: 'POST', timeoutMs: 45000 }
    ),

  getAssessmentHistory: () =>
    request<{
      success: boolean;
      summary: any;
      history: any[];
      scoreTrend: any[];
      topicAverages: any[];
      masteredTopics: string[];
      weakTopics: string[];
      aiRecommendations: any[];
    }>('/api/assessments/student/history'),

  // Legacy Mock Exams
  getExams: () => request<MockExamSummary[]>('/api/mobile/exams'),

  getExamQuestions: (examId: number) =>
    request<ExamQuestionsResponse>(`/api/mobile/exams/${examId}/questions`),

  submitExam: (examId: number, answers: Record<string, string>) =>
    request<ExamSubmitResponse>(`/api/mobile/exams/${examId}/submit`, {
      method: 'POST',
      body: { answers },
    }),

  // Classrooms, Notifications, Achievements, Certificates
  getClassrooms: () => request<ClassroomItem[]>('/api/mobile/classrooms'),

  getWebClassrooms: (params?: { status?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{
      success: boolean;
      classrooms: ClassroomItem[];
      stats?: Record<string, any>;
      enrolledCourseIds?: number[];
    }>(`/api/web/classrooms${suffix}`);
  },

  getClassroomDetail: (classroomId: number) =>
    request<{
      success: boolean;
      classroom: ClassroomItem;
      requireApproval?: boolean;
      pendingRequest?: boolean;
      isEnrolled?: boolean;
      announcements?: any[];
      materials?: any[];
      sessions?: any[];
    }>(`/api/web/classrooms/${classroomId}`),

  joinClassroom: (classroomId: number) =>
    request<{ success: boolean; meetingUrl?: string; message?: string; error?: string }>(
      '/api/web/classrooms/join',
      { method: 'POST', body: { classroomId } }
    ),

  requestJoinClassroom: (classroomId: number) =>
    request<{ success: boolean; message?: string; error?: string }>(
      `/api/web/classrooms/${classroomId}/request-join`,
      { method: 'POST' }
    ),

  getNotifications: () => request<NotificationItem[]>('/api/mobile/notifications'),

  getAchievements: () => request<AchievementsResponse>('/api/mobile/achievements'),

  getCertificates: () => request<CertificatesResponse>('/api/mobile/certificates'),

  claimCertificate: (courseId: number) =>
    request<{ success: boolean; message: string; certificateCode?: string; viewUrl?: string }>(
      `/api/mobile/certificates/claim/${courseId}`,
      { method: 'POST' }
    ),

  // AI Tutor
  askAi: (
    question: string,
    context?: {
      courseId?: number;
      lessonId?: number;
      contextMode?: 'ALL' | 'COURSE' | 'LESSON';
      history?: { role: string; text: string }[];
    }
  ) =>
    request<AiChatResponse>('/api/ai/ask', {
      method: 'POST',
      body: {
        question,
        courseId: context?.courseId ?? null,
        lessonId: context?.lessonId ?? null,
        contextMode: context?.contextMode ?? (context?.lessonId ? 'LESSON' : context?.courseId ? 'COURSE' : 'ALL'),
        history: context?.history ?? undefined,
      },
      timeoutMs: 60000,
    }),

  getVoiceCapabilities: () =>
    request<{
      success?: boolean;
      sttAvailable?: boolean;
      ttsAvailable?: boolean;
      defaultVoice?: string;
      voices?: { id: string; label: string; gender: string }[];
    }>('/api/ai/voice/voices', { method: 'GET', timeoutMs: 12000 }),

  askAiVoice: (payload: {
    audioBase64?: string | null;
    mimeType?: string;
    question?: string | null;
    courseId?: number | null;
    lessonId?: number | null;
    history?: { role: string; text: string }[];
    voice?: string;
    rate?: number;
    includeAudio?: boolean;
  }) =>
    request<{
      success?: boolean;
      transcript?: string;
      answer?: string;
      sources?: { title?: string; sourceTitle?: string; pageNumber?: number; snippet?: string }[];
      audioBase64?: string | null;
      mimeType?: string;
      voice?: string;
      rate?: number;
      ttsFallback?: boolean;
      error?: string;
    }>('/api/ai/voice/ask', {
      method: 'POST',
      body: payload,
      timeoutMs: 75000,
    }),

  synthesizeAiVoice: (payload: { text: string; voice?: string; rate?: number }) =>
    request<{
      success?: boolean;
      audioBase64?: string;
      mimeType?: string;
      error?: string;
    }>('/api/ai/voice/tts', {
      method: 'POST',
      body: payload,
      timeoutMs: 35000,
    }),

  transcribeAiVoice: (payload: { audioBase64: string; mimeType?: string; language?: string }) =>
    request<{
      success?: boolean;
      transcript?: string;
      error?: string;
    }>('/api/ai/voice/stt', {
      method: 'POST',
      body: payload,
      timeoutMs: 40000,
    }),

  // Lesson Notes (Ghi chú cá nhân)
  getLessonNotes: (lessonId: number) =>
    request<{ success: boolean; total: number; notes: LessonNoteItem[] }>(
      `/api/lesson-notes?lessonId=${lessonId}`
    ),

  createLessonNote: (lessonId: number, courseId: number | undefined, content: string) =>
    request<{ success: boolean; id: number; content: string; createdAt?: string }>(
      '/api/lesson-notes',
      { method: 'POST', body: { lessonId, courseId, content } }
    ),

  updateLessonNote: (noteId: number, content: string) =>
    request<{ success: boolean; id: number; content: string; updatedAt?: string }>(
      `/api/lesson-notes/${noteId}`,
      { method: 'PUT', body: { content } }
    ),

  deleteLessonNote: (noteId: number) =>
    request<{ success: boolean }>(`/api/lesson-notes/${noteId}`, { method: 'DELETE' }),

  // Lesson Discussions (Thảo luận / Hỏi đáp)
  getLessonComments: (lessonId: number) =>
    request<{ comments: LessonCommentItem[]; totalCount: number }>(
      `/api/lesson-comments/lesson/${lessonId}`
    ),

  postLessonComment: (lessonId: number, content: string, parentId?: number | null) =>
    request<{ success: boolean; comment?: LessonCommentItem }>(
      `/api/lesson-comments/lesson/${lessonId}`,
      { method: 'POST', body: { content, parentId: parentId ?? null } }
    ),

  toggleLikeLessonComment: (commentId: number) =>
    request<{ success: boolean; likesCount?: number; isLiked?: boolean }>(
      `/api/lesson-comments/${commentId}/like`,
      { method: 'POST' }
    ),

  deleteLessonComment: (commentId: number) =>
    request<{ success: boolean }>(`/api/lesson-comments/${commentId}`, { method: 'DELETE' }),

  // Learning Path (LLM + RAG)
  getLearningPathDashboard: () => request<Record<string, any>>('/api/learning-paths/me'),

  saveLearningGoal: (body: Record<string, any>) =>
    request<Record<string, any>>('/api/learning-paths/goals', { method: 'POST', body }),

  generateLearningPath: (body: Record<string, any>) =>
    request<Record<string, any>>('/api/learning-paths/generate', {
      method: 'POST',
      body,
      timeoutMs: 75000,
    }),

  pauseLearningPath: (pathId: number) =>
    request<Record<string, any>>(`/api/learning-paths/${pathId}/pause`, { method: 'POST' }),

  resumeLearningPath: (pathId: number) =>
    request<Record<string, any>>(`/api/learning-paths/${pathId}/resume`, { method: 'POST' }),

  adaptLearningPath: (pathId: number) =>
    request<Record<string, any>>(`/api/learning-paths/${pathId}/adapt`, {
      method: 'POST',
      body: { triggerEvent: 'MOBILE_CHECK' },
      timeoutMs: 45000,
    }),

  respondLearningPathRecommendation: (recId: number, action: 'ACCEPT' | 'DISMISS') =>
    request<Record<string, any>>(`/api/learning-paths/recommendations/${recId}/respond`, {
      method: 'POST',
      body: { action },
    }),

  syncLearningPathProgress: () =>
    request<Record<string, any>>('/api/learning-paths/sync-progress', { method: 'POST' }),

  // Competency Profile
  getCompetencyProfile: (groupCode?: string) =>
    request<Record<string, any>>(
      groupCode ? `/api/competencies/me?groupCode=${encodeURIComponent(groupCode)}` : '/api/competencies/me'
    ),

  getCompetencySkillDetail: (competencyId: number) =>
    request<Record<string, any>>(`/api/competencies/me/skills/${competencyId}`),

  getCompetencyAiInsights: (groupCode: string, forceRefresh = false) =>
    request<Record<string, any>>('/api/competencies/me/ai-insights', {
      method: 'POST',
      body: { groupCode, forceRefresh },
      timeoutMs: 50000,
    }),

  improveCompetencySkill: (competencyId: number) =>
    request<Record<string, any>>(`/api/competencies/me/skills/${competencyId}/improve`, { method: 'POST' }),

  // Smart Mistake Notebook
  getMistakes: (params?: {
    domain?: string;
    subjectName?: string;
    mistakeType?: string;
    status?: string;
    search?: string;
    sortBy?: string;
    page?: number;
    size?: number;
  }) => {
    const q = new URLSearchParams();
    q.set('excludeCoding', 'true');
    if (params?.domain && params.domain !== 'ALL') q.set('domain', params.domain);
    if (params?.subjectName && params.subjectName !== 'ALL') q.set('subjectName', params.subjectName);
    if (params?.mistakeType && params.mistakeType !== 'ALL') q.set('mistakeType', params.mistakeType);
    if (params?.status && params.status !== 'ALL') q.set('status', params.status);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.sortBy) q.set('sortBy', params.sortBy);
    q.set('page', String(params?.page ?? 0));
    q.set('size', String(params?.size ?? 15));
    return request<Record<string, any>>(`/api/mistakes/me?${q.toString()}`);
  },

  getMistakeDetail: (mistakeId: number) =>
    request<Record<string, any>>(`/api/mistakes/${mistakeId}`),

  explainMistakeWithAi: (mistakeId: number) =>
    request<Record<string, any>>(`/api/mistakes/${mistakeId}/explain`, { method: 'POST', timeoutMs: 50000 }),

  pushMistakeToLearningPath: (mistakeId: number) =>
    request<Record<string, any>>(`/api/mistakes/${mistakeId}/push-to-path`, { method: 'POST' }),

  createMistakeReviewSession: (params?: {
    mode?: string;
    subjectName?: string;
    domain?: string;
    count?: number | 'ALL';
    mistakeId?: number;
  }) =>
    request<Record<string, any>>('/api/mistakes/review-sessions', {
      method: 'POST',
      body: {
        mode: params?.mode || 'COMPREHENSIVE',
        subjectName: params?.subjectName && params.subjectName !== 'ALL' ? params.subjectName : undefined,
        domain: params?.domain && params.domain !== 'ALL' ? params.domain : 'ALL',
        count: params?.count ?? 5,
        mistakeId: params?.mistakeId,
        mobileOnly: true,
      },
    }),

  submitMistakeReviewSession: (sessionId: number, answers: Record<string, string>) =>
    request<Record<string, any>>(`/api/mistakes/review-sessions/${sessionId}/submit`, {
      method: 'POST',
      body: { answers },
    }),

  // Profile & Account
  getMobileProfile: () =>
    request<{
      success: boolean;
      user: MobileUser;
      stats: {
        enrolledCoursesCount: number;
        completedLessonsCount: number;
        earnedBadgesCount: number;
        certificatesCount: number;
      };
    }>('/api/mobile/profile'),

  updateMobileProfile: (body: { fullName: string; phone?: string; avatarUrl?: string }) =>
    request<{ success: boolean; message?: string; user?: MobileUser }>('/api/mobile/profile/update', {
      method: 'POST',
      body,
    }),

  changeMobilePassword: (body: {
    oldPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) =>
    request<{ success: boolean; message?: string }>('/api/mobile/profile/change-password', {
      method: 'POST',
      body,
    }),

  // Connection test
  testConnection: async (customUrl?: string): Promise<boolean> => {
    const target = customUrl ? normalizeServerUrl(customUrl) : await loadServerUrl();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`${target}/api/mobile/dashboard`, { signal: controller.signal });
      return res.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  },
};
