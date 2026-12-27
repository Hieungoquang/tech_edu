import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import '../learningpath/LearningPath.css';

const STATUS_META = {
  UNRESOLVED: { label: 'Chưa khắc phục', badge: 'lp-badge-orange' },
  REVIEWING: { label: 'Đang ôn tập', badge: 'lp-badge-blue' },
  RESOLVED: { label: 'Đã khắc phục', badge: 'lp-badge-green' },
  REOPENED: { label: 'Lỗi tái diễn', badge: 'lp-badge-amber' },
};

const PRIORITY_META = {
  HIGH: { label: 'Ưu tiên cao', color: '#dc2626' },
  MEDIUM: { label: 'Ưu tiên vừa', color: '#1d6fb8' },
  LOW: { label: 'Ưu tiên thấp', color: '#64748b' },
};

export default function MistakeNotebookPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const [domain, setDomain] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [priority, setPriority] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  // Detail modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState('evidence'); // evidence | ai | notes
  const [detail, setDetail] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [noteText, setNoteText] = useState('');

  // Review Session modal
  const [sessionModal, setSessionModal] = useState(false);
  const [sessionData, setSessionData] = useState(null);
  const [sessionAnswers, setSessionAnswers] = useState({});
  const [submittingSession, setSubmittingSession] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/mistakes/me', {
        params: { domain, status, priority, search, page, size: 12 },
      });
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải Sổ tay lỗi sai.');
    } finally {
      setLoading(false);
    }
  }, [domain, status, priority, search, page, toast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const openDetail = async (mistakeId) => {
    setDetailOpen(true);
    setDetailTab('evidence');
    try {
      const res = await api.get(`/api/mistakes/${mistakeId}`);
      setDetail(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải chi tiết lỗi.');
    }
  };

  const handleExplainAi = async () => {
    if (!detail?.mistake?.id) return;
    setAiLoading(true);
    try {
      const res = await api.post(`/api/mistakes/${detail.mistake.id}/explain`);
      setDetail((prev) => ({ ...prev, aiExplanation: res.data.explanation }));
      setDetailTab('ai');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể phân tích AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!detail?.mistake?.id || !noteText.trim()) return;
    try {
      await api.post(`/api/mistakes/${detail.mistake.id}/notes`, { content: noteText });
      setNoteText('');
      toast.success('Đã lưu ghi chú.');
      openDetail(detail.mistake.id);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu ghi chú.');
    }
  };

  const handlePushToPath = async () => {
    if (!detail?.mistake?.id) return;
    try {
      const res = await api.post(`/api/mistakes/${detail.mistake.id}/push-to-path`);
      toast.success(res.data?.message || 'Đã gửi đề xuất vào Lộ trình học tập.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể cập nhật lộ trình.');
    }
  };

  const handleStartReview = async () => {
    try {
      const res = await api.post('/api/mistakes/review-sessions', { domain, count: 5 });
      setSessionData(res.data);
      setSessionAnswers({});
      setSessionModal(true);
      loadList();
    } catch (err) {
      toast.warning(err.response?.data?.error || 'Hiện không có lỗi cần ôn tập.');
    }
  };

  const handleSubmitReview = async () => {
    if (!sessionData?.session?.id) return;
    setSubmittingSession(true);
    try {
      const res = await api.post(`/api/mistakes/review-sessions/${sessionData.session.id}/submit`, {
        answers: sessionAnswers,
      });
      setSessionData(res.data);
      toast.success(`Hoàn thành phiên ôn tập: ${res.data.session.correctItems}/${res.data.session.totalItems} câu đúng!`);
      loadList();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể nộp phiên ôn tập.');
    } finally {
      setSubmittingSession(false);
    }
  };

  const stats = data?.stats || {};
  const mistakes = data?.mistakes || [];

  return (
    <MainLayout>
      <div className="lp-wrap">
        {/* Hero Overview Card */}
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
              <i className="fa-solid fa-book-medical" /> Phân tích &amp; Ôn tập thông minh
            </span>
            <h1 className="lp-overview-title">Sổ tay lỗi sai thông minh</h1>
            <p className="lp-overview-desc" style={{ marginTop: 6 }}>
              Tự động tổng hợp lỗi từ trắc nghiệm, thực hành Word/Excel/PowerPoint và lập trình Python/Java kèm giải thích AI + RAG.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', flexShrink: 0 }}>
            <button type="button" className="btn btn-primary" onClick={handleStartReview}>
              <i className="fa-solid fa-play" /> Bắt đầu ôn tập lỗi sai
            </button>
            <Link to="/learning-path" className="btn btn-outline">
              <i className="fa-solid fa-route" /> Lộ trình học tập
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 20 }}>
          {[
            { label: 'Tổng nhóm lỗi', value: stats.totalGroups ?? 0, color: '#0f172a', icon: 'fa-layer-group', bg: '#f1f5f9', ic: '#475569' },
            { label: 'Chưa khắc phục', value: stats.unresolvedCount ?? 0, color: '#dc2626', icon: 'fa-circle-exclamation', bg: '#fef2f2', ic: '#dc2626' },
            { label: 'Đang ôn tập', value: stats.reviewingCount ?? 0, color: '#2563eb', icon: 'fa-rotate', bg: '#eff6ff', ic: '#2563eb' },
            { label: 'Đã khắc phục', value: stats.resolvedCount ?? 0, color: '#16a34a', icon: 'fa-circle-check', bg: '#f0fdf4', ic: '#16a34a' },
          ].map((k) => (
            <div
              key={k.label}
              className="lp-card"
              style={{ marginBottom: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 18px' }}
            >
              <div>
                <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>{k.label}</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: k.color, marginTop: 4, lineHeight: 1.1 }}>{k.value}</div>
              </div>
              <span
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: k.bg,
                  color: k.ic,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                  flexShrink: 0,
                }}
              >
                <i className={`fa-solid ${k.icon}`} />
              </span>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="lp-card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 18, padding: '14px 16px' }}>
          <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 200 }}>
            <i
              className="fa-solid fa-magnifying-glass"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: 13 }}
            />
            <input
              className="lp-form-control"
              style={{ width: '100%', paddingLeft: 34 }}
              placeholder="Tìm theo tên kiến thức..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            />
          </div>
          <select className="lp-form-control" style={{ maxWidth: 185 }} value={domain} onChange={(e) => { setDomain(e.target.value); setPage(0); }}>
            <option value="ALL">Tất cả lĩnh vực</option>
            <option value="THEORY">Lý thuyết</option>
            <option value="OFFICE_WORD">Word</option>
            <option value="OFFICE_EXCEL">Excel</option>
            <option value="OFFICE_POWERPOINT">PowerPoint</option>
            <option value="CODING">Lập trình</option>
          </select>
          <select className="lp-form-control" style={{ maxWidth: 180 }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
            <option value="ALL">Tất cả trạng thái</option>
            <option value="UNRESOLVED">Chưa khắc phục</option>
            <option value="REVIEWING">Đang ôn tập</option>
            <option value="RESOLVED">Đã khắc phục</option>
            <option value="REOPENED">Lỗi tái diễn</option>
          </select>
          <select className="lp-form-control" style={{ maxWidth: 170 }} value={priority} onChange={(e) => { setPriority(e.target.value); setPage(0); }}>
            <option value="ALL">Mọi mức ưu tiên</option>
            <option value="HIGH">Ưu tiên cao</option>
            <option value="MEDIUM">Ưu tiên vừa</option>
            <option value="LOW">Ưu tiên thấp</option>
          </select>
        </div>

        {/* Mistake Cards — 2-Column Responsive Grid */}
        {loading ? (
          <div className="lp-card" style={{ textAlign: 'center', padding: 40 }}>Đang tải danh sách lỗi sai...</div>
        ) : mistakes.length === 0 ? (
          <div className="lp-card" style={{ textAlign: 'center', padding: 48, color: '#64748b' }}>
            <i className="fa-regular fa-face-smile" style={{ fontSize: 32, color: '#94a3b8', marginBottom: 10 }} />
            <div style={{ fontWeight: 700, color: '#334155', marginBottom: 4 }}>Chưa ghi nhận lỗi sai nào theo bộ lọc hiện tại</div>
            <div style={{ fontSize: 13 }}>Thử thay đổi bộ lọc hoặc hoàn thành thêm bài luyện tập/đánh giá.</div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(420px, 1fr))', gap: 14 }}>
            {mistakes.map((m) => {
              const stMeta = STATUS_META[m.status] || STATUS_META.UNRESOLVED;
              const prMeta = PRIORITY_META[m.priority] || PRIORITY_META.MEDIUM;
              const accentBorder =
                m.status === 'RESOLVED' ? '#16a34a' : m.status === 'REVIEWING' ? '#2563eb' : '#ef4444';
              return (
                <div
                  key={m.id}
                  className="lp-card"
                  style={{
                    marginBottom: 0,
                    cursor: 'pointer',
                    borderLeft: `4px solid ${accentBorder}`,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '16px 18px',
                  }}
                  onClick={() => openDetail(m.id)}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                      <span className={`lp-badge ${stMeta.badge}`}>{stMeta.label}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: prMeta.color }}>{prMeta.label}</span>
                    </div>
                    <div style={{ fontSize: 15.5, fontWeight: 700, color: '#0f172a', lineHeight: 1.4, marginBottom: 4 }}>
                      {m.title}
                    </div>
                    {m.shortDescription && (
                      <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5 }}>{m.shortDescription}</div>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      paddingTop: 10,
                      borderTop: '1px solid #f1f5f9',
                      fontSize: 12.5,
                      color: '#64748b',
                    }}
                  >
                    <span>
                      <i className="fa-regular fa-folder" style={{ marginRight: 5 }} />
                      {m.subjectName} · Xuất hiện <strong style={{ color: '#0f172a' }}>{m.occurrenceCount}</strong> lần
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ padding: '5px 12px', fontSize: 12.5 }}
                    >
                      Chi tiết <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4, fontSize: 11 }} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Detail Modal */}
        {detailOpen && detail && (
          <div className="lp-modal-backdrop" onClick={() => setDetailOpen(false)}>
            <div className="lp-modal" style={{ maxWidth: 820, padding: 24 }} onClick={(e) => e.stopPropagation()}>
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, paddingBottom: 14, borderBottom: '1px solid #e2e8f0', marginBottom: 14 }}>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: 18.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.35 }}>
                    {detail.mistake.title}
                  </h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 12.5, color: '#64748b', marginTop: 6 }}>
                    <span className="lp-badge lp-badge-orange" style={{ fontSize: 11.5 }}>{detail.mistake.subjectName}</span>
                    <span>Xuất hiện <strong>{detail.mistake.occurrenceCount}</strong> lần</span>
                    <span>·</span>
                    <span>Chuỗi đúng ôn tập: <strong>{detail.mistake.correctReviewStreak || 0}/2</strong></span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailOpen(false)}
                  aria-label="Đóng"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    border: '1px solid #e2e8f0',
                    background: '#fff',
                    color: '#64748b',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>

              {/* Toolbar: Tabs (left) & Actions (right) */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                <div
                  role="tablist"
                  style={{
                    display: 'inline-flex',
                    gap: 4,
                    padding: 4,
                    borderRadius: 10,
                    background: '#f1f5f9',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  {[
                    { key: 'evidence', label: `Bằng chứng (${(detail.evidences || []).length})` },
                    { key: 'ai', label: 'Giải thích AI + RAG' },
                    { key: 'notes', label: 'Ghi chú & Lịch sử' },
                  ].map((tab) => {
                    const active = detailTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setDetailTab(tab.key)}
                        style={{
                          border: 'none',
                          borderRadius: 7,
                          padding: '7px 13px',
                          fontSize: 13,
                          fontWeight: active ? 700 : 600,
                          cursor: 'pointer',
                          background: active ? '#2b84d8' : 'transparent',
                          color: active ? '#ffffff' : '#475569',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={aiLoading}
                    onClick={handleExplainAi}
                    style={{ fontSize: 13, padding: '7px 13px' }}
                  >
                    <i className={`fa-solid ${aiLoading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />{' '}
                    {aiLoading ? 'Đang phân tích...' : 'Phân tích AI'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handlePushToPath}
                    style={{ fontSize: 13, padding: '7px 13px' }}
                  >
                    <i className="fa-solid fa-plus" style={{ marginRight: 4 }} /> Đưa vào lộ trình
                  </button>
                </div>
              </div>

              {detailTab === 'evidence' && (
                <div style={{ display: 'grid', gap: 10, maxHeight: 360, overflowY: 'auto', paddingRight: 2 }}>
                  {(detail.evidences || []).map((ev, idx) => (
                    <div
                      key={ev.id}
                      style={{
                        padding: '12px 14px',
                        border: '1px solid #e2e8f0',
                        borderLeft: '3.5px solid #2b84d8',
                        borderRadius: 10,
                        background: '#f8fafc',
                        fontSize: 13.5,
                        lineHeight: 1.6,
                        display: 'grid',
                        gap: 4,
                      }}
                    >
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        Lần ghi nhận #{idx + 1}
                      </div>
                      {ev.questionContent && <div><strong>Câu hỏi:</strong> {ev.questionContent}</div>}
                      {ev.selectedAnswer && <div><strong>Bạn chọn:</strong> <span style={{ color: '#dc2626' }}>{ev.selectedAnswer}</span></div>}
                      {ev.correctAnswer && <div><strong>Đáp án đúng:</strong> <span style={{ color: '#16a34a' }}>{ev.correctAnswer}</span></div>}
                      {ev.criterionName && <div><strong>Tiêu chí:</strong> {ev.criterionName}</div>}
                      {ev.expectedValue && <div><strong>Mong đợi:</strong> {ev.expectedValue}</div>}
                      {ev.actualValue && <div><strong>Thực tế:</strong> <span style={{ color: '#dc2626', fontWeight: 600 }}>{ev.actualValue}</span></div>}
                      {ev.sanitizedErrorMessage && <div><strong>Lỗi code:</strong> <code>{ev.sanitizedErrorMessage}</code></div>}
                      {ev.failedPublicTestCase && <div><strong>Test case công khai:</strong> {ev.failedPublicTestCase}</div>}
                    </div>
                  ))}
                </div>
              )}

              {detailTab === 'ai' && (
                <div>
                  {!detail.aiExplanation ? (
                    <div
                      style={{
                        textAlign: 'center',
                        padding: '32px 20px',
                        borderRadius: 12,
                        border: '1px dashed #cbd5e1',
                        background: '#f8fafc',
                        color: '#64748b',
                      }}
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" style={{ fontSize: 26, color: '#2b84d8', marginBottom: 10 }} />
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                        Chưa có phân tích AI cho lỗi này
                      </div>
                      <div style={{ fontSize: 13, marginBottom: 14 }}>
                        Nhấn nút bên dưới để AI tổng hợp nguyên nhân từ bằng chứng chấm bài và giáo trình RAG.
                      </div>
                      <button type="button" className="btn btn-primary btn-sm" disabled={aiLoading} onClick={handleExplainAi}>
                        <i className={`fa-solid ${aiLoading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />{' '}
                        {aiLoading ? 'Đang phân tích...' : 'Phân tích AI ngay'}
                      </button>
                    </div>
                  ) : (() => {
                    const ai = detail.aiExplanation;
                    const rawGuide = String(ai.remediationGuide || '').trim();
                    // Tách các bước đánh số "1. ... 2. ... 3. ..." thành danh sách từng bước gọn gàng
                    const guideSteps = rawGuide
                      ? rawGuide
                          .split(/(?=(?:^|\s)\d+\.\s)/)
                          .map((s) => s.replace(/^\s*\d+\.\s*/, '').trim())
                          .filter(Boolean)
                      : [];
                    return (
                      <div style={{ display: 'grid', gap: 12, maxHeight: 420, overflowY: 'auto', paddingRight: 2 }}>
                        {/* Summary Banner */}
                        <div
                          style={{
                            padding: '14px 16px',
                            borderRadius: 12,
                            background: 'linear-gradient(135deg, #f0f7ff 0%, #e0effe 100%)',
                            border: '1px solid #bae0fd',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 800, color: '#1d6fb8', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 }}>
                            <i className="fa-solid fa-sparkles" />
                            <span>Tóm tắt phân tích AI + RAG</span>
                          </div>
                          <div style={{ fontSize: 13.8, color: '#0f172a', lineHeight: 1.6, fontWeight: 500 }}>
                            {ai.summaryText}
                          </div>
                        </div>

                        {/* 2-Column Cause & Hypothesis */}
                        {(ai.verifiedCause || ai.aiHypothesis) && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                            {ai.verifiedCause && (
                              <div
                                style={{
                                  padding: '13px 15px',
                                  borderRadius: 12,
                                  background: '#fff',
                                  border: '1px solid #fecaca',
                                  borderTop: '3px solid #ef4444',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 700, color: '#b91c1c', marginBottom: 6 }}>
                                  <i className="fa-solid fa-circle-exclamation" />
                                  <span>Nguyên nhân đã kiểm chứng</span>
                                </div>
                                <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.6 }}>
                                  {ai.verifiedCause}
                                </div>
                              </div>
                            )}

                            {ai.aiHypothesis && (
                              <div
                                style={{
                                  padding: '13px 15px',
                                  borderRadius: 12,
                                  background: '#fff',
                                  border: '1px solid #ddd6fe',
                                  borderTop: '3px solid #7c3aed',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 700, color: '#6d28d9', marginBottom: 6 }}>
                                  <i className="fa-solid fa-wand-magic-sparkles" />
                                  <span>Nhận định bổ sung (AI)</span>
                                </div>
                                <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.6 }}>
                                  {ai.aiHypothesis}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Remediation Guide Steps */}
                        {rawGuide && (
                          <div
                            style={{
                              padding: '14px 16px',
                              borderRadius: 12,
                              background: '#f0fdf4',
                              border: '1px solid #bbf7d0',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 800, color: '#15803d', marginBottom: 10 }}>
                              <i className="fa-solid fa-list-check" />
                              <span>Hướng dẫn khắc phục từng bước</span>
                            </div>
                            {guideSteps.length > 1 ? (
                              <div style={{ display: 'grid', gap: 8 }}>
                                {guideSteps.map((stepText, idx) => (
                                  <div
                                    key={idx}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'flex-start',
                                      gap: 10,
                                      padding: '8px 10px',
                                      borderRadius: 8,
                                      background: '#ffffff',
                                      border: '1px solid #dcfce7',
                                    }}
                                  >
                                    <span
                                      style={{
                                        minWidth: 22,
                                        height: 22,
                                        borderRadius: 999,
                                        background: '#16a34a',
                                        color: '#fff',
                                        fontSize: 11.5,
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        marginTop: 1,
                                        flexShrink: 0,
                                      }}
                                    >
                                      {idx + 1}
                                    </span>
                                    <span style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.55 }}>{stepText}</span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.6 }}>{rawGuide}</div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {detailTab === 'notes' && (
                <div style={{ display: 'grid', gap: 10 }}>
                  <form onSubmit={handleAddNote} style={{ display: 'flex', gap: 8 }}>
                    <input className="lp-form-control" placeholder="Thêm ghi chú cá nhân..." value={noteText} onChange={(e) => setNoteText(e.target.value)} />
                    <button type="submit" className="btn btn-primary btn-sm">Lưu</button>
                  </form>
                  {(detail.notes || []).map((n) => (
                    <div key={n.id} style={{ padding: 10, border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13 }}>{n.content}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Review Session Modal */}
        {sessionModal && sessionData && (
          <div className="lp-modal-backdrop" onClick={() => setSessionModal(false)}>
            <div className="lp-modal" style={{ maxWidth: 740 }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800 }}>{sessionData.session.title}</h3>
              {sessionData.session.status === 'COMPLETED' ? (
                <div style={{ padding: 16, borderRadius: 12, background: '#f0fdf4', border: '1px solid #bbf7d0', marginBottom: 14 }}>
                  <strong>Kết quả ôn tập:</strong> {sessionData.session.correctItems}/{sessionData.session.totalItems} câu đúng ·{' '}
                  Đã khắc phục thêm <strong>{sessionData.session.resolvedMistakesCount}</strong> lỗi sai!
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 14, maxHeight: 420, overflowY: 'auto', marginBottom: 14 }}>
                  {(sessionData.items || []).map((it, idx) => {
                    let opts = [];
                    try { opts = JSON.parse(it.optionsJson || '[]'); } catch { opts = []; }
                    return (
                      <div key={it.id} style={{ padding: 12, border: '1px solid #e2e8f0', borderRadius: 10 }}>
                        <div style={{ fontWeight: 700, marginBottom: 6 }}>Câu {idx + 1}: {it.promptSnapshot}</div>
                        {opts.length > 0 ? (
                          <div style={{ display: 'grid', gap: 6 }}>
                            {opts.map((o) => (
                              <label key={o.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5, cursor: 'pointer' }}>
                                <input
                                  type="radio"
                                  name={`item_${it.id}`}
                                  checked={String(sessionAnswers[it.id] || '') === String(o.id)}
                                  onChange={() => setSessionAnswers((p) => ({ ...p, [it.id]: String(o.id) }))}
                                />
                                <span>{o.content}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <input
                            className="lp-form-control"
                            placeholder="Nhập câu trả lời hoặc gõ COMPLETED sau khi tự luyện tập..."
                            value={sessionAnswers[it.id] || ''}
                            onChange={(e) => setSessionAnswers((p) => ({ ...p, [it.id]: e.target.value }))}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setSessionModal(false)}>Đóng</button>
                {sessionData.session.status !== 'COMPLETED' && (
                  <button type="button" className="btn btn-primary" disabled={submittingSession} onClick={handleSubmitReview}>
                    {submittingSession ? 'Đang chấm...' : 'Nộp phiên ôn tập'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
