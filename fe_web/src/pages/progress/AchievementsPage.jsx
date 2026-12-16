import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import api from '../../api/client';
import './AchievementsPage.css';

const VALID_TABS = new Set(['overview', 'progress', 'badges', 'leaderboard', 'xplog']);
const XP_PER_LEVEL = 200;
const XP_PAGE_SIZE = 10;

const CATEGORY_META = {
  'Học tập': { icon: 'fa-solid fa-book-open', color: '#2563eb' },
  'Thi thử': { icon: 'fa-solid fa-file-pen', color: '#7c3aed' },
  Streak: { icon: 'fa-solid fa-fire', color: '#ea580c' },
  'Cộng đồng': { icon: 'fa-solid fa-comments', color: '#059669' },
  'Khám phá': { icon: 'fa-solid fa-compass', color: '#0284c7' },
};

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function formatDateOnly(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function clampPercent(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function getInitial(name) {
  const clean = String(name || 'H').trim();
  return clean ? clean.charAt(0).toUpperCase() : 'H';
}

function getXpActionMeta(actionType) {
  const t = String(actionType || '').toUpperCase();
  if (t.includes('LESSON')) return { icon: 'fa-solid fa-book-open', cls: 'is-blue' };
  if (t.includes('EXAM')) return { icon: 'fa-solid fa-clipboard-check', cls: 'is-violet' };
  if (t.includes('COURSE')) return { icon: 'fa-solid fa-graduation-cap', cls: 'is-emerald' };
  if (t.includes('STREAK')) return { icon: 'fa-solid fa-fire', cls: 'is-amber' };
  if (t.includes('BADGE')) return { icon: 'fa-solid fa-medal', cls: 'is-amber' };
  return { icon: 'fa-solid fa-bolt', cls: 'is-blue' };
}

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
  const [achError, setAchError] = useState('');
  const [progError, setProgError] = useState('');

  const [viewMode, setViewMode] = useState(initialTab);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // all | earned | locked
  const [selectedBadge, setSelectedBadge] = useState(null);

  const [xpPage, setXpPage] = useState(1);
  const [activitySearch, setActivitySearch] = useState('');
  const [activityTypeFilter, setActivityTypeFilter] = useState('');

  useEffect(() => {
    if (tabFromUrl && VALID_TABS.has(tabFromUrl)) {
      setViewMode(tabFromUrl);
    }
  }, [tabFromUrl]);

  useEffect(() => {
    if (!selectedBadge) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedBadge(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBadge]);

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
    setAchError('');
    setProgError('');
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
        setAchError('Không thể tải dữ liệu huy hiệu, XP và bảng xếp hạng.');
      }

      if (progRes.status === 'fulfilled') {
        setProgressData(progRes.value.data);
      } else {
        setProgError('Không thể tải dữ liệu tiến độ học tập.');
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        navigate('/auth/login');
      } else {
        loadAchievements();
      }
    }
  }, [authLoading, user, loadAchievements, navigate]);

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

  // Real backend metrics
  const badgeCatalog = useMemo(() => (Array.isArray(data?.badgeCatalog) ? data.badgeCatalog : []), [data]);
  const leaderboard = useMemo(() => (Array.isArray(data?.leaderboard) ? data.leaderboard : []), [data]);
  const xpHistory = useMemo(() => (Array.isArray(data?.xpHistory) ? data.xpHistory : []), [data]);

  const totalXp = Number(data?.totalXp ?? 0);
  const level = Number(data?.level ?? 1);
  const levelProgress = Math.max(0, Number(data?.levelProgress ?? 0));
  const xpToNextLevel = Math.max(0, XP_PER_LEVEL - levelProgress);
  const levelPercent = clampPercent((levelProgress * 100) / XP_PER_LEVEL);
  const streak = Number(data?.streak ?? 0);
  const earnedCount = Number(data?.earnedCount ?? badgeCatalog.filter((b) => b.earned).length);
  const totalBadges = Number(data?.totalBadges ?? badgeCatalog.length);
  const myRank = Number(data?.myRank ?? 0);
  const currentUserId = data?.currentUserId ?? user?.id;
  const studentDisplayName = user?.fullName || user?.userName || 'Học viên';

  // Dynamic badge categories from real catalog
  const badgeCategories = useMemo(() => {
    const unique = [];
    const seen = new Set();
    badgeCatalog.forEach((b) => {
      const cat = String(b.category || '').trim();
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        unique.push(cat);
      }
    });
    return unique;
  }, [badgeCatalog]);

  // Featured max 6 badges for Overview: earned first (most recent), then highest progress locked
  const featuredBadges = useMemo(() => {
    const sorted = [...badgeCatalog].sort((a, b) => {
      const aEarned = a.earned ? 1 : 0;
      const bEarned = b.earned ? 1 : 0;
      if (aEarned !== bEarned) return bEarned - aEarned;
      if (a.earned && b.earned) {
        const tA = a.earnedAt ? new Date(a.earnedAt).getTime() : 0;
        const tB = b.earnedAt ? new Date(b.earnedAt).getTime() : 0;
        return tB - tA;
      }
      return Number(b.progressPercent || 0) - Number(a.progressPercent || 0);
    });
    return sorted.slice(0, 6);
  }, [badgeCatalog]);

  const filteredBadges = useMemo(() => {
    return badgeCatalog.filter((b) => {
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (statusFilter === 'earned' && !b.earned) return false;
      if (statusFilter === 'locked' && b.earned) return false;
      return true;
    });
  }, [badgeCatalog, categoryFilter, statusFilter]);

  // Leaderboard helpers
  const top3Leaderboard = useMemo(() => leaderboard.slice(0, 3), [leaderboard]);
  const restLeaderboard = useMemo(() => leaderboard.slice(3), [leaderboard]);
  const myLeaderboardEntry = useMemo(
    () => leaderboard.find((entry) => String(entry.userId) === String(currentUserId)) || null,
    [leaderboard, currentUserId]
  );
  const nextRankGap = useMemo(() => {
    if (!myLeaderboardEntry || myLeaderboardEntry.rank <= 1) return 0;
    const above = leaderboard.find((e) => e.rank === myLeaderboardEntry.rank - 1);
    if (!above) return 0;
    return Math.max(0, Number(above.totalXp || 0) - Number(myLeaderboardEntry.totalXp || 0));
  }, [leaderboard, myLeaderboardEntry]);

  // XP History pagination
  const totalXpPages = Math.max(1, Math.ceil(xpHistory.length / XP_PAGE_SIZE));
  const safeXpPage = Math.min(xpPage, totalXpPages);
  const paginatedXp = useMemo(() => {
    const start = (safeXpPage - 1) * XP_PAGE_SIZE;
    return xpHistory.slice(start, start + XP_PAGE_SIZE);
  }, [xpHistory, safeXpPage]);

  useEffect(() => {
    setXpPage(1);
  }, [xpHistory.length]);

  // Progress tab helpers
  const activities = useMemo(() => (Array.isArray(progressData?.activities) ? progressData.activities : []), [progressData]);
  const filteredActivities = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return activities.filter((act) => {
      const text = `${act.title || ''} ${act.typeName || ''} ${act.status || ''}`.toLowerCase();
      if (q && !text.includes(q)) return false;
      if (activityTypeFilter && act.type !== activityTypeFilter) return false;
      return true;
    });
  }, [activities, activitySearch, activityTypeFilter]);

  const userSkillsEntries = useMemo(() => Object.entries(progressData?.userSkills || {}), [progressData]);
  const courseProgressList = useMemo(
    () => (Array.isArray(progressData?.courseProgressList) ? progressData.courseProgressList : []),
    [progressData]
  );
  const last7DaysActivity = useMemo(
    () => (Array.isArray(progressData?.last7DaysActivity) ? progressData.last7DaysActivity : []),
    [progressData]
  );
  const weakTopics = useMemo(
    () => (Array.isArray(progressData?.weakTopics) ? progressData.weakTopics : []),
    [progressData]
  );

  const renderBadgeCard = (badge, idx) => {
    const earned = Boolean(badge.earned);
    const hasProgress = badge.targetValue != null && Number(badge.targetValue) > 0;
    const pct = earned ? 100 : clampPercent(badge.progressPercent);
    return (
      <button
        key={badge.code || idx}
        type="button"
        className={`ach-badge-card ${earned ? 'is-earned' : 'is-locked'}`}
        onClick={() => setSelectedBadge(badge)}
      >
        <div className="ach-badge-top">
          <span className="ach-badge-cat">{badge.category || 'Thành tích'}</span>
          <span className={`ach-badge-status ${earned ? 'is-earned' : 'is-locked'}`}>
            <i className={earned ? 'fa-solid fa-circle-check' : 'fa-solid fa-lock'} />
            {earned ? 'Đã mở' : 'Chưa mở'}
          </span>
        </div>

        <div className="ach-badge-icon-stage">
          <div className={`ach-badge-icon-lg ${earned ? 'is-earned' : 'is-locked'}`}>
            {badge.icon ? (
              <span>{badge.icon}</span>
            ) : (
              <i className="fa-solid fa-award" />
            )}
          </div>
        </div>

        <div className="ach-badge-content">
          <h3 className="ach-badge-name">{badge.name}</h3>
          <p className="ach-badge-desc">{badge.description}</p>
        </div>

        <div className="ach-badge-footer">
          {hasProgress && !earned ? (
            <div className="ach-badge-mini-prog">
              <div className="ach-mini-prog-track">
                <div className="ach-mini-prog-fill" style={{ width: `${pct}%` }} />
              </div>
              <span className="ach-mini-prog-text">
                {badge.currentValue ?? 0}/{badge.targetValue}
              </span>
            </div>
          ) : (
            <span className="ach-badge-xp-pill">
              <i className="fa-solid fa-bolt" /> +{badge.xpReward ?? 0} XP
            </span>
          )}
          <span className="ach-badge-more">Chi tiết</span>
        </div>
      </button>
    );
  };

  return (
    <MainLayout>
      <div className="ach-page">
        <div className="container">
          <div className="ach-stack">
            {/* Page Title Row (Minimal, clean) */}
            <header className="ach-page-header">
              <h1 className="ach-page-title">Thành tích học tập</h1>
              <Link to="/certificates" className="ach-btn-outline ach-btn-sm">
                <i className="fa-solid fa-award" />
                <span>Chứng chỉ số</span>
              </Link>
            </header>

            {achError && (
              <div className="ach-error-box ach-error-inline">
                <div className="ach-error-content">
                  <i className="fa-solid fa-circle-exclamation" />
                  <span>{achError}</span>
                </div>
                <button type="button" className="ach-btn-primary ach-btn-sm" onClick={loadAchievements}>
                  <i className="fa-solid fa-rotate-right" /> Thử lại
                </button>
              </div>
            )}

            {/* 2. Featured Student Level Card */}
            {loading ? (
              <section className="ach-card ach-level-hero">
                <div className="ach-level-left">
                  <div className="ach-skeleton" style={{ width: 64, height: 64, borderRadius: 16 }} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="ach-skeleton" style={{ height: 22, width: '48%' }} />
                    <div className="ach-skeleton" style={{ height: 14, width: '32%' }} />
                  </div>
                </div>
                <div className="ach-level-right">
                  <div className="ach-skeleton" style={{ height: 14, width: '70%' }} />
                  <div className="ach-skeleton" style={{ height: 10, width: '100%' }} />
                  <div className="ach-skeleton" style={{ height: 12, width: '55%' }} />
                </div>
              </section>
            ) : (
              <section className="ach-card ach-level-hero" aria-label="Cấp độ học viên">
                <div className="ach-level-left">
                  <div className="ach-level-emblem" aria-hidden="true">
                    <i className="fa-solid fa-shield-halved" />
                    <span className="ach-level-num">{level}</span>
                  </div>
                  <div className="ach-level-identity">
                    <div className="ach-level-student-name">{studentDisplayName}</div>
                    <div className="ach-level-current-row">
                      <span className="ach-level-pill">Cấp độ {level}</span>
                      <span className="ach-level-next-text">Tiếp theo: Cấp {level + 1}</span>
                    </div>
                  </div>
                </div>

                <div className="ach-level-right">
                  <div className="ach-level-xp-head">
                    <span className="ach-level-xp-val">
                      <i className="fa-solid fa-bolt" /> {levelProgress} / {XP_PER_LEVEL} XP
                    </span>
                    <span className="ach-level-xp-pct">{levelPercent}%</span>
                  </div>
                  <div className="ach-progress-track ach-progress-track-lg">
                    <div className="ach-progress-fill" style={{ width: `${levelPercent}%` }} />
                  </div>
                  <div className="ach-level-xp-foot">
                    Cần thêm <strong>{xpToNextLevel} XP</strong> để lên Cấp {level + 1}
                  </div>
                </div>
              </section>
            )}

            {/* 3. 4 Compact Uniform Stat Cards */}
            {loading ? (
              <section className="ach-stats-grid" aria-label="Đang tải thống kê thành tích">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="ach-card ach-stat-card">
                    <div className="ach-stat-top">
                      <div className="ach-skeleton" style={{ height: 14, width: '55%' }} />
                      <div className="ach-skeleton" style={{ height: 34, width: 34, borderRadius: 10 }} />
                    </div>
                    <div className="ach-skeleton" style={{ height: 24, width: '44%' }} />
                    <div className="ach-skeleton" style={{ height: 12, width: '65%' }} />
                  </div>
                ))}
              </section>
            ) : (
              <section className="ach-stats-grid" aria-label="Thống kê thành tích">
                <button type="button" className="ach-card ach-stat-card" onClick={() => handleTabChange('xplog')}>
                  <div className="ach-stat-top">
                    <span className="ach-stat-label">Tổng XP</span>
                    <span className="ach-stat-icon is-amber">
                      <i className="fa-solid fa-bolt" />
                    </span>
                  </div>
                  <div className="ach-stat-value">
                    {totalXp.toLocaleString('vi-VN')} <span className="ach-stat-unit">XP</span>
                  </div>
                  <div className="ach-stat-foot">{xpHistory.length} lượt tích lũy</div>
                </button>

                <button type="button" className="ach-card ach-stat-card" onClick={() => handleTabChange('badges')}>
                  <div className="ach-stat-top">
                    <span className="ach-stat-label">Số huy hiệu</span>
                    <span className="ach-stat-icon is-blue">
                      <i className="fa-solid fa-medal" />
                    </span>
                  </div>
                  <div className="ach-stat-value">
                    {earnedCount}
                    <span className="ach-stat-unit">/{totalBadges}</span>
                  </div>
                  <div className="ach-stat-foot">
                    {totalBadges > 0 ? `${clampPercent((earnedCount * 100) / totalBadges)}% hoàn thành` : 'Chưa có huy hiệu'}
                  </div>
                </button>

                <button type="button" className="ach-card ach-stat-card" onClick={() => handleTabChange('progress')}>
                  <div className="ach-stat-top">
                    <span className="ach-stat-label">Chuỗi ngày học tập</span>
                    <span className="ach-stat-icon is-emerald">
                      <i className="fa-solid fa-fire" />
                    </span>
                  </div>
                  <div className="ach-stat-value">
                    {streak} <span className="ach-stat-unit">ngày</span>
                  </div>
                  <div className="ach-stat-foot">
                    {streak >= 7 ? 'Duy trì rất tốt' : streak > 0 ? 'Đang giữ chuỗi' : 'Học hôm nay để mở chuỗi'}
                  </div>
                </button>

                <button type="button" className="ach-card ach-stat-card" onClick={() => handleTabChange('leaderboard')}>
                  <div className="ach-stat-top">
                    <span className="ach-stat-label">Thứ hạng hiện tại</span>
                    <span className="ach-stat-icon is-violet">
                      <i className="fa-solid fa-trophy" />
                    </span>
                  </div>
                  <div className="ach-stat-value">{myRank > 0 ? `#${myRank}` : '—'}</div>
                  <div className="ach-stat-foot">
                    {leaderboard.length > 0 ? `Top ${leaderboard.length} học viên` : 'Chưa có xếp hạng'}
                  </div>
                </button>
              </section>
            )}

            {/* 4. 5-Tab Navigation Bar */}
            <nav className="ach-card ach-tabs-bar" aria-label="Danh mục thành tích">
              <div className="ach-tabs-list" role="tablist">
                {[
                  { id: 'overview', icon: 'fa-solid fa-table-columns', label: 'Tổng quan' },
                  { id: 'progress', icon: 'fa-solid fa-chart-line', label: 'Tiến độ học tập' },
                  { id: 'badges', icon: 'fa-solid fa-medal', label: 'Huy hiệu', count: `${earnedCount}/${totalBadges}` },
                  { id: 'leaderboard', icon: 'fa-solid fa-ranking-star', label: 'Bảng xếp hạng' },
                  { id: 'xplog', icon: 'fa-solid fa-clock-rotate-left', label: 'Lịch sử XP' },
                ].map((tab) => {
                  const active = viewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`ach-tab-btn${active ? ' active' : ''}`}
                      onClick={() => handleTabChange(tab.id)}
                    >
                      <i className={tab.icon} />
                      <span>{tab.label}</span>
                      {tab.count !== undefined && <span className="ach-tab-count">{tab.count}</span>}
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* ==================== TAB 1: TỔNG QUAN ==================== */}
            {viewMode === 'overview' && (
              <div className="ach-tab-stack">
                {/* Max 6 Featured Badges (Full-width balanced 3x2 grid) */}
                <section className="ach-card ach-panel">
                  <div className="ach-panel-head">
                    <h2 className="ach-panel-title">
                      <i className="fa-solid fa-medal ach-title-icon" />
                      Huy hiệu nổi bật
                    </h2>
                    <button type="button" className="ach-panel-link" onClick={() => handleTabChange('badges')}>
                      Xem tất cả ({totalBadges}) →
                    </button>
                  </div>

                  {loading ? (
                    <div className="ach-badges-grid">
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="ach-badge-skel">
                          <div className="ach-skeleton" style={{ height: 52, width: 52, borderRadius: 14, margin: '0 auto' }} />
                          <div className="ach-skeleton" style={{ height: 15, width: '75%', margin: '0 auto' }} />
                          <div className="ach-skeleton" style={{ height: 12, width: '90%', margin: '0 auto' }} />
                        </div>
                      ))}
                    </div>
                  ) : featuredBadges.length === 0 ? (
                    <div className="ach-empty-box">
                      <i className="fa-solid fa-medal ach-empty-icon" />
                      <div className="ach-empty-title">Chưa có huy hiệu nào</div>
                      <p className="ach-empty-desc">Hoàn thành bài học và bài đánh giá đầu tiên để mở khóa huy hiệu.</p>
                    </div>
                  ) : (
                    <div className="ach-badges-grid">
                      {featuredBadges.map((badge, idx) => renderBadgeCard(badge, idx))}
                    </div>
                  )}
                </section>

                {/* Equal-height 2-column bottom: Top 3 Leaderboard + 5 Recent XP Activities */}
                <section className="ach-overview-split">
                  {/* Top 3 Students */}
                  <div className="ach-card ach-panel">
                    <div className="ach-panel-head">
                      <h2 className="ach-panel-title">
                        <i className="fa-solid fa-trophy ach-title-icon" />
                        Top 3 học viên dẫn đầu
                      </h2>
                      <button type="button" className="ach-panel-link" onClick={() => handleTabChange('leaderboard')}>
                        Bảng xếp hạng →
                      </button>
                    </div>

                    {loading ? (
                      <div className="ach-skel-col">
                        {[0, 1, 2].map((i) => (
                          <div key={i} className="ach-skeleton" style={{ height: 58, width: '100%' }} />
                        ))}
                      </div>
                    ) : top3Leaderboard.length === 0 ? (
                      <div className="ach-empty-box ach-empty-grow">
                        <i className="fa-solid fa-ranking-star ach-empty-icon" />
                        <div className="ach-empty-title">Chưa có dữ liệu xếp hạng</div>
                        <p className="ach-empty-desc">Tích lũy XP từ bài học để ghi tên lên bảng xếp hạng.</p>
                      </div>
                    ) : (
                      <div className="ach-overview-lb">
                        {top3Leaderboard.map((entry) => {
                          const isMe = String(entry.userId) === String(currentUserId);
                          return (
                            <div key={entry.userId} className={`ach-lb-row ${isMe ? 'is-me' : ''}`}>
                              <div className={`ach-rank-badge rank-${entry.rank}`}>
                                {entry.rank === 1 ? (
                                  <i className="fa-solid fa-crown" />
                                ) : (
                                  entry.rank
                                )}
                              </div>
                              <div className="ach-avatar">
                                {entry.avatar ? (
                                  <img src={entry.avatar} alt={entry.fullName} />
                                ) : (
                                  <span>{getInitial(entry.fullName)}</span>
                                )}
                              </div>
                              <div className="ach-lb-info">
                                <div className="ach-lb-name">
                                  <span>{entry.fullName}</span>
                                  {isMe && <span className="ach-me-tag">Bạn</span>}
                                </div>
                                <div className="ach-lb-meta">
                                  Cấp {entry.level} · {entry.badgeCount ?? 0} huy hiệu
                                </div>
                              </div>
                              <div className="ach-lb-xp">
                                <strong>{Number(entry.totalXp || 0).toLocaleString('vi-VN')}</strong>
                                <span>XP</span>
                              </div>
                            </div>
                          );
                        })}

                        {myRank > 3 && myLeaderboardEntry && (
                          <div className="ach-my-rank-mini">
                            <span>Vị trí của bạn</span>
                            <strong>
                              #{myRank} · {Number(myLeaderboardEntry.totalXp || 0).toLocaleString('vi-VN')} XP
                            </strong>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 5 Recent XP Activities */}
                  <div className="ach-card ach-panel">
                    <div className="ach-panel-head">
                      <h2 className="ach-panel-title">
                        <i className="fa-solid fa-bolt ach-title-icon" />
                        Hoạt động nhận XP gần nhất
                      </h2>
                      <button type="button" className="ach-panel-link" onClick={() => handleTabChange('xplog')}>
                        Xem tất cả →
                      </button>
                    </div>

                    {loading ? (
                      <div className="ach-skel-col">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <div key={i} className="ach-skeleton" style={{ height: 46, width: '100%' }} />
                        ))}
                      </div>
                    ) : xpHistory.length === 0 ? (
                      <div className="ach-empty-box ach-empty-grow">
                        <i className="fa-solid fa-bolt ach-empty-icon" />
                        <div className="ach-empty-title">Chưa có hoạt động nhận XP</div>
                        <p className="ach-empty-desc">Hoàn thành bài học hoặc bài đánh giá để nhận điểm kinh nghiệm.</p>
                      </div>
                    ) : (
                      <div className="ach-timeline ach-timeline-compact">
                        {xpHistory.slice(0, 5).map((xp) => {
                          const meta = getXpActionMeta(xp.actionType);
                          return (
                            <div key={xp.id} className="ach-timeline-item">
                              <span className={`ach-timeline-dot ${meta.cls}`}>
                                <i className={meta.icon} />
                              </span>
                              <div className="ach-timeline-body">
                                <div className="ach-timeline-title">{xp.actionDescription || xp.actionType}</div>
                                <div className="ach-timeline-time">{formatDateTime(xp.createdAt)}</div>
                              </div>
                              <span className="ach-xp-delta">+{xp.xpAmount} XP</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* ==================== TAB 2: TIẾN ĐỘ HỌC TẬP ==================== */}
            {viewMode === 'progress' && (
              <div className="ach-tab-stack">
                {progError ? (
                  <div className="ach-error-box ach-error-inline">
                    <div className="ach-error-content">
                      <i className="fa-solid fa-circle-exclamation" />
                      <span>{progError}</span>
                    </div>
                    <button type="button" className="ach-btn-primary ach-btn-sm" onClick={loadAchievements}>
                      <i className="fa-solid fa-rotate-right" /> Thử lại
                    </button>
                  </div>
                ) : loading ? (
                  <div className="ach-card ach-panel">
                    <div className="ach-skel-col">
                      <div className="ach-skeleton" style={{ height: 22, width: '35%' }} />
                      <div className="ach-skeleton" style={{ height: 140, width: '100%' }} />
                    </div>
                  </div>
                ) : !progressData || (!progressData.totalCourses && courseProgressList.length === 0) ? (
                  <div className="ach-card ach-empty-box" style={{ padding: '44px 20px' }}>
                    <i className="fa-solid fa-chart-column ach-empty-icon" />
                    <div className="ach-empty-title">Chưa có dữ liệu tiến độ học tập</div>
                    <p className="ach-empty-desc">
                      Đăng ký một khóa học để theo dõi tỷ lệ hoàn thành, biểu đồ 7 ngày và kỹ năng thực tế tại đây.
                    </p>
                    <Link to="/courses" className="ach-btn-primary ach-btn-sm">
                      Khám phá khóa học
                    </Link>
                  </div>
                ) : (
                  <>
                    {/* 4 Progress KPIs */}
                    <section className="ach-stats-grid">
                      <div className="ach-card ach-stat-card is-static">
                        <div className="ach-stat-top">
                          <span className="ach-stat-label">Tỷ lệ hoàn thành</span>
                          <span className="ach-stat-icon is-blue">
                            <i className="fa-solid fa-bullseye" />
                          </span>
                        </div>
                        <div className="ach-stat-value">{progressData.completionRate ?? 0}%</div>
                        <div className="ach-stat-foot">Trên các khóa đang học</div>
                      </div>
                      <div className="ach-card ach-stat-card is-static">
                        <div className="ach-stat-top">
                          <span className="ach-stat-label">Bài học hoàn thành</span>
                          <span className="ach-stat-icon is-emerald">
                            <i className="fa-solid fa-circle-check" />
                          </span>
                        </div>
                        <div className="ach-stat-value">{progressData.lessonsCompleted ?? 0}</div>
                        <div className="ach-stat-foot">{progressData.totalCourses ?? 0} khóa đã đăng ký</div>
                      </div>
                      <div className="ach-card ach-stat-card is-static">
                        <div className="ach-stat-top">
                          <span className="ach-stat-label">Điểm đánh giá TB</span>
                          <span className="ach-stat-icon is-violet">
                            <i className="fa-solid fa-clipboard-check" />
                          </span>
                        </div>
                        <div className="ach-stat-value">
                          {progressData.averageScore != null ? `${progressData.averageScore}%` : '—'}
                        </div>
                        <div className="ach-stat-foot">Từ các bài thi đã nộp</div>
                      </div>
                      <div className="ach-card ach-stat-card is-static">
                        <div className="ach-stat-top">
                          <span className="ach-stat-label">Tổng hoạt động</span>
                          <span className="ach-stat-icon is-amber">
                            <i className="fa-solid fa-layer-group" />
                          </span>
                        </div>
                        <div className="ach-stat-value">{progressData.userActivitiesCount ?? activities.length}</div>
                        <div className="ach-stat-foot">Bài học &amp; đánh giá</div>
                      </div>
                    </section>

                    {/* Course Progress Grid */}
                    {courseProgressList.length > 0 && (
                      <section className="ach-card ach-panel">
                        <div className="ach-panel-head">
                          <h2 className="ach-panel-title">
                            <i className="fa-solid fa-book-open ach-title-icon" />
                            Tiến độ theo từng khóa học
                          </h2>
                          <Link to="/courses" className="ach-panel-link">
                            Tất cả khóa học →
                          </Link>
                        </div>

                        <div className="ach-course-prog-grid">
                          {courseProgressList.map((cp) => {
                            const pct = clampPercent(cp.percent);
                            return (
                              <div key={cp.courseId} className="ach-course-prog-card">
                                <div className="ach-cp-head">
                                  <div className="ach-cp-meta">
                                    {cp.category || 'CNTT'} · {cp.level || 'Cơ bản'}
                                  </div>
                                  <span className={`ach-cp-pct ${pct >= 100 ? 'is-done' : ''}`}>{pct}%</span>
                                </div>
                                <h3 className="ach-cp-title">{cp.title}</h3>
                                <div className="ach-progress-track">
                                  <div
                                    className={`ach-progress-fill ${pct >= 100 ? 'is-done' : ''}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <div className="ach-cp-footer">
                                  <span>
                                    {cp.completedLessons ?? 0}/{cp.totalLessons ?? 0} bài học
                                  </span>
                                  <div className="ach-cp-actions">
                                    <Link to={`/courses/lesson?courseId=${cp.courseId}`} className="ach-btn-outline ach-btn-xs">
                                      Tiếp tục →
                                    </Link>
                                    {cp.completedLessons > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => handleResetCourse(cp.courseId, cp.title)}
                                        className="ach-btn-danger-ghost ach-btn-xs"
                                        title="Đặt lại tiến độ khóa học này"
                                      >
                                        <i className="fa-solid fa-rotate-left" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* Balanced 2-col Analytics: 7-Day Real Activity + Skills & Weak Topics */}
                    <section className="ach-overview-split">
                      <div className="ach-card ach-panel">
                        <div className="ach-panel-head">
                          <h2 className="ach-panel-title">
                            <i className="fa-solid fa-chart-column ach-title-icon" />
                            Hoạt động 7 ngày gần nhất
                          </h2>
                        </div>
                        {last7DaysActivity.some((d) => Number(d.count || 0) > 0) ? (
                          <div className="ach-chart-bars">
                            {last7DaysActivity.map((day, idx) => {
                              const count = Number(day.count || 0);
                              const pct = count > 0 ? Math.max(10, clampPercent(day.percentage)) : 0;
                              return (
                                <div key={day.date || idx} className="ach-chart-col" title={`${day.date}: ${count} hoạt động`}>
                                  <span className="ach-chart-val">{count > 0 ? count : ''}</span>
                                  <div className="ach-chart-wrap">
                                    <div className="ach-chart-fill" style={{ height: `${pct}%` }} />
                                  </div>
                                  <span className="ach-chart-label">{day.label}</span>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="ach-empty-box ach-empty-grow">
                            Chưa có hoạt động học tập nào trong 7 ngày gần đây.
                          </div>
                        )}
                      </div>

                      <div className="ach-card ach-panel">
                        <div className="ach-panel-head">
                          <h2 className="ach-panel-title">
                            <i className="fa-solid fa-star ach-title-icon" />
                            Kỹ năng &amp; Kiến thức cần ôn
                          </h2>
                        </div>
                        {userSkillsEntries.length > 0 || weakTopics.length > 0 ? (
                          <div className="ach-skills-wrap">
                            {userSkillsEntries.length > 0 && (
                              <div className="ach-skill-list">
                                {userSkillsEntries.map(([skill, stars]) => (
                                  <div key={skill} className="ach-skill-row">
                                    <span className="ach-skill-name">{skill}</span>
                                    <span className="ach-stars" aria-label={`${stars}/5 sao`}>
                                      {[1, 2, 3, 4, 5].map((s) => (
                                        <i
                                          key={s}
                                          className={`fa-solid fa-star ${s <= stars ? 'is-filled' : 'is-empty'}`}
                                        />
                                      ))}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                            {weakTopics.length > 0 && (
                              <div className="ach-weak-wrap">
                                <div className="ach-sub-label">Cần củng cố thêm</div>
                                {weakTopics.map((w, idx) => (
                                  <div key={idx} className="ach-weak-row">
                                    <strong>{w.subject}</strong>
                                    <span>{w.items}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="ach-empty-box ach-empty-grow">
                            Hoàn thành bài học để hệ thống đánh giá kỹ năng và gợi ý kiến thức cần ôn.
                          </div>
                        )}
                      </div>
                    </section>

                    {/* Activity Log with Search & Filter */}
                    <section className="ach-card ach-panel">
                      <div className="ach-panel-head">
                        <h2 className="ach-panel-title">
                          <i className="fa-solid fa-clock-rotate-left ach-title-icon" />
                          Nhật ký học tập ({activities.length})
                        </h2>
                        <div className="ach-inline-filters">
                          <input
                            type="text"
                            className="ach-input"
                            placeholder="Tìm bài học, bài thi..."
                            value={activitySearch}
                            onChange={(e) => setActivitySearch(e.target.value)}
                          />
                          <select
                            className="ach-select"
                            value={activityTypeFilter}
                            onChange={(e) => setActivityTypeFilter(e.target.value)}
                          >
                            <option value="">Tất cả loại</option>
                            <option value="LESSON">Bài học</option>
                            <option value="EXAM">Thi thử &amp; Kiểm tra</option>
                            <option value="COURSE">Đăng ký khóa học</option>
                          </select>
                        </div>
                      </div>

                      {activities.length === 0 ? (
                        <div className="ach-empty-box">Chưa có nhật ký hoạt động nào được ghi nhận.</div>
                      ) : filteredActivities.length === 0 ? (
                        <div className="ach-empty-box">Không tìm thấy hoạt động phù hợp với bộ lọc.</div>
                      ) : (
                        <div className="ach-activity-list">
                          {filteredActivities.map((act) => {
                            const isPositive =
                              act.status === 'ĐẠT' || act.status === 'HOÀN THÀNH' || act.status === 'ĐÃ ĐĂNG KÝ';
                            return (
                              <div key={act.id} className="ach-activity-row">
                                <div className="ach-activity-left">
                                  <span
                                    className="ach-activity-icon"
                                    style={{ background: act.bgColor || '#eff6ff', color: act.color || '#2b84d8' }}
                                  >
                                    <i className={act.icon || 'fa-solid fa-check'} />
                                  </span>
                                  <div className="ach-activity-info">
                                    <div className="ach-activity-title">{act.title}</div>
                                    <div className="ach-activity-meta">
                                      <span>{act.typeName}</span>
                                      <span>· {act.dateStr}</span>
                                      {act.score && <span>· Điểm: {act.score}</span>}
                                    </div>
                                  </div>
                                </div>
                                <div className="ach-activity-right">
                                  <span className={`ach-status-pill ${isPositive ? 'is-ok' : 'is-warn'}`}>
                                    {act.status}
                                  </span>
                                  {act.linkUrl && (
                                    <Link to={act.linkUrl} className="ach-btn-outline ach-btn-xs">
                                      Chi tiết →
                                    </Link>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </>
                )}
              </div>
            )}

            {/* ==================== TAB 3: HUY HIỆU ==================== */}
            {viewMode === 'badges' && (
              <section className="ach-card ach-panel">
                <div className="ach-badges-toolbar">
                  <div className="ach-cat-pills" role="group" aria-label="Nhóm nhiệm vụ">
                    <button
                      type="button"
                      className={`ach-pill-btn${categoryFilter === 'all' ? ' active' : ''}`}
                      onClick={() => setCategoryFilter('all')}
                    >
                      Tất cả
                    </button>
                    {badgeCategories.map((cat) => {
                      const meta = CATEGORY_META[cat];
                      return (
                        <button
                          key={cat}
                          type="button"
                          className={`ach-pill-btn${categoryFilter === cat ? ' active' : ''}`}
                          onClick={() => setCategoryFilter(cat)}
                        >
                          {meta?.icon && <i className={meta.icon} style={{ color: categoryFilter === cat ? undefined : meta.color }} />}
                          <span>{cat}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="ach-status-seg" role="group" aria-label="Trạng thái mở khóa">
                    {[
                      { id: 'all', label: 'Tất cả' },
                      { id: 'earned', label: 'Đã mở' },
                      { id: 'locked', label: 'Chưa mở' },
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        className={`ach-seg-btn${statusFilter === st.id ? ' active' : ''}`}
                        onClick={() => setStatusFilter(st.id)}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {loading ? (
                  <div className="ach-badges-grid">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="ach-badge-skel">
                        <div className="ach-skeleton" style={{ height: 52, width: 52, borderRadius: 14, margin: '0 auto' }} />
                        <div className="ach-skeleton" style={{ height: 15, width: '72%', margin: '0 auto' }} />
                        <div className="ach-skeleton" style={{ height: 12, width: '88%', margin: '0 auto' }} />
                      </div>
                    ))}
                  </div>
                ) : filteredBadges.length === 0 ? (
                  <div className="ach-empty-box">
                    <i className="fa-solid fa-filter-circle-xmark ach-empty-icon" />
                    <div className="ach-empty-title">Không có huy hiệu phù hợp</div>
                    <p className="ach-empty-desc">Thử đổi trạng thái hoặc nhóm nhiệm vụ để xem các huy hiệu khác.</p>
                    <button
                      type="button"
                      className="ach-btn-outline ach-btn-sm"
                      onClick={() => {
                        setCategoryFilter('all');
                        setStatusFilter('all');
                      }}
                    >
                      Đặt lại bộ lọc
                    </button>
                  </div>
                ) : (
                  <div className="ach-badges-grid">
                    {filteredBadges.map((badge, idx) => renderBadgeCard(badge, idx))}
                  </div>
                )}
              </section>
            )}

            {/* ==================== TAB 4: BẢNG XẾP HẠNG ==================== */}
            {viewMode === 'leaderboard' && (
              <section className="ach-card ach-panel">
                <div className="ach-panel-head">
                  <h2 className="ach-panel-title">
                    <i className="fa-solid fa-trophy ach-title-icon" />
                    Bảng xếp hạng XP toàn hệ thống
                  </h2>
                  {myRank > 0 && <span className="ach-rank-chip">Hạng của bạn: #{myRank}</span>}
                </div>

                {loading ? (
                  <div className="ach-skel-col">
                    <div className="ach-skeleton" style={{ height: 180, width: '100%' }} />
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="ach-skeleton" style={{ height: 56, width: '100%' }} />
                    ))}
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="ach-empty-box">
                    <i className="fa-solid fa-ranking-star ach-empty-icon" />
                    <div className="ach-empty-title">Chưa có dữ liệu bảng xếp hạng</div>
                    <p className="ach-empty-desc">Hãy hoàn thành bài học hoặc bài đánh giá để tích lũy XP.</p>
                  </div>
                ) : (
                  <>
                    {/* Top 3 Podium */}
                    {top3Leaderboard.length > 0 && (
                      <div className="ach-podium">
                        {(top3Leaderboard.length >= 3
                          ? [top3Leaderboard[1], top3Leaderboard[0], top3Leaderboard[2]]
                          : top3Leaderboard
                        ).map((entry) => {
                          const isMe = String(entry.userId) === String(currentUserId);
                          const isFirst = entry.rank === 1;
                          return (
                            <div
                              key={entry.userId}
                              className={`ach-podium-card rank-${entry.rank} ${isMe ? 'is-me' : ''}`}
                            >
                              <div className={`ach-podium-medal rank-${entry.rank}`}>
                                {isFirst ? <i className="fa-solid fa-crown" /> : <span>#{entry.rank}</span>}
                              </div>
                              <div className={`ach-avatar ${isFirst ? 'ach-avatar-lg' : 'ach-avatar-md'}`}>
                                {entry.avatar ? (
                                  <img src={entry.avatar} alt={entry.fullName} />
                                ) : (
                                  <span>{getInitial(entry.fullName)}</span>
                                )}
                              </div>
                              <div className="ach-podium-name">
                                {entry.fullName}
                                {isMe && <span className="ach-me-tag">Bạn</span>}
                              </div>
                              <div className="ach-podium-xp">{Number(entry.totalXp || 0).toLocaleString('vi-VN')} XP</div>
                              <div className="ach-podium-meta">
                                Cấp {entry.level} · {entry.badgeCount ?? 0} huy hiệu
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Current Student Highlight Banner */}
                    {myLeaderboardEntry && (
                      <div className="ach-my-rank-banner">
                        <div className="ach-my-rank-left">
                          <span className="ach-my-rank-num">#{myLeaderboardEntry.rank}</span>
                          <div className="ach-avatar">
                            {myLeaderboardEntry.avatar ? (
                              <img src={myLeaderboardEntry.avatar} alt={myLeaderboardEntry.fullName} />
                            ) : (
                              <span>{getInitial(myLeaderboardEntry.fullName)}</span>
                            )}
                          </div>
                          <div>
                            <div className="ach-my-rank-title">
                              Vị trí hiện tại của bạn · <strong>{myLeaderboardEntry.fullName}</strong>
                            </div>
                            <div className="ach-my-rank-sub">
                              Cấp {myLeaderboardEntry.level} · {myLeaderboardEntry.badgeCount ?? 0} huy hiệu
                              {nextRankGap > 0
                                ? ` · Cần thêm ${nextRankGap.toLocaleString('vi-VN')} XP để vượt hạng #${myLeaderboardEntry.rank - 1}`
                                : myLeaderboardEntry.rank === 1
                                ? ' · Bạn đang dẫn đầu bảng xếp hạng!'
                                : ''}
                            </div>
                          </div>
                        </div>
                        <div className="ach-my-rank-xp">
                          {Number(myLeaderboardEntry.totalXp || 0).toLocaleString('vi-VN')} XP
                        </div>
                      </div>
                    )}

                    {/* Rank 4+ List */}
                    {restLeaderboard.length > 0 && (
                      <div className="ach-lb-list">
                        {restLeaderboard.map((entry) => {
                          const isMe = String(entry.userId) === String(currentUserId);
                          return (
                            <div key={entry.userId} className={`ach-lb-row ${isMe ? 'is-me' : ''}`}>
                              <div className="ach-rank-badge">{entry.rank}</div>
                              <div className="ach-avatar">
                                {entry.avatar ? (
                                  <img src={entry.avatar} alt={entry.fullName} />
                                ) : (
                                  <span>{getInitial(entry.fullName)}</span>
                                )}
                              </div>
                              <div className="ach-lb-info">
                                <div className="ach-lb-name">
                                  <span>{entry.fullName}</span>
                                  {isMe && <span className="ach-me-tag">Bạn</span>}
                                </div>
                                <div className="ach-lb-meta">
                                  Cấp {entry.level} · {entry.badgeCount ?? 0} huy hiệu
                                </div>
                              </div>
                              <div className="ach-lb-xp">
                                <strong>{Number(entry.totalXp || 0).toLocaleString('vi-VN')}</strong>
                                <span>XP</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* ==================== TAB 5: LỊCH SỬ XP (TIMELINE + PAGINATION) ==================== */}
            {viewMode === 'xplog' && (
              <section className="ach-card ach-panel">
                <div className="ach-panel-head">
                  <h2 className="ach-panel-title">
                    <i className="fa-solid fa-clock-rotate-left ach-title-icon" />
                    Lịch sử tích lũy XP ({xpHistory.length})
                  </h2>
                  {xpHistory.length > 0 && (
                    <span className="ach-page-info">
                      Trang {safeXpPage}/{totalXpPages}
                    </span>
                  )}
                </div>

                {loading ? (
                  <div className="ach-skel-col">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div key={i} className="ach-skeleton" style={{ height: 54, width: '100%' }} />
                    ))}
                  </div>
                ) : xpHistory.length === 0 ? (
                  <div className="ach-empty-box">
                    <i className="fa-solid fa-bolt ach-empty-icon" />
                    <div className="ach-empty-title">Chưa có lịch sử nhận XP</div>
                    <p className="ach-empty-desc">
                      Hoàn thành bài học, bài đánh giá năng lực hoặc đạt mốc streak để bắt đầu nhận XP.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="ach-timeline">
                      {paginatedXp.map((xp) => {
                        const meta = getXpActionMeta(xp.actionType);
                        return (
                          <div key={xp.id} className="ach-timeline-item">
                            <span className={`ach-timeline-dot ${meta.cls}`}>
                              <i className={meta.icon} />
                            </span>
                            <div className="ach-timeline-body">
                              <div className="ach-timeline-title">{xp.actionDescription || xp.actionType}</div>
                              <div className="ach-timeline-time">{formatDateTime(xp.createdAt)}</div>
                            </div>
                            <span className="ach-xp-delta">+{xp.xpAmount} XP</span>
                          </div>
                        );
                      })}
                    </div>

                    {totalXpPages > 1 && (
                      <div className="ach-pagination" role="navigation" aria-label="Phân trang lịch sử XP">
                        <button
                          type="button"
                          className="ach-btn-outline ach-btn-xs"
                          disabled={safeXpPage <= 1}
                          onClick={() => setXpPage((p) => Math.max(1, p - 1))}
                        >
                          <i className="fa-solid fa-chevron-left" /> Trước
                        </button>
                        <div className="ach-page-numbers">
                          {Array.from({ length: totalXpPages }, (_, idx) => idx + 1)
                            .filter((p) => p === 1 || p === totalXpPages || Math.abs(p - safeXpPage) <= 1)
                            .reduce((acc, p, idx, arr) => {
                              if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
                              acc.push(p);
                              return acc;
                            }, [])
                            .map((item, idx) =>
                              item === '...' ? (
                                <span key={`dots-${idx}`} className="ach-page-dots">
                                  …
                                </span>
                              ) : (
                                <button
                                  key={item}
                                  type="button"
                                  className={`ach-page-num${item === safeXpPage ? ' active' : ''}`}
                                  onClick={() => setXpPage(item)}
                                >
                                  {item}
                                </button>
                              )
                            )}
                        </div>
                        <button
                          type="button"
                          className="ach-btn-outline ach-btn-xs"
                          disabled={safeXpPage >= totalXpPages}
                          onClick={() => setXpPage((p) => Math.min(totalXpPages, p + 1))}
                        >
                          Sau <i className="fa-solid fa-chevron-right" />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </div>
        </div>
      </div>

      {/* ==================== BADGE DETAIL MODAL ==================== */}
      {selectedBadge && (
        <div
          className="ach-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="achBadgeModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedBadge(null);
          }}
        >
          <div className="ach-modal-card">
            <button
              type="button"
              className="ach-modal-close"
              onClick={() => setSelectedBadge(null)}
              aria-label="Đóng"
            >
              <i className="fa-solid fa-xmark" />
            </button>

            <div className="ach-modal-head">
              <div className={`ach-badge-icon-lg ach-badge-icon-xl ${selectedBadge.earned ? 'is-earned' : 'is-locked'}`}>
                {selectedBadge.icon ? <span>{selectedBadge.icon}</span> : <i className="fa-solid fa-award" />}
              </div>
              <div className="ach-modal-badges-row">
                <span className="ach-badge-cat">{selectedBadge.category || 'Thành tích'}</span>
                <span className={`ach-badge-status ${selectedBadge.earned ? 'is-earned' : 'is-locked'}`}>
                  <i className={selectedBadge.earned ? 'fa-solid fa-circle-check' : 'fa-solid fa-lock'} />
                  {selectedBadge.earned ? 'Đã mở khóa' : 'Chưa mở khóa'}
                </span>
              </div>
              <h3 id="achBadgeModalTitle" className="ach-modal-title">
                {selectedBadge.name}
              </h3>
            </div>

            <div className="ach-modal-body">
              <div className="ach-modal-section">
                <span className="ach-modal-label">Điều kiện mở khóa</span>
                <p className="ach-modal-text">{selectedBadge.description || 'Hoàn thành nhiệm vụ tương ứng trên hệ thống.'}</p>
              </div>

              {selectedBadge.targetValue != null && Number(selectedBadge.targetValue) > 0 && (
                <div className="ach-modal-section">
                  <div className="ach-modal-prog-head">
                    <span className="ach-modal-label">Tiến độ thực hiện</span>
                    <strong>
                      {selectedBadge.earned ? selectedBadge.targetValue : selectedBadge.currentValue ?? 0}/
                      {selectedBadge.targetValue} ({selectedBadge.earned ? 100 : clampPercent(selectedBadge.progressPercent)}%)
                    </strong>
                  </div>
                  <div className="ach-progress-track">
                    <div
                      className={`ach-progress-fill ${selectedBadge.earned ? 'is-done' : ''}`}
                      style={{ width: `${selectedBadge.earned ? 100 : clampPercent(selectedBadge.progressPercent)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="ach-modal-meta-grid">
                <div className="ach-modal-meta-item">
                  <span className="ach-modal-label">Phần thưởng</span>
                  <strong className="ach-modal-xp">
                    <i className="fa-solid fa-bolt" /> +{selectedBadge.xpReward ?? 0} XP
                  </strong>
                </div>
                <div className="ach-modal-meta-item">
                  <span className="ach-modal-label">Ngày đạt được</span>
                  <strong>
                    {selectedBadge.earned
                      ? selectedBadge.earnedAt
                        ? formatDateOnly(selectedBadge.earnedAt)
                        : 'Đã mở khóa'
                      : 'Chưa đạt'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="ach-modal-footer">
              <button type="button" className="ach-btn-primary ach-btn-sm" onClick={() => setSelectedBadge(null)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
