import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatRelativeTime, getCategoryMeta } from '../../components/community/communityUtils';
import api from '../../api/client';
import './HomePage.css';

function getCourseVisual(category, thumbnail) {
  const catLower = (category || '').toLowerCase();
  const customCover = typeof thumbnail === 'string' && thumbnail.trim() ? thumbnail.trim() : '';
  if (catLower.includes('word')) {
    return {
      bg: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
      border: '#bfdbfe',
      accent: '#2563eb',
      icon: '/images/courses/word-icon.svg',
      customCover,
    };
  }
  if (catLower.includes('excel')) {
    return {
      bg: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
      border: '#a7f3d0',
      accent: '#059669',
      icon: '/images/courses/excel-icon.svg',
      customCover,
    };
  }
  if (catLower.includes('powerpoint') || catLower.includes('ppt')) {
    return {
      bg: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)',
      border: '#fed7aa',
      accent: '#ea580c',
      icon: '/images/courses/powerpoint-icon.svg',
      customCover,
    };
  }
  if (catLower.includes('gõ') || catLower.includes('typing')) {
    return {
      bg: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
      border: '#ddd6fe',
      accent: '#7c3aed',
      icon: '/images/courses/typing-icon.svg',
      customCover,
    };
  }
  if (catLower.includes('code') || catLower.includes('lập trình') || catLower.includes('python') || catLower.includes('java')) {
    return {
      bg: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)',
      border: '#cbd5e1',
      accent: '#1e293b',
      icon: '/images/courses/code-icon.svg',
      customCover,
    };
  }
  return {
    bg: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
    border: '#bae6fd',
    accent: '#2b84d8',
    icon: '/images/courses/cntt-icon.svg',
    customCover,
  };
}

const PRESERVED_TERMS = {
  cntt: 'CNTT',
  mos: 'MOS',
  ic3: 'IC3',
  it: 'IT',
  ai: 'AI',
  rag: 'RAG',
  sql: 'SQL',
  html: 'HTML',
  css: 'CSS',
  php: 'PHP',
  ms: 'MS',
  ui: 'UI',
  ux: 'UX',
  api: 'API',
  word: 'Word',
  excel: 'Excel',
  powerpoint: 'PowerPoint',
  office: 'Office',
  python: 'Python',
  java: 'Java',
  windows: 'Windows',
  microsoft: 'Microsoft',
};

function formatCourseTitle(rawTitle) {
  const trimmed = String(rawTitle || '').trim();
  if (!trimmed) return 'Khóa học CNTT';
  const letters = trimmed.replace(/[^a-zA-ZÀ-ỹ]/g, '');
  const isAllCaps = letters.length >= 4 && letters === letters.toUpperCase();
  if (!isAllCaps) return trimmed;

  const lower = trimmed.toLocaleLowerCase('vi-VN');
  const words = lower.split(/\s+/).map((word, idx) => {
    const clean = word.replace(/^[^a-zA-Z0-9À-ỹ+#]+|[^a-zA-Z0-9À-ỹ+#]+$/g, '');
    if (PRESERVED_TERMS[clean]) {
      return word.replace(clean, PRESERVED_TERMS[clean]);
    }
    if (idx === 0) {
      return word.charAt(0).toLocaleUpperCase('vi-VN') + word.slice(1);
    }
    return word;
  });
  return words.join(' ');
}

function sanitizeAiText(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[\s]*[-*•]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~`#]/g, '')
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function summarizeAiText(raw, maxLen = 165) {
  const cleaned = sanitizeAiText(raw);
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length > 0 && sentences[0].length <= maxLen) {
    let out = sentences[0];
    if (sentences[1] && out.length + sentences[1].length + 1 <= maxLen) {
      out += ' ' + sentences[1];
    }
    return out;
  }
  return cleaned.slice(0, maxLen - 1).trimEnd() + '…';
}

function getActionCtaLabel(action) {
  const to = String(action?.to || '');
  if (to.startsWith('/lessons')) return 'Học ngay';
  if (to.startsWith('/mistakes')) return 'Ôn tập';
  if (to.startsWith('/assessments')) return 'Đánh giá';
  if (to.startsWith('/learning-path')) return 'Lộ trình';
  if (to.startsWith('/coding')) return 'Thực hành';
  return 'Mở ngay';
}

function clampPercent(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function getGreetingByHour() {
  const h = new Date().getHours();
  if (h < 12) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

const QUICK_ACCESS_ITEMS = [
  { label: 'Lớp học online', icon: 'fa-solid fa-video', to: '/classrooms', color: '#2563eb', bg: '#eff6ff' },
  { label: 'Khóa học', icon: 'fa-solid fa-book-open', to: '/courses', color: '#0284c7', bg: '#f0f9ff' },
  { label: 'Luyện tập', icon: 'fa-solid fa-list-check', to: '/practice', color: '#059669', bg: '#ecfdf5' },
  { label: 'Lập trình', icon: 'fa-solid fa-code', to: '/coding', color: '#4f46e5', bg: '#eef2ff' },
  { label: 'Đánh giá năng lực', icon: 'fa-solid fa-clipboard-check', to: '/assessments', color: '#d97706', bg: '#fffbeb' },
  { label: 'Thảo luận', icon: 'fa-solid fa-comments', to: '/community', color: '#0d9488', bg: '#f0fdfa' },
];

export default function HomePage() {
  const { user, loading: authLoading, refreshAuth } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [homeData, setHomeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [homeError, setHomeError] = useState('');
  const [courseTab, setCourseTab] = useState('all');
  const [previewCourse, setPreviewCourse] = useState(null);

  // Smart AI recommendations state
  const [aiRec, setAiRec] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  // Guest inline login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  const loadHome = useCallback(async () => {
    setLoading(true);
    setHomeError('');
    try {
      const res = await api.get('/api/web/home');
      setHomeData(res.data);
    } catch {
      setHomeData(null);
      setHomeError('Không thể tải dữ liệu trang chủ. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAiRecommendations = useCallback(async () => {
    if (!user) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await api.get('/api/web/home/ai-recommendations');
      setAiRec(res.data);
    } catch {
      setAiError('Chưa thể tải gợi ý học tập thông minh.');
    } finally {
      setAiLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      const role = String(user?.role || '').toUpperCase();
      if (role === 'ADMIN') {
        navigate('/admin/dashboard', { replace: true });
        return;
      }
      if (role === 'INSTRUCTOR') {
        navigate('/instructor/dashboard', { replace: true });
        return;
      }
      loadHome();
    }
  }, [authLoading, user?.id, user?.role, navigate, loadHome]);

  useEffect(() => {
    if (!authLoading && user) {
      loadAiRecommendations();
    } else {
      setAiRec(null);
    }
  }, [authLoading, user, loadAiRecommendations]);

  const handleInlineLogin = async (e) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) {
      toast.error('Vui lòng nhập email và mật khẩu!');
      return;
    }
    setLoginSubmitting(true);
    try {
      const res = await api.post('/api/web/auth/login', {
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (res.data?.forceChangePassword) {
        toast.info(res.data.message || 'Vui lòng đổi mật khẩu lần đầu.');
        navigate('/auth/force-change-password');
        return;
      }
      toast.success(res.data?.message || 'Đăng nhập thành công!');
      const loggedInUser = (await refreshAuth()) || res.data?.user;
      const role = String(loggedInUser?.role || '').toUpperCase();
      if (role === 'ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else if (role === 'INSTRUCTOR') {
        navigate('/instructor/dashboard', { replace: true });
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Email hoặc mật khẩu không chính xác!');
    } finally {
      setLoginSubmitting(false);
    }
  };

  const courses = useMemo(() => (Array.isArray(homeData?.courses) ? homeData.courses : []), [homeData]);

  // Consistent derived metrics from real backend payload
  const enrolledCourses = useMemo(() => courses.filter((c) => Boolean(c.isEnrolled)), [courses]);
  const completedCourses = useMemo(() => courses.filter((c) => Boolean(c.isCompleted)), [courses]);
  const enrolledCount = homeData?.enrolledCount ?? enrolledCourses.length;
  const completedCourseCount = homeData?.completedCourseCount ?? completedCourses.length;
  const completedLessonsCount = Number(homeData?.completedLessonsCount ?? 0);
  const enrolledTotalLessons = Math.max(completedLessonsCount, Number(homeData?.enrolledTotalLessons ?? 0));
  const lessonCompletionPercent = clampPercent(
    homeData?.lessonCompletionPercent ??
      (enrolledTotalLessons > 0 ? Math.round((completedLessonsCount * 100) / enrolledTotalLessons) : 0)
  );
  const examCount = Number(homeData?.examCount ?? 0);
  const passedExamsCount = Number(homeData?.passedExamsCount ?? 0);
  const userXp = Number(homeData?.userXp ?? 0);
  const userLevel = Number(homeData?.userLevel ?? 1);
  const earnedBadgesCount = Number(homeData?.earnedBadgesCount ?? 0);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (courseTab === 'learning') return Boolean(c.isEnrolled);
      if (courseTab === 'completed') return Boolean(c.isCompleted);
      return true;
    });
  }, [courses, courseTab]);

  const continueLearning = homeData?.continueLearning || null;
  const continueCourseMatch = useMemo(
    () => (continueLearning ? courses.find((c) => c.id === continueLearning.courseId) : null),
    [courses, continueLearning]
  );
  const continueVisual = getCourseVisual(continueLearning?.category, continueCourseMatch?.thumbnail || continueCourseMatch?.imageUrl);
  const continueProgress = clampPercent(continueLearning?.progressPercent);
  const continueLink = continueLearning?.nextLessonId
    ? `/lessons?lessonId=${continueLearning.nextLessonId}&courseId=${continueLearning.courseId}`
    : continueLearning?.courseId
    ? `/courses/lesson?courseId=${continueLearning.courseId}`
    : '/courses';

  const weeklyActivity = Array.isArray(homeData?.weeklyActivity) ? homeData.weeklyActivity : [];
  const maxWeeklyTotal = Math.max(1, ...weeklyActivity.map((d) => Number(d.total || 0)));
  const weeklyTotalActions = weeklyActivity.reduce((sum, d) => sum + Number(d.total || 0), 0);
  const weeklyTotalXp = weeklyActivity.reduce((sum, d) => sum + Number(d.xp || 0), 0);
  const recentActivities = Array.isArray(homeData?.recentActivities) ? homeData.recentActivities : [];
  const recentPosts = (Array.isArray(homeData?.communityPosts) ? homeData.communityPosts : []).slice(0, 4);

  const cleanAiSummary = useMemo(() => summarizeAiText(aiRec?.summary, 160), [aiRec?.summary]);
  const aiActions = useMemo(() => (Array.isArray(aiRec?.actions) ? aiRec.actions.slice(0, 3) : []), [aiRec?.actions]);

  return (
    <MainLayout>
      <div className={user ? 'stu-home-page' : ''} style={!user ? { paddingTop: 24 } : undefined}>
        <div className="container">
          {user ? (
            /* ==================== STUDENT MODERN LEARNING DASHBOARD ==================== */
            <div className="stu-stack">
              {homeError ? (
                <div className="stu-error-box stu-error-inline">
                  <div className="stu-error-content">
                    <i className="fa-solid fa-circle-exclamation" />
                    <span>{homeError}</span>
                  </div>
                  <button type="button" className="stu-btn-primary stu-btn-sm" onClick={loadHome}>
                    <i className="fa-solid fa-rotate-right" /> Tải lại
                  </button>
                </div>
              ) : null}

              {/* 1. Welcome Banner (light blue, concise, no duplicate action buttons) */}
              <section className="stu-card stu-hero">
                <div className="stu-hero-main">
                  <div className="stu-hero-eyebrow">
                    <span className="stu-hero-date">
                      <i className="fa-regular fa-calendar" />
                      {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </span>
                    {Number(homeData?.streak || 0) > 0 && (
                      <span className="stu-streak-pill">
                        <i className="fa-solid fa-fire" />
                        {homeData.streak} ngày học liên tiếp
                      </span>
                    )}
                  </div>
                  <h1 className="stu-hero-title">
                    {getGreetingByHour()}, {user.fullName || user.userName}
                  </h1>
                  <p className="stu-hero-sub">
                    {loading
                      ? 'Đang đồng bộ tiến độ học tập của bạn...'
                      : continueLearning
                      ? `Bạn đã hoàn thành ${lessonCompletionPercent}% tiến độ bài học. Tiếp tục duy trì nhịp học tập hôm nay nhé.`
                      : 'Khám phá khóa học nền tảng hoặc làm bài Đánh giá năng lực để bắt đầu lộ trình cá nhân hóa.'}
                  </p>
                </div>

                {!loading && (
                  <div className="stu-hero-meta">
                    <div className="stu-hero-level-pill">
                      <span className="stu-hero-level-badge">Cấp {userLevel}</span>
                      <div className="stu-hero-level-info">
                        <strong>{userXp} XP</strong>
                        <span>{earnedBadgesCount} huy hiệu đạt được</span>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* 2. Learning Stats Overview (4 compact uniform cards) */}
              {loading ? (
                <section className="stu-stats-grid" aria-label="Đang tải thống kê học tập">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="stu-card stu-stat-card">
                      <div className="stu-stat-top">
                        <div className="stu-skeleton" style={{ height: 14, width: '58%' }} />
                        <div className="stu-skeleton" style={{ height: 34, width: 34, borderRadius: 10 }} />
                      </div>
                      <div className="stu-skeleton" style={{ height: 26, width: '42%' }} />
                      <div className="stu-skeleton" style={{ height: 12, width: '68%' }} />
                    </div>
                  ))}
                </section>
              ) : (
                <section className="stu-stats-grid" aria-label="Tổng quan thống kê học tập">
                  <Link to="/courses" className="stu-card stu-stat-card">
                    <div className="stu-stat-top">
                      <span className="stu-stat-label">Khóa học đang học</span>
                      <span className="stu-stat-icon stu-icon-blue">
                        <i className="fa-solid fa-book-open" />
                      </span>
                    </div>
                    <div className="stu-stat-value">{enrolledCount}</div>
                    <div className="stu-stat-foot">
                      {completedCourseCount > 0
                        ? `${completedCourseCount} khóa đã hoàn thành`
                        : `${courses.length} khóa học khả dụng`}
                    </div>
                  </Link>

                  <Link to="/progress" className="stu-card stu-stat-card">
                    <div className="stu-stat-top">
                      <span className="stu-stat-label">Bài học hoàn thành</span>
                      <span className="stu-stat-icon stu-icon-emerald">
                        <i className="fa-solid fa-circle-check" />
                      </span>
                    </div>
                    <div className="stu-stat-value">
                      {completedLessonsCount}
                      <span className="stu-stat-unit">/{enrolledTotalLessons}</span>
                    </div>
                    <div className="stu-stat-foot">{lessonCompletionPercent}% tổng tiến độ</div>
                  </Link>

                  <Link to="/assessments" className="stu-card stu-stat-card">
                    <div className="stu-stat-top">
                      <span className="stu-stat-label">Đánh giá năng lực</span>
                      <span className="stu-stat-icon stu-icon-violet">
                        <i className="fa-solid fa-clipboard-check" />
                      </span>
                    </div>
                    <div className="stu-stat-value">{examCount}</div>
                    <div className="stu-stat-foot">
                      {examCount > 0
                        ? `${passedExamsCount} lượt đạt chuẩn`
                        : `${homeData?.totalOpenExams ?? 0} bài đánh giá đang mở`}
                    </div>
                  </Link>

                  <Link to="/progress/achievements" className="stu-card stu-stat-card">
                    <div className="stu-stat-top">
                      <span className="stu-stat-label">Thành tích học tập</span>
                      <span className="stu-stat-icon stu-icon-amber">
                        <i className="fa-solid fa-trophy" />
                      </span>
                    </div>
                    <div className="stu-stat-value">
                      {userXp} <span className="stu-stat-unit">XP</span>
                    </div>
                    <div className="stu-stat-foot">
                      Cấp {userLevel} · {earnedBadgesCount} huy hiệu
                    </div>
                  </Link>
                </section>
              )}

              {/* 3. Continue Learning (60%) + Smart AI + RAG Recommendations (40%) */}
              <section className="stu-learning-split">
                {/* Left 60%: Continue Learning */}
                <div className="stu-card stu-panel">
                  <div className="stu-panel-head">
                    <h2 className="stu-panel-title">
                      <i className="fa-solid fa-circle-play stu-title-icon" />
                      Tiếp tục học tập
                    </h2>
                    <Link to="/learning-path" className="stu-panel-link">
                      Lộ trình của tôi →
                    </Link>
                  </div>

                  {loading ? (
                    <div className="stu-continue-card">
                      <div className="stu-skeleton stu-continue-thumb-skel" />
                      <div className="stu-continue-info">
                        <div className="stu-skeleton" style={{ height: 14, width: '35%' }} />
                        <div className="stu-skeleton" style={{ height: 22, width: '78%' }} />
                        <div className="stu-skeleton" style={{ height: 8, width: '100%' }} />
                        <div className="stu-skeleton" style={{ height: 36, width: 132 }} />
                      </div>
                    </div>
                  ) : continueLearning ? (
                    <div className="stu-continue-card">
                      <div
                        className="stu-continue-thumb"
                        style={{ background: continueVisual.bg, borderColor: continueVisual.border }}
                      >
                        {continueVisual.customCover ? (
                          <img
                            src={continueVisual.customCover}
                            alt={formatCourseTitle(continueLearning.title)}
                            className="stu-cover-photo"
                          />
                        ) : (
                          <div className="stu-cover-icon-wrap">
                            <img
                              src={continueVisual.icon}
                              alt={continueLearning.category || 'Khóa học'}
                              className="stu-cover-svg-icon"
                            />
                          </div>
                        )}
                        <span className="stu-continue-cat-badge">{continueLearning.category || 'CNTT'}</span>
                      </div>

                      <div className="stu-continue-info">
                        <div>
                          <div className="stu-continue-status">
                            {continueLearning.isCompleted ? 'Đã hoàn thành khóa học' : 'Đang học gần nhất'}
                          </div>
                          <h3 className="stu-continue-title">{formatCourseTitle(continueLearning.title)}</h3>
                        </div>

                        <div className="stu-continue-progress">
                          <div className="stu-progress-meta">
                            <span>
                              {continueLearning.completedLessons ?? 0}/{continueLearning.totalLessons ?? 0} bài học
                            </span>
                            <strong>{continueProgress}%</strong>
                          </div>
                          <div className="stu-progress-track">
                            <div className="stu-progress-fill" style={{ width: `${continueProgress}%` }} />
                          </div>
                        </div>

                        <div className="stu-continue-footer">
                          <div className="stu-next-lesson">
                            <span className="stu-next-lesson-label">Bài học tiếp theo</span>
                            <span className="stu-next-lesson-title">
                              {continueLearning.nextLessonTitle || 'Mở nội dung khóa học'}
                            </span>
                          </div>
                          <Link to={continueLink} className="stu-btn-primary stu-btn-sm">
                            <span>{continueLearning.isCompleted ? 'Ôn tập lại' : 'Học tiếp'}</span>
                            <i className="fa-solid fa-arrow-right" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="stu-empty-box stu-empty-grow">
                      <i className="fa-solid fa-book-open-reader stu-empty-icon" />
                      <div className="stu-empty-title">Bạn chưa đăng ký khóa học nào</div>
                      <p className="stu-empty-desc">Bắt đầu với một khóa học nền tảng để theo dõi tiến độ mỗi ngày.</p>
                      <Link to="/courses" className="stu-btn-primary stu-btn-sm">
                        Khám phá khóa học
                      </Link>
                    </div>
                  )}
                </div>

                {/* Right 40%: Smart AI + RAG Recommendations */}
                <div className="stu-card stu-panel stu-ai-panel">
                  <div className="stu-panel-head">
                    <h2 className="stu-panel-title">
                      <i className="fa-solid fa-wand-magic-sparkles stu-title-icon" />
                      Gợi ý học tập AI
                      <span className="stu-ai-badge">
                        {aiRec?.source === 'rag-llm' ? 'AI + RAG' : 'Cá nhân hóa'}
                      </span>
                    </h2>
                    <button
                      type="button"
                      onClick={loadAiRecommendations}
                      disabled={aiLoading}
                      className="stu-icon-refresh"
                      title="Làm mới gợi ý"
                      aria-label="Làm mới gợi ý học tập AI"
                    >
                      <i className={`fa-solid fa-rotate${aiLoading ? ' fa-spin' : ''}`} />
                    </button>
                  </div>

                  {aiLoading ? (
                    <div className="stu-ai-loading">
                      <div className="stu-skeleton" style={{ height: 42, width: '100%' }} />
                      <div className="stu-skeleton" style={{ height: 54, width: '100%' }} />
                      <div className="stu-skeleton" style={{ height: 54, width: '100%' }} />
                    </div>
                  ) : aiError ? (
                    <div className="stu-error-box stu-empty-grow">
                      <div style={{ marginBottom: 10 }}>{aiError}</div>
                      <button type="button" className="stu-btn-outline stu-btn-sm" onClick={loadAiRecommendations}>
                        <i className="fa-solid fa-rotate-right" /> Thử lại
                      </button>
                    </div>
                  ) : (
                    <div className="stu-ai-body">
                      {cleanAiSummary ? (
                        <p className="stu-ai-summary">{cleanAiSummary}</p>
                      ) : (
                        <p className="stu-ai-summary">
                          Đề xuất bước học tiếp theo dựa trên tiến độ và kết quả đánh giá thực tế của bạn.
                        </p>
                      )}

                      {aiActions.length > 0 ? (
                        <div className="stu-ai-list">
                          {aiActions.map((act, idx) => (
                            <div key={idx} className="stu-ai-item">
                              <div className="stu-ai-item-text">
                                <span className="stu-ai-tag">{sanitizeAiText(act.tag) || 'Đề xuất'}</span>
                                <div className="stu-ai-item-title">{sanitizeAiText(act.title)}</div>
                              </div>
                              <Link to={act.to || '/courses'} className="stu-ai-cta">
                                {getActionCtaLabel(act)}
                                <i className="fa-solid fa-chevron-right" />
                              </Link>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="stu-empty-box">
                          Chưa có đề xuất cụ thể. Hãy bắt đầu một bài học hoặc bài đánh giá năng lực.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>

              {/* 4. Quick Access (single row of 6 compact items) */}
              <section className="stu-quick-section" aria-label="Truy cập nhanh">
                <div className="stu-section-mini-head">
                  <span className="stu-section-mini-title">
                    <i className="fa-solid fa-bolt" /> Truy cập nhanh
                  </span>
                </div>
                <div className="stu-quick-row">
                  {QUICK_ACCESS_ITEMS.map((item) => (
                    <Link key={item.to} to={item.to} className="stu-card stu-quick-pill">
                      <span className="stu-quick-pill-icon" style={{ background: item.bg, color: item.color }}>
                        <i className={item.icon} />
                      </span>
                      <span className="stu-quick-pill-label">{item.label}</span>
                    </Link>
                  ))}
                </div>
              </section>

              {/* 5. Courses Section (thumbnail cover, readable title, progress, clear CTA) */}
              <section className="stu-card stu-panel">
                <div className="stu-courses-header">
                  <div className="stu-courses-head-left">
                    <h2 className="stu-panel-title">
                      <i className="fa-solid fa-layer-group stu-title-icon" />
                      Khóa học dành cho bạn
                    </h2>
                    <div className="stu-tabs" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={courseTab === 'all'}
                        className={`stu-tab-btn${courseTab === 'all' ? ' active' : ''}`}
                        onClick={() => setCourseTab('all')}
                      >
                        Tất cả ({courses.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={courseTab === 'learning'}
                        className={`stu-tab-btn${courseTab === 'learning' ? ' active' : ''}`}
                        onClick={() => setCourseTab('learning')}
                      >
                        Đang học ({enrolledCount})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={courseTab === 'completed'}
                        className={`stu-tab-btn${courseTab === 'completed' ? ' active' : ''}`}
                        onClick={() => setCourseTab('completed')}
                      >
                        Hoàn thành ({completedCourseCount})
                      </button>
                    </div>
                  </div>
                  <Link to="/courses" className="stu-panel-link">
                    Xem tất cả →
                  </Link>
                </div>

                {loading ? (
                  <div className="stu-courses-grid">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="stu-card stu-course-card">
                        <div className="stu-skeleton" style={{ height: 132, borderRadius: 0 }} />
                        <div className="stu-course-body">
                          <div className="stu-skeleton" style={{ height: 18, width: '82%' }} />
                          <div className="stu-skeleton" style={{ height: 12, width: '60%' }} />
                          <div className="stu-skeleton" style={{ height: 34, width: '100%' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : filteredCourses.length === 0 ? (
                  <div className="stu-empty-box">
                    <div className="stu-empty-title">Chưa có khóa học trong mục này</div>
                    <p className="stu-empty-desc">Khám phá thư viện để chọn khóa học phù hợp với mục tiêu của bạn.</p>
                    <Link to="/courses" className="stu-btn-outline stu-btn-sm">
                      Mở thư viện khóa học →
                    </Link>
                  </div>
                ) : (
                  <div className="stu-courses-grid">
                    {filteredCourses.slice(0, 6).map((c) => {
                      const vis = getCourseVisual(c.category, c.thumbnail || c.imageUrl);
                      const displayTitle = formatCourseTitle(c.title);
                      const coursePct = clampPercent(c.progressPercent);
                      const directLearnLink = c.nextLessonId
                        ? `/lessons?lessonId=${c.nextLessonId}&courseId=${c.id}`
                        : `/courses/lesson?courseId=${c.id}`;
                      return (
                        <article
                          key={c.id}
                          className="stu-card stu-course-card"
                          onClick={() => setPreviewCourse({ ...c, title: displayTitle })}
                        >
                          <div
                            className="stu-course-cover"
                            style={{ background: vis.bg, borderBottomColor: vis.border }}
                          >
                            {vis.customCover ? (
                              <img src={vis.customCover} alt={displayTitle} loading="lazy" className="stu-cover-photo" />
                            ) : (
                              <div className="stu-cover-icon-wrap">
                                <img
                                  src={vis.icon}
                                  alt={c.category || 'Khóa học'}
                                  loading="lazy"
                                  className="stu-cover-svg-icon"
                                />
                              </div>
                            )}
                            <span className="stu-course-cat-chip">{c.category || 'CNTT'}</span>
                            <span
                              className={`stu-course-status-chip ${
                                c.isCompleted ? 'is-done' : c.isEnrolled ? 'is-active' : 'is-level'
                              }`}
                            >
                              {c.isCompleted ? 'Hoàn thành' : c.isEnrolled ? 'Đang học' : c.level || 'Cơ bản'}
                            </span>
                          </div>

                          <div className="stu-course-body">
                            <h3 className="stu-course-title" title={displayTitle}>
                              {displayTitle}
                            </h3>

                            <div className="stu-course-meta-row">
                              <span>
                                <i className="fa-regular fa-file-lines" /> {c.totalLessons || 0} bài học
                              </span>
                              <span>
                                <i className="fa-regular fa-user" /> {c.instructor || 'TechEdu'}
                              </span>
                            </div>

                            {c.isEnrolled ? (
                              <div className="stu-course-progress">
                                <div className="stu-progress-meta">
                                  <span>
                                    {c.completedLessons ?? 0}/{c.totalLessons ?? 0} bài
                                  </span>
                                  <strong>{coursePct}%</strong>
                                </div>
                                <div className="stu-progress-track">
                                  <div className="stu-progress-fill" style={{ width: `${coursePct}%` }} />
                                </div>
                              </div>
                            ) : (
                              <div className="stu-course-unrolled-hint">Chưa đăng ký · Học theo lộ trình chuẩn</div>
                            )}

                            <div className="stu-course-actions">
                              {c.isEnrolled ? (
                                <Link
                                  to={directLearnLink}
                                  className="stu-btn-primary stu-btn-sm stu-btn-full"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <span>{c.isCompleted ? 'Ôn tập lại' : 'Tiếp tục học'}</span>
                                  <i className="fa-solid fa-arrow-right" />
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  className="stu-btn-outline stu-btn-sm stu-btn-full"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewCourse({ ...c, title: displayTitle });
                                  }}
                                >
                                  <span>Xem chi tiết</span>
                                  <i className="fa-solid fa-arrow-right" />
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 6. Learning Activity (Merged 7-Day Chart + Recent History) & Community Discussion */}
              <section className="stu-bottom-split">
                {/* Left: Merged Activity Chart + Recent History */}
                <div className="stu-card stu-panel stu-activity-card">
                  <div className="stu-panel-head">
                    <h2 className="stu-panel-title">
                      <i className="fa-solid fa-chart-column stu-title-icon" />
                      Hoạt động học tập
                    </h2>
                    <Link to="/progress" className="stu-panel-link">
                      Xem báo cáo →
                    </Link>
                  </div>

                  {loading ? (
                    <div className="stu-ai-loading">
                      <div className="stu-skeleton" style={{ height: 128, width: '100%' }} />
                      <div className="stu-skeleton" style={{ height: 42, width: '100%' }} />
                      <div className="stu-skeleton" style={{ height: 42, width: '100%' }} />
                    </div>
                  ) : (
                    <div className="stu-activity-merged">
                      {/* Top sub-block: 7-day chart */}
                      <div className="stu-chart-block">
                        <div className="stu-sub-head">
                          <span>7 ngày gần nhất</span>
                          {homeData?.hasWeeklyActivity && (
                            <span className="stu-sub-badge">
                              {weeklyTotalActions} hoạt động{weeklyTotalXp > 0 ? ` · +${weeklyTotalXp} XP` : ''}
                            </span>
                          )}
                        </div>

                        {homeData?.hasWeeklyActivity ? (
                          <div className="stu-chart-bars">
                            {weeklyActivity.map((day) => {
                              const total = Number(day.total || 0);
                              const pct = total > 0 ? Math.max(10, Math.round((total / maxWeeklyTotal) * 100)) : 0;
                              return (
                                <div
                                  key={day.date}
                                  className="stu-chart-col"
                                  title={`${day.date}: ${day.lessons} bài học, ${day.exams} đánh giá, ${day.xp} XP`}
                                >
                                  <span className="stu-chart-val">{total > 0 ? total : ''}</span>
                                  <div className="stu-chart-bar-wrap">
                                    <div className="stu-chart-bar-fill" style={{ height: `${pct}%` }} />
                                  </div>
                                  <span className="stu-chart-day">{day.label}</span>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="stu-empty-box stu-empty-compact">
                            Chưa có hoạt động học tập nào trong 7 ngày qua.
                          </div>
                        )}
                      </div>

                      {/* Divider + Bottom sub-block: Recent History */}
                      <div className="stu-history-block">
                        <div className="stu-sub-head">
                          <span>Lịch sử gần đây</span>
                        </div>

                        {recentActivities.length > 0 ? (
                          <div className="stu-list">
                            {recentActivities.slice(0, 4).map((act, idx) => {
                              const isAssessment = act.type === 'ASSESSMENT';
                              return (
                                <Link key={idx} to={act.link || '/progress'} className="stu-list-item">
                                  <span className={`stu-act-dot ${isAssessment ? 'is-assess' : 'is-lesson'}`}>
                                    <i className={isAssessment ? 'fa-solid fa-clipboard-check' : 'fa-solid fa-check'} />
                                  </span>
                                  <div className="stu-list-body">
                                    <div className="stu-list-title">{act.title}</div>
                                    <div className="stu-list-sub">
                                      {act.subtitle}
                                      {act.timestamp ? ` · ${formatRelativeTime(act.timestamp)}` : ''}
                                    </div>
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="stu-empty-box stu-empty-compact">
                            Chưa ghi nhận lịch sử học tập gần đây.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right: Community Discussion */}
                <div className="stu-card stu-panel">
                  <div className="stu-panel-head">
                    <h2 className="stu-panel-title">
                      <i className="fa-regular fa-comments stu-title-icon" />
                      Cộng đồng thảo luận
                    </h2>
                    <Link to="/community" className="stu-panel-link">
                      Diễn đàn →
                    </Link>
                  </div>

                  {loading ? (
                    <div className="stu-ai-loading">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="stu-skeleton" style={{ height: 52, width: '100%' }} />
                      ))}
                    </div>
                  ) : recentPosts.length > 0 ? (
                    <div className="stu-list stu-community-list">
                      {recentPosts.map((post) => {
                        const catMeta = getCategoryMeta(post.category);
                        return (
                          <Link key={post.id} to={`/community/post/${post.id}`} className="stu-list-item stu-post-item">
                            <div className="stu-list-body">
                              <div className="stu-list-title stu-post-title">{post.title}</div>
                              <div className="stu-list-sub">
                                <span style={{ color: catMeta.color, fontWeight: 600 }}>{catMeta.label}</span>
                                {post.authorName ? ` · ${post.authorName}` : ''}
                                {post.createdAt ? ` · ${formatRelativeTime(post.createdAt)}` : ''}
                              </div>
                            </div>
                            <span className="stu-post-comments" title="Bình luận">
                              <i className="fa-regular fa-comment" /> {post.commentCount ?? 0}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="stu-empty-box stu-empty-grow">
                      <i className="fa-regular fa-comments stu-empty-icon" />
                      <div className="stu-empty-title">Chưa có bài thảo luận mới</div>
                      <Link to="/community" className="stu-btn-outline stu-btn-sm">
                        Đặt câu hỏi đầu tiên
                      </Link>
                    </div>
                  )}
                </div>
              </section>
            </div>
          ) : (
            /* ==================== GUEST LANDING PAGE ==================== */
            <div>
              {/* Hero Section with Inline Login Card */}
              <section className="landing-hero-section" style={{ borderRadius: 16, marginBottom: 40 }}>
                <div className="container landing-hero-grid">
                  {/* Left Hero Copy */}
                  <div className="landing-hero-copy">
                    <h1>
                      Học và luyện thi kỹ năng CNTT <br />
                      &amp; Tin học văn phòng
                    </h1>
                    <p className="landing-hero-desc">
                      Hệ thống bài giảng lý thuyết, bài tập thực hành Word, Excel, PowerPoint và đề thi thử trắc nghiệm dành cho học viên.
                    </p>
                    <ul className="landing-checklist">
                      <li>
                        <i className="fa-solid fa-check" /> Bài giảng biên soạn theo từng chủ đề từ cơ bản đến nâng cao
                      </li>
                      <li>
                        <i className="fa-solid fa-check" /> Bài tập thực hành Word, Excel, PowerPoint có chấm điểm tự động
                      </li>
                      <li>
                        <i className="fa-solid fa-check" /> Phòng thi thử trắc nghiệm tính giờ theo cấu trúc đề chuẩn
                      </li>
                      <li>
                        <i className="fa-solid fa-check" /> Hỗ trợ tra cứu lý thuyết và giải thích câu hỏi ngay trong bài học
                      </li>
                    </ul>
                    <div style={{ marginTop: 24, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      <Link to="/courses" className="btn btn-primary" style={{ padding: '10px 20px', fontSize: 14 }}>
                        Xem khóa học
                      </Link>
                      <Link to="/practice" className="btn btn-outline" style={{ padding: '10px 20px', fontSize: 14, background: '#fff' }}>
                        Làm bài thi thử
                      </Link>
                    </div>
                  </div>

                  {/* Right Inline Hero Login Card */}
                  <div className="hero-login-card">
                    <h3>Đăng nhập</h3>
                    <form onSubmit={handleInlineLogin} className="hero-login-form">
                      <div className="form-group">
                        <label htmlFor="heroLoginEmail">Email hoặc Tên đăng nhập</label>
                        <div className="hero-input-wrap">
                          <input
                            id="heroLoginEmail"
                            type="text"
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      <div className="form-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label htmlFor="heroLoginPassword">Mật khẩu</label>
                          <Link to="/auth/forgot-password" className="hero-forgot-link">
                            Quên mật khẩu?
                          </Link>
                        </div>
                        <div className="hero-input-wrap">
                          <input
                            id="heroLoginPassword"
                            type={showPassword ? 'text' : 'password'}
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            required
                          />
                          <button
                            type="button"
                            className="hero-pwd-toggle"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label="Hiện/ẩn mật khẩu"
                          >
                            <i className={showPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'} />
                          </button>
                        </div>
                      </div>
                      <button type="submit" className="hero-login-btn" disabled={loginSubmitting}>
                        {loginSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
                      </button>
                    </form>

                    <div className="social-login-divider">Hoặc đăng nhập bằng</div>

                    <div className="social-btns">
                      <a href="/auth/oauth2/google" className="social-btn" style={{ textDecoration: 'none' }}>
                        <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                        </svg>
                        <span>Google</span>
                      </a>
                      <a href="/auth/oauth2/facebook" className="social-btn" style={{ textDecoration: 'none' }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                        </svg>
                        <span>Facebook</span>
                      </a>
                    </div>

                    <div className="hero-login-footer">
                      Chưa có tài khoản? <Link to="/auth/register">Đăng ký tài khoản</Link>
                    </div>
                  </div>
                </div>
              </section>

              {/* Section: Nội dung đào tạo trọng tâm */}
              <section className="reasons-section" style={{ borderRadius: 16, marginBottom: 40 }}>
                <h2>Nội dung đào tạo trọng tâm</h2>
                <div className="reasons-grid">
                  <div className="reason-card">
                    <div className="reason-icon-wrap">
                      <i className="fa-solid fa-desktop" />
                    </div>
                    <h4>Kiến thức CNTT cơ bản</h4>
                    <p>Nắm vững kiến thức nền tảng về máy tính, hệ điều hành, mạng máy tính và an toàn thông tin cơ bản.</p>
                  </div>
                  <div className="reason-card">
                    <div className="reason-icon-wrap">
                      <i className="fa-solid fa-file-lines" />
                    </div>
                    <h4>Thực hành Word, Excel, PowerPoint</h4>
                    <p>Rèn luyện kỹ năng soạn thảo văn bản, xử lý bảng tính và thiết kế bài trình chiếu phục vụ học tập và công việc.</p>
                  </div>
                  <div className="reason-card">
                    <div className="reason-icon-wrap">
                      <i className="fa-solid fa-clipboard-check" />
                    </div>
                    <h4>Luyện đề &amp; Đánh giá năng lực</h4>
                    <p>Làm quen với áp lực thời gian và cấu trúc câu hỏi thông qua hệ thống đề thi thử trực tuyến có chấm điểm ngay.</p>
                  </div>
                </div>
              </section>

              {/* Section: Phương pháp học */}
              <section className="why-navy-section" style={{ borderRadius: 16, marginBottom: 40 }}>
                <div className="why-navy-head">
                  <h2>Phương pháp học và ôn tập trên hệ thống</h2>
                  <p>Kết hợp giữa lý thuyết cô đọng, bài tập thực hành trên tệp thực tế và kiểm tra đánh giá định kỳ.</p>
                </div>

                <div className="why-feature-block">
                  <div className="why-feature-copy">
                    <h3>Hệ thống bài giảng &amp; bài tập bám sát chương trình chuẩn quốc tế</h3>
                    <p>Nội dung được thiết kế mạch lạc từ cơ bản đến nâng cao cho Microsoft Word, Excel, PowerPoint và CNTT Cơ bản.</p>
                    <ul className="why-feature-checklist">
                      <li>
                        <i className="fa-solid fa-circle-check" /> Hơn 100+ bài giảng video &amp; lý thuyết chi tiết
                      </li>
                      <li>
                        <i className="fa-solid fa-circle-check" /> Ngân hàng trắc nghiệm có lời giải thích chi tiết
                      </li>
                    </ul>
                  </div>
                  <div className="why-feature-preview">
                    <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid #e5e7eb', boxShadow: '0 4px 16px rgba(15,23,42,0.06)' }}>
                      <img
                        src="/images/courses/study-office.jpg"
                        alt="Học viên thực hành kỹ năng CNTT"
                        style={{ width: '100%', height: 260, objectFit: 'cover', display: 'block' }}
                      />
                    </div>
                  </div>
                </div>

                <div className="why-feature-block reverse">
                  <div className="why-feature-copy">
                    <h3>AI Trợ giảng thông minh &amp; Đội ngũ giảng viên hỗ trợ 24/7</h3>
                    <p>Nhận phân tích lỗi sai tức thì, được AI gợi ý bài luyện bù đắp lỗ hổng kiến thức đúng thời điểm.</p>
                    <ul className="why-feature-checklist">
                      <li>
                        <i className="fa-solid fa-circle-check" /> Trả lời câu hỏi học thuật tức thì
                      </li>
                      <li>
                        <i className="fa-solid fa-circle-check" /> Cá nhân hóa lộ trình ôn thi theo điểm số
                      </li>
                    </ul>
                  </div>
                  <div className="why-feature-preview">
                    <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid #e5e7eb', boxShadow: '0 4px 16px rgba(15,23,42,0.06)' }}>
                      <img
                        src="/images/courses/study-exam.jpg"
                        alt="Luyện thi và đánh giá năng lực trực tuyến"
                        style={{ width: '100%', height: 260, objectFit: 'cover', display: 'block' }}
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Section: Testimonials */}
              <section className="testimonials-section" style={{ borderRadius: 20, marginBottom: 48 }}>
                <h2>Học viên nói gì về chúng tôi</h2>
                <div className="testimonials-grid">
                  <div className="testimonial-card">
                    <p>&ldquo;Nhờ học và làm đề thi thử trên TechEdu, mình đã thi đỗ chứng chỉ MOS Word với số điểm 980/1000 ngay trong lần thi đầu tiên!&rdquo;</p>
                    <div className="testimonial-author">
                      <div className="author-avatar">H</div>
                      <div className="author-info">
                        <b>Trần Minh Hiếu</b>
                        <small>Sinh viên Công nghệ Thông tin</small>
                      </div>
                    </div>
                  </div>
                  <div className="testimonial-card">
                    <p>&ldquo;Giao diện thi thử mô phỏng rất giống với đề thi thật. Nhờ AI giải thích chi tiết đáp án sai nên mình hiểu bài rất nhanh.&rdquo;</p>
                    <div className="testimonial-author">
                      <div className="author-avatar">N</div>
                      <div className="author-info">
                        <b>Nguyễn Phương Thảo</b>
                        <small>Học viên Kỹ năng Văn phòng</small>
                      </div>
                    </div>
                  </div>
                  <div className="testimonial-card">
                    <p>&ldquo;Nền tảng tuyệt vời dành cho học sinh, sinh viên muốn chuẩn hóa kiến thức tin học và luyện thi chứng chỉ hiệu quả.&rdquo;</p>
                    <div className="testimonial-author">
                      <div className="author-avatar">V</div>
                      <div className="author-info">
                        <b>Vũ Hoàng Nam</b>
                        <small>Học viên Khóa học Excel</small>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* CTA Section */}
              <section className="cta-section" style={{ marginBottom: 48 }}>
                <div className="cta-card">
                  <div>
                    <span className="eyebrow light">BẮT ĐẦU NGAY HÔM NAY</span>
                    <h2 style={{ margin: '6px 0 10px', fontSize: 28, fontWeight: 800, color: '#111111' }}>
                      Sẵn sàng chinh phục chuẩn kỹ năng CNTT?
                    </h2>
                    <p style={{ margin: 0, color: '#2b84d8', fontSize: 15.5, lineHeight: 1.6 }}>
                      Bắt đầu từ bài học đầu tiên hoặc thử sức ngay với một đề thi mô phỏng.
                    </p>
                  </div>
                  <div className="actions" style={{ display: 'flex', gap: 12, flexShrink: 0, alignItems: 'center' }}>
                    <Link
                      className="btn btn-white"
                      to="/courses"
                      style={{
                        background: '#4a9dec',
                        color: '#ffffff',
                        border: 'none',
                        fontWeight: 700,
                        padding: '12px 24px',
                        borderRadius: 10,
                        textDecoration: 'none',
                      }}
                    >
                      Bắt đầu học
                    </Link>
                    <Link
                      className="btn btn-transparent"
                      to="/practice"
                      style={{
                        background: '#ffffff',
                        color: '#111111',
                        fontWeight: 700,
                        padding: '12px 24px',
                        borderRadius: 10,
                        border: '1px solid #e5e7eb',
                        textDecoration: 'none',
                      }}
                    >
                      Thi thử ngay
                    </Link>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* COURSE PREVIEW MODAL */}
      {previewCourse && (
        <div
          className="admin-modal open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewCourse(null);
          }}
        >
          <div
            className="admin-modal-dialog"
            style={{
              maxWidth: 580,
              width: '92%',
              borderRadius: 16,
              overflow: 'hidden',
              padding: 0,
              border: 'none',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2), 0 10px 10px -5px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ background: '#f0f7ff', borderBottom: '1px solid #93c5fd', padding: '28px 24px 22px', color: '#111111', position: 'relative' }}>
              <button
                type="button"
                onClick={() => setPreviewCourse(null)}
                style={{
                  position: 'absolute',
                  top: 16,
                  right: 16,
                  background: 'rgba(255,255,255,0.75)',
                  border: '1px solid #e5e7eb',
                  color: '#111111',
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  cursor: 'pointer',
                  fontSize: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Thoát"
              >
                <i className="fa-solid fa-xmark" />
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span
                  className="badge"
                  style={{
                    background: 'rgba(255,255,255,0.85)',
                    color: '#4a9dec',
                    border: '1px solid #e5e7eb',
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 6,
                  }}
                >
                  {previewCourse.level || 'Cơ bản'}
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#2b84d8' }}>
                  {previewCourse.category || 'KHÓA HỌC'}
                </span>
              </div>
              <h2 style={{ fontSize: 21, fontWeight: 800, color: '#111111', margin: '4px 0 0', lineHeight: 1.35 }}>
                {previewCourse.title}
              </h2>
            </div>

            <div style={{ padding: '22px 24px', background: '#ffffff' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 10,
                  background: '#f0f7ff',
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 18,
                  textAlign: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 3 }}>
                    <i className="fa-solid fa-book-open" style={{ color: 'var(--primary)' }} /> Bài học
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>{previewCourse.totalLessons || 0} bài</div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 3 }}>
                    <i className="fa-solid fa-users" style={{ color: '#4a9dec' }} /> Học viên
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>{previewCourse.enrolledCount || 0} học viên</div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 3 }}>
                    <i className="fa-solid fa-user-tie" style={{ color: '#4a9dec' }} /> Giảng viên
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {previewCourse.instructor || 'TechEdu'}
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <h4 style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <i className="fa-solid fa-circle-info" style={{ color: 'var(--primary)' }} /> Giới thiệu khóa học
                </h4>
                <p style={{ fontSize: 13.5, color: '#2b5b7c', lineHeight: 1.55, margin: 0, maxHeight: 150, overflowY: 'auto', whiteSpace: 'pre-line' }}>
                  {previewCourse.description && previewCourse.description.trim()
                    ? previewCourse.description
                    : 'Chưa có mô tả chi tiết cho khóa học này.'}
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setPreviewCourse(null)}
                  style={{ padding: '9px 18px', fontSize: 13.5, fontWeight: 600, borderRadius: 8 }}
                >
                  Thoát
                </button>
                <Link
                  to={`/courses/lesson?courseId=${previewCourse.id}`}
                  className="btn btn-primary"
                  style={{
                    padding: '9px 22px',
                    fontSize: 13.5,
                    fontWeight: 700,
                    borderRadius: 8,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    textDecoration: 'none',
                  }}
                >
                  <span>Vào học ngay</span> <i className="fa-solid fa-arrow-right" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
