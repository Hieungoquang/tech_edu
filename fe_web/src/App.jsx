import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import {
  AboutPage,
  ContactPage,
  FaqPage,
  PrivacyPage,
  TermsPage,
  NotFoundPage,
} from './pages/static/StaticPages';

// Auth & Core
const HomePage = lazy(() => import('./pages/home/HomePage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'));
const ProgressPage = lazy(() => import('./pages/progress/ProgressPage'));
const AchievementsPage = lazy(() => import('./pages/progress/AchievementsPage'));

// Courses, Lessons, Flashcards, Certificates
const CoursesPage = lazy(() => import('./pages/courses/CoursesPage'));
const CourseCreatePage = lazy(() => import('./pages/courses/CourseCreatePage'));
const LessonPlayerPage = lazy(() => import('./pages/courses/LessonPlayerPage'));
const LessonCreatePage = lazy(() => import('./pages/courses/LessonCreatePage'));
const FlashcardsPage = lazy(() => import('./pages/flashcards/FlashcardsPage'));
const FlashcardStudyPage = lazy(() => import('./pages/flashcards/FlashcardStudyPage'));
const MyCertificatesPage = lazy(() => import('./pages/certificates/MyCertificatesPage'));
const CertificateViewPage = lazy(() => import('./pages/certificates/CertificateViewPage'));
const CertificateVerifyPage = lazy(() => import('./pages/certificates/CertificateVerifyPage'));

// Practice, Typing, Challenges, Mock Exams
const PracticePage = lazy(() => import('./pages/practice/PracticePage'));
const PracticeCreatePage = lazy(() => import('./pages/practice/PracticeCreatePage'));
const PracticeQuizPage = lazy(() => import('./pages/practice/PracticeQuizPage'));
const PracticeHistoryPage = lazy(() => import('./pages/practice/PracticeHistoryPage'));
const PracticeResultDetailPage = lazy(() => import('./pages/practice/PracticeResultDetailPage'));
const TypingPage = lazy(() => import('./pages/practice/TypingPage'));
const ChallengesPage = lazy(() => import('./pages/challenges/ChallengesPage'));
const ChallengeSolvePage = lazy(() => import('./pages/challenges/ChallengeSolvePage'));
const ExamListPage = lazy(() => import('./pages/exam/ExamListPage'));
const ExamInfoPage = lazy(() => import('./pages/exam/ExamInfoPage'));
const ExamRoomPage = lazy(() => import('./pages/exam/ExamRoomPage'));
const ExamResultPage = lazy(() => import('./pages/exam/ExamResultPage'));
const ExamHistoryPage = lazy(() => import('./pages/exam/ExamHistoryPage'));

// Classrooms & Community
const ClassroomsPage = lazy(() => import('./pages/classrooms/ClassroomsPage'));
const ClassroomCreatePage = lazy(() => import('./pages/classrooms/ClassroomCreatePage'));
const ClassroomManagePage = lazy(() => import('./pages/classrooms/ClassroomManagePage'));
const ClassroomDetailPage = lazy(() => import('./pages/classrooms/ClassroomDetailPage'));
const CommunityPage = lazy(() => import('./pages/community/CommunityPage'));
const CommunityPostPage = lazy(() => import('./pages/community/CommunityPostPage'));
const CommunityEditPostPage = lazy(() => import('./pages/community/CommunityEditPostPage'));

// CertBank
const CertExamsManagePage = lazy(() => import('./pages/certbank/CertExamsManagePage'));
const CertExamBuilderPage = lazy(() => import('./pages/certbank/CertExamBuilderPage'));
const CertExamResultsPage = lazy(() => import('./pages/certbank/CertExamResultsPage'));
const CertQuestionsPage = lazy(() => import('./pages/certbank/CertQuestionsPage'));
const CertTasksPage = lazy(() => import('./pages/certbank/CertTasksPage'));
const CertTaskCriteriaPage = lazy(() => import('./pages/certbank/CertTaskCriteriaPage'));
const CertStudentIndexPage = lazy(() => import('./pages/certbank/CertStudentIndexPage'));
const CertStudentDetailPage = lazy(() => import('./pages/certbank/CertStudentDetailPage'));
const CertStudentRoomPage = lazy(() => import('./pages/certbank/CertStudentRoomPage'));
const CertStudentResultPage = lazy(() => import('./pages/certbank/CertStudentResultPage'));

// Instructor Portal
const InstructorDashboardPage = lazy(() => import('./pages/instructor/InstructorDashboardPage'));
const InstructorCoursesPage = lazy(() => import('./pages/instructor/InstructorCoursesPage'));
const InstructorCurriculumPage = lazy(() => import('./pages/instructor/InstructorCurriculumPage'));
const InstructorChallengesPage = lazy(() => import('./pages/instructor/InstructorChallengesPage'));
const InstructorQuizzesPage = lazy(() => import('./pages/instructor/InstructorQuizzesPage'));
const InstructorGradingPage = lazy(() => import('./pages/instructor/InstructorGradingPage'));
const InstructorStudentsPage = lazy(() => import('./pages/instructor/InstructorStudentsPage'));
const InstructorQnaPage = lazy(() => import('./pages/instructor/InstructorQnaPage'));
const InstructorAnnouncementsPage = lazy(() => import('./pages/instructor/InstructorAnnouncementsPage'));
const InstructorMockExamsPage = lazy(() => import('./pages/instructor/InstructorMockExamsPage'));
const InstructorMockExamQuestionsPage = lazy(() => import('./pages/instructor/InstructorMockExamQuestionsPage'));

// Admin Portal
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const AdminAccountsPage = lazy(() => import('./pages/admin/AdminAccountsPage'));
const AdminCourseModerationPage = lazy(() => import('./pages/admin/AdminCourseModerationPage'));
const AdminCategoriesPage = lazy(() => import('./pages/admin/AdminCategoriesPage'));
const AdminCommunityModerationPage = lazy(() => import('./pages/admin/AdminCommunityModerationPage'));
const AdminDocumentsPage = lazy(() => import('./pages/admin/AdminDocumentsPage'));
const AdminMockExamsPage = lazy(() => import('./pages/admin/AdminMockExamsPage'));
const AdminMockExamQuestionsPage = lazy(() => import('./pages/admin/AdminMockExamQuestionsPage'));
const AdminMockExamLeaderboardPage = lazy(() => import('./pages/admin/AdminMockExamLeaderboardPage'));
const AdminQuestionBankPage = lazy(() => import('./pages/admin/AdminQuestionBankPage'));
const AdminAnalyticsPage = lazy(() => import('./pages/admin/AdminAnalyticsPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));

function PageLoader() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', color: '#0284c7', fontSize: 15, fontWeight: 600, gap: 10 }}>
      <i className="fa-solid fa-spinner fa-spin" /> Đang tải trang...
    </div>
  );
}

export default function App() {
  const navigate = useNavigate();

  useEffect(() => {
    const onUnauth = (e) => {
      const target = e.detail?.redirect || '/auth/login';
      navigate(target);
    };
    window.addEventListener('app:unauthorized', onUnauth);
    return () => window.removeEventListener('app:unauthorized', onUnauth);
  }, [navigate]);

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Home & Static Pages */}
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />

        {/* Auth */}
        <Route path="/auth/login" element={<LoginPage />} />
        <Route path="/auth/register" element={<RegisterPage />} />
        <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/auth/forgot-password/verify" element={<ForgotPasswordPage />} />
        <Route path="/auth/reset-password" element={<ForgotPasswordPage />} />

        {/* Profile, Notifications, Progress */}
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/progress/achievements" element={<AchievementsPage />} />

        {/* Courses & Lessons */}
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/courses/create" element={<CourseCreatePage />} />
        <Route path="/courses/:courseId" element={<LessonPlayerPage />} />
        <Route path="/courses/:courseId/lessons" element={<LessonPlayerPage />} />
        <Route path="/courses/:courseId/lessons/:lessonId" element={<LessonPlayerPage />} />
        <Route path="/lessons/create" element={<LessonCreatePage />} />
        <Route path="/lessons/:lessonId" element={<LessonPlayerPage />} />

        {/* Flashcards */}
        <Route path="/flashcards" element={<FlashcardsPage />} />
        <Route path="/flashcards/sets" element={<FlashcardsPage />} />
        <Route path="/flashcards/study/:id" element={<FlashcardStudyPage />} />

        {/* Certificates */}
        <Route path="/certificates" element={<MyCertificatesPage />} />
        <Route path="/certificates/my" element={<MyCertificatesPage />} />
        <Route path="/certificates/verify" element={<CertificateVerifyPage />} />
        <Route path="/certificates/verify/:code" element={<CertificateVerifyPage />} />
        <Route path="/certificates/:id" element={<CertificateViewPage />} />

        {/* Practice, Typing, Challenges, Mock Exams */}
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/practice/create" element={<PracticeCreatePage />} />
        <Route path="/practice/quiz" element={<PracticeQuizPage />} />
        <Route path="/practice/quiz/:id" element={<PracticeQuizPage />} />
        <Route path="/practice/history" element={<PracticeHistoryPage />} />
        <Route path="/practice/result/:id" element={<PracticeResultDetailPage />} />
        <Route path="/practice/typing" element={<TypingPage />} />

        <Route path="/challenges" element={<ChallengesPage />} />
        <Route path="/challenges/:id" element={<ChallengeSolvePage />} />

        <Route path="/exam" element={<ExamListPage />} />
        <Route path="/exam/history" element={<ExamHistoryPage />} />
        <Route path="/exam/result/:attemptId" element={<ExamResultPage />} />
        <Route path="/exam/:id" element={<ExamInfoPage />} />
        <Route path="/exam/:id/info" element={<ExamInfoPage />} />
        <Route path="/exam/:id/room" element={<ExamRoomPage />} />

        {/* Classrooms */}
        <Route path="/classrooms" element={<ClassroomsPage />} />
        <Route path="/classrooms/create" element={<ClassroomCreatePage layout="main" />} />
        <Route path="/classrooms/manage" element={<ClassroomManagePage layout="instructor" />} />
        <Route path="/classrooms/:id" element={<ClassroomDetailPage />} />

        {/* Community */}
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/community/post/:id" element={<CommunityPostPage />} />
        <Route path="/community/posts/:id" element={<CommunityPostPage />} />
        <Route path="/community/post/:id/edit" element={<CommunityEditPostPage />} />
        <Route path="/community/posts/:id/edit" element={<CommunityEditPostPage />} />

        {/* CertBank (Management + Student) */}
        <Route path="/certbank/exams" element={<CertExamsManagePage />} />
        <Route path="/certbank/exams/:id/builder" element={<CertExamBuilderPage />} />
        <Route path="/certbank/exams/:id/results" element={<CertExamResultsPage />} />
        <Route path="/certbank/questions" element={<CertQuestionsPage />} />
        <Route path="/certbank/practical-tasks" element={<CertTasksPage />} />
        <Route path="/certbank/practical-tasks/:id/criteria" element={<CertTaskCriteriaPage />} />
        <Route path="/certbank/tasks" element={<CertTasksPage />} />
        <Route path="/certbank/tasks/:id/criteria" element={<CertTaskCriteriaPage />} />

        <Route path="/certbank/student" element={<CertStudentIndexPage />} />
        <Route path="/certbank/student/exams" element={<CertStudentIndexPage />} />
        <Route path="/certbank/student/exams/:id" element={<CertStudentDetailPage />} />
        <Route path="/certbank/student/room/:attemptId" element={<CertStudentRoomPage />} />
        <Route path="/certbank/student/result/:attemptId" element={<CertStudentResultPage />} />

        {/* Instructor Portal */}
        <Route path="/instructor" element={<Navigate to="/instructor/dashboard" replace />} />
        <Route path="/instructor/dashboard" element={<InstructorDashboardPage />} />
        <Route path="/instructor/courses" element={<InstructorCoursesPage />} />
        <Route path="/instructor/courses/curriculum" element={<InstructorCurriculumPage />} />
        <Route path="/instructor/classrooms" element={<ClassroomManagePage layout="instructor" />} />
        <Route path="/instructor/classrooms/create" element={<ClassroomCreatePage layout="instructor" />} />
        <Route path="/instructor/challenges" element={<InstructorChallengesPage />} />
        <Route path="/instructor/quizzes" element={<InstructorQuizzesPage />} />
        <Route path="/instructor/grading" element={<InstructorGradingPage />} />
        <Route path="/instructor/students" element={<InstructorStudentsPage />} />
        <Route path="/instructor/qna" element={<InstructorQnaPage />} />
        <Route path="/instructor/announcements" element={<InstructorAnnouncementsPage />} />
        <Route path="/instructor/mock-exams" element={<InstructorMockExamsPage />} />
        <Route path="/instructor/mock-exams/:id/questions" element={<InstructorMockExamQuestionsPage />} />

        {/* Admin Portal */}
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/admin/accounts" element={<AdminAccountsPage />} />
        <Route path="/admin/users" element={<AdminAccountsPage />} />
        <Route path="/admin/staff" element={<AdminAccountsPage />} />
        <Route path="/admin/courses" element={<AdminCourseModerationPage />} />
        <Route path="/admin/courses/moderation" element={<AdminCourseModerationPage />} />
        <Route path="/admin/courses/create" element={<CourseCreatePage />} />
        <Route path="/admin/classrooms" element={<ClassroomManagePage layout="admin" />} />
        <Route path="/admin/classrooms/create" element={<ClassroomCreatePage layout="admin" />} />
        <Route path="/admin/categories" element={<AdminCategoriesPage />} />
        <Route path="/admin/community/moderation" element={<AdminCommunityModerationPage />} />
        <Route path="/admin/documents" element={<AdminDocumentsPage />} />
        <Route path="/admin/mock-exams" element={<AdminMockExamsPage />} />
        <Route path="/admin/mock-exams/:id/questions" element={<AdminMockExamQuestionsPage />} />
        <Route path="/admin/mock-exams/:id/leaderboard" element={<AdminMockExamLeaderboardPage />} />
        <Route path="/admin/question-bank" element={<AdminQuestionBankPage />} />
        <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
        <Route path="/admin/settings" element={<AdminSettingsPage />} />

        {/* Fallback 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
