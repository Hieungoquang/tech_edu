import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import MainLayout from '../../layouts/MainLayout';
import { ErrorState, LoadingSkeleton } from '../../components/dashboard/DashboardUI';
import '../../components/dashboard/dashboard.css';

const TRACK_VISUAL = {
  python: {
    icon: 'fa-brands fa-python',
    color: '#2563EB',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    accent: '#2563EB',
  },
  java: {
    icon: 'fa-brands fa-java',
    color: '#EA580C',
    bg: '#FFF4EB',
    border: '#FCD5B5',
    accent: '#F58B35',
  },
};

export default function CodingPracticeListPage() {
  const { isAdmin, isInstructor } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tracks, setTracks] = useState([]);
  const [judge0Healthy, setJudge0Healthy] = useState(null);

  const loadTracks = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/api/coding-practice/tracks');
      setTracks(res.data.tracks || []);
      setJudge0Healthy(Boolean(res.data.judge0Healthy));
    } catch (err) {
      const msg = err.response?.data?.error || 'Không thể tải lộ trình luyện tập lập trình.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTracks();
  }, []);

  return (
    <MainLayout>
      <div style={{ background: '#F3F7FA', minHeight: '82vh', padding: '32px 0 64px', fontFamily: 'var(--td-font)' }}>
        <div className="container" style={{ maxWidth: 1080 }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14, marginBottom: 28 }}>
            <div>
              <h1 style={{ margin: '0 0 6px', fontSize: 27, fontWeight: 800, color: '#172B3A' }}>
                Trung tâm luyện tập lập trình
              </h1>
              <p style={{ margin: 0, fontSize: 14.5, color: '#475569' }}>
                Chọn lộ trình ngôn ngữ riêng biệt để học theo từng chủ đề từ cơ bản đến nâng cao.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {judge0Healthy !== null && (
                <span
                  className={`td-badge ${judge0Healthy ? 'success' : 'error'}`}
                  style={{ padding: '6px 12px', fontSize: 12.5 }}
                >
                  <i className={`fa-solid ${judge0Healthy ? 'fa-circle-check' : 'fa-triangle-exclamation'}`} />
                  {judge0Healthy ? 'Judge0 sẵn sàng' : 'Judge0 ngoại tuyến'}
                </span>
              )}
              {(isAdmin || isInstructor) && (
                <Link to="/coding-practice/manage" className="btn btn-primary btn-sm" style={{ background: '#F58B35', borderColor: '#F58B35' }}>
                  <i className="fa-solid fa-sliders" style={{ marginRight: 6 }} />
                  Quản lý bài tập
                </Link>
              )}
            </div>
          </div>

          {loading ? (
            <LoadingSkeleton cards={2} rows={2} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadTracks} />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24 }}>
              {tracks.map((track) => {
                const vis = TRACK_VISUAL[track.code] || TRACK_VISUAL.python;
                const hasStarted = (track.totalSubmissions || 0) > 0 || (track.solvedCount || 0) > 0;
                return (
                  <div
                    key={track.code}
                    className="td-card"
                    style={{
                      padding: 26,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 20,
                      borderRadius: 16,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                        <span
                          style={{
                            width: 56,
                            height: 56,
                            borderRadius: 14,
                            background: vis.bg,
                            color: vis.color,
                            border: `1px solid ${vis.border}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 30,
                          }}
                        >
                          <i className={vis.icon} />
                        </span>
                        <span className="td-badge neutral">{track.versionLabel || track.languageName}</span>
                      </div>

                      <h2 style={{ margin: '0 0 8px', fontSize: 21, fontWeight: 800, color: '#172B3A' }}>
                        {track.name}
                      </h2>
                      <p style={{ margin: 0, fontSize: 14, color: '#475569', lineHeight: 1.6 }}>
                        {track.description}
                      </p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, padding: '14px 0', borderTop: '1px solid #E2E8F0', borderBottom: '1px solid #E2E8F0' }}>
                      <div>
                        <div style={{ fontSize: 12, color: '#64748B' }}>Chủ đề</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#172B3A' }}>{track.topicCount ?? 0}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 12, color: '#64748B' }}>Tổng bài tập</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#172B3A' }}>{track.totalProblems ?? 0}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 12, color: '#64748B' }}>Đã hoàn thành</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: vis.color }}>
                          {track.solvedCount ?? 0}/{track.totalProblems ?? 0}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                        <span>Tiến độ lộ trình {track.languageName}</span>
                        <span style={{ color: vis.color }}>{track.completionRate ?? 0}%</span>
                      </div>
                      <div style={{ height: 8, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden', marginBottom: 18 }}>
                        <div style={{ width: `${track.completionRate ?? 0}%`, height: '100%', background: vis.accent, borderRadius: 999, transition: 'width 0.3s ease' }} />
                      </div>

                      <Link
                        to={`/coding/${track.code}`}
                        className="btn btn-primary"
                        style={{
                          width: '100%',
                          justifyContent: 'center',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          background: '#F58B35',
                          borderColor: '#F58B35',
                          fontWeight: 700,
                        }}
                      >
                        <i className={`fa-solid ${hasStarted ? 'fa-play' : 'fa-rocket'}`} />
                        {hasStarted ? 'Tiếp tục luyện tập' : 'Bắt đầu luyện tập'}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
