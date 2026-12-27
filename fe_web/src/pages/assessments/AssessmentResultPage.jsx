import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';
import './AssessmentStyles.css';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function AssessmentResultPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [retaking, setRetaking] = useState(false);
  const [practicalSectionOpen, setPracticalSectionOpen] = useState(true);
  const [openPracticalIds, setOpenPracticalIds] = useState({});

  const togglePracticalTask = (submissionId) => {
    setOpenPracticalIds((prev) => ({ ...prev, [submissionId]: !prev[submissionId] }));
  };

  const toggleAllPracticalTasks = (submissions) => {
    const allOpen = submissions.length > 0 && submissions.every((ps) => openPracticalIds[ps.submissionId]);
    const next = {};
    submissions.forEach((ps) => {
      next[ps.submissionId] = !allOpen;
    });
    setOpenPracticalIds(next);
  };

  const loadResult = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/assessments/student/attempts/${attemptId}/result`);
      if (res.data?.inProgress) {
        navigate(`/assessments/room/${attemptId}`, { replace: true });
        return;
      }
      setData(res.data);
      setAiAnalysis(res.data.aiAnalysis || null);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải kết quả đánh giá.');
      navigate('/assessments');
    } finally {
      setLoading(false);
    }
  }, [attemptId, navigate, toast]);

  useEffect(() => {
    loadResult();
  }, [loadResult]);

  const triggerAi = async (refresh = false) => {
    setAiLoading(true);
    try {
      const res = await api.post(`/api/assessments/student/attempts/${attemptId}/ai-analysis?refresh=${refresh}`);
      if (res.data?.success) {
        setAiAnalysis(res.data.aiAnalysis);
        toast.success('AI phân tích năng lực đã hoàn tất!');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể chạy AI phân tích năng lực lúc này.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRetake = async () => {
    const examId = data?.attempt?.examId;
    if (!examId) return;
    setRetaking(true);
    try {
      const res = await api.post(`/api/assessments/student/${examId}/start`);
      if (res.data?.attemptId) {
        navigate(`/assessments/room/${res.data.attemptId}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể bắt đầu làm lại bài.');
    } finally {
      setRetaking(false);
    }
  };

  const att = data?.attempt;
  const explicitlyZeroedFail =
    att?.evaluationResult === 'FAILED' && Number(att?.theoryScore10 ?? -1) === 0;
  const computedTheory10 = att
    ? explicitlyZeroedFail
      ? 0
      : Number(att.theoryScore10 ?? 0) > 0
        ? Number(att.theoryScore10)
        : Number(att.totalScore ?? 0) > 0
          ? Number(att.totalScore)
          : att.totalQuestions > 0 && att.correctCount > 0
            ? Number(((att.correctCount * 10) / att.totalQuestions).toFixed(2))
            : 0
    : 0;
  const computedPractical10 = att ? Number(att.practicalScore10 ?? 0) : 0;
  const hasPracticalSubs = (data?.practicalSubmissions || []).length > 0;
  const computedRefAvg = att
    ? Number(att.referenceAverageScore ?? 0) > 0
      ? Number(att.referenceAverageScore)
      : hasPracticalSubs
        ? Number(((computedTheory10 + computedPractical10) / 2).toFixed(2))
        : computedTheory10
    : 0;
  const passThreshold = Number(att?.passScore ?? 5);
  const theoryPassed = Boolean(att?.theoryPassed) || computedTheory10 >= passThreshold;
  const canContinueAssessmentPractical = theoryPassed && Boolean(att?.hasPracticalSection) && !hasPracticalSubs;
  const practicalNextUrl = `/assessments/room/${attemptId}`;

  const donutData = att ? {
    labels: ['Trả lời đúng', 'Trả lời sai', 'Bỏ trống'],
    datasets: [
      {
        data: [att.correctCount, att.wrongCount, att.blankCount],
        backgroundColor: ['#22c55e', '#ef4444', '#cbd5e1'],
        borderWidth: 0,
      },
    ],
  } : null;

  return (
    <MainLayout>
      <div className="ca-container" style={{ maxWidth: 1020 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <Link to="/assessments" style={{ color: '#2b84d8', fontWeight: 600, textDecoration: 'none' }}>
            &larr; Quay về danh sách bài đánh giá
          </Link>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/assessments/history" className="btn btn-outline btn-sm">
              <i className="fa-solid fa-clock-rotate-left" /> Lịch sử đánh giá
            </Link>
            {att?.canRetake && (
              <button type="button" className="btn btn-primary btn-sm" disabled={retaking} onClick={handleRetake}>
                <i className="fa-solid fa-rotate-right" /> {retaking ? 'Đang khởi tạo...' : 'Làm lại bài'}
              </button>
            )}
          </div>
        </div>

        {loading || !att ? (
          <div className="ca-skeleton" style={{ height: 340 }} />
        ) : (
          <>
            {/* Score Hero */}
            <div className="ca-panel" style={{ textAlign: 'center', padding: 30 }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <span className="ca-badge ca-badge-blue">
                  {att.assessmentLevelLabel || (att.assessmentLevel === 'ADVANCED' ? 'Tin học nâng cao' : 'Tin học cơ bản')}
                </span>
                <span
                  className={`ca-badge ${
                    att.evaluationResult === 'PENDING_REVIEW'
                      ? 'ca-badge-orange'
                      : att.passed
                        ? 'ca-badge-green'
                        : 'ca-badge-red'
                  }`}
                  style={{ fontSize: 13.5, padding: '6px 16px' }}
                >
                  <i className={`fa-solid ${att.evaluationResult === 'PENDING_REVIEW' ? 'fa-clock' : att.passed ? 'fa-circle-check' : 'fa-circle-xmark'}`} />{' '}
                  {att.evaluationResult === 'PENDING_REVIEW'
                    ? 'CHỜ GIẢNG VIÊN ĐÁNH GIÁ'
                    : att.passed
                      ? 'ĐẠT CHUẨN NĂNG LỰC'
                      : 'CHƯA ĐẠT CHUẨN'}
                </span>
              </div>
              <h1 style={{ margin: '0 0 6px', fontSize: '1.5rem', fontWeight: 800 }}>{att.examTitle}</h1>

              {/* 3 Score Cards: Lý thuyết / Thực hành / TB tham khảo */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, margin: '18px 0 12px' }}>
                {att.examFormat !== 'PRACTICE_ONLY' && (
                  <div className="ca-kpi-card" style={{ background: '#f8fafc', padding: 14, borderRadius: 12 }}>
                    <span className="ca-kpi-label">Điểm Lý thuyết</span>
                    <span className="ca-kpi-value" style={{ color: computedTheory10 >= passThreshold ? '#16a34a' : '#dc2626' }}>
                      {computedTheory10.toFixed(2)} / 10
                    </span>
                  </div>
                )}
                {(att.examFormat !== 'THEORY_ONLY' || hasPracticalSubs) && (
                  <div className="ca-kpi-card" style={{ background: '#f8fafc', padding: 14, borderRadius: 12 }}>
                    <span className="ca-kpi-label">Điểm Thực hành</span>
                    <span className="ca-kpi-value" style={{ color: computedPractical10 >= passThreshold ? '#16a34a' : '#dc2626' }}>
                      {computedPractical10.toFixed(2)} / 10
                    </span>
                  </div>
                )}
                <div className="ca-kpi-card" style={{ background: '#f0f7ff', padding: 14, borderRadius: 12, border: '1px solid #bae0fd' }}>
                  <span className="ca-kpi-label">Điểm TB tham khảo</span>
                  <span className="ca-kpi-value" style={{ color: '#1d6fb8' }}>
                    {computedRefAvg.toFixed(2)} / 10
                  </span>
                </div>
              </div>

              {canContinueAssessmentPractical && (
                <div
                  style={{
                    marginTop: 14,
                    padding: '14px 18px',
                    borderRadius: 12,
                    background: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                    textAlign: 'left',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#15803d', fontSize: 14.5 }}>
                      <i className="fa-solid fa-circle-check" style={{ marginRight: 6 }} />
                      Bạn đã đạt điểm ngưỡng lý thuyết ({computedTheory10.toFixed(2)} / 10)!
                    </div>
                    <div style={{ fontSize: 13, color: '#166534', marginTop: 2 }}>
                      Bạn có thể xem chi tiết đáp án bên dưới rồi tiếp tục chuyển sang phần làm bài Thực hành.
                    </div>
                  </div>
                  <Link
                    to={practicalNextUrl}
                    className="btn btn-primary btn-sm"
                    style={{ borderRadius: 10, fontWeight: 700, whiteSpace: 'nowrap' }}
                  >
                    Tiếp tục làm bài thực hành <i className="fa-solid fa-arrow-right" style={{ marginLeft: 5 }} />
                  </Link>
                </div>
              )}

              <div style={{ fontSize: 13.5, color: '#64748b' }}>
                Điều kiện đạt: mỗi phần từ <strong>{att.passScore || 5}/10</strong> trở lên · Thời gian làm bài: <strong>{att.durationText}</strong>
                {att.autoSubmitted && ' · (Tự động nộp khi hết thời gian)'}
              </div>

              <div className="ca-kpi-grid" style={{ marginTop: 22, marginBottom: 0 }}>
                <div className="ca-kpi-card">
                  <span className="ca-kpi-label">Câu đúng</span>
                  <span className="ca-kpi-value" style={{ color: '#16a34a' }}>{att.correctCount}</span>
                </div>
                <div className="ca-kpi-card">
                  <span className="ca-kpi-label">Câu sai</span>
                  <span className="ca-kpi-value" style={{ color: '#dc2626' }}>{att.wrongCount}</span>
                </div>
                <div className="ca-kpi-card">
                  <span className="ca-kpi-label">Bỏ trống</span>
                  <span className="ca-kpi-value" style={{ color: '#64748b' }}>{att.blankCount}</span>
                </div>
                <div className="ca-kpi-card">
                  <span className="ca-kpi-label">Tỷ lệ chính xác</span>
                  <span className="ca-kpi-value" style={{ color: '#2563eb' }}>{att.accuracy}%</span>
                </div>
              </div>
            </div>

            {/* Practical Submissions Breakdown (Word / Excel / PowerPoint) */}
            {(data.practicalSubmissions || []).length > 0 && (() => {
              const allTasksOpen = data.practicalSubmissions.every((ps) => openPracticalIds[ps.submissionId]);
              return (
                <div className="ca-panel">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                      marginBottom: practicalSectionOpen ? 14 : 0,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setPracticalSectionOpen((v) => !v)}
                      aria-expanded={practicalSectionOpen}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        color: 'inherit',
                        font: 'inherit',
                      }}
                    >
                      <i
                        className="fa-solid fa-chevron-down"
                        style={{
                          fontSize: 13,
                          color: '#64748b',
                          transition: 'transform 0.2s ease',
                          transform: practicalSectionOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                        }}
                      />
                      <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                        <i className="fa-solid fa-laptop-code" style={{ color: '#2563eb', marginRight: 8 }} />
                        Chi tiết phần Thực hành Office ({data.practicalSubmissions.length} bài)
                      </h3>
                    </button>

                    {practicalSectionOpen && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => toggleAllPracticalTasks(data.practicalSubmissions)}
                        style={{ fontSize: 12.5, padding: '5px 10px' }}
                      >
                        <i className={`fa-solid ${allTasksOpen ? 'fa-compress' : 'fa-expand'}`} style={{ marginRight: 6 }} />
                        {allTasksOpen ? 'Thu gọn tất cả' : 'Mở tất cả'}
                      </button>
                    )}
                  </div>

                  {practicalSectionOpen && (
                    <div style={{ display: 'grid', gap: 12 }}>
                      {data.practicalSubmissions.map((ps) => {
                        const isOpen = Boolean(openPracticalIds[ps.submissionId]);
                        const criteriaCount = (ps.results || []).length;
                        return (
                          <div key={ps.submissionId} style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
                            <button
                              type="button"
                              onClick={() => togglePracticalTask(ps.submissionId)}
                              aria-expanded={isOpen}
                              style={{
                                width: '100%',
                                textAlign: 'left',
                                background: isOpen ? '#f8fafc' : '#ffffff',
                                border: 'none',
                                borderBottom: isOpen && criteriaCount > 0 ? '1px solid #e2e8f0' : 'none',
                                padding: '14px 16px',
                                cursor: 'pointer',
                                transition: 'background 0.15s ease',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                  <i
                                    className="fa-solid fa-chevron-down"
                                    style={{
                                      fontSize: 12,
                                      color: '#64748b',
                                      transition: 'transform 0.2s ease',
                                      transform: isOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                                    }}
                                  />
                                  <span className="ca-badge ca-badge-blue">{ps.subjectName || ps.subjectCode}</span>
                                  <strong style={{ fontSize: 15, color: '#0f172a' }}>{ps.title}</strong>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  <strong style={{ color: '#2b84d8', fontSize: 15 }}>
                                    {Number(ps.scaledScore || 0).toFixed(2)} / {Number(ps.examScore || 10).toFixed(2)} đ
                                  </strong>
                                  {criteriaCount > 0 && (
                                    <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
                                      {isOpen ? 'Thu gọn' : `Xem ${criteriaCount} tiêu chí`}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div style={{ fontSize: 13, color: '#475569', paddingLeft: 20 }}>
                                {ps.originalFileName ? `File đã nộp: ${ps.originalFileName}` : 'Chưa nộp file bài làm'} · {ps.gradingSummary}
                              </div>
                            </button>

                            {isOpen && criteriaCount > 0 && (
                              <div style={{ display: 'grid', gap: 8, padding: 14 }}>
                                {ps.results.map((r) => {
                                  const st = r.status || (r.passed ? 'PASSED' : 'FAILED');
                                  const bg = st === 'PASSED' ? '#f0fdf4' : st === 'PARTIAL' ? '#f0f7ff' : st === 'NEEDS_REVIEW' ? '#eff6ff' : '#fef2f2';
                                  const col = st === 'PASSED' ? '#15803d' : st === 'PARTIAL' ? '#165996' : st === 'NEEDS_REVIEW' ? '#1d4ed8' : '#b91c1c';
                                  return (
                                    <div key={r.id} style={{ padding: '10px 12px', borderRadius: 8, background: bg, fontSize: 13 }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: col }}>
                                        <span>{r.criteriaName} ({st})</span>
                                        <span>{Number(r.scoreEarned || 0).toFixed(2)}/{Number(r.maxScore || 0).toFixed(2)} đ</span>
                                      </div>
                                      <div style={{ fontSize: 12, color: '#475569', marginTop: 3 }}>
                                        {r.expectedValue && <>Mong đợi: <code>{r.expectedValue}</code> · </>}
                                        {r.actualValue && <>Thực tế: <code>{r.actualValue}</code></>}
                                      </div>
                                      {r.feedback && <div style={{ color: '#334155', marginTop: 3 }}>{r.feedback}</div>}
                                      {r.remediationGuide && (
                                        <div style={{ marginTop: 5, padding: '6px 8px', borderRadius: 6, background: '#fff', color: '#134878', border: '1px solid #bae0fd' }}>
                                          <b><i className="fa-solid fa-book-open" /> Hướng dẫn khắc phục:</b> {r.remediationGuide}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Recommended Real Lessons from System */}
            {(data.recommendedLessons || []).length > 0 && (
              <div className="ca-panel" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: '1rem', color: '#92400e' }}>
                  <i className="fa-solid fa-graduation-cap" style={{ marginRight: 8 }} />
                  Đề xuất bài giảng cần ôn tập trong hệ thống
                </h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {data.recommendedLessons.map((l) => (
                    <Link
                      key={l.id}
                      to={`/lessons/${l.id}`}
                      className="btn btn-outline btn-sm"
                      style={{ background: '#ffffff', borderColor: '#f59e0b', color: '#b45309', textDecoration: 'none' }}
                    >
                      <i className="fa-solid fa-play" style={{ marginRight: 6 }} />
                      {l.title}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Chart + Topic Breakdown */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18, marginBottom: 20 }}>
              <div className="ca-panel" style={{ marginBottom: 0 }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Biểu đồ phân tích kết quả</h3>
                <div style={{ height: 220, display: 'flex', justifyContent: 'center' }}>
                  {donutData && <Doughnut data={donutData} options={{ responsive: true, maintainAspectRatio: false }} />}
                </div>
              </div>

              <div className="ca-panel" style={{ marginBottom: 0 }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Kết quả theo từng chủ đề</h3>
                <div style={{ display: 'grid', gap: 12 }}>
                  {(data.topicBreakdown || []).map((t) => (
                    <div key={t.topic}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>
                        <span>{t.topic}</span>
                        <span>{t.correct}/{t.total} ({t.accuracy}%) · {t.level}</span>
                      </div>
                      <div style={{ height: 8, background: '#f1f5f9', borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{ width: `${t.accuracy}%`, height: '100%', background: t.accuracy >= 80 ? '#22c55e' : t.accuracy >= 50 ? '#f59e0b' : '#ef4444' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* AI Competency Analysis (LLM + RAG) */}
            {att.allowAiAnalysis && (
              <div className="ca-panel" style={{ borderColor: '#bae0fd', background: 'linear-gradient(180deg, #f0f7ff 0%, #ffffff 100%)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                  <h3 style={{ margin: 0, color: '#165996', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <i className="fa-solid fa-wand-magic-sparkles" /> AI phân tích năng lực (LLM + RAG)
                  </h3>
                  <button type="button" className="btn btn-primary btn-sm" disabled={aiLoading} onClick={() => triggerAi(Boolean(aiAnalysis))}>
                    <i className={`fa-solid ${aiLoading ? 'fa-spinner fa-spin' : 'fa-sparkles'}`} />{' '}
                    {aiLoading ? 'AI đang phân tích...' : aiAnalysis ? 'Phân tích lại' : 'Phân tích năng lực bằng AI'}
                  </button>
                </div>

                {!aiAnalysis ? (
                  <p style={{ margin: 0, color: '#475569', fontSize: 14 }}>
                    Bấm nút <strong>"Phân tích năng lực bằng AI"</strong> để hệ thống truy xuất nội dung bài giảng liên quan từ cơ sở tri thức RAG và gợi ý lộ trình ôn tập cá nhân hóa cho bạn.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: 16 }}>
                    <div style={{ padding: 14, background: '#fff', borderRadius: 12, border: '1px solid #bae0fd' }}>
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#1d6fb8', marginBottom: 4 }}>Nhận xét tổng quan</div>
                      <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6 }}>{aiAnalysis.overallFeedback}</p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                      <div style={{ padding: 14, background: '#f0fdf4', borderRadius: 12, border: '1px solid #bbf7d0' }}>
                        <div style={{ fontWeight: 700, color: '#15803d', marginBottom: 6 }}>
                          <i className="fa-solid fa-circle-check" /> Kiến thức đã nắm vững
                        </div>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.6 }}>
                          {(aiAnalysis.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                      <div style={{ padding: 14, background: '#fef2f2', borderRadius: 12, border: '1px solid #fecaca' }}>
                        <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: 6 }}>
                          <i className="fa-solid fa-triangle-exclamation" /> Kiến thức cần cải thiện
                        </div>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.6 }}>
                          {(aiAnalysis.weaknesses || []).map((w, i) => <li key={i}>{w}</li>)}
                        </ul>
                      </div>
                    </div>

                    {(aiAnalysis.mistakeExplanations || []).length > 0 && (
                      <div style={{ padding: 14, background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                        <div style={{ fontWeight: 700, marginBottom: 8 }}>Giải thích nguyên nhân trả lời sai</div>
                        {aiAnalysis.mistakeExplanations.map((m, i) => (
                          <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13.5 }}>
                            <strong>{m.topic ? `[${m.topic}] ` : ''}{m.question}</strong>
                            <div style={{ color: '#475569', marginTop: 3 }}>{m.reason}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {(aiAnalysis.recommendedLessons || []).length > 0 && (
                      <div style={{ padding: 14, background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                        <div style={{ fontWeight: 700, marginBottom: 8 }}>
                          <i className="fa-solid fa-book-open" style={{ color: '#2563eb' }} /> Đề xuất bài giảng trong hệ thống
                        </div>
                        <div style={{ display: 'grid', gap: 8 }}>
                          {aiAnalysis.recommendedLessons.map((l) => (
                            <Link key={l.lessonId} to={l.url} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: 10, border: '1px solid #dbeafe', background: '#eff6ff', textDecoration: 'none', color: '#1e3a8a' }}>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 14 }}>{l.title}</div>
                                <div style={{ fontSize: 12, color: '#475569' }}>{l.courseTitle} · {l.reason}</div>
                              </div>
                              <i className="fa-solid fa-arrow-up-right-from-square" />
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    {(aiAnalysis.studyPlan || []).length > 0 && (
                      <div style={{ padding: 14, background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                        <div style={{ fontWeight: 700, marginBottom: 8 }}>
                          <i className="fa-solid fa-route" style={{ color: '#2b84d8' }} /> Lộ trình ôn tập cá nhân hóa
                        </div>
                        <div style={{ display: 'grid', gap: 8 }}>
                          {aiAnalysis.studyPlan.map((sp, i) => (
                            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13.5 }}>
                              <span className="ca-badge ca-badge-orange">Bước {sp.step || i + 1}</span>
                              <div>
                                <strong>{sp.title}</strong> {sp.duration ? `(${sp.duration})` : ''}
                                <div style={{ color: '#475569' }}>{sp.description}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Comparison with Previous Attempts */}
            {(data.previousAttempts || []).length > 1 && (
              <div className="ca-panel">
                <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>So sánh với các lần làm bài trước</h3>
                <div className="ca-table-wrap">
                  <table className="ca-table">
                    <thead>
                      <tr>
                        <th>Lần làm bài</th>
                        <th>Điểm (Thang 10)</th>
                        <th>Thời gian</th>
                        <th>Kết quả</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.previousAttempts.map((p, idx) => (
                        <tr key={p.attemptId} style={{ background: p.isCurrent ? '#f0f7ff' : undefined }}>
                          <td>
                            <Link to={`/assessments/result/${p.attemptId}`} style={{ fontWeight: 700, color: '#0f172a' }}>
                              Lần #{data.previousAttempts.length - idx} {p.isCurrent ? '(Hiện tại)' : ''}
                            </Link>
                          </td>
                          <td><strong>{Number(p.score).toFixed(2)}</strong> / 10</td>
                          <td>{p.durationText}</td>
                          <td>
                            <span className={`ca-badge ${p.passed ? 'ca-badge-green' : 'ca-badge-red'}`}>
                              {p.passed ? 'Đạt' : 'Chưa đạt'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Detailed Answer Review */}
            {data.showAnswers && (data.answers || []).length > 0 && (
              <div className="ca-panel">
                <h3 style={{ margin: '0 0 14px', fontSize: '1.05rem' }}>Xem lại bài làm &amp; Giải thích đáp án</h3>
                <div style={{ display: 'grid', gap: 14 }}>
                  {data.answers.map((ans) => (
                    <div key={ans.orderIndex} style={{ padding: 16, borderRadius: 12, border: `1.5px solid ${ans.isCorrect ? '#bbf7d0' : '#fecaca'}`, background: '#fff' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                          Câu {ans.orderIndex}: {ans.content}
                        </div>
                        <span className={`ca-badge ${ans.isCorrect ? 'ca-badge-green' : ans.answered ? 'ca-badge-red' : 'ca-badge-slate'}`}>
                          {ans.isCorrect ? `Đúng (+${ans.scoreEarned})` : ans.answered ? 'Sai (0đ)' : 'Bỏ trống (0đ)'}
                        </span>
                      </div>

                      {ans.type === 'FILL_IN_BLANK' ? (
                        <div style={{ fontSize: 13.5, display: 'grid', gap: 4 }}>
                          <div>Đáp án của bạn: <strong>{ans.answerText || '(Bỏ trống)'}</strong></div>
                          <div style={{ color: '#15803d' }}>Đáp án đúng: <strong>{ans.correctTextAnswer}</strong></div>
                        </div>
                      ) : ans.type === 'MATCHING' ? (
                        <div style={{ fontSize: 13.5, display: 'grid', gap: 4 }}>
                          {(ans.matchingPairs || []).map((p, i) => (
                            <div key={i} style={{ color: '#15803d' }}>• {p.left} ↔ <strong>{p.right}</strong></div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gap: 6 }}>
                          {(ans.options || []).map((o, i) => {
                            const picked = (ans.selectedOptionIds || []).includes(o.id);
                            return (
                              <div key={o.id} style={{
                                padding: '8px 12px',
                                borderRadius: 8,
                                fontSize: 13.5,
                                border: '1px solid',
                                borderColor: o.isCorrect ? '#22c55e' : picked ? '#ef4444' : '#e2e8f0',
                                background: o.isCorrect ? '#f0fdf4' : picked ? '#fef2f2' : '#fff',
                              }}>
                                <strong>{String.fromCharCode(65 + i)}.</strong> {o.content}{' '}
                                {o.isCorrect && <strong style={{ color: '#15803d' }}> ✓ Đáp án đúng</strong>}
                                {picked && !o.isCorrect && <strong style={{ color: '#dc2626' }}> ✗ Bạn đã chọn</strong>}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {data.showDetailedExplanation && ans.explanation && (
                        <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: '#f8fafc', fontSize: 13, color: '#334155' }}>
                          <strong>Giải thích:</strong> {ans.explanation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom CTA: Continue to Practical Task when passed threshold */}
            {canContinueAssessmentPractical && (
              <div
                className="ca-panel"
                style={{
                  marginTop: 18,
                  padding: '20px 24px',
                  background: '#f0f7ff',
                  border: '1.5px solid #7cc4fa',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 14,
                }}
              >
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                    Đạt ngưỡng Lý thuyết ({computedTheory10.toFixed(2)} / 10 ≥ {passThreshold} / 10)
                  </div>
                  <div style={{ fontSize: 13.5, color: '#475569', marginTop: 3 }}>
                    Chuyển tiếp sang phần làm bài Thực hành để hoàn tất đánh giá năng lực.
                  </div>
                </div>
                <Link
                  to={practicalNextUrl}
                  className="btn btn-primary"
                  style={{ borderRadius: 12, fontWeight: 700, padding: '11px 22px', whiteSpace: 'nowrap' }}
                >
                  Tiếp tục làm bài thực hành <i className="fa-solid fa-arrow-right" style={{ marginLeft: 6 }} />
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}
