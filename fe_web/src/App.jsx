import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import RouteGuard from './components/RouteGuard';
import { useAuth } from './context/AuthContext';
import { useToast } from './context/ToastContext';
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
const AchievementsPage = lazy(() => import('./pages/progress/AchievementsPage'));
const LearningPathPage = lazy(() => import('./pages/learningpath/LearningPathPage'));
const InstructorLearningPathsPage = lazy(() => import('./pages/learningpath/InstructorLearningPathsPage'));
const AdminLearningPathsPage = lazy(() => import('./pages/learningpath/AdminLearningPathsPage'));
const CompetencyProfilePage = lazy(() => import('./pages/competency/CompetencyProfilePage'));
const InstructorCompetenciesPage = lazy(() => import('./pages/competency/InstructorCompetenciesPage'));
const AdminCompetenciesPage = lazy(() => import('./pages/competency/AdminCompetenciesPage'));
const MistakeNotebookPage = lazy(() => import('./pages/mistakes/MistakeNotebookPage'));
const InstructorMistakesPage = lazy(() => import('./pages/mistakes/InstructorMistakesPage'));
const AdminMistakesPage = lazy(() => import('./pages/mistakes/AdminMistakesPage'));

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
const PracticeTaskDetailPage = lazy(() => import('./pages/practice/PracticeTaskDetailPage'));
const PracticeCreatePage = lazy(() => import('./pages/practice/PracticeCreatePage'));
const PracticeQuizPage = lazy(() => import('./pages/practice/PracticeQuizPage'));
const PracticeHistoryPage = lazy(() => import('./pages/practice/PracticeHistoryPage'));
const PracticeResultDetailPage = lazy(() => import('./pages/practice/PracticeResultDetailPage'));
const TypingPage = lazy(() => import('./pages/practice/TypingPage'));
const WrongQuestionsPage = lazy(() => import('./pages/practice/WrongQuestionsPage'));
const ChallengesPage = lazy(() => import('./pages/challenges/ChallengesPage'));
const ChallengeSolvePage = lazy(() => import('./pages/challenges/ChallengeSolvePage'));
const CodingPracticeListPage = lazy(() => import('./pages/codingpractice/CodingPracticeListPage'));
const CodingLanguageTrackPage = lazy(() => import('./pages/codingpractice/CodingLanguageTrackPage'));
const CodingPracticeWorkspacePage = lazy(() => import('./pages/codingpractice/CodingPracticeWorkspacePage'));
const CodingPracticeManagePage = lazy(() => import('./pages/codingpractice/CodingPracticeManagePage'));
const ExamListPage = lazy(() => import('./pages/exam/ExamListPage'));
const ExamInfoPage = lazy(() => import('./pages/exam/ExamInfoPage'));
const ExamRoomPage = lazy(() => import('./pages/exam/ExamRoomPage'));
const ExamResultPage = lazy(() => import('./pages/exam/ExamResultPage'));
const ExamHistoryPage = lazy(() => import('./pages/exam/ExamHistoryPage'));

// Competency Assessment (Đánh giá năng lực)
const AssessmentHubPage = lazy(() => import('./pages/assessments/AssessmentHubPage'));
const AssessmentInfoPage = lazy(() => import('./pages/assessments/AssessmentInfoPage'));
const AssessmentRoomPage = lazy(() => import('./pages/assessments/AssessmentRoomPage'));
const AssessmentResultPage = lazy(() => import('./pages/assessments/AssessmentResultPage'));
const AdminAssessmentsPage = lazy(() => import('./pages/assessments/AdminAssessmentsPage'));
const InstructorAssessmentsPage = lazy(() => import('./pages/assessments/InstructorAssessmentsPage'));
const AssessmentWizardPage = lazy(() => import('./pages/assessments/AssessmentWizardPage'));
const InstructorAssessmentResultsPage = lazy(() => import('./pages/assessments/InstructorAssessmentResultsPage'));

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
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', color: '#4a9dec', fontSize: 15, fontWeight: 600, gap: 10 }}>
      <i className="fa-solid fa-spinner fa-spin" /> Đang tải trang...
    </div>
  );
}

export default function App() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const toast = useToast();

  useEffect(() => {
    const onUnauth = (e) => {
      const target = e.detail?.redirect || '/auth/login';
      navigate(target);
    };
    const onForbidden = async (e) => {
      const msg = e.detail?.message || 'Bạn không có quyền thực hiện thao tác này.';
      toast.error(msg);
      if (e.detail?.accountLocked) {
        await logout();
        navigate('/auth/login');
      }
    };
    window.addEventListener('app:unauthorized', onUnauth);
    window.addEventListener('app:forbidden', onForbidden);
    return () => {
      window.removeEventListener('app:unauthorized', onUnauth);
      window.removeEventListener('app:forbidden', onForbidden);
    };
  }, [navigate, logout, toast]);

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
        <Route path="/profile" element={<RouteGuard requireAuth><ProfilePage /></RouteGuard>} />
        <Route path="/notifications" element={<RouteGuard requireAuth><NotificationsPage /></RouteGuard>} />
        <Route path="/progress" element={<RouteGuard roles={['STUDENT']}><Navigate to="/progress/achievements?tab=progress" replace /></RouteGuard>} />
        <Route path="/progress/achievements" element={<RouteGuard roles={['STUDENT']}><AchievementsPage /></RouteGuard>} />
        <Route path="/learning-path" element={<RouteGuard requireAuth><LearningPathPage /></RouteGuard>} />
        <Route path="/instructor/learning-paths" element={<RouteGuard roles={['INSTRUCTOR', 'ADMIN']}><InstructorLearningPathsPage /></RouteGuard>} />
        <Route path="/admin/learning-paths" element={<RouteGuard roles={['ADMIN']}><AdminLearningPathsPage /></RouteGuard>} />
        <Route path="/competency-profile" element={<RouteGuard requireAuth><CompetencyProfilePage /></RouteGuard>} />
        <Route path="/instructor/competencies" element={<RouteGuard roles={['INSTRUCTOR', 'ADMIN']}><InstructorCompetenciesPage /></RouteGuard>} />
        <Route path="/admin/competencies" element={<RouteGuard roles={['ADMIN']}><AdminCompetenciesPage /></RouteGuard>} />
        <Route path="/mistakes" element={<RouteGuard requireAuth><MistakeNotebookPage /></RouteGuard>} />
        <Route path="/instructor/mistakes" element={<RouteGuard roles={['INSTRUCTOR', 'ADMIN']}><InstructorMistakesPage /></RouteGuard>} />
        <Route path="/admin/mistakes" element={<RouteGuard roles={['ADMIN']}><AdminMistakesPage /></RouteGuard>} />

        {/* Courses & Lessons */}
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/courses/create" element={<RouteGuard roles={['INSTRUCTOR', 'ADMIN']}><CourseCreatePage /></RouteGuard>} />
        <Route path="/courses/lesson" element={<RouteGuard requireAuth><LessonPlayerPage /></RouteGuard>} />
        <Route path="/courses/:courseId" element={<LessonPlayerPage />} />
        <Route path="/courses/:courseId/lessons" element={<RouteGuard requireAuth><LessonPlayerPage /></RouteGuard>} />
        <Route path="/courses/:courseId/lessons/:lessonId" element={<RouteGuard requireAuth><LessonPlayerPage /></RouteGuard>} />
        <Route path="/lessons/create" element={<RouteGuard roles={['INSTRUCTOR', 'ADMIN']}><LessonCreatePage /></RouteGuard>} />
        <Route path="/lessons/:lessonId" element={<RouteGuard requireAuth><LessonPlayerPage /></RouteGuard>} />
        <Route path="/lesson" element={<RouteGuard requireAuth><LessonPlayerPage /></RouteGuard>} />

        {/* Flashcards */}
        <Route path="/flashcards" element={<FlashcardsPage />} />
        <Route path="/flashcards/sets" element={<FlashcardsPage />} />
        <Route path="/flashcards/study/:id" element={<FlashcardStudyPage />} />

        {/* Certificates */}
        <Route path="/certificates" element={<MyCertificatesPage />} />
        <Route path="/certificates/my" element={<MyCertificatesPage />} />
        <Route path="/certificates/view/:code" element={<CertificateViewPage />} />
        <Route path="/certificates/verify" element={<CertificateVerifyPage />} />
        <Route path="/certificates/verify/:code" element={<CertificateVerifyPage />} />
        <Route path="/certificates/:id" element={<CertificateViewPage />} />

        {/* Practice, Typing, Challenges, Mock Exams */}
        <Route path="/practice" element={<RouteGuard requireAuth><PracticePage /></RouteGuard>} />
        <Route path="/practice/tasks/:id" element={<RouteGuard requireAuth><PracticeTaskDetailPage /></RouteGuard>} />
        <Route path="/practice/create" element={<RouteGuard roles={['INSTRUCTOR']}><PracticeCreatePage /></RouteGuard>} />
        <Route path="/practice/quiz" element={<PracticeQuizPage />} />
        <Route path="/practice/quiz/:id" element={<PracticeQuizPage />} />
        <Route path="/practice/history" element={<PracticeHistoryPage />} />
        <Route path="/practice/result/:id" element={<PracticeResultDetailPage />} />
        <Route path="/practice/typing" element={<TypingPage />} />
        <Route path="/practice/wrong-questions" element={<RouteGuard requireAuth><WrongQuestionsPage /></RouteGuard>} />

        <Route path="/challenges" element={<ChallengesPage />} />
        <Route path="/challenges/:id" element={<ChallengeSolvePage />} />

        {/* Online Coding Practice (Python & Java Tracks - Judge0 CE + Monaco Editor) */}
        <Route path="/coding" element={<CodingPracticeListPage />} />
        <Route path="/coding/:lang" element={<CodingLanguageTrackPage />} />
        <Route path="/coding/:lang/problem/:id" element={<CodingPracticeWorkspacePage />} />
        <Route path="/coding-practice" element={<Navigate to="/coding" replace />} />
        <Route path="/coding-practice/manage" element={<RouteGuard roles={['ADMIN', 'INSTRUCTOR']}><CodingPracticeManagePage /></RouteGuard>} />
        <Route path="/coding-practice/:id" element={<CodingPracticeWorkspacePage />} />

        {/* Competency Assessment (Đánh giá năng lực - Học viên) */}
        <Route path="/assessments" element={<AssessmentHubPage />} />
        <Route path="/assessments/history" element={<AssessmentHubPage defaultTab="HISTORY" />} />
        <Route path="/assessments/analytics" element={<AssessmentHubPage defaultTab="ANALYTICS" />} />
        <Route path="/assessments/:id" element={<AssessmentInfoPage />} />
        <Route path="/assessments/room/:attemptId" element={<AssessmentRoomPage />} />
        <Route path="/assessments/result/:attemptId" element={<AssessmentResultPage />} />

        <Route path="/exam" element={<Navigate to="/assessments" replace />} />
        <Route path="/exam/history" element={<Navigate to="/assessments/history" replace />} />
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
        <Route path="/certbank/practical-tasks" element={<RouteGuard roles={['ADMIN', 'INSTRUCTOR']}><CertTasksPage /></RouteGuard>} />
        <Route path="/certbank/practical-tasks/:id/criteria" element={<RouteGuard roles={['ADMIN', 'INSTRUCTOR']}><CertTaskCriteriaPage /></RouteGuard>} />
        <Route path="/certbank/tasks" element={<RouteGuard roles={['ADMIN', 'INSTRUCTOR']}><CertTasksPage /></RouteGuard>} />
        <Route path="/certbank/tasks/:id/criteria" element={<RouteGuard roles={['ADMIN', 'INSTRUCTOR']}><CertTaskCriteriaPage /></RouteGuard>} />

        <Route path="/certbank/student" element={<CertStudentIndexPage />} />
        <Route path="/certbank/student/exams" element={<CertStudentIndexPage />} />
        <Route path="/certbank/student/exams/:id" element={<CertStudentDetailPage />} />
        <Route path="/certbank/student/room/:attemptId" element={<CertStudentRoomPage />} />
        <Route path="/certbank/student/result/:attemptId" element={<CertStudentResultPage />} />

        {/* Instructor Portal */}
        <Route path="/instructor" element={<RouteGuard roles={['INSTRUCTOR']}><Navigate to="/instructor/dashboard" replace /></RouteGuard>} />
        <Route path="/instructor/dashboard" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorDashboardPage /></RouteGuard>} />
        <Route path="/instructor/courses" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorCoursesPage /></RouteGuard>} />
        <Route path="/instructor/courses/curriculum" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorCurriculumPage /></RouteGuard>} />
        <Route path="/instructor/classrooms" element={<RouteGuard roles={['INSTRUCTOR']}><ClassroomManagePage layout="instructor" /></RouteGuard>} />
        <Route path="/instructor/classrooms/create" element={<RouteGuard roles={['INSTRUCTOR']}><ClassroomCreatePage layout="instructor" /></RouteGuard>} />
        <Route path="/instructor/challenges" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorChallengesPage /></RouteGuard>} />
        <Route path="/instructor/quizzes" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorQuizzesPage /></RouteGuard>} />
        <Route path="/instructor/grading" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorGradingPage /></RouteGuard>} />
        <Route path="/instructor/students" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorStudentsPage /></RouteGuard>} />
        <Route path="/instructor/qna" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorQnaPage /></RouteGuard>} />
        <Route path="/instructor/announcements" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorAnnouncementsPage /></RouteGuard>} />
        <Route path="/instructor/assessments" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorAssessmentsPage /></RouteGuard>} />
        <Route path="/instructor/assessments/create" element={<RouteGuard roles={['INSTRUCTOR']}><AssessmentWizardPage /></RouteGuard>} />
        <Route path="/instructor/assessments/:id/edit" element={<RouteGuard roles={['INSTRUCTOR']}><AssessmentWizardPage /></RouteGuard>} />
        <Route path="/instructor/assessments/:id/results" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorAssessmentResultsPage /></RouteGuard>} />
        <Route path="/instructor/mock-exams" element={<RouteGuard roles={['INSTRUCTOR']}><Navigate to="/instructor/assessments" replace /></RouteGuard>} />
        <Route path="/instructor/mock-exams/:id/questions" element={<RouteGuard roles={['INSTRUCTOR']}><InstructorMockExamQuestionsPage /></RouteGuard>} />

        {/* Admin Portal */}
        <Route path="/admin" element={<RouteGuard roles={['ADMIN']}><Navigate to="/admin/dashboard" replace /></RouteGuard>} />
        <Route path="/admin/dashboard" element={<RouteGuard roles={['ADMIN']}><AdminDashboardPage /></RouteGuard>} />
        <Route path="/admin/accounts" element={<RouteGuard roles={['ADMIN']}><AdminAccountsPage /></RouteGuard>} />
        <Route path="/admin/users" element={<RouteGuard roles={['ADMIN']}><AdminAccountsPage /></RouteGuard>} />
        <Route path="/admin/staff" element={<RouteGuard roles={['ADMIN']}><AdminAccountsPage /></RouteGuard>} />
        <Route path="/admin/courses" element={<RouteGuard roles={['ADMIN']}><AdminCourseModerationPage /></RouteGuard>} />
        <Route path="/admin/courses/moderation" element={<RouteGuard roles={['ADMIN']}><AdminCourseModerationPage /></RouteGuard>} />
        <Route path="/admin/classrooms" element={<RouteGuard roles={['ADMIN']}><ClassroomManagePage layout="admin" /></RouteGuard>} />
        <Route path="/admin/categories" element={<RouteGuard roles={['ADMIN']}><AdminCategoriesPage /></RouteGuard>} />
        <Route path="/admin/community/moderation" element={<RouteGuard roles={['ADMIN']}><AdminCommunityModerationPage /></RouteGuard>} />
        <Route path="/admin/documents" element={<RouteGuard roles={['ADMIN']}><AdminDocumentsPage /></RouteGuard>} />
        <Route path="/admin/assessments" element={<RouteGuard roles={['ADMIN']}><AdminAssessmentsPage /></RouteGuard>} />
        <Route path="/admin/mock-exams" element={<RouteGuard roles={['ADMIN']}><Navigate to="/admin/assessments" replace /></RouteGuard>} />
        <Route path="/admin/mock-exams/:id/questions" element={<RouteGuard roles={['ADMIN']}><AdminMockExamQuestionsPage /></RouteGuard>} />
        <Route path="/admin/mock-exams/:id/leaderboard" element={<RouteGuard roles={['ADMIN']}><AdminMockExamLeaderboardPage /></RouteGuard>} />
        <Route path="/admin/question-bank" element={<RouteGuard roles={['ADMIN']}><AdminQuestionBankPage /></RouteGuard>} />
        <Route path="/admin/analytics" element={<RouteGuard roles={['ADMIN']}><AdminAnalyticsPage /></RouteGuard>} />
        <Route path="/admin/settings" element={<RouteGuard roles={['ADMIN']}><AdminSettingsPage /></RouteGuard>} />

        {/* Fallback 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
