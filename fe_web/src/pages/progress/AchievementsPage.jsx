import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../api/client';

function formatXpTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

const BADGE_CATEGORIES = [
  { id: 'all', label: 'Tất cả', icon: null, color: null },
  { id: 'Học tập', label: 'Học tập', icon: 'fa-solid fa-book-open', color: '#0284c7' },
  { id: 'Thi thử', label: 'Thi thử', icon: 'fa-solid fa-file-pen', color: '#7c3aed' },
  { id: 'Streak', label: 'Streak', icon: 'fa-solid fa-fire', color: '#ea580c' },
  { id: 'Cộng đồng', label: 'Cộng đồng', icon: 'fa-solid fa-comments', color: '#059669' },
  { id: 'Khám phá', label: 'Khám phá', icon: 'fa-solid fa-compass', color: '#0891b2' },
];

export default function AchievementsPage() {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('overview'); // overview | badges | leaderboard | xplog
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // all | earned | locked

  const loadAchievements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/progress/achievements');
      setData(res.data);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/auth/login');
        return;
      }
      toast.error('Không thể tải dữ liệu huy hiệu & bảng xếp hạng.');
    } finally {
      setLoading(false);
    }
  }, [navigate, toast]);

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
  const isSingleCol = viewMode !== 'overview';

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
                  color: '#0c4a6e',
                  boxShadow: '0 14px 36px -10px rgba(56, 189, 248, 0.18)',
                  marginBottom: 24,
                  border: '1px solid #dbeafe',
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
                        background: '#f0f9ff',
                        border: '1px solid #dbeafe',
                        color: '#0284c7',
                        fontSize: 11.5,
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        marginBottom: 12,
                      }}
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" /> Gamification &amp; Leaderboard
                    </div>
                    <h1 style={{ fontSize: 'clamp(24px, 2.6vw, 32px)', fontWeight: 900, margin: '0 0 8px', color: '#0c4a6e', lineHeight: 1.2 }}>
                      <i className="fa-solid fa-medal" style={{ color: '#f59e0b', marginRight: 10 }} />
                      Huy Hiệu &amp; Bảng Xếp Hạng
                    </h1>
                    <p style={{ fontSize: 14.5, color: '#0369a1', margin: '0 0 22px', lineHeight: 1.55 }}>
                      Chinh phục các cột mốc học tập, mở khóa bộ sưu tập huy hiệu danh giá và đua top XP cùng cộng đồng học viên TechEdu.
                    </p>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 12 }}>
                      {[
                        { icon: 'fa-solid fa-bolt', color: '#f59e0b', val: totalXp, label: 'Tổng XP' },
                        { icon: 'fa-solid fa-medal', color: '#0284c7', val: `${earnedCount}/${totalBadges}`, label: 'Huy hiệu' },
                        { icon: 'fa-solid fa-fire', color: '#ea580c', val: streak, label: 'Ngày streak' },
                        { icon: 'fa-solid fa-trophy', color: '#d97706', val: myRank > 0 ? `#${myRank}` : '—', label: 'Hạng hiện tại' },
                      ].map((kpi, i) => (
                        <div
                          key={i}
                          style={{
                            background: '#f8fbff',
                            border: '1px solid #dbeafe',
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
                              background: '#e0f2fe',
                              color: kpi.color,
                              flexShrink: 0,
                            }}
                          >
                            <i className={kpi.icon} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 19, fontWeight: 900, color: '#0c4a6e', lineHeight: 1.15 }}>{kpi.val}</div>
                            <div style={{ fontSize: 11.5, color: '#0369a1', fontWeight: 600, marginTop: 2 }}>{kpi.label}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right: Level & Streak Card */}
                  <div
                    style={{
                      background: '#f8fbff',
                      border: '1px solid #dbeafe',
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
                              border: '1px solid #38bdf8',
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 22,
                              fontWeight: 900,
                              color: '#0c4a6e',
                            }}
                          >
                            {level}
                          </div>
                          <div>
                            <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#0369a1' }}>
                              Cấp độ hiện tại
                            </div>
                            <div style={{ fontSize: 24, fontWeight: 900, color: '#0c4a6e', lineHeight: 1.1 }}>
                              Level {level}
                            </div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', background: '#ffffff', padding: '6px 12px', borderRadius: 10, border: '1px solid #dbeafe' }}>
                          <span style={{ display: 'block', fontSize: 10.5, color: '#0369a1' }}>Cấp tiếp theo</span>
                          <strong style={{ fontSize: 15, color: '#0284c7', fontWeight: 800 }}>Lv. {level + 1}</strong>
                        </div>
                      </div>

                      <div style={{ height: 10, background: '#e0f2fe', borderRadius: 999, overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${Math.min(100, (levelProgress * 100) / 200)}%`,
                            background: 'linear-gradient(90deg, #38bdf8 0%, #0ea5e9 100%)',
                            borderRadius: 999,
                            transition: 'width 0.5s ease',
                          }}
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: '#0369a1', marginTop: 8, fontWeight: 600 }}>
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
                        borderTop: '1px solid #bae6fd',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ fontSize: 12.5, color: '#0c4a6e' }}>
                        <i className="fa-solid fa-fire" style={{ color: '#ea580c', marginRight: 5 }} />
                        Chuỗi học tập: <strong style={{ color: '#ea580c' }}>{streak} ngày</strong>{' '}
                        {streak >= 7 ? (
                          <span style={{ color: '#0284c7', fontWeight: 700 }}>• Phong độ đỉnh cao!</span>
                        ) : streak > 0 ? (
                          <span style={{ color: '#0369a1', fontWeight: 700 }}>• Tiếp tục duy trì nhé!</span>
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
                          color: '#0c4a6e',
                          fontSize: 12,
                          fontWeight: 700,
                          textDecoration: 'none',
                          border: '1px solid #dbeafe',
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
                  border: '1px solid #dbeafe',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { id: 'overview', icon: 'fa-solid fa-table-columns', label: 'Tổng quan' },
                    { id: 'badges', icon: 'fa-solid fa-medal', label: 'Bộ sưu tập Huy hiệu', count: `${earnedCount}/${totalBadges}` },
                    { id: 'leaderboard', icon: 'fa-solid fa-ranking-star', label: 'Bảng xếp hạng', count: leaderboard.length },
                    { id: 'xplog', icon: 'fa-solid fa-clock-rotate-left', label: 'Lịch sử nhận XP' },
                  ].map((tab) => {
                    const active = viewMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setViewMode(tab.id)}
                        style={{
                          padding: '9px 16px',
                          borderRadius: 11,
                          border: active ? '1px solid #dbeafe' : '1px solid transparent',
                          background: active ? '#f0f7ff' : 'transparent',
                          color: active ? '#0c4a6e' : '#2b5b7c',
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
                              color: active ? '#0284c7' : 'inherit',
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
                    Tiến độ mở khóa: <strong style={{ color: '#0c4a6e' }}>{earnedCount}/{totalBadges}</strong>
                  </span>
                  <div style={{ width: 110, height: 8, background: '#dbeafe', borderRadius: 999, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${totalBadges > 0 ? Math.round((earnedCount * 100) / totalBadges) : 0}%`,
                        background: 'linear-gradient(90deg, #0ea5e9, #38bdf8)',
                        borderRadius: 999,
                      }}
                    />
                  </div>
                </div>
              </div>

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
                      border: '1px solid #dbeafe',
                      borderRadius: 18,
                      padding: 24,
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 38, height: 38, borderRadius: 11, background: '#f0f7ff', color: '#0ea5e9', display: 'grid', placeItems: 'center', fontSize: 17 }}>
                          <i className="fa-solid fa-shield-halved" />
                        </div>
                        <div>
                          <h2 style={{ fontSize: 17.5, fontWeight: 800, color: '#0c4a6e', margin: 0 }}>Bộ sưu tập Huy hiệu</h2>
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
                              color: statusFilter === st.id ? '#0c4a6e' : '#527a9a',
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
                            border: `1px solid ${categoryFilter === cat.id ? '#0284c7' : '#dbeafe'}`,
                            background: '#f0f7ff',
                            color: categoryFilter === cat.id ? '#0c4a6e' : '#2b5b7c',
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
                                background: earned ? 'linear-gradient(180deg, #f0f9ff 0%, #ffffff 55%)' : '#f8fbff',
                                border: earned ? '1.5px solid #0284c7' : '1.5px dashed #94a3b8',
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
                                    border: '1px solid #dbeafe',
                                    filter: earned ? 'none' : 'grayscale(1)',
                                    opacity: earned ? 1 : 0.55,
                                  }}
                                >
                                  <span>{badge.icon || <i className="fa-solid fa-award" style={{ color: '#0284c7' }} />}</span>
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase', color: '#527a9a', marginBottom: 3 }}>
                                    {badge.category}
                                  </span>
                                  <h3 style={{ fontWeight: 800, fontSize: 14.5, color: earned ? '#0c4a6e' : '#2b5b7c', margin: '0 0 4px', lineHeight: 1.3 }}>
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
                                    color: earned ? '#0ea5e9' : '#527a9a',
                                    border: '1px solid #dbeafe',
                                    fontSize: 11.5,
                                    fontWeight: 800,
                                    padding: '3px 9px',
                                    borderRadius: 999,
                                  }}
                                >
                                  <i className="fa-solid fa-bolt" /> +{badge.xpReward} XP
                                </span>
                                {earned ? (
                                  <span style={{ fontSize: 11.5, fontWeight: 800, color: '#0ea5e9', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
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
                          border: '1px solid #dbeafe',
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
                              <h2 style={{ fontSize: 17.5, fontWeight: 800, color: '#0c4a6e', margin: 0 }}>Bảng xếp hạng Học viên</h2>
                              <p style={{ fontSize: 12.5, color: '#527a9a', margin: '2px 0 0' }}>
                                Top học viên tích lũy nhiều XP nhất hệ thống
                              </p>
                            </div>
                          </div>
                          {myRank > 0 && (
                            <span
                              style={{
                                background: '#f0f7ff',
                                color: '#0ea5e9',
                                border: '1px solid #dbeafe',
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
                                  border: '1px solid #dbeafe',
                                }}
                              >
                                {[
                                  { entry: leaderboard[1], medalIcon: 'fa-solid fa-medal', medalColor: '#64748b', isFirst: false, border: '#94a3b8' },
                                  { entry: leaderboard[0], medalIcon: 'fa-solid fa-crown', medalColor: '#f59e0b', isFirst: true, border: '#fbbf24' },
                                  { entry: leaderboard[2], medalIcon: 'fa-solid fa-medal', medalColor: '#c2410c', isFirst: false, border: '#fed7aa' },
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
                                              border: `2px solid ${isFirst ? '#f59e0b' : '#dbeafe'}`,
                                            }}
                                          />
                                        ) : (
                                          <div
                                            style={{
                                              width: '100%',
                                              height: '100%',
                                              borderRadius: '50%',
                                              background: 'linear-gradient(135deg, #0ea5e9, #38bdf8)',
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
                                      <div style={{ fontSize: 13, fontWeight: 800, color: '#0c4a6e', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginBottom: 3 }}>
                                        {entry.fullName}
                                      </div>
                                      <div style={{ fontSize: 12.5, fontWeight: 900, color: '#0ea5e9' }}>{entry.totalXp} XP</div>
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
                                      background: isMe ? '#e0f2fe' : '#f8fbff',
                                      border: isMe ? '1.5px solid #38bdf8' : '1px solid #dbeafe',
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
                                              ? '#dbeafe'
                                              : entry.rank === 3
                                              ? '#ffedd5'
                                              : '#e2e8f0',
                                          color: '#0c4a6e',
                                          flexShrink: 0,
                                        }}
                                      >
                                        {entry.rank === 1 ? (
                                          <i className="fa-solid fa-medal" style={{ color: '#eab308' }} />
                                        ) : entry.rank === 2 ? (
                                          <i className="fa-solid fa-medal" style={{ color: '#64748b' }} />
                                        ) : entry.rank === 3 ? (
                                          <i className="fa-solid fa-medal" style={{ color: '#c2410c' }} />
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
                                            background: 'linear-gradient(135deg, #0ea5e9, #38bdf8)',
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
                                        <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0c4a6e', display: 'flex', alignItems: 'center', gap: 6 }}>
                                          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {entry.fullName}
                                          </span>
                                          {isMe && (
                                            <span
                                              style={{
                                                fontSize: 10.5,
                                                padding: '1px 7px',
                                                borderRadius: 999,
                                                background: '#0ea5e9',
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
                                          <span style={{ color: '#0ea5e9', fontWeight: 700 }}>Lv.{entry.level}</span>
                                          <span>•</span>
                                          <span>
                                            <strong>{entry.badgeCount}</strong> huy hiệu{' '}
                                            <i className="fa-solid fa-medal" style={{ color: '#f59e0b' }} />
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                      <div style={{ fontSize: 14.5, fontWeight: 900, color: '#0c4a6e' }}>{entry.totalXp}</div>
                                      <div style={{ fontSize: 11, color: '#0ea5e9', fontWeight: 800 }}>XP</div>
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
                          border: '1px solid #dbeafe',
                          borderRadius: 18,
                          padding: 24,
                          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
                          <div style={{ width: 38, height: 38, borderRadius: 11, background: '#e0f2fe', color: '#0284c7', display: 'grid', placeItems: 'center', fontSize: 17 }}>
                            <i className="fa-solid fa-bolt" />
                          </div>
                          <div>
                            <h2 style={{ fontSize: 17.5, fontWeight: 800, color: '#0c4a6e', margin: 0 }}>Hoạt động nhận XP gần đây</h2>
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
                                  <div style={{ width: 32, height: 32, borderRadius: 9, background: '#e0f2fe', color: '#0ea5e9', display: 'grid', placeItems: 'center', fontSize: 13, flexShrink: 0 }}>
                                    <i className="fa-solid fa-bolt" />
                                  </div>
                                  <div>
                                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0c4a6e', lineHeight: 1.35 }}>
                                      {xp.actionDescription || xp.actionType}
                                    </div>
                                    <div style={{ fontSize: 11, color: '#527a9a', marginTop: 2 }}>{formatXpTime(xp.createdAt)}</div>
                                  </div>
                                </div>
                                <div
                                  style={{
                                    background: '#f0f7ff',
                                    color: '#0ea5e9',
                                    border: '1px solid #dbeafe',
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
