import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import MainLayout from '../../layouts/MainLayout';
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from '../../components/dashboard/DashboardUI';
import { formatScore10 } from '../../utils/scoreFormat';
import '../../components/dashboard/dashboard.css';

const LANG_CONFIG = {
  python: {
    code: 'python',
    title: 'Luyện tập Python',
    otherCode: 'java',
    otherLabel: 'Chuyển sang Java',
    icon: 'fa-brands fa-python',
    color: '#2563EB',
    bg: '#EFF6FF',
  },
  java: {
    code: 'java',
    title: 'Luyện tập Java',
    otherCode: 'python',
    otherLabel: 'Chuyển sang Python',
    icon: 'fa-brands fa-java',
    color: '#EA580C',
    bg: '#FFF4EB',
  },
};

export default function CodingLanguageTrackPage() {
  const { lang } = useParams();
  const normalizedLang = String(lang || '').toLowerCase();
  const cfg = LANG_CONFIG[normalizedLang];

  const { user, isAdmin, isInstructor } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [topics, setTopics] = useState([]);
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [problems, setProblems] = useState([]);
  const [summary, setSummary] = useState({
    totalPublished: 0,
    solvedCount: 0,
    totalSubmissions: 0,
    averageScore10: 0,
    completionRate: 0,
  });

  const loadTrack = useCallback(async () => {
    if (!cfg) return;
    setLoading(true);
    setError('');
    try {
      const params = { language: cfg.code, page: 0, size: 50 };
      if (selectedTopicId) params.topicId = selectedTopicId;
      const res = await api.get('/api/coding-practice/problems', { params });
      setProblems(res.data.problems || []);
      setTopics(res.data.topics || []);
      setSummary(res.data.summary || {
        totalPublished: 0,
        solvedCount: 0,
        totalSubmissions: 0,
        averageScore10: 0,
        completionRate: 0,
      });
    } catch (err) {
      const msg = err.response?.data?.error || 'Không thể tải danh sách bài tập theo lộ trình.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [cfg, selectedTopicId, toast]);

  useEffect(() => {
    setSelectedTopicId('');
  }, [normalizedLang]);

  useEffect(() => {
    loadTrack();
  }, [loadTrack]);

  if (!cfg) {
    return <Navigate to="/coding" replace />;
  }

  const activeTopic = topics.find((t) => String(t.id) === String(selectedTopicId));

  return (
    <MainLayout>
      <div style={{ background: '#F3F7FA', minHeight: '85vh', padding: '24px 0 56px', fontFamily: 'var(--td-font)' }}>
        <div className="container" style={{ maxWidth: 1320 }}>
          {/* Top Bar */}
          <div className="td-card" style={{ padding: '18px 22px', marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span style={{ width: 48, height: 48, borderRadius: 12, background: cfg.bg, color: cfg.color, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 25 }}>
                  <i className={cfg.icon} />
                </span>
                <div>
                  <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#172B3A' }}>{cfg.title}</h1>
                  <div style={{ fontSize: 13, color: '#64748B' }}>
                    Lộ trình luyện tập độc lập — không trộn lẫn tiến độ với ngôn ngữ khác
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Link to="/coding" className="btn btn-sm btn-outline">
                  <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} />
                  Trung tâm lập trình
                </Link>
                <Link to={`/coding/${cfg.otherCode}`} className="btn btn-sm btn-outline">
                  <i className="fa-solid fa-right-left" style={{ marginRight: 6 }} />
                  {cfg.otherLabel}
                </Link>
                {(isAdmin || isInstructor) && (
                  <Link to="/coding-practice/manage" className="btn btn-sm btn-primary" style={{ background: '#F58B35', borderColor: '#F58B35' }}>
                    <i className="fa-solid fa-sliders" style={{ marginRight: 6 }} />
                    Quản lý bài tập
                  </Link>
                )}
              </div>
            </div>

            {/* Language-scoped Personal Progress */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, paddingTop: 14, borderTop: '1px solid #E2E8F0' }}>
              {[
                { label: 'Tổng bài tập', value: summary.totalPublished ?? 0 },
                { label: 'Số bài đã giải', value: user ? (summary.solvedCount ?? 0) : 0 },
                { label: 'Tổng lượt nộp', value: user ? (summary.totalSubmissions ?? 0) : 0 },
                { label: 'Điểm trung bình', value: user ? `${Number(summary.averageScore10 || 0).toFixed(1)}/10` : '0.0/10' },
                { label: 'Tỷ lệ hoàn thành', value: user ? `${summary.completionRate ?? 0}%` : '0%' },
              ].map((st, idx) => (
                <div key={idx} style={{ background: '#F8FAFC', borderRadius: 10, padding: '10px 14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: 12, color: '#64748B', fontWeight: 600 }}>{st.label}</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#172B3A', marginTop: 2 }}>{st.value}</div>
                </div>
              ))}
            </div>
          </div>

          {loading ? (
            <LoadingSkeleton cards={3} rows={5} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadTrack} />
          ) : (
            /* 2-Column Track Layout: Left 25% Topics | Right 75% Problems */
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 1fr) minmax(0, 3fr)', gap: 20, alignItems: 'start' }}>
              {/* Left Column (~25%): Topics & Topic Progress */}
              <div className="td-card">
                <div className="td-card-header">
                  <h3><i className="fa-solid fa-layer-group" style={{ color: '#F58B35' }} /> Chủ đề kiến thức</h3>
                </div>
                <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => setSelectedTopicId('')}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 9,
                      border: !selectedTopicId ? '1px solid #F58B35' : '1px solid transparent',
                      background: !selectedTopicId ? '#FFF4EB' : 'transparent',
                      color: !selectedTopicId ? '#E0751F' : '#172B3A',
                      fontWeight: 700,
                      fontSize: 13.5,
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>Tất cả chủ đề</span>
                    <span>{summary.totalPublished ?? 0}</span>
                  </button>

                  {topics.map((t, idx) => {
                    const active = String(selectedTopicId) === String(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTopicId(String(t.id))}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 9,
                          border: active ? '1px solid #F58B35' : '1px solid #F1F5F9',
                          background: active ? '#FFF4EB' : '#FFFFFF',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                          <span style={{ fontWeight: 700, fontSize: 13, color: active ? '#E0751F' : '#172B3A' }}>
                            {idx + 1}. {t.name}
                          </span>
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: '#64748B' }}>
                            {t.solvedCount ?? 0}/{t.totalProblems ?? 0}
                          </span>
                        </div>
                        <div style={{ height: 5, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden' }}>
                          <div style={{ width: `${t.completionRate ?? 0}%`, height: '100%', background: '#F58B35', borderRadius: 999 }} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column (~75%): Problems for Selected Topic */}
              <div className="td-card">
                <div className="td-card-header">
                  <h3>
                    <i className="fa-solid fa-list-check" style={{ color: '#F58B35' }} />
                    {activeTopic ? activeTopic.name : `Tất cả bài tập ${cfg.code === 'python' ? 'Python' : 'Java'}`}
                  </h3>
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#64748B' }}>{problems.length} bài tập</span>
                </div>

                {problems.length === 0 ? (
                  <EmptyState
                    icon="fa-code"
                    title="Chưa có bài tập trong chủ đề này"
                    description="Hãy chọn một chủ đề khác ở cột bên trái để tiếp tục luyện tập."
                  />
                ) : (
                  <div className="td-card-body" style={{ padding: '6px 20px 14px', overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                          <th style={{ width: 120, textAlign: 'left', padding: '12px 12px 12px 0', fontSize: 13, fontWeight: 700, color: '#475569' }}>Trạng thái</th>
                          <th style={{ textAlign: 'left', padding: '12px', fontSize: 13, fontWeight: 700, color: '#475569' }}>Bài tập</th>
                          <th style={{ width: 110, textAlign: 'center', padding: '12px', fontSize: 13, fontWeight: 700, color: '#475569' }}>Độ khó</th>
                          <th style={{ width: 100, textAlign: 'center', padding: '12px', fontSize: 13, fontWeight: 700, color: '#475569' }}>Điểm</th>
                          <th style={{ width: 110, textAlign: 'right', padding: '12px 0 12px 12px', fontSize: 13, fontWeight: 700, color: '#475569' }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {problems.map((p, idx) => {
                          const st = p.progressStatus || 'UNSOLVED';
                          const hasScore = Number(p.bestScore || 0) > 0 || st === 'SOLVED';
                          const diffTone = p.difficulty === 'HARD' ? 'error' : p.difficulty === 'MEDIUM' ? 'warning' : 'success';
                          const isLast = idx === problems.length - 1;
                          return (
                            <tr key={p.id} style={{ borderBottom: isLast ? 'none' : '1px solid #F1F5F9' }}>
                              <td style={{ textAlign: 'left', whiteSpace: 'nowrap', padding: '14px 12px 14px 0' }}>
                                {st === 'SOLVED' ? (
                                  <StatusBadge tone="success" icon="fa-check">Xong</StatusBadge>
                                ) : st === 'ATTEMPTED' ? (
                                  <StatusBadge tone="warning" icon="fa-clock">Đang làm</StatusBadge>
                                ) : (
                                  <StatusBadge tone="neutral">Chưa làm</StatusBadge>
                                )}
                              </td>
                              <td style={{ textAlign: 'left', padding: '14px 12px' }}>
                                <div style={{ fontSize: 11.5, color: '#64748B', fontWeight: 700 }}>
                                  #{idx + 1} · {p.code}
                                </div>
                                <Link
                                  to={`/coding/${cfg.code}/problem/${p.id}`}
                                  style={{ fontWeight: 700, color: '#172B3A', textDecoration: 'none', fontSize: 14.5 }}
                                >
                                  {p.title}
                                </Link>
                                {p.topicName && <div style={{ fontSize: 12, color: '#64748B' }}>{p.topicName}</div>}
                              </td>
                              <td style={{ textAlign: 'center', whiteSpace: 'nowrap', padding: '14px 12px' }}>
                                <StatusBadge tone={diffTone}>{p.difficultyLabel}</StatusBadge>
                              </td>
                              <td style={{ textAlign: 'center', whiteSpace: 'nowrap', padding: '14px 12px', fontWeight: 700, color: hasScore ? '#F58B35' : '#64748B' }}>
                                {hasScore ? `${formatScore10(p.bestScore)}/10` : '—/10'}
                              </td>
                              <td style={{ textAlign: 'right', whiteSpace: 'nowrap', padding: '14px 0 14px 12px' }}>
                                <Link
                                  to={`/coding/${cfg.code}/problem/${p.id}`}
                                  className={`btn btn-sm ${st === 'SOLVED' ? 'btn-outline' : 'btn-primary'}`}
                                  style={st !== 'SOLVED' ? { background: '#F58B35', borderColor: '#F58B35' } : undefined}
                                >
                                  {st === 'SOLVED' ? 'Làm lại' : 'Giải bài'}
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
