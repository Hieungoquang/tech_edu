import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import api from '../../api/client';

const HEATMAP_CELLS = [
  'lvl-2', 'lvl-1', '', 'lvl-3', 'lvl-1', 'lvl-4', '', 'lvl-2', 'lvl-3', 'lvl-1', '', 'lvl-2',
  'lvl-3', '', 'lvl-4', 'lvl-1', 'lvl-2', '', 'lvl-3', 'lvl-4', 'lvl-1', '', 'lvl-2', 'lvl-3',
];

const VALID_TABS = new Set(['overview', 'progress', 'badges', 'leaderboard', 'xplog']);

function formatXpTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

const BADGE_CATEGORIES = [
  { id: 'all', label: 'Tất cả', icon: null, color: null },
  { id: 'Học tập', label: 'Học tập', icon: 'fa-solid fa-book-open', color: '#4a9dec' },
  { id: 'Thi thử', label: 'Thi thử', icon: 'fa-solid fa-file-pen', color: '#7c3aed' },
  { id: 'Streak', label: 'Streak', icon: 'fa-solid fa-fire', color: '#1d6fb8' },
  { id: 'Cộng đồng', label: 'Cộng đồng', icon: 'fa-solid fa-comments', color: '#059669' },
  { id: 'Khám phá', label: 'Khám phá', icon: 'fa-solid fa-compass', color: '#0891b2' },
];

export default function AchievementsPage() {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const dialog = useDialog();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabFromUrl = searchParams.get('tab');
  const initialTab = VALID_TABS.has(tabFromUrl) ? tabFromUrl : 'overview';

  const [data, setData] = useState(null);
  const [progressData, setProgressData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState(initialTab); // overview | progress | badges | leaderboard | xplog
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // all | earned | locked
  const [activitySearch, setActivitySearch] = useState('');
  const [activityTypeFilter, setActivityTypeFilter] = useState('');

  useEffect(() => {
    if (tabFromUrl && VALID_TABS.has(tabFromUrl)) {
      setViewMode(tabFromUrl);
    }
  }, [tabFromUrl]);

  const handleTabChange = (tabId) => {
    setViewMode(tabId);
    if (tabId === 'overview') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: tabId }, { replace: true });
    }
  };

  const loadAchievements = useCallback(async () => {
    setLoading(true);
    try {
      const [achRes, progRes] = await Promise.allSettled([
        api.get('/api/web/progress/achievements'),
        api.get('/api/web/progress'),
      ]);

      const unauth =
        (achRes.status === 'rejected' && achRes.reason?.response?.status === 401) ||
        (progRes.status === 'rejected' && progRes.reason?.response?.status === 401);
      if (unauth) {
        navigate('/auth/login');
        return;
      }

      if (achRes.status === 'fulfilled') {
        setData(achRes.value.data);
      } else {
        toast.error('Không thể tải dữ liệu huy hiệu & bảng xếp hạng.');
      }

      if (progRes.status === 'fulfilled') {
        setProgressData(progRes.value.data);
      }
    } finally {
      setLoading(false);
    }
  }, [navigate, toast]);

  const handleResetCourse = async (courseId, title) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn đặt lại toàn bộ tiến độ bài học của khóa "${title}"?`,
      'Đặt lại tiến độ'
    );
    if (!ok) return;
    try {
      const res = await api.post(`/api/web/progress/${courseId}/reset`);
      toast.success(res.data?.message || 'Đã đặt lại tiến độ khóa học.');
      loadAchievements();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi đặt lại tiến độ.');
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        navigate('/auth/login');
      } else {
        loadAchievements();
      }
    }
  }, [authLoading, user, loadAchievements, navigate]);

  const badgeCatalog = data?.badgeCatalog || [];
  const filteredBadges = badgeCatalog.filter((b) => {
    if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
    if (statusFilter === 'earned' && !b.earned) return false;
    if (statusFilter === 'locked' && b.earned) return false;
    return true;
  });

  const leaderboard = data?.leaderboard || [];
  const xpHistory = data?.xpHistory || [];
  const totalXp = data?.totalXp ?? 0;
  const level = data?.level ?? 1;
  const levelProgress = data?.levelProgress ?? 0;
  const streak = data?.streak ?? 0;
  const earnedCount = data?.earnedCount ?? 0;
  const totalBadges = data?.totalBadges ?? 0;
  const myRank = data?.myRank ?? 0;
  const currentUserId = data?.currentUserId ?? user?.id;

  const showBadges = viewMode === 'overview' || viewMode === 'badges';
  const showLeaderboard = viewMode === 'overview' || viewMode === 'leaderboard';
  const showXpLog = viewMode === 'overview' || viewMode === 'xplog';
  const showProgress = viewMode === 'progress';
  const isSingleCol = viewMode !== 'overview';

  const activities = progressData?.activities || [];
  const filteredActivities = activities.filter((act) => {
    const q = activitySearch.trim().toLowerCase();
    const text = `${act.title || ''} ${act.typeName || ''} ${act.status || ''}`.toLowerCase();
    if (q && !text.includes(q)) return false;
    if (activityTypeFilter && act.type !== activityTypeFilter) return false;
    return true;
  });
  const userSkillsEntries = Object.entries(progressData?.userSkills || {});
  const courseProgressList = progressData?.courseProgressList || [];

  return (
    <MainLayout>
      <div style={{ paddingTop: 24, paddingBottom: 64, background: '#f0f7ff', minHeight: 'calc(100vh - 80px)' }}>
        <div className="container">
          {loading ? (
            <div style={{ padding: '64px 20px', textAlign: 'center', color: 'var(--muted)' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 8 }} /> Đang tải huy hiệu &amp; bảng xếp hạng...
            </div>
          ) : (
            <>
              {/* HERO BANNER */}
              <section
                style={{
                  background: '#ffffff',
                  borderRadius: 22,
                  padding: '28px 32px',
                  color: '#111111',
                  boxShadow: '0 14px 36px -10px rgba(56, 189, 248, 0.18)',
                  marginBottom: 24,
                  border: '1px solid #e5e7eb',
                }}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: 28,
                    alignItems: 'stretch',
                  }}
                >
                  {/* Left: Title & 4 KPI Cards */}
                  <div>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '5px 12px',
                        borderRadius: 999,
                        background: '#f0f7ff',
                        border: '1px solid #e5e7eb',
                        color: '#4a9dec',
                        fontSize: 11.5,
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        marginBottom: 12,
                      }}
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" /> Gamification &amp; Leaderboard
                    </div>
                    <h1 style={{ fontSize: 'clamp(24px, 2.6vw, 32px)', fontWeight: 900, margin: '0 0 8px', color: '#111111', lineHeight: 1.2 }}>
                      <i className="fa-solid fa-medal" style={{ color: '#f59e0b', marginRight: 10 }} />
                      Tiến Độ, Huy Hiệu &amp; Bảng Xếp Hạng
                    </h1>
                    <p style={{ fontSize: 14.5, color: '#2b84d8', margin: '0 0 22px', lineHeight: 1.55 }}>
                      Theo dõi tiến độ khóa học, chinh phục cột mốc học tập, mở khóa huy hiệu danh giá và đua top XP cùng cộng đồng TechEdu.
                    </p>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 12 }}>
                      {[
                        { icon: 'fa-solid fa-bolt', color: '#f59e0b', val: totalXp, label: 'Tổng XP' },
                        { icon: 'fa-solid fa-medal', color: '#4a9dec', val: `${earnedCount}/${totalBadges}`, label: 'Huy hiệu' },
                        { icon: 'fa-solid fa-fire', color: '#1d6fb8', val: streak, label: 'Ngày streak' },
                        { icon: 'fa-solid fa-trophy', color: '#d97706', val: myRank > 0 ? `#${myRank}` : '—', label: 'Hạng hiện tại' },
                      ].map((kpi, i) => (
                        <div
                          key={i}
                          style={{
                            background: '#f8fbff',
                            border: '1px solid #e5e7eb',
                            borderRadius: 14,
                            padding: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                          }}
                        >
                          <div
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: 11,
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 18,
                              background: '#e0effe',
                              color: kpi.color,
                              flexShrink: 0,
                            }}
                          >
                            <i className={kpi.icon} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 19, fontWeight: 900, color: '#111111', lineHeight: 1.15 }}>{kpi.val}</div>
                            <div style={{ fontSize: 11.5, color: '#2b84d8', fontWeight: 600, marginTop: 2 }}>{kpi.label}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right: Level & Streak Card */}
                  <div
                    style={{
                      background: '#f8fbff',
                      border: '1px solid #e5e7eb',
                      borderRadius: 18,
                      padding: '22px 24px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div
                            style={{
                              width: 52,
                              height: 52,
                              borderRadius: 16,
                              background: '#f0f7ff',
                              border: '1px solid #7cc4fa',
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 22,
                              fontWeight: 900,
                              color: '#111111',
                            }}
                          >
                            {level}
                          </div>
                          <div>
                            <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#2b84d8' }}>
                              Cấp độ hiện tại
                            </div>
                            <div style={{ fontSize: 24, fontWeight: 900, color: '#111111', lineHeight: 1.1 }}>
                              Level {level}
                            </div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', background: '#ffffff', padding: '6px 12px', borderRadius: 10, border: '1px solid #e5e7eb' }}>
                          <span style={{ display: 'block', fontSize: 10.5, color: '#2b84d8' }}>Cấp tiếp theo</span>
                          <strong style={{ fontSize: 15, color: '#4a9dec', fontWeight: 800 }}>Lv. {level + 1}</strong>
                        </div>
                      </div>

                      <div style={{ height: 10, background: '#e0effe', borderRadius: 999, overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${Math.min(100, (levelProgress * 100) / 200)}%`,
                            background: 'linear-gradient(90deg, #7cc4fa 0%, #4a9dec 100%)',
                            borderRadius: 999,
                            transition: 'width 0.5s ease',
                          }}
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: '#2b84d8', marginTop: 8, fontWeight: 600 }}>
                        <span>
                          <i className="fa-solid fa-bolt" style={{ color: '#fbbf24' }} /> {levelProgress} / 200 XP
                        </span>
                        <span>Còn {Math.max(0, 200 - levelProgress)} XP để lên cấp</span>
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: 16,
                        paddingTop: 14,
                        borderTop: '1px solid #bae0fd',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ fontSize: 12.5, color: '#111111' }}>
                        <i className="fa-solid fa-fire" style={{ color: '#1d6fb8', marginRight: 5 }} />
                        Chuỗi học tập: <strong style={{ color: '#1d6fb8' }}>{streak} ngày</strong>{' '}
                        {streak >= 7 ? (
                          <span style={{ color: '#4a9dec', fontWeight: 700 }}>• Phong độ đỉnh cao!</span>
                        ) : streak > 0 ? (
                          <span style={{ color: '#2b84d8', fontWeight: 700 }}>• Tiếp tục duy trì nhé!</span>
                        ) : (
                          <span style={{ color: '#527a9a', fontWeight: 600 }}>• Học ngay hôm nay!</span>
                        )}
                      </div>
                      <Link
                        to="/certificates"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '7px 13px',
                          borderRadius: 10,
                          background: '#ffffff',
                          color: '#111111',
                          fontSize: 12,
                          fontWeight: 700,
                          textDecoration: 'none',
                          border: '1px solid #e5e7eb',
                        }}
                      >
                        <i className="fa-solid fa-award" /> Chứng chỉ số
                      </Link>
                    </div>
                  </div>
                </div>
              </section>

              {/* VIEW SWITCHER TOOLBAR */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  marginBottom: 24,
                  flexWrap: 'wrap',
                  background: '#ffffff',
                  padding: '10px 14px',
                  borderRadius: 16,
                  border: '1px solid #e5e7eb',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { id: 'overview', icon: 'fa-solid fa-table-columns', label: 'Tổng quan' },
                    { id: 'progress', icon: 'fa-solid fa-chart-line', label: 'Tiến độ học tập', count: progressData?.totalCourses ?? 0 },
                    { id: 'badges', icon: 'fa-solid fa-medal', label: 'Bộ sưu tập Huy hiệu', count: `${earnedCount}/${totalBadges}` },
                    { id: 'leaderboard', icon: 'fa-solid fa-ranking-star', label: 'Bảng xếp hạng', count: leaderboard.length },
                    { id: 'xplog', icon: 'fa-solid fa-clock-rotate-left', label: 'Lịch sử nhận XP' },
                  ].map((tab) => {
                    const active = viewMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleTabChange(tab.id)}
                        style={{
                          padding: '9px 16px',
                          borderRadius: 11,
                          border: active ? '1px solid #e5e7eb' : '1px solid transparent',
                          background: active ? '#f0f7ff' : 'transparent',
                          color: active ? '#111111' : '#2b5b7c',
                          fontWeight: 700,
                          fontSize: 13.5,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <i className={tab.icon} /> {tab.label}
                        {tab.count !== undefined && (
                          <span
                            style={{
                              fontSize: 11,
                              padding: '2px 7px',
                              borderRadius: 999,
                              background: active ? '#ffffff' : 'rgba(12,74,110,0.08)',
                              color: active ? '#4a9dec' : 'inherit',
                              fontWeight: 800,
                            }}
                          >
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: '#2b5b7c', fontWeight: 600 }}>
                  <span>
                    Tiến độ mở khóa: <strong style={{ color: '#111111' }}>{earnedCount}/{totalBadges}</strong>
                  </span>
                  <div style={{ width: 110, height: 8, background: '#e5e7eb', borderRadius: 999, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${totalBadges > 0 ? Math.round((earnedCount * 100) / totalBadges) : 0}%`,
                        background: 'linear-gradient(90deg, #4a9dec, #7cc4fa)',
                        borderRadius: 999,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* PROGRESS TAB CONTENT */}
              {showProgress && (
                !progressData || !progressData.totalCourses ? (
                  <div
                    className="empty-placeholder"
                    style={{
                      padding: '64px 20px',
                      textAlign: 'center',
                      background: '#ffffff',
                      borderRadius: 18,
                      border: '1px dashed var(--line, #e5e7eb)',
                      marginBottom: 24,
                    }}
                  >
                    <div className="empty-icon" style={{ fontSize: 52, marginBottom: 12, color: '#4a9dec' }}>
                      <i className="fa-solid fa-chart-column" />
                    </div>
                    <h3 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px' }}>
                      Hiện chưa có dữ liệu tiến độ
                    </h3>
                    <p style={{ fontSize: 15, color: 'var(--muted)', maxWidth: 520, margin: '0 auto 20px' }}>
                      Bạn chưa tham gia khóa học nào. Hãy đăng ký một khóa học để xem tiến độ và lịch sử hoạt động tại đây.
                    </p>
                    <Link to="/courses" className="btn btn-primary">
                      Bắt đầu học ngay
                    </Link>
                  </div>
                ) : (
                  <div style={{ marginBottom: 24 }}>
                    {/* Key Metrics */}
                    <div className="dashboard-grid">
                      <div className="metric">
                        <div className="label">Chuẩn đầu ra</div>
                        <div className="value">{progressData.completionRate ?? 0}%</div>
                      </div>
                      <div className="metric">
                        <div className="label">Bài học hoàn thành</div>
                        <div className="value">{progressData.lessonsCompleted ?? 0}</div>
                      </div>
                      <div className="metric">
                        <div className="label">Điểm thi thử TB</div>
                        <div className="value">{progressData.averageScore != null ? `${progressData.averageScore}%` : '-'}</div>
                      </div>
                      <div className="metric">
                        <div className="label">Chuỗi học tập</div>
                        <div className="value">{progressData.learningStreak ?? 0} ngày</div>
                      </div>
                    </div>

                    {/* Course Progress Cards */}
                    {courseProgressList.length > 0 && (
                      <div className="card" style={{ marginTop: 24, padding: 24 }}>
                        <h3 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 700, color: 'var(--ink)' }}>
                          <i className="fa-solid fa-book-open" style={{ color: 'var(--primary)', marginRight: 8 }} />
                          Tiến độ theo từng khóa học
                        </h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 16 }}>
                          {courseProgressList.map((cp) => (
                            <div
                              key={cp.courseId}
                              style={{
                                background: '#f8fbff',
                                border: '1px solid #e5e7eb',
                                borderRadius: 12,
                                padding: 16,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 10,
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                                <div>
                                  <div style={{ fontSize: 11, fontWeight: 700, color: '#4a9dec', textTransform: 'uppercase' }}>
                                    {cp.category || 'CNTT'} • {cp.level || 'Cơ bản'}
                                  </div>
                                  <h4 style={{ margin: '4px 0 0', fontSize: 15, fontWeight: 700, color: '#111111' }}>
                                    {cp.title}
                                  </h4>
                                </div>
                                <span
                                  style={{
                                    fontSize: 13,
                                    fontWeight: 800,
                                    color: cp.percent >= 100 ? '#059669' : '#4a9dec',
                                    flexShrink: 0,
                                  }}
                                >
                                  {cp.percent}%
                                </span>
                              </div>
                              <div style={{ height: 8, background: '#e5e7eb', borderRadius: 99, overflow: 'hidden' }}>
                                <div
                                  style={{
                                    height: '100%',
                                    width: `${cp.percent}%`,
                                    background: cp.percent >= 100 ? '#10b981' : '#4a9dec',
                                    borderRadius: 99,
                                  }}
                                />
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: '#527a9a' }}>
                                <span>
                                  {cp.completedLessons}/{cp.totalLessons} bài học
                                </span>
                                <div style={{ display: 'flex', gap: 8 }}>
                                  <Link to={`/courses/lesson?courseId=${cp.courseId}`} className="btn btn-sm btn-outline" style={{ fontSize: 12, padding: '4px 10px' }}>
                                    Tiếp tục <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                                  </Link>
                                  {cp.completedLessons > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => handleResetCourse(cp.courseId, cp.title)}
                                      className="btn btn-sm btn-outline"
                                      style={{ fontSize: 12, padding: '4px 8px', color: '#dc2626', borderColor: '#fecaca' }}
                                      title="Đặt lại tiến độ khóa học này"
                                    >
                                      <i className="fa-solid fa-rotate-left" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Analytics Section: 7 days chart + Weak topics */}
                    <div className="analytics" style={{ marginTop: 24 }}>
                      <div className="chart">
                        <h3>Tiến độ 7 ngày gần nhất</h3>
                        <div className="fake-bars" style={{ display: 'flex', gap: 14, alignItems: 'flex-end', height: 220, padding: '10px 8px 0' }}>
                          {(progressData.last7DaysActivity || []).map((day, idx) => (
                            <span
                              key={idx}
                              style={{ height: `${day.percentage}%` }}
                              title={`${day.date}: ${day.count} hoạt động`}
                            />
                          ))}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px 0', marginTop: 4 }}>
                          {(progressData.last7DaysActivity || []).map((day, idx) => (
                            <small key={idx} style={{ flex: 1, textAlign: 'center', color: 'var(--muted)', fontSize: 11, fontWeight: 600 }}>
                              {day.label}
                            </small>
                          ))}
                        </div>
                      </div>

                      <div className="card">
                        <h3>Kiến thức cần ôn</h3>
                        <div className="weak-list">
                          {(progressData.weakTopics || []).map((w, idx) => (
                            <div key={idx} className="weak-item">
                              <b>{w.subject}</b>
                              <span>{w.items}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Dual Grid: Skills & Activity Heatmap */}
                    <div className="cl-dual-grid" style={{ marginTop: 24 }}>
                      <div className="cl-card-box">
                        <h4 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 700, color: 'var(--ink)' }}>Kỹ năng của bạn</h4>
                        {userSkillsEntries.length > 0 ? (
                          <div className="cl-skills-grid">
                            {userSkillsEntries.map(([skill, stars]) => (
                              <div key={skill} className="cl-skill-row">
                                <span>{skill}</span>
                                <span className="cl-stars">
                                  {[1, 2, 3, 4, 5].map((i) => (
                                    <span key={i} className={i > stars ? 'empty' : ''}>
                                      <i className="fa-solid fa-star" />
                                    </span>
                                  ))}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div style={{ padding: '28px 16px', textAlign: 'center' }}>
                            <div style={{ fontSize: 32, marginBottom: 6, color: '#f59e0b' }}>
                              <i className="fa-solid fa-star" />
                            </div>
                            <h5 style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)', margin: '0 0 4px' }}>Chưa có dữ liệu</h5>
                            <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '0 0 12px' }}>
                              Bạn chưa hoàn thành bài học nào để hệ thống đánh giá kỹ năng.
                            </p>
                            <Link to="/courses" className="btn btn-sm btn-primary">
                              Bắt đầu học ngay
                            </Link>
                          </div>
                        )}
                      </div>

                      <div className="cl-card-box">
                        <h4 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 700, color: 'var(--ink)' }}>Hoạt động của bạn</h4>
                        {progressData.userActivitiesCount > 0 ? (
                          <div className="cl-heatmap-container">
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>
                              <span>T2</span>
                              <span>T3</span>
                              <span>T4</span>
                              <span>T5</span>
                              <span>T6</span>
                              <span>T7</span>
                              <span>CN</span>
                            </div>
                            <div className="cl-heatmap-grid">
                              {HEATMAP_CELLS.map((cls, i) => (
                                <div key={i} className={`cl-heatmap-cell ${cls}`} />
                              ))}
                            </div>
                            <div className="cl-heatmap-legend">
                              <span>Hoạt động</span>
                              <div className="cl-heatmap-cell" style={{ width: 12, aspectRatio: '1' }} />
                              <div className="cl-heatmap-cell lvl-1" style={{ width: 12, aspectRatio: '1' }} />
                              <div className="cl-heatmap-cell lvl-2" style={{ width: 12, aspectRatio: '1' }} />
                              <div className="cl-heatmap-cell lvl-3" style={{ width: 12, aspectRatio: '1' }} />
                              <div className="cl-heatmap-cell lvl-4" style={{ width: 12, aspectRatio: '1' }} />
                            </div>
                          </div>
                        ) : (
                          <div style={{ padding: '28px 16px', textAlign: 'center' }}>
                            <div style={{ fontSize: 32, marginBottom: 6, color: '#4a9dec' }}>
                              <i className="fa-solid fa-chart-column" />
                            </div>
                            <h5 style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)', margin: '0 0 4px' }}>Chưa có dữ liệu</h5>
                            <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
                              Chưa có nhật ký hoạt động học tập nào được ghi nhận.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Activity Search & Log Section */}
                    <div className="card" style={{ marginTop: 24, padding: 24 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
                        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--ink)' }}>
                          <i className="fa-solid fa-clock-rotate-left" style={{ color: 'var(--primary)', marginRight: 6 }} />
                          Lịch sử &amp; Tìm kiếm hoạt động
                        </h3>
                        <span style={{ fontSize: 13, color: 'var(--muted)' }}>{activities.length} nhật ký hoạt động</span>
                      </div>

                      <div className="toolbar" style={{ marginBottom: 16 }}>
                        <div className="search">
                          <input
                            type="text"
                            placeholder="Tìm kiếm nhật ký bài học, bài thi, khóa học..."
                            value={activitySearch}
                            onChange={(e) => setActivitySearch(e.target.value)}
                          />
                        </div>
                        <select className="select" value={activityTypeFilter} onChange={(e) => setActivityTypeFilter(e.target.value)}>
                          <option value="">Tất cả hoạt động</option>
                          <option value="LESSON">Hoàn thành Bài học</option>
                          <option value="EXAM">Thi thử &amp; Kiểm tra</option>
                          <option value="COURSE">Đăng ký Khóa học</option>
                        </select>
                      </div>

                      {activities.length === 0 ? (
                        <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 14 }}>
                          Chưa có lịch sử hoạt động nào được ghi nhận.
                        </div>
                      ) : filteredActivities.length === 0 ? (
                        <div style={{ padding: '36px 20px', textAlign: 'center' }}>
                          <div style={{ fontSize: 36, marginBottom: 6, color: '#64748b' }}>
                            <i className="fa-solid fa-magnifying-glass" />
                          </div>
                          <h4 style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)', margin: '0 0 4px' }}>
                            Không tìm thấy hoạt động nào phù hợp
                          </h4>
                          <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
                            Vui lòng thử tìm kiếm với từ khóa hoặc loại hoạt động khác.
                          </p>
                        </div>
                      ) : (
                        <div>
                          {filteredActivities.map((act) => {
                            const isPositive =
                              act.status === 'ĐẠT' || act.status === 'HOÀN THÀNH' || act.status === 'ĐÃ ĐĂNG KÝ';
                            return (
                              <div
                                key={act.id}
                                style={{
                                  background: '#ffffff',
                                  border: '1px solid var(--line, #e5e7eb)',
                                  borderRadius: 12,
                                  padding: '16px 20px',
                                  marginBottom: 10,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 16,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, flex: 1 }}>
                                  <div
                                    style={{
                                      width: 42,
                                      height: 42,
                                      borderRadius: 10,
                                      display: 'grid',
                                      placeItems: 'center',
                                      fontSize: 18,
                                      flexShrink: 0,
                                      background: act.bgColor,
                                      color: act.color,
                                    }}
                                  >
                                    <i className={act.icon} />
                                  </div>
                                  <div style={{ minWidth: 0 }}>
                                    <div
                                      style={{
                                        fontSize: 15,
                                        fontWeight: 700,
                                        color: 'var(--ink, #111111)',
                                        margin: '0 0 3px',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                      }}
                                    >
                                      {act.title}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: 12.5,
                                        color: 'var(--muted, #527a9a)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 10,
                                        flexWrap: 'wrap',
                                      }}
                                    >
                                      <span
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          padding: '2px 8px',
                                          borderRadius: 4,
                                          textTransform: 'uppercase',
                                          background: act.bgColor,
                                          color: act.color,
                                        }}
                                      >
                                        {act.typeName}
                                      </span>
                                      <span>
                                        <i className="fa-regular fa-clock" /> {act.dateStr}
                                      </span>
                                      {act.score && <span>· Điểm: {act.score}</span>}
                                    </div>
                                  </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                                  <span
                                    className="badge"
                                    style={
                                      isPositive
                                        ? { background: '#e0effe', color: '#2b84d8', fontSize: 12, fontWeight: 700 }
                                        : { background: '#fee2e2', color: '#b91c1c', fontSize: 12, fontWeight: 700 }
                                    }
                                  >
                                    {act.status}
                                  </span>
                                  {act.linkUrl && (
                                    <Link to={act.linkUrl} className="btn btn-sm btn-outline" style={{ whiteSpace: 'nowrap' }}>
                                      Chi tiết <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                                    </Link>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}

              {/* MAIN CONTENT GRID */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isSingleCol ? '1fr' : 'repeat(auto-fit, minmax(360px, 1fr))',
                  gap: 24,
                  alignItems: 'start',
                }}
              >
                {/* LEFT COLUMN: BADGE COLLECTION */}
                {showBadges && (
                  <div
                    style={{
                      background: '#ffffff',
                      border: '1px solid #e5e7eb',
                      borderRadius: 18,
                      padding: 24,
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 38, height: 38, borderRadius: 11, background: '#f0f7ff', color: '#4a9dec', display: 'grid', placeItems: 'center', fontSize: 17 }}>
                          <i className="fa-solid fa-shield-halved" />
                        </div>
                        <div>
                          <h2 style={{ fontSize: 17.5, fontWeight: 800, color: '#111111', margin: 0 }}>Bộ sưu tập Huy hiệu</h2>
                          <p style={{ fontSize: 12.5, color: '#527a9a', margin: '2px 0 0' }}>
                            Hoàn thành nhiệm vụ để mở khóa huy hiệu và nhận thưởng XP
                          </p>
                        </div>
                      </div>

                      {/* Status Filter */}
                      <div style={{ display: 'inline-flex', background: '#edf6ff', padding: 3, borderRadius: 10, gap: 2 }}>
                        {[
                          { id: 'all', label: 'Tất cả' },
                          { id: 'earned', label: 'Đã mở' },
                          { id: 'locked', label: 'Chưa mở' },
                        ].map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setStatusFilter(st.id)}
                            style={{
                              border: 'none',
                              background: statusFilter === st.id ? '#ffffff' : 'transparent',
                              padding: '5px 10px',
                              borderRadius: 8,
                              fontSize: 12,
                              fontWeight: 700,
                              color: statusFilter === st.id ? '#111111' : '#527a9a',
                              cursor: 'pointer',
                              boxShadow: statusFilter === st.id ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                            }}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Category Pills */}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18, paddingBottom: 14, borderBottom: '1px solid #edf6ff' }}>
                      {BADGE_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategoryFilter(cat.id)}
                          style={{
                            padding: '6px 13px',
                            borderRadius: 999,
                            border: `1px solid ${categoryFilter === cat.id ? '#4a9dec' : '#e5e7eb'}`,
                            background: '#f0f7ff',
                            color: categoryFilter === cat.id ? '#111111' : '#2b5b7c',
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {cat.icon && <i className={cat.icon} style={{ marginRight: 6, color: cat.color }} />}
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    {/* Badges Grid */}
                    {filteredBadges.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '36px 20px', color: '#527a9a' }}>
                        <i className="fa-solid fa-filter-circle-xmark" style={{ fontSize: 32, display: 'block', marginBottom: 8 }} />
                        Không có huy hiệu nào khớp với bộ lọc hiện tại.
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
                        {filteredBadges.map((badge, idx) => {
                          const earned = Boolean(badge.earned);
                          return (
                            <div
                              key={badge.code || idx}
                              style={{
                                background: earned ? 'linear-gradient(180deg, #f0f7ff 0%, #ffffff 55%)' : '#f8fbff',
                                border: earned ? '1.5px solid #4a9dec' : '1.5px dashed #94a3b8',
                                borderRadius: 16,
                                padding: 16,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                gap: 12,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                                <div
                                  style={{
                                    width: 48,
                                    height: 48,
                                    borderRadius: 14,
                                    display: 'grid',
                                    placeItems: 'center',
                                    fontSize: 26,
                                    flexShrink: 0,
                                    background: earned ? '#ffffff' : '#edf6ff',
                                    border: '1px solid #e5e7eb',
                                    filter: earned ? 'none' : 'grayscale(1)',
                                    opacity: earned ? 1 : 0.55,
                                  }}
                                >
                                  <span>{badge.icon || <i className="fa-solid fa-award" style={{ color: '#4a9dec' }} />}</span>
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase', color: '#527a9a', marginBottom: 3 }}>
                                    {badge.category}
                                  </span>
                                  <h3 style={{ fontWeight: 800, fontSize: 14.5, color: earned ? '#111111' : '#2b5b7c', margin: '0 0 4px', lineHeight: 1.3 }}>
                                    {badge.name}
                                  </h3>
                                  <p style={{ fontSize: 12.5, color: '#527a9a', lineHeight: 1.45, margin: 0 }}>{badge.description}</p>
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid rgba(226,232,240,0.7)' }}>
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    background: earned ? '#f0f7ff' : '#edf6ff',
                                    color: earned ? '#4a9dec' : '#527a9a',
                                    border: '1px solid #e5e7eb',
                                    fontSize: 11.5,
                                    fontWeight: 800,
                                    padding: '3px 9px',
                                    borderRadius: 999,
                                  }}
                                >
                                  <i className="fa-solid fa-bolt" /> +{badge.xpReward} XP
                                </span>
                                {earned ? (
                                  <span style={{ fontSize: 11.5, fontWeight: 800, color: '#4a9dec', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                    <i className="fa-solid fa-circle-check" /> Đã mở khóa
                                  </span>
                                ) : (
                                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#527a9a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                    <i className="fa-solid fa-lock" /> Chưa mở
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* RIGHT COLUMN: LEADERBOARD & XP LOG */}
                {(showLeaderboard || showXpLog) && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                    {/* PANEL 1: LEADERBOARD */}
                    {showLeaderboard && (
                      <div
                        style={{
                          background: '#ffffff',
                          border: '1px solid #e5e7eb',
                          borderRadius: 18,
                          padding: 24,
                          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ width: 38, height: 38, borderRadius: 11, background: '#fef3c7', color: '#d97706', display: 'grid', placeItems: 'center', fontSize: 17 }}>
                              <i className="fa-solid fa-trophy" />
                            </div>
                            <div>
                              <h2 style={{ fontSize: 17.5, fontWeight: 800, color: '#111111', margin: 0 }}>Bảng xếp hạng Học viên</h2>
                              <p style={{ fontSize: 12.5, color: '#527a9a', margin: '2px 0 0' }}>
                                Top học viên tích lũy nhiều XP nhất hệ thống
                              </p>
                            </div>
                          </div>
                          {myRank > 0 && (
                            <span
                              style={{
                                background: '#f0f7ff',
                                color: '#4a9dec',
                                border: '1px solid #e5e7eb',
                                fontSize: 12,
                                fontWeight: 800,
                                padding: '4px 10px',
                                borderRadius: 999,
                              }}
                            >
                              Hạng của bạn: #{myRank}
                            </span>
                          )}
                        </div>

                        {leaderboard.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '36px 20px', color: '#527a9a' }}>
                            Chưa có dữ liệu xếp hạng. Hãy bắt đầu học và tích lũy XP ngay hôm nay!
                          </div>
                        ) : (
                          <>
                            {/* Top 3 Podium */}
                            {leaderboard.length >= 3 && (
                              <div
                                style={{
                                  display: 'grid',
                                  gridTemplateColumns: 'repeat(3, 1fr)',
                                  gap: 10,
                                  alignItems: 'end',
                                  marginBottom: 20,
                                  padding: '16px 12px 14px',
                                  background: 'linear-gradient(180deg, #f5faff 0%, #edf6ff 100%)',
                                  borderRadius: 16,
                                  border: '1px solid #e5e7eb',
                                }}
                              >
                                {[
                                  { entry: leaderboard[1], medalIcon: 'fa-solid fa-medal', medalColor: '#64748b', isFirst: false, border: '#94a3b8' },
                                  { entry: leaderboard[0], medalIcon: 'fa-solid fa-crown', medalColor: '#f59e0b', isFirst: true, border: '#fbbf24' },
                                  { entry: leaderboard[2], medalIcon: 'fa-solid fa-medal', medalColor: '#165996', isFirst: false, border: '#bae0fd' },
                                ].map(({ entry, medalIcon, medalColor, isFirst, border }, i) => {
                                  const initial = (entry.fullName || 'U').charAt(0).toUpperCase();
                                  return (
                                    <div
                                      key={entry.userId || i}
                                      style={{
                                        background: isFirst ? 'linear-gradient(180deg, #fffbeb 0%, #ffffff 65%)' : '#ffffff',
                                        border: `${isFirst ? 2 : 1}px solid ${border}`,
                                        borderRadius: 14,
                                        padding: isFirst ? '18px 10px 16px' : '14px 10px 12px',
                                        textAlign: 'center',
                                      }}
                                    >
                                      <span style={{ fontSize: 20, lineHeight: 1, marginBottom: 6, display: 'block', color: medalColor }}>
                                        <i className={medalIcon} />
                                      </span>
                                      <div style={{ width: isFirst ? 56 : 48, height: isFirst ? 56 : 48, margin: '0 auto 8px' }}>
                                        {entry.avatar ? (
                                          <img
                                            src={entry.avatar}
                                            alt=""
                                            style={{
                                              width: '100%',
                                              height: '100%',
                                              borderRadius: '50%',
                                              objectFit: 'cover',
                                              border: `2px solid ${isFirst ? '#f59e0b' : '#e5e7eb'}`,
                                            }}
                                          />
                                        ) : (
                                          <div
                                            style={{
                                              width: '100%',
                                              height: '100%',
                                              borderRadius: '50%',
                                              background: 'linear-gradient(135deg, #4a9dec, #7cc4fa)',
                                              color: '#ffffff',
                                              fontWeight: 800,
                                              fontSize: 17,
                                              display: 'grid',
                                              placeItems: 'center',
                                            }}
                                          >
                                            {initial}
                                          </div>
                                        )}
                                      </div>
                                      <div style={{ fontSize: 13, fontWeight: 800, color: '#111111', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginBottom: 3 }}>
                                        {entry.fullName}
                                      </div>
                                      <div style={{ fontSize: 12.5, fontWeight: 900, color: '#4a9dec' }}>{entry.totalXp} XP</div>
                                      <div style={{ fontSize: 11, color: '#527a9a', marginTop: 2 }}>
                                        Lv.{entry.level} • {entry.badgeCount}{' '}
                                        <i className="fa-solid fa-medal" style={{ color: '#f59e0b' }} />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Ranked List */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                              {leaderboard.map((entry) => {
                                const isMe = String(entry.userId) === String(currentUserId);
                                const initial = (entry.fullName || 'U').charAt(0).toUpperCase();
                                return (
                                  <div
                                    key={entry.userId}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: 12,
                                      padding: '11px 14px',
                                      borderRadius: 13,
                                      background: isMe ? '#e0effe' : '#f8fbff',
                                      border: isMe ? '1.5px solid #7cc4fa' : '1px solid #e5e7eb',
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                                      <div
                                        style={{
                                          width: 30,
                                          height: 30,
                                          borderRadius: 9,
                                          display: 'grid',
                                          placeItems: 'center',
                                          fontWeight: 800,
                                          fontSize: entry.rank <= 3 ? 16 : 13.5,
                                          background:
                                            entry.rank === 1
                                              ? '#fef3c7'
                                              : entry.rank === 2
                                              ? '#e5e7eb'
                                              : entry.rank === 3
                                              ? '#e0effe'
                                              : '#e2e8f0',
                                          color: '#111111',
                                          flexShrink: 0,
                                        }}
                                      >
                                        {entry.rank === 1 ? (
                                          <i className="fa-solid fa-medal" style={{ color: '#eab308' }} />
                                        ) : entry.rank === 2 ? (
                                          <i className="fa-solid fa-medal" style={{ color: '#64748b' }} />
                                        ) : entry.rank === 3 ? (
                                          <i className="fa-solid fa-medal" style={{ color: '#165996' }} />
                                        ) : (
                                          entry.rank
                                        )}
                                      </div>

                                      {entry.avatar ? (
                                        <img
                                          src={entry.avatar}
                                          alt=""
                                          style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                                        />
                                      ) : (
                                        <div
                                          style={{
                                            width: 38,
                                            height: 38,
                                            borderRadius: '50%',
                                            background: 'linear-gradient(135deg, #4a9dec, #7cc4fa)',
                                            color: '#fff',
                                            fontWeight: 800,
                                            fontSize: 14,
                                            display: 'grid',
                                            placeItems: 'center',
                                            flexShrink: 0,
                                          }}
                                        >
                                          {initial}
                                        </div>
                                      )}

                                      <div style={{ minWidth: 0, flex: 1 }}>
                                        <div style={{ fontWeight: 800, fontSize: 13.5, color: '#111111', display: 'flex', alignItems: 'center', gap: 6 }}>
                                          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {entry.fullName}
                                          </span>
                                          {isMe && (
                                            <span
                                              style={{
                                                fontSize: 10.5,
                                                padding: '1px 7px',
                                                borderRadius: 999,
                                                background: '#4a9dec',
                                                color: '#ffffff',
                                                fontWeight: 800,
                                                flexShrink: 0,
                                              }}
                                            >
                                              Bạn
                                            </span>
                                          )}
                                        </div>
                                        <div style={{ fontSize: 11.5, color: '#527a9a', display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                                          <span style={{ color: '#4a9dec', fontWeight: 700 }}>Lv.{entry.level}</span>
                                          <span>•</span>
                                          <span>
                                            <strong>{entry.badgeCount}</strong> huy hiệu{' '}
                                            <i className="fa-solid fa-medal" style={{ color: '#f59e0b' }} />
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                      <div style={{ fontSize: 14.5, fontWeight: 900, color: '#111111' }}>{entry.totalXp}</div>
                                      <div style={{ fontSize: 11, color: '#4a9dec', fontWeight: 800 }}>XP</div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* PANEL 2: XP HISTORY */}
                    {showXpLog && (
                      <div
                        style={{
                          background: '#ffffff',
                          border: '1px solid #e5e7eb',
                          borderRadius: 18,
                          padding: 24,
                          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
                          <div style={{ width: 38, height: 38, borderRadius: 11, background: '#e0effe', color: '#4a9dec', display: 'grid', placeItems: 'center', fontSize: 17 }}>
                            <i className="fa-solid fa-bolt" />
                          </div>
                          <div>
                            <h2 style={{ fontSize: 17.5, fontWeight: 800, color: '#111111', margin: 0 }}>Hoạt động nhận XP gần đây</h2>
                            <p style={{ fontSize: 12.5, color: '#527a9a', margin: '2px 0 0' }}>
                              Lịch sử tích lũy điểm kinh nghiệm của bạn
                            </p>
                          </div>
                        </div>

                        {xpHistory.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '32px 16px', color: '#527a9a' }}>
                            Chưa có lịch sử nhận XP. Hãy hoàn thành bài học hoặc làm đề luyện tập để tích lũy XP!
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto', paddingRight: 4 }}>
                            {xpHistory.map((xp) => (
                              <div
                                key={xp.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 12,
                                  padding: '11px 14px',
                                  borderRadius: 12,
                                  background: '#f8fbff',
                                  border: '1px solid #edf6ff',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                                  <div style={{ width: 32, height: 32, borderRadius: 9, background: '#e0effe', color: '#4a9dec', display: 'grid', placeItems: 'center', fontSize: 13, flexShrink: 0 }}>
                                    <i className="fa-solid fa-bolt" />
                                  </div>
                                  <div>
                                    <div style={{ fontSize: 13, fontWeight: 700, color: '#111111', lineHeight: 1.35 }}>
                                      {xp.actionDescription || xp.actionType}
                                    </div>
                                    <div style={{ fontSize: 11, color: '#527a9a', marginTop: 2 }}>{formatXpTime(xp.createdAt)}</div>
                                  </div>
                                </div>
                                <div
                                  style={{
                                    background: '#f0f7ff',
                                    color: '#4a9dec',
                                    border: '1px solid #e5e7eb',
                                    fontWeight: 800,
                                    fontSize: 12.5,
                                    padding: '4px 10px',
                                    borderRadius: 999,
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0,
                                  }}
                                >
                                  +{xp.xpAmount} XP
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
