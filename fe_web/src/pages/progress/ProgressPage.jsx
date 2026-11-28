import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import api from '../../api/client';

const HEATMAP_CELLS = [
  'lvl-2', 'lvl-1', '', 'lvl-3', 'lvl-1', 'lvl-4', '', 'lvl-2', 'lvl-3', 'lvl-1', '', 'lvl-2',
  'lvl-3', '', 'lvl-4', 'lvl-1', 'lvl-2', '', 'lvl-3', 'lvl-4', 'lvl-1', '', 'lvl-2', 'lvl-3',
];

export default function ProgressPage() {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const dialog = useDialog();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const loadProgress = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/progress');
      setData(res.data);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/auth/login');
        return;
      }
      toast.error('Không thể tải dữ liệu tiến độ học tập.');
    } finally {
      setLoading(false);
    }
  }, [navigate, toast]);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        navigate('/auth/login');
      } else {
        loadProgress();
      }
    }
  }, [authLoading, user, loadProgress, navigate]);

  const handleResetCourse = async (courseId, title) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn đặt lại toàn bộ tiến độ bài học của khóa "${title}"?`,
      'Đặt lại tiến độ'
    );
    if (!ok) return;
    try {
      const res = await api.post(`/api/web/progress/${courseId}/reset`);
      toast.success(res.data?.message || 'Đã đặt lại tiến độ khóa học.');
      loadProgress();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi đặt lại tiến độ.');
    }
  };

  const activities = data?.activities || [];
  const filteredActivities = activities.filter((act) => {
    const q = search.trim().toLowerCase();
    const text = `${act.title || ''} ${act.typeName || ''} ${act.status || ''}`.toLowerCase();
    if (q && !text.includes(q)) return false;
    if (typeFilter && act.type !== typeFilter) return false;
    return true;
  });

  const userSkillsEntries = Object.entries(data?.userSkills || {});
  const courseProgressList = data?.courseProgressList || [];

  return (
    <MainLayout>
      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          {loading ? (
            <div style={{ padding: '64px 20px', textAlign: 'center', color: 'var(--muted)' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 8 }} /> Đang tải tiến độ học tập...
            </div>
          ) : !data || !data.totalCourses ? (
            <div
              className="empty-placeholder"
              style={{
                padding: '64px 20px',
                textAlign: 'center',
                background: '#ffffff',
                borderRadius: 14,
                border: '1px dashed var(--line)',
              }}
            >
              <div className="empty-icon" style={{ fontSize: 52, marginBottom: 12, color: '#0284c7' }}>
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
            <div>
              {/* Gamification Streak & Badges Highlight Card */}
              <div
                style={{
                  background: '#f0f7ff',
                  border: '1px solid #dbeafe',
                  borderRadius: 14,
                  padding: '20px 24px',
                  color: '#0c4a6e',
                  marginBottom: 24,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 16,
                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 28, color: '#ea580c' }}>
                      <i className="fa-solid fa-fire" />
                    </span>
                    <div>
                      <div style={{ fontSize: 11, color: '#0369a1', textTransform: 'uppercase', fontWeight: 700 }}>
                        Chuỗi học tập
                      </div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: '#ea580c' }}>
                        {data.learningStreak ?? 0} ngày liên tiếp
                      </div>
                    </div>
                  </div>
                  <div style={{ height: 36, width: 1, background: '#7dd3fc' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 26, color: '#f59e0b' }}>
                      <i className="fa-solid fa-bolt" />
                    </span>
                    <div>
                      <div style={{ fontSize: 11, color: '#0369a1', textTransform: 'uppercase', fontWeight: 700 }}>
                        Điểm kinh nghiệm
                      </div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: '#0c4a6e' }}>
                        {data.totalXp ?? 0}{' '}
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#0369a1' }}>XP</span>{' '}
                        <span
                          style={{
                            fontSize: 12,
                            background: 'rgba(255,255,255,0.8)',
                            color: '#0284c7',
                            border: '1px solid #dbeafe',
                            padding: '2px 8px',
                            borderRadius: 6,
                            fontWeight: 800,
                            marginLeft: 4,
                          }}
                        >
                          Lv.{data.level ?? 1}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div style={{ height: 36, width: 1, background: '#7dd3fc' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 26, color: '#0284c7' }}>
                      <i className="fa-solid fa-medal" />
                    </span>
                    <div>
                      <div style={{ fontSize: 11, color: '#0369a1', textTransform: 'uppercase', fontWeight: 700 }}>
                        Huy hiệu đã đạt
                      </div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: '#0c4a6e' }}>
                        {data.earnedBadgesCount ?? 0}{' '}
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#0369a1' }}>huy hiệu</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <Link
                    to="/certificates"
                    className="btn"
                    style={{
                      background: '#ffffff',
                      color: '#0c4a6e',
                      border: '1px solid #dbeafe',
                      textDecoration: 'none',
                      fontWeight: 700,
                      fontSize: 13.5,
                      padding: '10px 18px',
                      borderRadius: 8,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <i className="fa-solid fa-award" style={{ color: '#0284c7' }} />
                    <span>Chứng chỉ số</span>
                  </Link>
                  <Link
                    to="/progress/achievements"
                    className="btn"
                    style={{
                      background: '#ffffff',
                      color: '#0c4a6e',
                      border: '1px solid #dbeafe',
                      textDecoration: 'none',
                      fontWeight: 700,
                      fontSize: 13.5,
                      padding: '10px 18px',
                      borderRadius: 8,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span>Huy hiệu &amp; BXH</span>
                    <i className="fa-solid fa-arrow-right" style={{ color: '#0284c7' }} />
                  </Link>
                </div>
              </div>

              {/* Key Metrics */}
              <div className="dashboard-grid">
                <div className="metric">
                  <div className="label">Chuẩn đầu ra</div>
                  <div className="value">{data.completionRate ?? 0}%</div>
                </div>
                <div className="metric">
                  <div className="label">Bài học hoàn thành</div>
                  <div className="value">{data.lessonsCompleted ?? 0}</div>
                </div>
                <div className="metric">
                  <div className="label">Điểm thi thử TB</div>
                  <div className="value">{data.averageScore != null ? `${data.averageScore}%` : '-'}</div>
                </div>
                <div className="metric">
                  <div className="label">Chuỗi học tập</div>
                  <div className="value">{data.learningStreak ?? 0} ngày</div>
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
                          border: '1px solid #dbeafe',
                          borderRadius: 12,
                          padding: 16,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <div>
                            <div style={{ fontSize: 11, fontWeight: 700, color: '#0284c7', textTransform: 'uppercase' }}>
                              {cp.category || 'CNTT'} • {cp.level || 'Cơ bản'}
                            </div>
                            <h4 style={{ margin: '4px 0 0', fontSize: 15, fontWeight: 700, color: '#0c4a6e' }}>
                              {cp.title}
                            </h4>
                          </div>
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 800,
                              color: cp.percent >= 100 ? '#059669' : '#0284c7',
                              flexShrink: 0,
                            }}
                          >
                            {cp.percent}%
                          </span>
                        </div>
                        <div style={{ height: 8, background: '#dbeafe', borderRadius: 99, overflow: 'hidden' }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${cp.percent}%`,
                              background: cp.percent >= 100 ? '#10b981' : '#0ea5e9',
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
                    {(data.last7DaysActivity || []).map((day, idx) => (
                      <span
                        key={idx}
                        style={{ height: `${day.percentage}%` }}
                        title={`${day.date}: ${day.count} hoạt động`}
                      />
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px 0', marginTop: 4 }}>
                    {(data.last7DaysActivity || []).map((day, idx) => (
                      <small key={idx} style={{ flex: 1, textAlign: 'center', color: 'var(--muted)', fontSize: 11, fontWeight: 600 }}>
                        {day.label}
                      </small>
                    ))}
                  </div>
                </div>

                <div className="card">
                  <h3>Kiến thức cần ôn</h3>
                  <div className="weak-list">
                    {(data.weakTopics || []).map((w, idx) => (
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
                  {data.userActivitiesCount > 0 ? (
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
                      <div style={{ fontSize: 32, marginBottom: 6, color: '#0284c7' }}>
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
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <select className="select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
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
                            border: '1px solid var(--line, #dbeafe)',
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
                                  color: 'var(--ink, #0c4a6e)',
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
                                  ? { background: '#e0f2fe', color: '#0369a1', fontSize: 12, fontWeight: 700 }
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
          )}
        </div>
      </section>
    </MainLayout>
  );
}
