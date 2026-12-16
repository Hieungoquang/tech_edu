import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatRelativeTime, getCategoryMeta } from '../../components/community/communityUtils';
import api from '../../api/client';
import './HomePage.css';

function getCourseVisual(category) {
  const catLower = (category || '').toLowerCase();
  if (catLower.includes('word')) {
    return { bg: '#eff6ff', border: '#dbeafe', icon: '/images/courses/word-icon.svg' };
  }
  if (catLower.includes('excel')) {
    return { bg: '#ecfdf5', border: '#d1fae5', icon: '/images/courses/excel-icon.svg' };
  }
  if (catLower.includes('powerpoint') || catLower.includes('ppt')) {
    return { bg: '#f0f7ff', border: '#e0effe', icon: '/images/courses/powerpoint-icon.svg' };
  }
  if (catLower.includes('code') || catLower.includes('lập trình') || catLower.includes('python') || catLower.includes('java')) {
    return { bg: '#f8fafc', border: '#e2e8f0', icon: '/images/courses/code-icon.svg' };
  }
  return { bg: '#f0f7ff', border: '#e0effe', icon: '/images/courses/cntt-icon.svg' };
}

function getGreetingByHour() {
  const h = new Date().getHours();
  if (h < 12) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

const QUICK_ACCESS_ITEMS = [
  { label: 'Lớp học online', icon: 'fa-solid fa-video', to: '/classrooms' },
  { label: 'Khóa học', icon: 'fa-solid fa-book-open', to: '/courses' },
  { label: 'Luyện tập', icon: 'fa-solid fa-list-check', to: '/practice' },
  { label: 'Lập trình', icon: 'fa-solid fa-code', to: '/coding' },
  { label: 'Đánh giá năng lực', icon: 'fa-solid fa-clipboard-check', to: '/assessments' },
  { label: 'Thảo luận', icon: 'fa-solid fa-comments', to: '/community' },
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

  const courses = homeData?.courses || [];
  const filteredCourses = courses.filter((c) => {
    if (courseTab === 'learning') return Boolean(c.isEnrolled);
    if (courseTab === 'completed') return Boolean(c.isCompleted);
    return true;
  });

  const continueLearning = homeData?.continueLearning || null;
  const continueLink = continueLearning?.nextLessonId
    ? `/lessons?lessonId=${continueLearning.nextLessonId}&courseId=${continueLearning.courseId}`
    : continueLearning?.courseId
    ? `/courses/lesson?courseId=${continueLearning.courseId}`
    : '/courses';

  const weeklyActivity = Array.isArray(homeData?.weeklyActivity) ? homeData.weeklyActivity : [];
  const maxWeeklyTotal = Math.max(1, ...weeklyActivity.map((d) => Number(d.total || 0)));
  const recentActivities = Array.isArray(homeData?.recentActivities) ? homeData.recentActivities : [];
  const recentPosts = (Array.isArray(homeData?.communityPosts) ? homeData.communityPosts : []).slice(0, 3);

  return (
    <MainLayout>
      <div className={user ? 'stu-home-page' : ''} style={!user ? { paddingTop: 24 } : undefined}>
        <div className="container">
          {user ? (
            /* ==================== STUDENT LEARNING DASHBOARD ==================== */
            <div className="stu-stack">
              {homeError ? (
                <div className="stu-error-box">
                  <div style={{ fontWeight: 700, marginBottom: 8 }}>{homeError}</div>
                  <button type="button" className="stu-btn-primary" onClick={loadHome}>
                    <i className="fa-solid fa-rotate-right" /> Tải lại
                  </button>
                </div>
              ) : null}

              {/* 2. Welcome Hero (compact, no duplicate personal info) */}
              <section className="stu-card stu-hero">
                <div className="stu-hero-left">
                  <div className="stu-hero-eyebrow">
                    <span>{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                    {homeData?.streak > 0 && (
                      <span className="stu-streak-pill">
                        <i className="fa-solid fa-fire" style={{ color: '#1d6fb8' }} />
                        {homeData.streak} ngày liên tiếp
                      </span>
                    )}
                  </div>
                  <h1 className="stu-hero-title">
                    {getGreetingByHour()}, {user.fullName || user.userName}
                  </h1>
                  <p className="stu-hero-sub">
                    {continueLearning
                      ? `Bạn đang học khóa "${continueLearning.title}" (${continueLearning.progressPercent ?? 0}%). Tiếp tục hoàn thành mục tiêu hôm nay.`
                      : 'Chọn một khóa học hoặc làm bài Đánh giá năng lực để bắt đầu lộ trình học tập cá nhân hóa.'}
                  </p>
                </div>

                <div className="stu-hero-actions">
                  <Link to={continueLink} className="stu-btn-primary">
                    <i className="fa-solid fa-play" style={{ fontSize: 12 }} />
                    <span>Tiếp tục học</span>
                  </Link>
                  <Link to="/learning-path" className="stu-btn-outline">
                    <i className="fa-solid fa-route" style={{ color: '#2b84d8' }} />
                    <span>Lộ trình của tôi</span>
                  </Link>
                </div>
              </section>

              {/* 3. 4 Stat Cards */}
              {loading ? (
                <div className="stu-stats-grid">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="stu-card stu-stat-card">
                      <div className="stu-skeleton" style={{ height: 18, width: '60%' }} />
                      <div className="stu-skeleton" style={{ height: 28, width: '40%' }} />
                      <div className="stu-skeleton" style={{ height: 14, width: '70%' }} />
                    </div>
                  ))}
                </div>
              ) : (
                <section className="stu-stats-grid">
                  <Link to="/courses" className="stu-card stu-stat-card">
                    <div className="stu-stat-top">
                      <span className="stu-stat-label">Khóa học đang học</span>
                      <span className="stu-stat-icon" style={{ background: '#f0f7ff', color: '#2b84d8' }}>
                        <i className="fa-solid fa-book-open" />
                      </span>
                    </div>
                    <div className="stu-stat-value">{homeData?.enrolledCount ?? 0}</div>
                    <div className="stu-stat-foot">
                      {homeData?.completedCourseCount > 0
                        ? `${homeData.completedCourseCount} khóa đã hoàn thành`
                        : `${courses.length} khóa học khả dụng`}
                    </div>
                  </Link>

                  <Link to="/progress" className="stu-card stu-stat-card">
                    <div className="stu-stat-top">
                      <span className="stu-stat-label">Bài học hoàn thành</span>
                      <span className="stu-stat-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                        <i className="fa-solid fa-circle-check" />
                      </span>
                    </div>
                    <div className="stu-stat-value">
                      {homeData?.completedLessonsCount ?? 0}
                      <span style={{ fontSize: 15, fontWeight: 600, color: '#94a3b8' }}>
                        /{homeData?.enrolledTotalLessons ?? 0}
                      </span>
                    </div>
                    <div className="stu-stat-foot">{homeData?.lessonCompletionPercent ?? 0}% tổng tiến độ</div>
                  </Link>

                  <Link to="/assessments" className="stu-card stu-stat-card">
                    <div className="stu-stat-top">
                      <span className="stu-stat-label">Đánh giá năng lực</span>
                      <span className="stu-stat-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                        <i className="fa-solid fa-clipboard-check" />
                      </span>
                    </div>
                    <div className="stu-stat-value">{homeData?.examCount ?? 0}</div>
                    <div className="stu-stat-foot">
                      {homeData?.examCount > 0
                        ? `${homeData.passedExamsCount ?? 0} lượt đạt chuẩn`
                        : `${homeData?.totalOpenExams ?? 0} bài đánh giá đang mở`}
                    </div>
                  </Link>

                  <Link to="/progress/achievements" className="stu-card stu-stat-card">
                    <div className="stu-stat-top">
                      <span className="stu-stat-label">Thành tích học tập</span>
                      <span className="stu-stat-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
                        <i className="fa-solid fa-trophy" />
                      </span>
                    </div>
                    <div className="stu-stat-value">{homeData?.userXp ?? 0} XP</div>
                    <div className="stu-stat-foot">
                      Cấp {homeData?.userLevel ?? 1} · {homeData?.earnedBadgesCount ?? 0} huy hiệu
                    </div>
                  </Link>
                </section>
              )}

              {/* 4. Continue Learning + 5. Quick Access */}
              <section className="stu-main-split">
                <div className="stu-card stu-panel">
                  <div className="stu-panel-head">
                    <h2 className="stu-panel-title">
                      <i className="fa-solid fa-circle-play" style={{ color: '#2b84d8' }} />
                      Tiếp tục học tập
                    </h2>
                    <Link to="/courses" className="stu-panel-link">Tất cả khóa học</Link>
                  </div>

                  {loading ? (
                    <div className="stu-continue-box">
                      <div className="stu-skeleton" style={{ height: 20, width: '70%' }} />
                      <div className="stu-skeleton" style={{ height: 10, width: '100%' }} />
                      <div className="stu-skeleton" style={{ height: 36, width: 130 }} />
                    </div>
                  ) : continueLearning ? (
                    <div className="stu-continue-box">
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#2b84d8', marginBottom: 4 }}>
                          {continueLearning.category || 'Khóa học CNTT'}
                        </div>
                        <div style={{ fontSize: 16.5, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
                          {continueLearning.title}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: '#475569', marginBottom: 6 }}>
                          <span>{continueLearning.completedLessons ?? 0}/{continueLearning.totalLessons ?? 0} bài học</span>
                          <strong style={{ color: '#0f172a' }}>{continueLearning.progressPercent ?? 0}%</strong>
                        </div>
                        <div className="stu-progress-track">
                          <div className="stu-progress-fill" style={{ width: `${continueLearning.progressPercent ?? 0}%` }} />
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingTop: 6 }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 11.5, color: '#64748b' }}>Bài học tiếp theo</div>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {continueLearning.nextLessonTitle || 'Mở nội dung khóa học'}
                          </div>
                        </div>
                        <Link to={continueLink} className="stu-btn-primary" style={{ padding: '8px 16px', fontSize: 13.5 }}>
                          Học tiếp <i className="fa-solid fa-arrow-right" style={{ fontSize: 11 }} />
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="stu-empty-box" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
                      <div>Bạn chưa đăng ký khóa học nào.</div>
                      <Link to="/courses" className="stu-btn-primary" style={{ padding: '8px 16px', fontSize: 13 }}>
                        Khám phá khóa học
                      </Link>
                    </div>
                  )}
                </div>

                {/* 5. Quick Access */}
                <div className="stu-card stu-panel">
                  <div className="stu-panel-head">
                    <h2 className="stu-panel-title">
                      <i className="fa-solid fa-bolt" style={{ color: '#2b84d8' }} />
                      Truy cập nhanh
                    </h2>
                  </div>
                  <div className="stu-quick-grid">
                    {QUICK_ACCESS_ITEMS.map((item) => (
                      <Link key={item.to} to={item.to} className="stu-quick-item">
                        <span className="stu-quick-icon">
                          <i className={item.icon} />
                        </span>
                        <span>{item.label}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </section>

              {/* 6. Smart Learning Recommendations (LLM + RAG) */}
              <section className="stu-card stu-ai-panel">
                <div className="stu-panel-head">
                  <h2 className="stu-panel-title">
                    <i className="fa-solid fa-wand-magic-sparkles" style={{ color: '#2b84d8' }} />
                    Gợi ý học tập thông minh
                    {aiRec?.source === 'rag-llm' && (
                      <span style={{ fontSize: 11, fontWeight: 700, background: '#f0f7ff', color: '#1d6fb8', border: '1px solid #bae0fd', padding: '2px 8px', borderRadius: 999 }}>
                        AI + RAG
                      </span>
                    )}
                  </h2>
                  <button
                    type="button"
                    onClick={loadAiRecommendations}
                    disabled={aiLoading}
                    className="stu-btn-outline"
                    style={{ padding: '5px 12px', fontSize: 12.5, borderRadius: 10 }}
                  >
                    <i className={`fa-solid fa-rotate${aiLoading ? ' fa-spin' : ''}`} /> Làm mới
                  </button>
                </div>

                {aiLoading ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="stu-skeleton" style={{ height: 54, width: '100%' }} />
                    <div className="stu-ai-actions">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="stu-skeleton" style={{ height: 82 }} />
                      ))}
                    </div>
                  </div>
                ) : aiError ? (
                  <div className="stu-error-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, textAlign: 'left' }}>
                    <span>{aiError}</span>
                    <button type="button" className="stu-btn-outline" onClick={loadAiRecommendations} style={{ padding: '6px 12px', fontSize: 12.5 }}>
                      Thử lại
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="stu-ai-summary">
                      {aiRec?.summary || 'Hệ thống đang phân tích dữ liệu học tập thực tế của bạn.'}
                    </div>
                    {Array.isArray(aiRec?.actions) && aiRec.actions.length > 0 && (
                      <div className="stu-ai-actions">
                        {aiRec.actions.slice(0, 3).map((act, idx) => (
                          <Link key={idx} to={act.to || '/courses'} className="stu-ai-action-card">
                            <div>
                              <span style={{ fontSize: 11, fontWeight: 700, color: '#2b84d8' }}>{act.tag || 'Đề xuất'}</span>
                              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginTop: 4, lineHeight: 1.35 }}>
                                {act.title}
                              </div>
                              <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 4, lineHeight: 1.4 }}>
                                {act.description}
                              </div>
                            </div>
                            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#2b84d8' }}>
                              Thực hiện <i className="fa-solid fa-arrow-right" style={{ fontSize: 11 }} />
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>

              {/* 7. Courses Section (uniform cards, no ALL-CAPS titles, enrolled progress) */}
              <section className="stu-card stu-panel">
                <div className="stu-courses-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <h2 className="stu-panel-title">
                      <i className="fa-solid fa-layer-group" style={{ color: '#2b84d8' }} />
                      Khóa học
                    </h2>
                    <div className="stu-tabs">
                      <button type="button" className={`stu-tab-btn${courseTab === 'all' ? ' active' : ''}`} onClick={() => setCourseTab('all')}>
                        Tất cả ({courses.length})
                      </button>
                      <button type="button" className={`stu-tab-btn${courseTab === 'learning' ? ' active' : ''}`} onClick={() => setCourseTab('learning')}>
                        Đang học ({homeData?.enrolledCount ?? 0})
                      </button>
                      <button type="button" className={`stu-tab-btn${courseTab === 'completed' ? ' active' : ''}`} onClick={() => setCourseTab('completed')}>
                        Hoàn thành ({homeData?.completedCourseCount ?? 0})
                      </button>
                    </div>
                  </div>
                  <Link to="/courses" className="stu-panel-link">Xem tất cả →</Link>
                </div>

                {loading ? (
                  <div className="stu-courses-grid">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="stu-card stu-course-card" style={{ padding: 16, gap: 12 }}>
                        <div className="stu-skeleton" style={{ height: 48, width: '100%' }} />
                        <div className="stu-skeleton" style={{ height: 22, width: '80%' }} />
                        <div className="stu-skeleton" style={{ height: 36, width: '100%' }} />
                      </div>
                    ))}
                  </div>
                ) : filteredCourses.length === 0 ? (
                  <div className="stu-empty-box">
                    <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>Chưa có khóa học trong mục này</div>
                    <Link to="/courses" className="stu-panel-link">Khám phá thư viện khóa học →</Link>
                  </div>
                ) : (
                  <div className="stu-courses-grid">
                    {filteredCourses.slice(0, 6).map((c) => {
                      const vis = getCourseVisual(c.category);
                      const cleanDesc =
                        c.description && c.description.trim() && c.description.trim().toUpperCase() !== 'DEMO MÔ TẢ'
                          ? c.description
                          : 'Bài giảng trọng tâm kết hợp thực hành chuẩn kỹ năng CNTT.';
                      return (
                        <div
                          key={c.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setPreviewCourse(c)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') setPreviewCourse(c);
                          }}
                          className="stu-card stu-course-card"
                          style={{ cursor: 'pointer' }}
                        >
                          <div className="stu-course-top">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                              <div className="stu-course-icon-box" style={{ background: vis.bg, borderColor: vis.border }}>
                                <img src={vis.icon} alt={c.category || 'Course'} style={{ width: 30, height: 30, objectFit: 'contain' }} />
                              </div>
                              <span style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>
                                {c.category || 'CNTT'}
                              </span>
                            </div>
                            <span
                              style={{
                                fontSize: 11.5,
                                fontWeight: 700,
                                padding: '3px 9px',
                                borderRadius: 999,
                                background: c.isCompleted ? '#dcfce7' : c.isEnrolled ? '#f0f7ff' : '#f1f5f9',
                                color: c.isCompleted ? '#15803d' : c.isEnrolled ? '#1d6fb8' : '#475569',
                              }}
                            >
                              {c.isCompleted ? 'Hoàn thành' : c.isEnrolled ? 'Đang học' : (c.level || 'Cơ bản')}
                            </span>
                          </div>

                          <div className="stu-course-body">
                            <h3 className="stu-course-title">{c.title}</h3>
                            <p className="stu-course-desc">{cleanDesc}</p>

                            {c.isEnrolled ? (
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569', marginBottom: 4 }}>
                                  <span>{c.completedLessons ?? 0}/{c.totalLessons ?? 0} bài</span>
                                  <strong style={{ color: '#0f172a' }}>{c.progressPercent ?? 0}%</strong>
                                </div>
                                <div className="stu-progress-track">
                                  <div className="stu-progress-fill" style={{ width: `${c.progressPercent ?? 0}%` }} />
                                </div>
                              </div>
                            ) : (
                              <div style={{ fontSize: 12.5, color: '#64748b' }}>
                                <i className="fa-regular fa-file-lines" style={{ marginRight: 5, color: '#2b84d8' }} />
                                {c.totalLessons || 0} bài học
                              </div>
                            )}

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid #f1f5f9', fontSize: 13 }}>
                              <span style={{ color: '#64748b' }}>{c.instructor || 'TechEdu'}</span>
                              <span style={{ fontWeight: 700, color: '#2b84d8' }}>
                                {c.isEnrolled ? 'Học tiếp' : 'Xem chi tiết'} →
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 8. 7-Day Activity Chart + Recent Activities + 9. Compact Community */}
              <section className="stu-bottom-grid">
                {/* 7-Day Activity Chart */}
                <div className="stu-card stu-panel">
                  <div className="stu-panel-head">
                    <h2 className="stu-panel-title">
                      <i className="fa-solid fa-chart-column" style={{ color: '#2b84d8' }} />
                      Hoạt động 7 ngày gần nhất
                    </h2>
                    <Link to="/progress" className="stu-panel-link">Chi tiết</Link>
                  </div>

                  {homeData?.hasWeeklyActivity ? (
                    <div className="stu-chart-bars">
                      {weeklyActivity.map((day) => {
                        const pct = Math.round((Number(day.total || 0) / maxWeeklyTotal) * 100);
                        return (
                          <div key={day.date} className="stu-chart-col" title={`${day.date}: ${day.lessons} bài học, ${day.exams} đánh giá, ${day.xp} XP`}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>
                              {day.total > 0 ? day.total : ''}
                            </span>
                            <div className="stu-chart-bar-wrap">
                              <div className="stu-chart-bar-fill" style={{ height: `${pct}%` }} />
                            </div>
                            <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>{day.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="stu-empty-box" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      Chưa có hoạt động học tập nào trong 7 ngày qua.
                    </div>
                  )}
                </div>

                {/* Recent Activities */}
                <div className="stu-card stu-panel">
                  <div className="stu-panel-head">
                    <h2 className="stu-panel-title">
                      <i className="fa-solid fa-clock-rotate-left" style={{ color: '#2b84d8' }} />
                      Hoạt động gần đây
                    </h2>
                  </div>

                  {recentActivities.length > 0 ? (
                    <div>
                      {recentActivities.slice(0, 4).map((act, idx) => (
                        <Link key={idx} to={act.link || '/progress'} className="stu-list-item">
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="stu-list-title" style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {act.title}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                              {act.subtitle}{act.timestamp ? ` · ${formatRelativeTime(act.timestamp)}` : ''}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="stu-empty-box" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      Chưa ghi nhận hoạt động học tập gần đây.
                    </div>
                  )}
                </div>

                {/* 9. Compact Community */}
                <div className="stu-card stu-panel">
                  <div className="stu-panel-head">
                    <h2 className="stu-panel-title">
                      <i className="fa-regular fa-comments" style={{ color: '#2b84d8' }} />
                      Cộng đồng học tập
                    </h2>
                    <Link to="/community" className="stu-panel-link">Diễn đàn →</Link>
                  </div>

                  {recentPosts.length > 0 ? (
                    <div>
                      {recentPosts.map((post) => {
                        const catMeta = getCategoryMeta(post.category);
                        return (
                          <Link key={post.id} to={`/community/post/${post.id}`} className="stu-list-item">
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div className="stu-list-title" style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a', lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                {post.title}
                              </div>
                              <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>
                                <span style={{ color: catMeta.color, fontWeight: 600 }}>{catMeta.label}</span>
                                {' · '}
                                {post.createdAt ? formatRelativeTime(post.createdAt) : ''}
                              </div>
                            </div>
                            <span style={{ fontSize: 12, color: '#64748b', flexShrink: 0 }}>
                              <i className="fa-regular fa-comment" /> {post.commentCount ?? 0}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="stu-empty-box" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      Chưa có bài thảo luận mới.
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
