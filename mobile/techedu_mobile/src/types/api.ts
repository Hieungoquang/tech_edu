export interface MobileUser {
  id: number;
  userName: string;
  email: string;
  fullName: string;
  phone?: string;
  authProvider?: string;
  role: string;
  avatarUrl: string;
}

export interface AuthResponse {
  success: boolean;
  user?: MobileUser;
  token?: string;
  message?: string;
}

export interface ClassroomItem {
  id: number;
  title: string;
  description?: string;
  subject: string;
  instructorName: string;
  status: string;
  platform?: string;
  meetingUrl?: string;
  scheduleText?: string;
  startTime?: string;
  endTime?: string;
  courseId?: number;
  courseTitle?: string;
  isLocked?: boolean;
  accessType?: string;
  recordingUrl?: string;
  materialsUrl?: string;
  weeklyDays?: string;
  attendeeCount?: number;
  materialCount?: number;
}

export interface DashboardData {
  totalCourses: number;
  xp: number;
  level: number;
  streak: number;
  enrolledCount: number;
  completedLessonsCount: number;
  examCount: number;
  unreadNotifications: number;
  upcomingClassrooms: ClassroomItem[];
}

export interface CourseSummary {
  id: number;
  title: string;
  description: string;
  category: string;
  level: string;
  instructor: string;
  totalLessons: number;
  enrolled: boolean;
  enrolledCount?: number;
  completedLessons: number;
  progressPct: number;
}

export interface LessonItem {
  id: number;
  courseId: number;
  title: string;
  description: string;
  content: string;
  videoUrl: string;
  pdfUrl?: string;
  duration?: number;
  chapterTitle?: string;
  lessonType?: string;
  practiceFileUrl?: string;
  allowNotesComments?: boolean;
  orderIndex: number;
  completed: boolean;
  hasQuiz?: boolean;
  hasPractice?: boolean;
}

export interface LessonNoteItem {
  id: number;
  userId?: number;
  lessonId: number;
  courseId?: number;
  timestampSeconds?: number | null;
  timestampDisplay?: string | null;
  content: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LessonCommentItem {
  id: number;
  authorId?: number;
  userId?: number;
  authorName: string;
  authorRole?: string;
  content: string;
  timeAgo?: string;
  likesCount?: number;
  isLiked?: boolean;
  replies?: LessonCommentItem[];
}

export interface CourseDetail {
  id: number;
  title: string;
  description: string;
  category: string;
  instructor: string;
  enrolled: boolean;
  lessons: LessonItem[];
}

export interface MockExamSummary {
  id: number;
  title: string;
  description: string;
  category: string;
  durationMinutes: number;
  totalQuestions: number;
  passMark: number;
}

export interface ExamQuestion {
  id: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
}

export interface ExamQuestionsResponse {
  examId: number;
  title: string;
  durationMinutes: number;
  passMark: number;
  questions: ExamQuestion[];
}

export interface ExamQuestionReview {
  questionId: number;
  questionText: string;
  userChoice: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

export interface ExamSubmitResponse {
  success: boolean;
  score: number;
  correct: number;
  total: number;
  passMark: number;
  passed: boolean;
  reviews: ExamQuestionReview[];
}

export interface CodingChallengeItem {
  id: number;
  title: string;
  description: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | string;
  points: number;
  allowedLanguages: string[];
  starterCodes: Record<string, string>;
  solved: boolean;
}

export interface NotificationItem {
  id: number;
  title?: string;
  message?: string;
  type?: string;
  isRead?: boolean;
  createdAt?: string;
}

export interface LeaderboardEntry {
  userId?: number;
  fullName?: string;
  userName?: string;
  xp?: number;
  totalXp?: number;
  level?: number;
  streak?: number;
  rank?: number;
}

export interface AiChatResponse {
  answer?: string;
  response?: string;
  message?: string;
  sources?: string[];
}

export interface BadgeCatalogItem {
  code?: string;
  badgeCode?: string;
  name?: string;
  badgeName?: string;
  description?: string;
  badgeDescription?: string;
  icon?: string;
  badgeIcon?: string;
  color?: string;
  category?: string;
  xpReward?: number;
  earned?: boolean;
  earnedAt?: string;
  currentValue?: number;
  targetValue?: number;
  progressPercent?: number;
}

export interface XpLogItem {
  id: number;
  xpAmount: number;
  actionType?: string;
  description?: string;
  createdAt?: string;
}

export interface AchievementsResponse {
  success: boolean;
  totalXp: number;
  level: number;
  levelProgress: number;
  streak: number;
  longestStreak?: number;
  earnedCount: number;
  totalBadges: number;
  badgeCatalog: BadgeCatalogItem[];
  xpHistory: XpLogItem[];
  leaderboard?: LeaderboardEntry[];
  myRank?: number;
}

export interface CertificateItem {
  id: number;
  certificateCode: string;
  courseId: number;
  courseTitle: string;
  studentName: string;
  instructorName: string;
  issuedAt: string;
  viewUrl: string;
  verifyUrl: string;
}

export interface CertificateCourseProgress {
  courseId: number;
  courseTitle: string;
  eligible?: boolean;
  hasCertificate?: boolean;
  completedLessons?: number;
  totalLessons?: number;
  progressPercent?: number;
  percentage?: number;
  message?: string;
}

export interface CertificatesResponse {
  success: boolean;
  totalCertificates: number;
  certificates: CertificateItem[];
  courseProgressList: CertificateCourseProgress[];
}
