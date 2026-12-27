import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Chart as ChartJS,
  RadialLinearScale,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Radar, Line } from 'react-chartjs-2';
import MainLayout from '../../layouts/MainLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import '../learningpath/LearningPath.css';

ChartJS.register(RadialLinearScale, CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

const LEVEL_META = {
  NOT_ASSESSED: { label: 'Chưa đánh giá', badge: 'lp-badge-slate', color: '#94a3b8' },
  NEEDS_IMPROVEMENT: { label: 'Cần cải thiện', badge: 'lp-badge-amber', color: '#dc2626' },
  BASIC: { label: 'Cơ bản', badge: 'lp-badge-orange', color: '#2b84d8' },
  INTERMEDIATE: { label: 'Trung bình khá', badge: 'lp-badge-blue', color: '#2563eb' },
  PROFICIENT: { label: 'Thành thạo', badge: 'lp-badge-green', color: '#16a34a' },
  EXCELLENT: { label: 'Xuất sắc', badge: 'lp-badge-green', color: '#15803d' },
};

export default function CompetencyProfilePage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [groupCode, setGroupCode] = useState('TIN_HOC_CO_BAN');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [insight, setInsight] = useState(null);
  const [insightLoading, setInsightLoading] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [skillDetail, setSkillDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadProfile = useCallback(async (targetGroup) => {
    setLoading(true);
    try {
      const res = await api.get('/api/competencies/me', { params: { groupCode: targetGroup } });
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải Hồ sơ năng lực.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadProfile(groupCode);
  }, [groupCode, loadProfile]);

  const handleAnalyzeAi = async (forceRefresh = false) => {
    setInsightLoading(true);
    try {
      const res = await api.post('/api/competencies/me/ai-insights', { groupCode, forceRefresh });
      setInsight(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể phân tích AI lúc này.');
    } finally {
      setInsightLoading(false);
    }
  };

  const openSkillDrawer = async (competencyId) => {
    setDrawerOpen(true);
    setDetailLoading(true);
    try {
      const res = await api.get(`/api/competencies/me/skills/${competencyId}`);
      setSkillDetail(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải chi tiết kỹ năng.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleImproveSkill = async (competencyId) => {
    try {
      const res = await api.post(`/api/competencies/me/skills/${competencyId}/improve`);
      toast.success(res.data?.message || 'Đã cập nhật đề xuất cải thiện.');
      if (res.data?.hasLearningPath) {
        navigate('/learning-path');
      } else if (res.data?.suggestedLessonId) {
        navigate(`/lessons/${res.data.suggestedLessonId}`);
      } else if (res.data?.suggestedPracticeTaskId) {
        navigate(`/practice/tasks/${res.data.suggestedPracticeTaskId}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể chuyển sang lộ trình cải thiện.');
    }
  };

  const skills = data?.skills || [];
  const assessedSkills = useMemo(() => skills.filter((s) => s.level !== 'NOT_ASSESSED' && s.score != null), [skills]);
  const history = data?.history || [];
  const profile = data?.profile || {};
  const groups = data?.groups || [];

  const radarData = useMemo(() => ({
    labels: assessedSkills.map((s) => s.name),
    datasets: [
      {
        label: 'Điểm năng lực (Thang 10)',
        data: assessedSkills.map((s) => Number(s.score)),
        backgroundColor: 'rgba(43, 132, 216, 0.18)',
        borderColor: '#2b84d8',
        pointBackgroundColor: '#2b84d8',
        borderWidth: 2,
      },
    ],
  }), [assessedSkills]);

  const lineData = useMemo(() => ({
    labels: history.map((h) => (h.recordedAt ? String(h.recordedAt).slice(0, 10) : '')),
    datasets: [
      {
        label: 'Lịch sử tiến bộ',
        data: history.map((h) => Number(h.score)),
        borderColor: '#2b84d8',
        backgroundColor: 'rgba(43, 132, 216, 0.12)',
        tension: 0.25,
        fill: true,
      },
    ],
  }), [history]);

  return (
    <MainLayout>
      <div className="lp-wrap">
        <div
          className="lp-overview-card"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 20,
            flexWrap: 'wrap',
            marginBottom: 20,
          }}
        >
          <div style={{ flex: '1 1 360px', minWidth: 0 }}>
            <span className="lp-badge lp-badge-orange" style={{ marginBottom: 8 }}>
              <i className="fa-solid fa-chart-radar" /> Đánh giá đa nguồn · Thang điểm 10
            </span>
            <h1 className="lp-overview-title">Hồ sơ năng lực học viên</h1>
            <p className="lp-overview-desc" style={{ marginTop: 6 }}>
              Tổng hợp năng lực thực tế từ bài luyện tập, thực hành Office, lập trình và kỳ thi đánh giá.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', flexShrink: 0 }}>
            <button type="button" className="btn btn-primary" disabled={insightLoading} onClick={() => handleAnalyzeAi(false)}>
              <i className={`fa-solid ${insightLoading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />{' '}
              {insightLoading ? 'Đang phân tích...' : 'AI phân tích năng lực'}
            </button>
            <Link to="/learning-path" className="btn btn-outline">
              <i className="fa-solid fa-route" /> Lộ trình học tập
            </Link>
          </div>
        </div>

        {/* Group Selector Tabs */}
        <div
          role="tablist"
          aria-label="Nhóm năng lực"
          style={{
            display: 'inline-flex',
            gap: 6,
            flexWrap: 'wrap',
            padding: 5,
            borderRadius: 12,
            background: '#f1f5f9',
            border: '1px solid #e2e8f0',
            marginBottom: 20,
          }}
        >
          {groups.map((g) => {
            const active = groupCode === g.code;
            return (
              <button
                key={g.code}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setGroupCode(g.code)}
                style={{
                  border: 'none',
                  borderRadius: 9,
                  padding: '9px 18px',
                  fontSize: 14,
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer',
                  background: active ? '#2b84d8' : 'transparent',
                  color: active ? '#ffffff' : '#475569',
                  boxShadow: active ? '0 2px 8px rgba(43, 132, 216, 0.25)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                {g.name}
              </button>
            );
          })}
        </div>

        {/* KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 20 }}>
          <div className="lp-card" style={{ marginBottom: 0 }}>
            <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Điểm năng lực tổng thể</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#2b84d8', marginTop: 4 }}>
              {profile.overallScore != null ? `${Number(profile.overallScore).toFixed(2)} / 10` : 'Chưa đánh giá'}
            </div>
          </div>
          <div className="lp-card" style={{ marginBottom: 0 }}>
            <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Kỹ năng đạt ngưỡng (≥ 8.0)</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#16a34a', marginTop: 4 }}>
              {profile.proficientOrAboveCount ?? 0}
            </div>
          </div>
          <div className="lp-card" style={{ marginBottom: 0 }}>
            <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Kỹ năng cần cải thiện</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#dc2626', marginTop: 4 }}>
              {profile.needsImprovementCount ?? 0}
            </div>
          </div>
          <div className="lp-card" style={{ marginBottom: 0 }}>
            <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Chưa được đánh giá</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#475569', marginTop: 4 }}>
              {profile.notAssessedCount ?? 0}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="lp-card" style={{ textAlign: 'center', padding: 40 }}>Đang tải hồ sơ năng lực...</div>
        ) : (
          <div className="lp-grid-2">
            {/* Left: Radar Chart + Skills List */}
            <div>
              <div className="lp-card">
                <h3 style={{ margin: '0 0 12px', fontSize: 16.5, fontWeight: 800 }}>Biểu đồ Radar năng lực</h3>
                {assessedSkills.length < 3 ? (
                  <div style={{ padding: 24, textAlign: 'center', background: '#f8fafc', borderRadius: 12, color: '#475569', fontSize: 13.5 }}>
                    {assessedSkills.length === 0
                      ? 'Chưa có dữ liệu đánh giá trong nhóm này. Hệ thống không hiển thị điểm 0 giả.'
                      : `Cần ít nhất 3 kỹ năng đã đánh giá để vẽ biểu đồ Radar (hiện có ${assessedSkills.length} kỹ năng). Xem bảng chi tiết bên dưới.`}
                  </div>
                ) : (
                  <div style={{ maxWidth: 440, margin: '0 auto' }}>
                    <Radar data={radarData} options={{ scales: { r: { min: 0, max: 10, ticks: { stepSize: 2 } } } }} />
                  </div>
                )}
              </div>

              <div className="lp-card">
                <h3 style={{ margin: '0 0 12px', fontSize: 16.5, fontWeight: 800 }}>Danh sách kỹ năng</h3>
                <div style={{ display: 'grid', gap: 10 }}>
                  {skills.map((sk) => {
                    const meta = LEVEL_META[sk.level] || LEVEL_META.NOT_ASSESSED;
                    const pct = sk.score != null ? Math.min(100, Number(sk.score) * 10) : 0;
                    return (
                      <div key={sk.competencyId} className="lp-item-row" style={{ cursor: 'pointer' }} onClick={() => openSkillDrawer(sk.competencyId)}>
                        <div style={{ flex: 1, minWidth: 220 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <strong style={{ fontSize: 14 }}>{sk.name}</strong>
                            <span style={{ fontWeight: 800, color: meta.color }}>
                              {sk.score != null ? `${Number(sk.score).toFixed(2)}/10` : 'Chưa đánh giá'}
                            </span>
                          </div>
                          <div className="lp-progress-track" style={{ marginTop: 6, height: 7 }}>
                            <div className="lp-progress-fill" style={{ width: `${pct}%`, background: meta.color }} />
                          </div>
                          <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                            <span className={`lp-badge ${meta.badge}`}>{meta.label}</span>
                            {sk.level !== 'NOT_ASSESSED' && sk.provisional && (
                              <span className="lp-badge lp-badge-slate">Tạm thời (chưa đủ dữ liệu)</span>
                            )}
                            <span style={{ fontSize: 12, color: '#64748b' }}>{sk.evidenceCount} bằng chứng</span>
                          </div>
                        </div>
                        <button type="button" className="btn btn-outline btn-sm">Chi tiết</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: AI Insights + History Line Chart */}
            <div>
              <div className="lp-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>AI phân tích năng lực</h3>
                  <button type="button" className="btn btn-outline btn-sm" disabled={insightLoading} onClick={() => handleAnalyzeAi(true)}>
                    Làm mới
                  </button>
                </div>
                {!insight ? (
                  <div style={{ color: '#64748b', fontSize: 13.5 }}>
                    Nhấn <strong>"AI phân tích năng lực"</strong> để nhận xét điểm mạnh, kỹ năng cần cải thiện và học liệu RAG phù hợp.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <div style={{ padding: 12, borderRadius: 10, background: '#fffaf5', border: '1px solid #bae0fd', fontSize: 13.5 }}>
                      {insight.summaryText}
                    </div>
                    {(insight.strengths || []).length > 0 && (
                      <div>
                        <strong style={{ fontSize: 13, color: '#15803d' }}>Điểm mạnh:</strong>
                        <ul style={{ margin: '4px 0 0 18px', fontSize: 13 }}>{insight.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                      </div>
                    )}
                    {(insight.weaknesses || []).length > 0 && (
                      <div>
                        <strong style={{ fontSize: 13, color: '#b91c1c' }}>Cần cải thiện:</strong>
                        <ul style={{ margin: '4px 0 0 18px', fontSize: 13 }}>{insight.weaknesses.map((w, i) => <li key={i}>{w}</li>)}</ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="lp-card">
                <h3 style={{ margin: '0 0 12px', fontSize: 16.5, fontWeight: 800 }}>Lịch sử tiến bộ</h3>
                {history.length === 0 ? (
                  <div style={{ color: '#64748b', fontSize: 13.5 }}>
                    Chưa có lịch sử thay đổi điểm năng lực. Hệ thống không tạo dữ liệu giả hoặc nối điểm 0.
                  </div>
                ) : (
                  <Line data={lineData} options={{ scales: { y: { min: 0, max: 10 } } }} />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Skill Detail Modal/Drawer */}
        {drawerOpen && (
          <div className="lp-modal-backdrop" onClick={() => setDrawerOpen(false)}>
            <div className="lp-modal" onClick={(e) => e.stopPropagation()}>
              {detailLoading || !skillDetail ? (
                <div>Đang tải chi tiết kỹ năng...</div>
              ) : (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>{skillDetail.skill.name}</h3>
                      <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>{skillDetail.skill.description}</div>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setDrawerOpen(false)}>Đóng</button>
                  </div>

                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
                    <span className="lp-badge lp-badge-orange" style={{ fontSize: 14 }}>
                      Điểm: {skillDetail.scoreInfo?.score != null ? `${skillDetail.scoreInfo.score}/10` : 'Chưa đánh giá'}
                    </span>
                    <span className={`lp-badge ${(LEVEL_META[skillDetail.scoreInfo?.level || 'NOT_ASSESSED'] || LEVEL_META.NOT_ASSESSED).badge}`}>
                      {(LEVEL_META[skillDetail.scoreInfo?.level || 'NOT_ASSESSED'] || LEVEL_META.NOT_ASSESSED).label}
                    </span>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleImproveSkill(skillDetail.skill.id)}>
                      <i className="fa-solid fa-arrow-up-right-from-square" /> Cải thiện năng lực
                    </button>
                  </div>

                  {(skillDetail.subSkills || []).length > 0 && (
                    <div style={{ marginBottom: 16 }}>
                      <h4 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 800 }}>Kiến thức thành phần</h4>
                      <div style={{ display: 'grid', gap: 6 }}>
                        {skillDetail.subSkills.map((sub) => (
                          <div key={sub.id} className="lp-item-row">
                            <span style={{ fontWeight: 600, fontSize: 13.5 }}>{sub.name}</span>
                            <span className="lp-badge lp-badge-slate">
                              {sub.score != null ? `${sub.score}/10` : 'Chưa đánh giá'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <h4 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 800 }}>
                      Bằng chứng đánh giá ({(skillDetail.evidences || []).length})
                    </h4>
                    {(skillDetail.evidences || []).length === 0 ? (
                      <div style={{ fontSize: 13, color: '#64748b' }}>Chưa có bằng chứng đánh giá nào.</div>
                    ) : (
                      <div style={{ display: 'grid', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
                        {skillDetail.evidences.map((ev) => (
                          <div key={ev.id} className="lp-item-row">
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>{ev.sourceTitle}</div>
                              <div style={{ fontSize: 11.5, color: '#64748b' }}>{ev.sourceType}</div>
                            </div>
                            <strong style={{ color: '#2b84d8' }}>{ev.normalizedScore}/10</strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
