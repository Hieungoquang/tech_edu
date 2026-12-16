import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from '../../components/dashboard/DashboardUI';
import '../../components/dashboard/dashboard.css';

const RESULT_STATUS_META = {
  PASSED: { label: 'Đạt yêu cầu', bg: '#ECFDF5', color: '#15803D', icon: 'fa-circle-check' },
  PARTIAL: { label: 'Đạt một phần', bg: '#F0F7FF', color: '#165996', icon: 'fa-circle-half-stroke' },
  FAILED: { label: 'Chưa đạt', bg: '#FEF2F2', color: '#B91C1C', icon: 'fa-circle-xmark' },
  NEEDS_REVIEW: { label: 'Chờ GV đánh giá', bg: '#EFF6FF', color: '#1D4ED8', icon: 'fa-user-clock' },
  UNSUPPORTED: { label: 'Chưa hỗ trợ tự động', bg: '#F8FAFC', color: '#475569', icon: 'fa-circle-question' },
  ERROR: { label: 'Lỗi kiểm tra', bg: '#FEF2F2', color: '#991B1B', icon: 'fa-triangle-exclamation' },
};

export default function PracticeTaskDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [task, setTask] = useState(null);
  const [history, setHistory] = useState([]);

  const [selectedFile, setSelectedFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [gradingResult, setGradingResult] = useState(null);
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/api/web/practice/tasks/${id}`);
      if (res.data?.success) {
        setTask(res.data.task);
        setHistory(res.data.history || []);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Không thể tải chi tiết bài thực hành.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleFilePick = (file) => {
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const reqExt = task?.acceptedExtensions || '.docx';
    if (!file.name.toLowerCase().endsWith(reqExt.toLowerCase())) {
      toast.error(`Bài thực hành ${task?.skill || ''} chỉ chấp nhận định dạng ${reqExt.toUpperCase()}.`);
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('Vui lòng chọn tệp bài làm trước khi nộp.');
      return;
    }
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn nộp tệp "${selectedFile.name}" để hệ thống chấm điểm?`,
      'Xác nhận nộp bài thực hành'
    );
    if (!ok) return;

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      const res = await api.post(`/api/web/practice/tasks/${id}/submit`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setGradingResult(res.data);
      toast.success(`Đã chấm bài xong: ${Number(res.data.score10 || 0).toFixed(1)}/10 điểm!`);
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi nộp và chấm bài thực hành.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MainLayout>
      <div style={{ background: '#F3F7FA', minHeight: '82vh', padding: '24px 0 56px', fontFamily: 'var(--td-font)' }}>
        <div className="container" style={{ maxWidth: 1180 }}>
          <div style={{ marginBottom: 16 }}>
            <Link to="/practice" style={{ fontSize: 13.5, fontWeight: 600, color: '#475569', textDecoration: 'none' }}>
              <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} />
              Quay lại Trung tâm luyện tập
            </Link>
          </div>

          {loading ? (
            <LoadingSkeleton cards={3} rows={4} />
          ) : error || !task ? (
            <ErrorState message={error || 'Không tìm thấy bài thực hành.'} onRetry={loadDetail} />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.65fr) minmax(300px, 1fr)', gap: 20, alignItems: 'start' }}>
              {/* Left Column: Info, Objectives, Instructions, Criteria */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div className="td-card" style={{ padding: 22 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                    <StatusBadge tone="primary">{task.subjectName}</StatusBadge>
                    <StatusBadge tone="info"><i className="fa-regular fa-clock" /> {task.estimatedMinutes} phút</StatusBadge>
                    <StatusBadge tone="neutral">Thang điểm 10</StatusBadge>
                    {task.maxAttempts && (
                      <StatusBadge tone="warning">
                        Lượt nộp: {task.attemptsUsed || 0}/{task.maxAttempts}
                      </StatusBadge>
                    )}
                  </div>
                  <h1 style={{ margin: '0 0 8px', fontSize: 23, fontWeight: 800, color: '#172B3A' }}>{task.title}</h1>
                  {task.description && (
                    <p style={{ margin: 0, fontSize: 14, color: '#475569', lineHeight: 1.6 }}>{task.description}</p>
                  )}

                  {(task.instructionFileUrl || task.templateFileUrl) && (
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16, paddingTop: 14, borderTop: '1px solid #E2E8F0' }}>
                      {task.instructionFileUrl && (
                        <a href={task.instructionFileUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline">
                          <i className="fa-solid fa-file-pdf" style={{ color: '#DC2626', marginRight: 6 }} />
                          Tải đề bài ({task.instructionFileName || 'PDF'})
                        </a>
                      )}
                      {task.instructionFileUrl && String(task.instructionFileName || '').toLowerCase().endsWith('.pdf') && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setShowPdfPreview((v) => !v)}
                        >
                          <i className="fa-regular fa-eye" style={{ marginRight: 6 }} />
                          {showPdfPreview ? 'Ẩn xem trước đề' : 'Xem trước đề PDF'}
                        </button>
                      )}
                      {task.templateFileUrl && (
                        <a href={task.templateFileUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline">
                          <i className="fa-solid fa-download" style={{ color: '#2563EB', marginRight: 6 }} />
                          Tải tệp mẫu ({task.templateFileName || 'Template'})
                        </a>
                      )}
                    </div>
                  )}

                  {showPdfPreview && task.instructionFileUrl && (
                    <div style={{ marginTop: 14, borderRadius: 10, overflow: 'hidden', border: '1px solid #E2E8F0' }}>
                      <iframe
                        title="Xem trước đề bài PDF"
                        src={task.instructionFileUrl}
                        style={{ width: '100%', height: 480, border: 'none' }}
                      />
                    </div>
                  )}
                </div>

                {/* Objectives */}
                <div className="td-card">
                  <div className="td-card-header">
                    <h3><i className="fa-solid fa-flag-checkered" style={{ color: '#2563EB' }} /> Mục tiêu thực hành</h3>
                  </div>
                  <div className="td-card-body">
                    <div style={{ fontSize: 14, color: '#172B3A', lineHeight: 1.65 }}>
                      {task.description
                        ? task.description
                        : `Hoàn thành thành thạo các thao tác thực hành ${task.subjectName || 'Tin học'} theo chuẩn đầu ra, đạt tối thiểu 5.0/10 điểm qua hệ thống chấm điểm tự động.`}
                    </div>
                  </div>
                </div>

                {/* Requirements */}
                <div className="td-card">
                  <div className="td-card-header">
                    <h3><i className="fa-solid fa-bullseye" style={{ color: '#2B84D8' }} /> Yêu cầu thực hiện</h3>
                  </div>
                  <div className="td-card-body">
                    <div style={{ whiteSpace: 'pre-wrap', fontSize: 14, color: '#172B3A', lineHeight: 1.7 }}>
                      {task.instructionText || task.description || 'Thực hiện đầy đủ các tiêu chí chấm điểm bên dưới và nộp tệp bài làm để hệ thống chấm tự động.'}
                    </div>
                  </div>
                </div>

                {/* Grading Criteria */}
                <div className="td-card">
                  <div className="td-card-header">
                    <h3><i className="fa-solid fa-list-check" style={{ color: '#16A34A' }} /> Tiêu chí chấm điểm (Thang 10)</h3>
                  </div>
                  <div className="td-card-body" style={{ padding: 0 }}>
                    {(!task.criteria || task.criteria.length === 0) ? (
                      <EmptyState icon="fa-clipboard-list" title="Chấm điểm tổng hợp bởi AI" description="Hệ thống sẽ đánh giá toàn diện định dạng, công thức và nội dung bài làm theo yêu cầu đề bài." />
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        {task.criteria.map((c, idx) => (
                          <div key={c.id || idx} style={{ padding: '12px 20px', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13.5, color: '#172B3A' }}>{idx + 1}. {c.name}</div>
                              {c.description && <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 2 }}>{c.description}</div>}
                            </div>
                            <StatusBadge tone="primary">{Number(c.score10 || 0).toFixed(1)} đ</StatusBadge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Upload, Submit, Result & History */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div className="td-card">
                  <div className="td-card-header">
                    <h3><i className="fa-solid fa-cloud-arrow-up" style={{ color: '#2B84D8' }} /> Nộp bài thực hành</h3>
                  </div>
                  <div className="td-card-body">
                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <label
                        style={{
                          border: '2px dashed #CBD5E1',
                          borderRadius: 12,
                          padding: 22,
                          textAlign: 'center',
                          cursor: 'pointer',
                          background: selectedFile ? '#F0F7FF' : '#F8FAFC',
                          borderColor: selectedFile ? '#2B84D8' : '#CBD5E1',
                        }}
                      >
                        <input
                          type="file"
                          accept={task.acceptedExtensions || '.docx'}
                          style={{ display: 'none' }}
                          onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                        />
                        <i className="fa-solid fa-file-arrow-up" style={{ fontSize: 28, color: '#2B84D8', marginBottom: 8 }} />
                        <div style={{ fontWeight: 700, fontSize: 13.5, color: '#172B3A' }}>
                          {selectedFile ? selectedFile.name : 'Chọn tệp bài làm của bạn'}
                        </div>
                        <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                          Hỗ trợ: {task.acceptedExtensions || '.docx, .xlsx, .pptx'} (tối đa 15MB)
                        </div>
                      </label>

                      <button type="submit" className="btn btn-primary" disabled={submitting || !selectedFile} style={{ width: '100%', justifyContent: 'center' }}>
                        {submitting ? (
                          <><i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 6 }} />Đang chấm bài tự động...</>
                        ) : (
                          <><i className="fa-solid fa-paper-plane" style={{ marginRight: 6 }} />Nộp bài &amp; Chấm điểm</>
                        )}
                      </button>
                    </form>
                  </div>
                </div>

                {/* Grading Result & AI Feedback */}
                {gradingResult && (
                  <div className="td-card" style={{ borderColor: gradingResult.passed ? '#86EFAC' : '#FECACA' }}>
                    <div className="td-card-header" style={{ background: gradingResult.passed ? '#ECFDF5' : '#FEF2F2' }}>
                      <h3>
                        <i className={`fa-solid ${gradingResult.passed ? 'fa-circle-check' : 'fa-circle-xmark'}`} style={{ color: gradingResult.passed ? '#16A34A' : '#DC2626' }} />
                        Kết quả chấm điểm
                      </h3>
                      <StatusBadge tone={gradingResult.passed ? 'success' : 'error'}>
                        {Number(gradingResult.score10 || 0).toFixed(1)} / 10 điểm
                      </StatusBadge>
                    </div>
                    <div className="td-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
                        <span style={{ padding: '3px 8px', borderRadius: 999, background: '#ECFDF5', color: '#15803D', fontWeight: 700 }}>
                          Đạt: {gradingResult.passedCount ?? 0}
                        </span>
                        <span style={{ padding: '3px 8px', borderRadius: 999, background: '#F0F7FF', color: '#165996', fontWeight: 700 }}>
                          Một phần: {gradingResult.partialCount ?? 0}
                        </span>
                        <span style={{ padding: '3px 8px', borderRadius: 999, background: '#FEF2F2', color: '#B91C1C', fontWeight: 700 }}>
                          Chưa đạt: {gradingResult.failedCount ?? 0}
                        </span>
                        {(gradingResult.needsReviewCount ?? 0) > 0 && (
                          <span style={{ padding: '3px 8px', borderRadius: 999, background: '#EFF6FF', color: '#1D4ED8', fontWeight: 700 }}>
                            Chờ GV duyệt: {gradingResult.needsReviewCount}
                          </span>
                        )}
                      </div>

                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Nhận xét của hệ thống &amp; AI</div>
                        <div style={{ fontSize: 13.5, color: '#172B3A', lineHeight: 1.55 }}>{gradingResult.aiFeedback}</div>
                      </div>

                      {Array.isArray(gradingResult.criteriaResults) && gradingResult.criteriaResults.length > 0 && (
                        <div>
                          <div style={{ fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 6 }}>Chi tiết từng tiêu chí</div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {gradingResult.criteriaResults.map((cr, idx) => {
                              const stKey = cr.status || (cr.passed ? 'PASSED' : 'FAILED');
                              const meta = RESULT_STATUS_META[stKey] || RESULT_STATUS_META.FAILED;
                              return (
                                <div key={idx} style={{ padding: '10px 12px', borderRadius: 10, background: meta.bg, fontSize: 12.5 }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontWeight: 700, color: meta.color }}>
                                    <span>
                                      <i className={`fa-solid ${meta.icon}`} style={{ marginRight: 6 }} />
                                      {cr.name}
                                    </span>
                                    <span>{Number(cr.earnedScore10 || 0).toFixed(2)}/{Number(cr.maxScore10 || 0).toFixed(2)} đ</span>
                                  </div>
                                  <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                                    <span>Trạng thái: <b>{meta.label}</b></span>
                                    {cr.expectedValue && <span>Mong đợi: <code>{cr.expectedValue}</code></span>}
                                    {cr.actualValue && <span>Thực tế: <code>{cr.actualValue}</code></span>}
                                  </div>
                                  {cr.message && <div style={{ color: '#334155', marginTop: 4 }}>{cr.message}</div>}
                                  {cr.remediationGuide && (
                                    <div style={{ marginTop: 6, padding: '6px 8px', borderRadius: 6, background: '#FFFFFF', color: '#134878', border: '1px solid #BAE0FD' }}>
                                      <b><i className="fa-solid fa-book-open" /> Hướng dẫn khắc phục (RAG):</b> {cr.remediationGuide}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {Array.isArray(gradingResult.suggestions) && gradingResult.suggestions.length > 0 && (
                        <div style={{ padding: 12, borderRadius: 10, background: '#F0F7FF', border: '1px solid #BAE0FD' }}>
                          <div style={{ fontSize: 12.5, fontWeight: 700, color: '#1D6FB8', marginBottom: 4 }}>
                            <i className="fa-solid fa-lightbulb" style={{ marginRight: 5 }} /> Gợi ý cải thiện
                          </div>
                          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: '#172B3A', lineHeight: 1.5 }}>
                            {gradingResult.suggestions.map((s, idx) => <li key={idx}>{s}</li>)}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Submission History */}
                <div className="td-card">
                  <div className="td-card-header">
                    <h3><i className="fa-solid fa-clock-rotate-left" style={{ color: '#64748B' }} /> Lịch sử nộp bài ({history.length})</h3>
                  </div>
                  <div className="td-card-body" style={{ padding: history.length ? '8px 16px' : 0 }}>
                    {history.length === 0 ? (
                      <EmptyState icon="fa-history" title="Chưa có lần nộp nào" description="Nộp bài làm đầu tiên của bạn để nhận điểm ngay." />
                    ) : (
                      history.map((h) => (
                        <div key={h.id} style={{ padding: '10px 0', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#172B3A' }}>{Number(h.score10 || 0).toFixed(1)} / 10 điểm</div>
                            <div style={{ fontSize: 11.5, color: '#64748B' }}>{h.gradedAt ? new Date(h.gradedAt).toLocaleString('vi-VN') : ''}</div>
                          </div>
                          <StatusBadge tone={h.passed ? 'success' : 'warning'}>{h.passed ? 'Đạt' : 'Cần cải thiện'}</StatusBadge>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
