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
        <div className="lp-hero">
          <div>
            <span className="lp-badge lp-badge-orange" style={{ marginBottom: 8 }}>
              <i className="fa-solid fa-book-medical" /> Phân tích &amp; Ôn tập thông minh
            </span>
            <h1 className="lp-hero-title">Sổ tay lỗi sai thông minh</h1>
            <p className="lp-hero-sub">
              Tự động tổng hợp lỗi từ trắc nghiệm, thực hành Word/Excel/PowerPoint và lập trình Python/Java kèm giải thích AI + RAG.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={handleStartReview}>
              <i className="fa-solid fa-play" /> Bắt đầu ôn tập lỗi sai
            </button>
            <Link to="/learning-path" className="btn btn-outline">
              <i className="fa-solid fa-route" /> Lộ trình học tập
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 14, marginBottom: 20 }}>
          <div className="lp-card" style={{ marginBottom: 0 }}>
            <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Tổng nhóm lỗi</div>
            <div style={{ fontSize: 26, fontWeight: 800 }}>{stats.totalGroups ?? 0}</div>
          </div>
          <div className="lp-card" style={{ marginBottom: 0 }}>
            <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Chưa khắc phục</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#1d6fb8' }}>{stats.unresolvedCount ?? 0}</div>
          </div>
          <div className="lp-card" style={{ marginBottom: 0 }}>
            <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Đang ôn tập</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#2563eb' }}>{stats.reviewingCount ?? 0}</div>
          </div>
          <div className="lp-card" style={{ marginBottom: 0 }}>
            <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Đã khắc phục</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#16a34a' }}>{stats.resolvedCount ?? 0}</div>
          </div>
        </div>

        {/* Filters */}
        <div className="lp-card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input className="lp-form-control" style={{ flex: 1, minWidth: 200 }} placeholder="Tìm theo tên kiến thức..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
          <select className="lp-form-control" style={{ maxWidth: 190 }} value={domain} onChange={(e) => { setDomain(e.target.value); setPage(0); }}>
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

        {/* Mistake Cards */}
        {loading ? (
          <div className="lp-card" style={{ textAlign: 'center', padding: 40 }}>Đang tải danh sách lỗi sai...</div>
        ) : mistakes.length === 0 ? (
          <div className="lp-card" style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
            Chưa ghi nhận lỗi sai nào theo bộ lọc hiện tại.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {mistakes.map((m) => {
              const stMeta = STATUS_META[m.status] || STATUS_META.UNRESOLVED;
              const prMeta = PRIORITY_META[m.priority] || PRIORITY_META.MEDIUM;
              return (
                <div key={m.id} className="lp-card" style={{ marginBottom: 0, cursor: 'pointer' }} onClick={() => openDetail(m.id)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                        <strong style={{ fontSize: 15.5, color: '#0f172a' }}>{m.title}</strong>
                        <span className={`lp-badge ${stMeta.badge}`}>{stMeta.label}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: prMeta.color }}>{prMeta.label}</span>
                      </div>
                      <div style={{ fontSize: 13, color: '#475569' }}>{m.shortDescription}</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                        {m.subjectName} · Xuất hiện <strong>{m.occurrenceCount}</strong> lần
                      </div>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm">Chi tiết</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Detail Modal */}
        {detailOpen && detail && (
          <div className="lp-modal-backdrop" onClick={() => setDetailOpen(false)}>
            <div className="lp-modal" style={{ maxWidth: 780 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18.5, fontWeight: 800 }}>{detail.mistake.title}</h3>
                  <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                    {detail.mistake.subjectName} · Xuất hiện {detail.mistake.occurrenceCount} lần · Chuỗi đúng ôn tập: {detail.mistake.correctReviewStreak || 0}/2
                  </div>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setDetailOpen(false)}>Đóng</button>
              </div>

              <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                <button type="button" className={`btn btn-sm ${detailTab === 'evidence' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setDetailTab('evidence')}>
                  Bằng chứng ({(detail.evidences || []).length})
                </button>
                <button type="button" className={`btn btn-sm ${detailTab === 'ai' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setDetailTab('ai')}>
                  Giải thích AI + RAG
                </button>
                <button type="button" className={`btn btn-sm ${detailTab === 'notes' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setDetailTab('notes')}>
                  Ghi chú &amp; Lịch sử
                </button>
                <button type="button" className="btn btn-outline btn-sm" disabled={aiLoading} onClick={handleExplainAi}>
                  <i className="fa-solid fa-wand-magic-sparkles" /> {aiLoading ? 'Đang giải thích...' : 'Phân tích AI'}
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={handlePushToPath}>
                  + Đưa vào lộ trình
                </button>
              </div>

              {detailTab === 'evidence' && (
                <div style={{ display: 'grid', gap: 10, maxHeight: 340, overflowY: 'auto' }}>
                  {(detail.evidences || []).map((ev) => (
                    <div key={ev.id} style={{ padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, background: '#f8fafc', fontSize: 13 }}>
                      {ev.questionContent && <div><strong>Câu hỏi:</strong> {ev.questionContent}</div>}
                      {ev.selectedAnswer && <div><strong>Bạn chọn:</strong> {ev.selectedAnswer}</div>}
                      {ev.correctAnswer && <div><strong>Đáp án đúng:</strong> {ev.correctAnswer}</div>}
                      {ev.criterionName && <div><strong>Tiêu chí:</strong> {ev.criterionName}</div>}
                      {ev.expectedValue && <div><strong>Mong đợi:</strong> {ev.expectedValue}</div>}
                      {ev.actualValue && <div><strong>Thực tế:</strong> {ev.actualValue}</div>}
                      {ev.sanitizedErrorMessage && <div><strong>Lỗi code:</strong> <code>{ev.sanitizedErrorMessage}</code></div>}
                      {ev.failedPublicTestCase && <div><strong>Test case công khai:</strong> {ev.failedPublicTestCase}</div>}
                    </div>
                  ))}
                </div>
              )}

              {detailTab === 'ai' && (
                <div>
                  {!detail.aiExplanation ? (
                    <div style={{ color: '#64748b', fontSize: 13.5 }}>Nhấn "Phân tích AI" ở trên để tạo giải thích chi tiết từ dữ liệu chấm và giáo trình RAG.</div>
                  ) : (
                    <div style={{ display: 'grid', gap: 10, fontSize: 13.5 }}>
                      <div style={{ padding: 12, borderRadius: 10, background: '#f0f7ff', border: '1px solid #bae0fd' }}>
                        <strong>Tóm tắt:</strong> {detail.aiExplanation.summaryText}
                      </div>
                      {detail.aiExplanation.verifiedCause && (
                        <div><strong>Nguyên nhân đã kiểm chứng:</strong> {detail.aiExplanation.verifiedCause}</div>
                      )}
                      {detail.aiExplanation.aiHypothesis && (
                        <div><strong>Nhận định bổ sung (AI):</strong> {detail.aiExplanation.aiHypothesis}</div>
                      )}
                      {detail.aiExplanation.remediationGuide && (
                        <div><strong>Hướng dẫn khắc phục:</strong> {detail.aiExplanation.remediationGuide}</div>
                      )}
                    </div>
                  )}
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
