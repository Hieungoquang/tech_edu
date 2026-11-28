import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../api/client';

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function getCourseVisual(category) {
  const catLower = (category || '').toLowerCase();
  if (catLower.includes('word')) {
    return { bg: '#eff6ff', border: '#dbeafe', icon: '/images/courses/word-icon.svg' };
  }
  if (catLower.includes('excel')) {
    return { bg: '#ecfdf5', border: '#d1fae5', icon: '/images/courses/excel-icon.svg' };
  }
  if (catLower.includes('powerpoint') || catLower.includes('ppt')) {
    return { bg: '#fff7ed', border: '#ffedd5', icon: '/images/courses/powerpoint-icon.svg' };
  }
  return { bg: '#f0f7ff', border: '#dbeafe', icon: '/images/courses/cntt-icon.svg' };
}

export default function HomePage() {
  const { user, loading: authLoading, refreshAuth } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [homeData, setHomeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [courseTab, setCourseTab] = useState('all');
  const [previewCourse, setPreviewCourse] = useState(null);

  // Guest inline login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  const loadHome = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/home');
      setHomeData(res.data);
    } catch {
      setHomeData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) {
      loadHome();
    }
  }, [authLoading, user?.id, loadHome]);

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
      await refreshAuth();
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

  const roleLabel =
    user?.role === 'ADMIN'
      ? 'Quản trị viên'
      : user?.role === 'INSTRUCTOR'
      ? 'Giảng viên'
      : 'Học viên';

  const avatarInitial = (user?.fullName || user?.userName || 'U').charAt(0).toUpperCase();

  return (
    <MainLayout>
      <div style={{ paddingTop: 24 }}>
        <div className="container">
          {user ? (
            /* ==================== LOGGED-IN DASHBOARD ==================== */
            <div>
              {/* Dashboard Hero Banner */}
              <div className="cl-user-banner">
                <div
                  className="cl-welcome-bar"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span>
                      Xin chào <strong>{user.fullName || user.userName}</strong>, Chúc bạn một ngày học tập hiệu quả!
                    </span>
                    {homeData?.streak > 0 && (
                      <span
                        style={{
                          background: '#ffedd5',
                          border: '1px solid #fdba74',
                          borderRadius: 20,
                          padding: '2px 10px',
                          fontSize: 12,
                          fontWeight: 800,
                          color: '#c2410c',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <i className="fa-solid fa-fire" style={{ color: '#ea580c' }} /> <span>{homeData.streak} ngày streak</span>
                      </span>
                    )}
                  </div>
                  <Link
                    to="/courses"
                    style={{
                      background: '#ffffff',
                      color: '#0c4a6e',
                      border: '1px solid #dbeafe',
                      fontSize: 12.5,
                      fontWeight: 700,
                      padding: '5px 14px',
                      borderRadius: 12,
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      letterSpacing: '0.3px',
                    }}
                  >
                    <span>Khám phá khóa học</span> <i className="fa-solid fa-arrow-right" style={{ fontSize: 11 }} />
                  </Link>
                </div>

                <div className="cl-user-hero-grid">
                  {/* Left: Profile Widget */}
                  <div className="cl-user-profile-card">
                    <div className="cl-user-info">
                      <div className="cl-user-avatar" style={{ overflow: 'hidden' }}>
                        {user.avatarUrl ? (
                          <img
                            src={user.avatarUrl}
                            alt="Avatar"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                          />
                        ) : (
                          <span>{avatarInitial}</span>
                        )}
                      </div>
                      <div className="cl-user-details">
                        <h3>{user.fullName || user.userName}</h3>
                        <p>
                          {(user.email || user.userName) + ' · ' + roleLabel}
                        </p>
                      </div>
                    </div>
                    <div className="cl-xp-bar-wrap">
                      <div className="cl-xp-bar-bg">
                        <div className="cl-xp-bar-fill" style={{ width: `${homeData?.xpPercent ?? 5}%` }} />
                      </div>
                      <div
                        className="cl-xp-text"
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}
                      >
                        <span>{homeData?.levelProgress ?? 0}/200 XP</span>
                        <span style={{ color: '#0284c7', fontWeight: 800 }}>
                          Cấp {homeData?.userLevel ?? 1} ({homeData?.userXp ?? 0} XP)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Stats Grid & Badges */}
                  <div>
                    <div className="cl-stats-row" style={{ gap: 14 }}>
                      <div
                        className="cl-stat-box"
                        style={{ background: '#ffffff', border: '1px solid #dbeafe', borderRadius: 12, padding: '14px 16px' }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <small style={{ margin: 0 }}>Khóa học tham gia</small>
                          <span
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 8,
                              background: '#f0f7ff',
                              color: '#0284c7',
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 13,
                            }}
                          >
                            <i className="fa-solid fa-book-open" />
                          </span>
                        </div>
                        <b>
                          <span className="cl-stat-num">{homeData?.enrolledCount ?? 0}</span>
                          <span className="cl-stat-slash">/</span>
                          <span className="cl-stat-den">{courses.length}</span>
                        </b>
                        {homeData?.completedCourseCount > 0 ? (
                          <p style={{ color: '#0284c7' }}>
                            <i className="fa-solid fa-graduation-cap" /> {homeData.completedCourseCount} hoàn thành
                          </p>
                        ) : (
                          <p style={{ color: '#0369a1' }}>
                            <i className="fa-regular fa-circle-play" /> Đang theo học
                          </p>
                        )}
                      </div>

                      <div
                        className="cl-stat-box"
                        style={{ background: '#ffffff', border: '1px solid #dbeafe', borderRadius: 12, padding: '14px 16px' }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <small style={{ margin: 0 }}>Luyện tập bài học</small>
                          <span
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 8,
                              background: '#ecfdf5',
                              color: '#059669',
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 13,
                            }}
                          >
                            <i className="fa-solid fa-list-check" />
                          </span>
                        </div>
                        <b>
                          <span className="cl-stat-num">{homeData?.completedLessonsCount ?? 0}</span>
                          <span className="cl-stat-slash">/</span>
                          <span className="cl-stat-den">{homeData?.enrolledTotalLessons ?? 0}</span>
                        </b>
                        {homeData?.enrolledTotalLessons > 0 ? (
                          <p style={{ color: '#059669' }}>
                            <i className="fa-solid fa-circle-check" /> {homeData.lessonCompletionPercent}% tiến độ
                          </p>
                        ) : (
                          <p style={{ color: '#0369a1' }}>Chưa có bài học</p>
                        )}
                      </div>

                      <div
                        className="cl-stat-box"
                        style={{ background: '#ffffff', border: '1px solid #dbeafe', borderRadius: 12, padding: '14px 16px' }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <small style={{ margin: 0 }}>Kết quả thi thử</small>
                          <span
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 8,
                              background: '#fffbeb',
                              color: '#d97706',
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 13,
                            }}
                          >
                            <i className="fa-solid fa-award" />
                          </span>
                        </div>
                        <b>
                          <span className="cl-stat-num">{homeData?.examCount ?? 0}</span>{' '}
                          <span className="cl-stat-unit">lượt thi</span>
                        </b>
                        {homeData?.examCount > 0 ? (
                          <p style={{ color: '#d97706' }}>
                            <i className="fa-solid fa-trophy" /> {homeData.passedExamsCount ?? 0} bài đạt chuẩn
                          </p>
                        ) : (
                          <p style={{ color: '#0369a1' }}>
                            <Link to="/practice" style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'none' }}>
                              Làm bài thi thử <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                            </Link>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Badges Row */}
                    <div
                      className="cl-badges-wrap"
                      style={{
                        background: 'rgba(255,255,255,0.75)',
                        border: '1px solid #dbeafe',
                        borderRadius: 12,
                        padding: '12px 16px',
                        marginTop: 14,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <small style={{ marginBottom: 0, fontWeight: 700, color: '#0c4a6e' }}>
                          Thành tích &amp; Huy hiệu đạt được
                        </small>
                        <Link
                          to="/progress/achievements"
                          style={{ fontSize: 12.5, fontWeight: 700, color: '#0284c7', textDecoration: 'none' }}
                        >
                          Xem tất cả ({homeData?.earnedBadgesCount ?? 0}) <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                        </Link>
                      </div>
                      <div className="cl-badge-list">
                        {(homeData?.userBadges || []).slice(0, 6).map((ub) => (
                          <div
                            key={ub.id || ub.badgeCode}
                            className="cl-badge-item"
                            title={`${ub.badgeName}: ${ub.badgeDescription || ''}`}
                            style={{ background: '#ffffff', borderColor: '#bae6fd', fontSize: 18 }}
                          >
                            <span>{ub.badgeIcon || <i className="fa-solid fa-award" style={{ color: '#0284c7' }} />}</span>
                          </div>
                        ))}
                        {homeData?.streak > 0 && (
                          <div
                            className="cl-badge-item"
                            title="Chuỗi ngày học liên tục"
                            style={{ background: '#ffedd5', borderColor: '#fb923c', fontSize: 16 }}
                          >
                            <i className="fa-solid fa-fire" style={{ color: '#ea580c' }} />
                          </div>
                        )}
                        {(!homeData?.userBadges || homeData.userBadges.length === 0) && (
                          <div style={{ fontSize: 12, color: '#0369a1', display: 'flex', alignItems: 'center', gap: 6 }}>
                            <i className="fa-solid fa-bullseye" style={{ color: '#0284c7' }} />
                            <span>Hoàn thành bài học để mở khóa huy hiệu đầu tiên!</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* COURSES TABS & GRID */}
              <section className="section" style={{ paddingTop: 0, paddingBottom: 36 }}>
                <div className="cl-section-head-tabs">
                  <div className="cl-tabs-group">
                    <button
                      type="button"
                      className={`cl-tab-btn${courseTab === 'all' ? ' active' : ''}`}
                      onClick={() => setCourseTab('all')}
                    >
                      Khóa học gợi ý ({courses.length})
                    </button>
                    <button
                      type="button"
                      className={`cl-tab-btn${courseTab === 'learning' ? ' active' : ''}`}
                      onClick={() => setCourseTab('learning')}
                    >
                      Đang học ({homeData?.enrolledCount ?? 0})
                    </button>
                    <button
                      type="button"
                      className={`cl-tab-btn${courseTab === 'completed' ? ' active' : ''}`}
                      onClick={() => setCourseTab('completed')}
                    >
                      Hoàn thành ({homeData?.completedCourseCount ?? 0})
                    </button>
                  </div>
                  <Link to="/courses" className="text-link" style={{ fontWeight: 700, fontSize: 14 }}>
                    Xem tất cả <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                  </Link>
                </div>

                {loading ? (
                  <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--muted)' }}>
                    <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 8 }} /> Đang tải dữ liệu...
                  </div>
                ) : filteredCourses.length === 0 ? (
                  <div
                    className="empty-placeholder"
                    style={{
                      padding: '52px 20px',
                      textAlign: 'center',
                      background: '#ffffff',
                      border: '1px dashed var(--line)',
                      borderRadius: 16,
                    }}
                  >
                    <div className="empty-icon" style={{ fontSize: 44, marginBottom: 10, color: '#0284c7' }}>
                      <i className="fa-solid fa-graduation-cap" />
                    </div>
                    <h3 style={{ fontSize: 19, fontWeight: 700, color: 'var(--ink)', margin: '0 0 6px' }}>
                      {courseTab === 'all' ? 'Hiện chưa có khóa học nào' : 'Chưa có khóa học trong mục này'}
                    </h3>
                    <p style={{ fontSize: 14, color: 'var(--muted)', maxWidth: 460, margin: '0 auto 16px' }}>
                      Khám phá thư viện khóa học CNTT và Tin học văn phòng để bắt đầu hành trình học tập của bạn.
                    </p>
                    <Link to="/courses" className="btn btn-sm btn-primary">
                      Khám phá khóa học
                    </Link>
                  </div>
                ) : (
                  <div className="grid-3 home-course-grid" style={{ gap: 22 }}>
                    {filteredCourses.map((c) => {
                      const vis = getCourseVisual(c.category);
                      const cleanDesc =
                        c.description && c.description.trim() && c.description.trim().toUpperCase() !== 'DEMO MÔ TẢ'
                          ? c.description
                          : 'Hệ thống bài giảng lý thuyết trọng tâm kết hợp bài tập thực hành chuẩn kỹ năng CNTT.';
                      return (
                        <div
                          key={c.id}
                          className="course-card cl-course-item"
                          style={{
                            position: 'relative',
                            display: 'flex',
                            flexDirection: 'column',
                            background: '#ffffff',
                            borderRadius: 14,
                            border: '1px solid var(--line)',
                            overflow: 'hidden',
                            boxShadow: 'var(--shadow-sm)',
                          }}
                        >
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => setPreviewCourse(c)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') setPreviewCourse(c);
                            }}
                            style={{ display: 'flex', flexDirection: 'column', flex: 1, cursor: 'pointer' }}
                          >
                            <div
                              className="course-cover"
                              style={{
                                background: vis.bg,
                                borderBottom: `1px solid ${vis.border}`,
                                minHeight: 135,
                                padding: '20px 22px',
                                position: 'relative',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 14,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                                <div
                                  style={{
                                    width: 64,
                                    height: 64,
                                    borderRadius: 14,
                                    background: '#ffffff',
                                    border: '1px solid rgba(15,23,42,0.06)',
                                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                                    display: 'grid',
                                    placeItems: 'center',
                                    flexShrink: 0,
                                    padding: 8,
                                    boxSizing: 'border-box',
                                  }}
                                >
                                  <img
                                    src={vis.icon}
                                    alt={c.category || 'Course'}
                                    style={{ width: 46, height: 46, objectFit: 'contain', display: 'block' }}
                                  />
                                </div>
                                <div>
                                  <div
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 800,
                                      color: '#334155',
                                      textTransform: 'uppercase',
                                      letterSpacing: '0.5px',
                                      marginBottom: 5,
                                    }}
                                  >
                                    {c.category || 'Khóa học CNTT'}
                                  </div>
                                  {c.isCompleted ? (
                                    <div
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 5,
                                        fontSize: 11.5,
                                        fontWeight: 700,
                                        background: '#dcfce7',
                                        color: '#15803d',
                                        padding: '3px 10px',
                                        borderRadius: 99,
                                      }}
                                    >
                                      <i className="fa-solid fa-check" /> Đã hoàn thành
                                    </div>
                                  ) : c.isEnrolled ? (
                                    <div
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 5,
                                        fontSize: 11.5,
                                        fontWeight: 700,
                                        background: '#e0f2fe',
                                        color: '#0369a1',
                                        padding: '3px 10px',
                                        borderRadius: 99,
                                      }}
                                    >
                                      <i className="fa-solid fa-circle-play" /> Đang học
                                    </div>
                                  ) : (
                                    <div
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 5,
                                        fontSize: 11.5,
                                        fontWeight: 600,
                                        background: '#ffffff',
                                        color: '#64748b',
                                        border: '1px solid #e2e8f0',
                                        padding: '3px 10px',
                                        borderRadius: 99,
                                      }}
                                    >
                                      Chưa đăng ký
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="course-body" style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '18px 20px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                <span
                                  className="badge"
                                  style={{ background: '#f1f5f9', color: '#334155', fontSize: 11.5, fontWeight: 700, padding: '3px 9px', borderRadius: 6 }}
                                >
                                  {c.level || 'Cơ bản'}
                                </span>
                                <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
                                  <i className="fa-regular fa-file-lines" style={{ marginRight: 4, color: '#0284c7' }} />
                                  {c.totalLessons || 0} bài học
                                </span>
                              </div>
                              <h3 style={{ fontSize: 16.5, fontWeight: 700, color: 'var(--ink)', margin: '2px 0 8px', lineHeight: 1.4 }}>
                                {c.title}
                              </h3>
                              <p
                                style={{
                                  fontSize: 13.5,
                                  color: 'var(--muted)',
                                  flex: 1,
                                  margin: '0 0 14px',
                                  lineHeight: 1.5,
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                }}
                              >
                                {cleanDesc}
                              </p>

                              <div style={{ fontSize: 12.5, color: '#64748b', marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                {c.instructor && (
                                  <span>
                                    <i className="fa-regular fa-user" style={{ marginRight: 4 }} />
                                    {c.instructor}
                                  </span>
                                )}
                                <span>
                                  <i className="fa-solid fa-users" style={{ marginRight: 4, color: '#94a3b8' }} />
                                  {c.enrolledCount || 0} học viên
                                </span>
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                                <span style={{ fontSize: 13, fontWeight: 700, color: '#059669' }}>Miễn phí</span>
                                <span style={{ fontSize: 13, fontWeight: 700, color: '#0284c7' }}>
                                  {c.isEnrolled ? 'Tiếp tục học' : 'Xem khóa học'} <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* DUAL GRID: RECENT EXAMS + LATEST COMMUNITY POSTS */}
              <section className="cl-dual-grid" style={{ marginBottom: 48, alignItems: 'stretch' }}>
                {/* Left: Recent Exam Results */}
                <div className="cl-card-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 18,
                        paddingBottom: 12,
                        borderBottom: '1px solid var(--line)',
                      }}
                    >
                      <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: '#f0f7ff',
                            color: '#0284c7',
                            display: 'inline-grid',
                            placeItems: 'center',
                            fontSize: 14,
                          }}
                        >
                          <i className="fa-solid fa-clipboard-check" />
                        </span>
                        <span>Lịch sử &amp; Kết quả thi gần đây</span>
                      </h3>
                      <Link to="/mock-exam/history" className="text-link" style={{ fontSize: 13, fontWeight: 700 }}>
                        Xem tất cả <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                      </Link>
                    </div>

                    {homeData?.recentExamResults?.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {homeData.recentExamResults.map((er) => (
                          <Link
                            key={er.id}
                            to={`/mock-exam/result/${er.id}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 12,
                              padding: '12px 14px',
                              border: '1px solid var(--line)',
                              borderRadius: 10,
                              textDecoration: 'none',
                              color: 'inherit',
                              background: '#fcfdfe',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <h4
                                style={{
                                  margin: '0 0 4px',
                                  fontSize: 14.5,
                                  fontWeight: 700,
                                  color: 'var(--ink)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {er.examTitle}
                              </h4>
                              <div style={{ fontSize: 12, color: 'var(--muted)', display: 'flex', gap: 12, alignItems: 'center' }}>
                                <span>
                                  <i className="fa-regular fa-circle-check" style={{ color: '#0284c7' }} /> Đúng{' '}
                                  <b>
                                    {er.correctAnswers}/{er.totalQuestions}
                                  </b>{' '}
                                  câu
                                </span>
                                {er.completedAt && (
                                  <span>
                                    <i className="fa-regular fa-clock" /> {formatDateTime(er.completedAt)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                              <div style={{ fontSize: 16, fontWeight: 800, color: er.isPassed ? '#059669' : '#dc2626' }}>
                                {er.score}%
                              </div>
                              <span
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  background: er.isPassed ? '#dcfce7' : '#fee2e2',
                                  color: er.isPassed ? '#15803d' : '#b91c1c',
                                  padding: '2px 7px',
                                  borderRadius: 99,
                                }}
                              >
                                {er.isPassed ? 'ĐẠT' : 'CHƯA ĐẠT'}
                              </span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div style={{ padding: '28px 16px', textAlign: 'center', background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: 12 }}>
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: '50%',
                            background: '#e0f2fe',
                            color: '#0284c7',
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: 18,
                            margin: '0 auto 10px',
                          }}
                        >
                          <i className="fa-solid fa-file-pen" />
                        </div>
                        <h4 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>
                          Bạn chưa thực hiện bài thi thử nào
                        </h4>
                        <p style={{ margin: '0 auto 14px', fontSize: 13, color: 'var(--muted)', maxWidth: 340, lineHeight: 1.5 }}>
                          Kiểm tra năng lực với hệ thống đề thi trắc nghiệm có bấm giờ và chấm điểm tự động ngay sau khi nộp bài.
                        </p>
                        <Link to="/practice" className="btn btn-sm btn-primary" style={{ fontSize: 13, padding: '8px 16px', borderRadius: 8 }}>
                          Làm bài thi thử ngay <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                        </Link>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      marginTop: 16,
                      paddingTop: 12,
                      borderTop: '1px solid var(--line)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 12.5,
                      color: 'var(--muted)',
                    }}
                  >
                    <span>
                      Tổng số đề đang mở: <b style={{ color: 'var(--ink)' }}>{homeData?.totalOpenExams ?? 0}</b> đề thi
                    </span>
                    <Link to="/practice" style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'none' }}>
                      Vào phòng luyện tập <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                    </Link>
                  </div>
                </div>

                {/* Right: Latest Community Posts */}
                <div className="cl-card-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 18,
                        paddingBottom: 12,
                        borderBottom: '1px solid var(--line)',
                      }}
                    >
                      <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: '#ecfdf5',
                            color: '#059669',
                            display: 'inline-grid',
                            placeItems: 'center',
                            fontSize: 14,
                          }}
                        >
                          <i className="fa-regular fa-comments" />
                        </span>
                        <span>Thảo luận cộng đồng mới nhất</span>
                      </h3>
                      <Link to="/community" className="text-link" style={{ fontSize: 13, fontWeight: 700 }}>
                        Vào diễn đàn <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                      </Link>
                    </div>

                    {homeData?.communityPosts?.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {homeData.communityPosts.map((post) => (
                          <Link
                            key={post.id}
                            to={`/community/post/${post.id}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 12,
                              padding: '12px 14px',
                              border: '1px solid var(--line)',
                              borderRadius: 10,
                              textDecoration: 'none',
                              color: 'inherit',
                              background: '#fcfdfe',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                <span
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: 700,
                                    background: '#f0f7ff',
                                    color: '#0284c7',
                                    padding: '2px 7px',
                                    borderRadius: 4,
                                  }}
                                >
                                  {post.category || 'Hỏi đáp'}
                                </span>
                                <h4
                                  style={{
                                    margin: 0,
                                    fontSize: 14.5,
                                    fontWeight: 700,
                                    color: 'var(--ink)',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  {post.title}
                                </h4>
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--muted)', display: 'flex', gap: 10, alignItems: 'center' }}>
                                <span>
                                  <i className="fa-regular fa-user" /> {post.authorName || 'Học viên'}
                                </span>
                                {post.createdAt && <span>• {formatDate(post.createdAt)}</span>}
                              </div>
                            </div>
                            <div
                              style={{
                                flexShrink: 0,
                                fontSize: 12,
                                color: '#64748b',
                                background: '#f1f5f9',
                                padding: '4px 10px',
                                borderRadius: 99,
                                fontWeight: 600,
                              }}
                            >
                              <i className="fa-regular fa-comment-dots" style={{ color: '#0284c7', marginRight: 3 }} />
                              {post.commentCount ?? 0}
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div style={{ padding: '28px 16px', textAlign: 'center', background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: 12 }}>
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: '50%',
                            background: '#ecfdf5',
                            color: '#059669',
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: 18,
                            margin: '0 auto 10px',
                          }}
                        >
                          <i className="fa-regular fa-message" />
                        </div>
                        <h4 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>
                          Chưa có chủ đề thảo luận nào
                        </h4>
                        <p style={{ margin: '0 auto 14px', fontSize: 13, color: 'var(--muted)', maxWidth: 340, lineHeight: 1.5 }}>
                          Đặt câu hỏi về bài học Word, Excel, PowerPoint hoặc chia sẻ kinh nghiệm ôn thi cùng giảng viên và các học viên khác.
                        </p>
                        <Link to="/community" className="btn btn-sm btn-outline" style={{ fontSize: 13, padding: '8px 16px', borderRadius: 8, background: '#fff' }}>
                          + Đặt câu hỏi đầu tiên
                        </Link>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      marginTop: 16,
                      paddingTop: 12,
                      borderTop: '1px solid var(--line)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 12.5,
                      color: 'var(--muted)',
                    }}
                  >
                    <span>Trao đổi học thuật &amp; Giải đáp bài tập</span>
                    <Link to="/community" style={{ color: '#059669', fontWeight: 700, textDecoration: 'none' }}>
                      + Tạo thảo luận mới
                    </Link>
                  </div>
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
                    <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid #dbeafe', boxShadow: '0 4px 16px rgba(15,23,42,0.06)' }}>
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
                    <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid #dbeafe', boxShadow: '0 4px 16px rgba(15,23,42,0.06)' }}>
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
                    <h2 style={{ margin: '6px 0 10px', fontSize: 28, fontWeight: 800, color: '#0c4a6e' }}>
                      Sẵn sàng chinh phục chuẩn kỹ năng CNTT?
                    </h2>
                    <p style={{ margin: 0, color: '#0369a1', fontSize: 15.5, lineHeight: 1.6 }}>
                      Bắt đầu từ bài học đầu tiên hoặc thử sức ngay với một đề thi mô phỏng.
                    </p>
                  </div>
                  <div className="actions" style={{ display: 'flex', gap: 12, flexShrink: 0, alignItems: 'center' }}>
                    <Link
                      className="btn btn-white"
                      to="/courses"
                      style={{
                        background: '#0284c7',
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
                        color: '#0c4a6e',
                        fontWeight: 700,
                        padding: '12px 24px',
                        borderRadius: 10,
                        border: '1px solid #dbeafe',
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
            <div style={{ background: '#f0f7ff', borderBottom: '1px solid #93c5fd', padding: '28px 24px 22px', color: '#0c4a6e', position: 'relative' }}>
              <button
                type="button"
                onClick={() => setPreviewCourse(null)}
                style={{
                  position: 'absolute',
                  top: 16,
                  right: 16,
                  background: 'rgba(255,255,255,0.75)',
                  border: '1px solid #dbeafe',
                  color: '#0c4a6e',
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
                    color: '#0284c7',
                    border: '1px solid #dbeafe',
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 6,
                  }}
                >
                  {previewCourse.level || 'Cơ bản'}
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#0369a1' }}>
                  {previewCourse.category || 'KHÓA HỌC'}
                </span>
              </div>
              <h2 style={{ fontSize: 21, fontWeight: 800, color: '#0c4a6e', margin: '4px 0 0', lineHeight: 1.35 }}>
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
                    <i className="fa-solid fa-users" style={{ color: '#0284c7' }} /> Học viên
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>{previewCourse.enrolledCount || 0} học viên</div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 3 }}>
                    <i className="fa-solid fa-user-tie" style={{ color: '#0ea5e9' }} /> Giảng viên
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
