import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import api from '../../api/client';
import InstructorLayout from '../../layouts/InstructorLayout';
import { useToast } from '../../context/ToastContext';
import './AssessmentStyles.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function InstructorAssessmentResultsPage() {
  const { id } = useParams();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [attemptDetail, setAttemptDetail] = useState(null);
  const [activeAttemptId, setActiveAttemptId] = useState(null);
  const [openSubs, setOpenSubs] = useState({});
  const [theoryOpen, setTheoryOpen] = useState(false);
  const [editingCrit, setEditingCrit] = useState(null); // { submissionId, resultId, maxScore, scoreEarned, reason }
  const [savingCrit, setSavingCrit] = useState(false);
  const [previewSubId, setPreviewSubId] = useState(null);
  const [previewBlobMap, setPreviewBlobMap] = useState({}); // { [submissionId]: { loading, url, error } }
  const [downloadingSubId, setDownloadingSubId] = useState(null);

  const handleTogglePreview = async (submissionId) => {
    if (previewSubId === submissionId) {
      setPreviewSubId(null);
      return;
    }
    setPreviewSubId(submissionId);
    const existing = previewBlobMap[submissionId];
    if (existing?.url || existing?.loading) return;

    setPreviewBlobMap((prev) => ({ ...prev, [submissionId]: { loading: true, url: null, error: null } }));
    try {
      const res = await api.get(`/api/web/certbank/files/submission/${submissionId}/preview-pdf`, {
        responseType: 'blob',
      });
      const contentType = res.headers?.['content-type'] || '';
      if (!contentType.includes('pdf')) {
        throw new Error('Không thể tạo bản xem trước PDF cho tệp này.');
      }
      const pdfBlob = new Blob([res.data], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(pdfBlob);
      setPreviewBlobMap((prev) => ({ ...prev, [submissionId]: { loading: false, url: blobUrl, error: null } }));
    } catch (err) {
      const msg = err.response?.status === 503
        ? 'Máy chủ chưa hỗ trợ xem trước trực tiếp tệp Office này. Vui lòng bấm "Tải tệp gốc" để mở bằng Microsoft Office.'
        : (err.message || 'Không thể tải bản xem trước bài làm.');
      setPreviewBlobMap((prev) => ({ ...prev, [submissionId]: { loading: false, url: null, error: msg } }));
    }
  };

  const handleDownloadSubmission = async (submissionId, fileName) => {
    setDownloadingSubId(submissionId);
    try {
      const res = await api.get(`/api/web/certbank/files/submission/${submissionId}`, {
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName || `bai_lam_${submissionId}.docx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải tệp bài làm.');
    } finally {
      setDownloadingSubId(null);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/assessments/instructor/${id}/results`);
      if (res.data?.success) setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải thống kê kết quả đánh giá.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openAttemptDetail = async (attemptId) => {
    try {
      const res = await api.get(`/api/assessments/student/attempts/${attemptId}/result`);
      if (res.data?.success) {
        setActiveAttemptId(attemptId);
        setAttemptDetail(res.data);
        // Auto-expand any practical submission that has NEEDS_REVIEW items
        const nextOpen = {};
        (res.data.practicalSubmissions || []).forEach((ps) => {
          const hasReview = (ps.results || []).some((r) => (r.status || '') === 'NEEDS_REVIEW');
          if (hasReview) nextOpen[ps.submissionId] = true;
        });
        setOpenSubs(nextOpen);
        setTheoryOpen((res.data.practicalSubmissions || []).length === 0);
        setEditingCrit(null);
        setPreviewSubId(null);
        setPreviewBlobMap({});
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải chi tiết bài làm.');
    }
  };

  const handleSaveManualGrade = async (e) => {
    e.preventDefault();
    if (!editingCrit || !activeAttemptId) return;
    setSavingCrit(true);
    try {
      const res = await api.post(`/api/web/certbank/practical-submissions/${editingCrit.submissionId}/adjust`, {
        resultId: editingCrit.resultId,
        scoreEarned: Number(editingCrit.scoreEarned),
        reason: editingCrit.reason.trim() || 'Giảng viên đánh giá trực tiếp',
        feedback: editingCrit.reason.trim() || 'Giảng viên đã chấm điểm trực tiếp.',
      });
      if (res.data?.success) {
        toast.success(res.data.message || 'Đã cập nhật điểm tiêu chí!');
        setEditingCrit(null);
        await Promise.all([openAttemptDetail(activeAttemptId), load()]);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu điểm tiêu chí.');
    } finally {
      setSavingCrit(false);
    }
  };

  const summary = data?.summary || {};
  const dist = summary.scoreDistribution || [];

  const barData = {
    labels: dist.map((d) => d.label),
    datasets: [
      {
        label: 'Số lượt làm bài',
        data: dist.map((d) => d.count),
        backgroundColor: 'rgba(43, 132, 216, 0.8)',
        borderRadius: 6,
      },
    ],
  };

  return (
    <InstructorLayout title="Kết quả & Thống kê đánh giá">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <Link to="/instructor/assessments" style={{ fontSize: 13, color: '#2b84d8', fontWeight: 600, textDecoration: 'none' }}>
            &larr; Quay lại Quản lý bài đánh giá
          </Link>
          <h2 style={{ margin: '6px 0 0', fontSize: '1.35rem', fontWeight: 800 }}>
            Thống kê đánh giá: {data?.examTitle || '...'}
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => window.open(`/api/assessments/instructor/${id}/export`, '_blank')}
        >
          <i className="fa-solid fa-file-excel" /> Xuất kết quả Excel
        </button>
      </div>

      {loading ? (
        <div className="ca-skeleton" style={{ height: 220 }} />
      ) : (
        <>
          <div className="ca-kpi-grid">
            <div className="ca-kpi-card">
              <span className="ca-kpi-label">Tổng lượt làm bài</span>
              <span className="ca-kpi-value">{summary.totalAttempts ?? 0}</span>
            </div>
            <div className="ca-kpi-card">
              <span className="ca-kpi-label">Học viên tham gia</span>
              <span className="ca-kpi-value">{summary.uniqueStudents ?? 0}</span>
            </div>
            <div className="ca-kpi-card">
              <span className="ca-kpi-label">Điểm trung bình</span>
              <span className="ca-kpi-value">{Number(summary.averageScore || 0).toFixed(2)} / 10</span>
            </div>
            <div className="ca-kpi-card">
              <span className="ca-kpi-label">Tỷ lệ đạt</span>
              <span className="ca-kpi-value" style={{ color: '#16a34a' }}>{summary.passRate ?? 0}%</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18, marginBottom: 20 }}>
            {/* Score distribution */}
            <div className="ca-panel" style={{ marginBottom: 0 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: '1rem', fontWeight: 700 }}>Phân bố điểm (Thang điểm 10)</h3>
              <div style={{ height: 240 }}>
                <Bar data={barData} options={{ responsive: true, maintainAspectRatio: false }} />
              </div>
            </div>

            {/* Weak knowledge topics */}
            <div className="ca-panel" style={{ marginBottom: 0 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: '1rem', fontWeight: 700 }}>Thống kê kiến thức học viên còn yếu</h3>
              {(data?.weakTopics || []).length === 0 ? (
                <div style={{ color: '#64748b', padding: 24, textAlign: 'center' }}>Chưa có dữ liệu.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {data.weakTopics.map((t) => (
                    <div key={t.topic}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>
                        <span>{t.topic}</span>
                        <span style={{ color: t.accuracy < 60 ? '#dc2626' : '#16a34a' }}>
                          {t.accuracy}% ({t.correct}/{t.total} đúng)
                        </span>
                      </div>
                      <div style={{ height: 8, background: '#f1f5f9', borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{ width: `${t.accuracy}%`, height: '100%', background: t.accuracy < 60 ? '#ef4444' : t.accuracy < 80 ? '#f59e0b' : '#22c55e' }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* High wrong-rate questions */}
          <div className="ca-panel">
            <h3 style={{ margin: '0 0 12px', fontSize: '1rem', fontWeight: 700 }}>Câu hỏi có tỷ lệ trả lời sai cao</h3>
            {(data?.highWrongQuestions || []).length === 0 ? (
              <div style={{ color: '#64748b', padding: 18, textAlign: 'center' }}>Chưa có dữ liệu câu hỏi.</div>
            ) : (
              <div className="ca-table-wrap">
                <table className="ca-table">
                  <thead>
                    <tr>
                      <th>Nội dung câu hỏi</th>
                      <th>Số lượt sai / bỏ trống</th>
                      <th>Tổng lượt</th>
                      <th>Tỷ lệ sai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.highWrongQuestions.map((q) => (
                      <tr key={q.questionId}>
                        <td style={{ maxWidth: 520 }}>{q.content}</td>
                        <td>{q.wrongCount}</td>
                        <td>{q.totalAttempts}</td>
                        <td>
                          <span className={`ca-badge ${q.wrongRate >= 50 ? 'ca-badge-red' : 'ca-badge-amber'}`}>
                            {q.wrongRate}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Student attempts list */}
          <div className="ca-panel">
            <h3 style={{ margin: '0 0 12px', fontSize: '1rem', fontWeight: 700 }}>
              Danh sách học viên đã làm bài ({(data?.attempts || []).length})
            </h3>
            {(data?.attempts || []).length === 0 ? (
              <div style={{ color: '#64748b', padding: 24, textAlign: 'center' }}>Chưa có học viên nào hoàn thành bài đánh giá này.</div>
            ) : (
              <div className="ca-table-wrap">
                <table className="ca-table">
                  <thead>
                    <tr>
                      <th>Học viên</th>
                      <th>Điểm (Thang 10)</th>
                      <th>Đúng / Sai / Bỏ trống</th>
                      <th>Thời gian</th>
                      <th>Kết quả</th>
                      <th>Ngày nộp</th>
                      <th style={{ textAlign: 'right' }}>Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.attempts.map((a) => (
                      <tr key={a.attemptId}>
                        <td style={{ fontWeight: 700 }}>{a.studentName}</td>
                        <td><strong>{Number(a.score).toFixed(2)}</strong> / 10</td>
                        <td>
                          <span style={{ color: '#16a34a', fontWeight: 700 }}>{a.correctCount}</span> /{' '}
                          <span style={{ color: '#dc2626', fontWeight: 700 }}>{a.wrongCount}</span> /{' '}
                          <span style={{ color: '#64748b' }}>{a.blankCount}</span>
                        </td>
                        <td>{a.durationText}</td>
                        <td>
                          {a.evaluationResult === 'PENDING_REVIEW' || a.status === 'NEEDS_REVIEW' ? (
                            <span className="ca-badge ca-badge-amber">Chờ GV chấm</span>
                          ) : (
                            <span className={`ca-badge ${a.passed ? 'ca-badge-green' : 'ca-badge-red'}`}>
                              {a.passed ? 'Đạt' : 'Chưa đạt'}
                            </span>
                          )}
                        </td>
                        <td style={{ fontSize: 12.5, color: '#64748b' }}>
                          {a.submittedAt ? new Date(a.submittedAt).toLocaleString('vi-VN') : '-'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => openAttemptDetail(a.attemptId)}>
                            Xem bài làm
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Attempt Detail Modal */}
      {attemptDetail && (() => {
        const att = attemptDetail.attempt || {};
        const isPendingReview = att.evaluationResult === 'PENDING_REVIEW' || att.status === 'NEEDS_REVIEW';
        const practicalSubs = attemptDetail.practicalSubmissions || [];
        const answers = attemptDetail.answers || [];
        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setAttemptDetail(null)}>
            <div style={{ background: '#fff', borderRadius: 16, maxWidth: 820, width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>Chi tiết bài làm: {att.studentName}</h3>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setAttemptDetail(null)}>Đóng</button>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
                <span className="ca-badge ca-badge-blue">Tổng điểm: {Number(att.totalScore || 0).toFixed(2)}/10</span>
                {att.theoryScore10 != null && (
                  <span className="ca-badge ca-badge-slate">Lý thuyết: {Number(att.theoryScore10).toFixed(2)}/10</span>
                )}
                {practicalSubs.length > 0 && (
                  <span className="ca-badge ca-badge-slate">Thực hành: {Number(att.practicalScore10 || 0).toFixed(2)}/10</span>
                )}
                {isPendingReview ? (
                  <span className="ca-badge ca-badge-amber">Chờ GV chấm</span>
                ) : (
                  <span className={`ca-badge ${att.passed ? 'ca-badge-green' : 'ca-badge-red'}`}>
                    {att.passed ? 'Đạt' : 'Chưa đạt'}
                  </span>
                )}
                <span className="ca-badge ca-badge-slate">Thời gian: {att.durationText}</span>
              </div>

              {/* Practical Office Submissions + Inline Manual Grading */}
              {practicalSubs.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
                    <i className="fa-solid fa-laptop-code" style={{ color: '#2563eb', marginRight: 6 }} />
                    Phần Thực hành Office ({practicalSubs.length} bài)
                  </h4>
                  <div style={{ display: 'grid', gap: 10 }}>
                    {practicalSubs.map((ps) => {
                      const isOpen = Boolean(openSubs[ps.submissionId]);
                      const reviewCnt = (ps.results || []).filter((r) => (r.status || '') === 'NEEDS_REVIEW').length;
                      return (
                        <div key={ps.submissionId} style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden' }}>
                          <button
                            type="button"
                            onClick={() => setOpenSubs((prev) => ({ ...prev, [ps.submissionId]: !prev[ps.submissionId] }))}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              background: isOpen ? '#f8fafc' : '#fff',
                              border: 'none',
                              borderBottom: isOpen ? '1px solid #e2e8f0' : 'none',
                              padding: '12px 14px',
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <i
                                  className="fa-solid fa-chevron-down"
                                  style={{ fontSize: 12, color: '#64748b', transition: 'transform 0.2s', transform: isOpen ? 'rotate(0deg)' : 'rotate(-90deg)' }}
                                />
                                <span className="ca-badge ca-badge-blue">{ps.subjectName || ps.subjectCode}</span>
                                <strong style={{ fontSize: 14, color: '#0f172a' }}>{ps.title}</strong>
                                {reviewCnt > 0 && (
                                  <span className="ca-badge ca-badge-amber">{reviewCnt} tiêu chí chờ chấm</span>
                                )}
                              </div>
                              <strong style={{ color: '#2b84d8', fontSize: 14 }}>
                                {Number(ps.scaledScore || 0).toFixed(2)} / {Number(ps.examScore || 10).toFixed(2)} đ
                              </strong>
                            </div>
                            <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4, paddingLeft: 20 }}>
                              {ps.originalFileName ? `File đã nộp: ${ps.originalFileName}` : 'Chưa nộp file'} · {ps.gradingSummary}
                            </div>
                          </button>

                          {isOpen && (
                            <div style={{ padding: 12, display: 'grid', gap: 10 }}>
                              {/* Submission File Preview & Download Bar */}
                              {ps.originalFileName && (
                                <div style={{ border: '1px solid #bae0fd', borderRadius: 10, background: '#f0f7ff', padding: '10px 12px' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                    <div style={{ fontSize: 13, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 7 }}>
                                      <i className="fa-solid fa-file-lines" style={{ color: '#2b84d8' }} />
                                      <span>Bài nộp của học viên: <strong>{ps.originalFileName}</strong></span>
                                    </div>
                                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                      <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        style={{ padding: '5px 11px', fontSize: 12.5 }}
                                        onClick={() => handleTogglePreview(ps.submissionId)}
                                      >
                                        <i className={`fa-solid ${previewSubId === ps.submissionId ? 'fa-eye-slash' : 'fa-eye'}`} style={{ marginRight: 5 }} />
                                        {previewSubId === ps.submissionId ? 'Ẩn xem trước' : 'Xem bài làm'}
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        disabled={downloadingSubId === ps.submissionId}
                                        style={{ padding: '5px 11px', fontSize: 12.5, background: '#fff' }}
                                        onClick={() => handleDownloadSubmission(ps.submissionId, ps.originalFileName)}
                                      >
                                        <i className={`fa-solid ${downloadingSubId === ps.submissionId ? 'fa-spinner fa-spin' : 'fa-download'}`} style={{ marginRight: 5 }} />
                                        Tải tệp gốc
                                      </button>
                                    </div>
                                  </div>

                                  {previewSubId === ps.submissionId && (() => {
                                    const pv = previewBlobMap[ps.submissionId] || {};
                                    return (
                                      <div style={{ marginTop: 10 }}>
                                        {pv.loading ? (
                                          <div style={{ padding: 28, textAlign: 'center', borderRadius: 8, background: '#fff', border: '1px solid #e2e8f0', fontSize: 13, color: '#475569' }}>
                                            <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 8, color: '#2b84d8' }} />
                                            Đang tải bản xem trước bài làm...
                                          </div>
                                        ) : pv.error || !pv.url ? (
                                          <div style={{ padding: 14, borderRadius: 8, background: '#fff', border: '1px solid #fecaca', fontSize: 12.5, color: '#991b1b' }}>
                                            {pv.error || 'Không thể hiển thị xem trước.'}
                                          </div>
                                        ) : (
                                          <iframe
                                            title={`Xem trước ${ps.originalFileName}`}
                                            src={pv.url}
                                            style={{ width: '100%', height: 440, border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff' }}
                                          />
                                        )}
                                      </div>
                                    );
                                  })()}
                                </div>
                              )}

                              {(ps.results || []).map((r) => {
                                const st = r.status || (r.passed ? 'PASSED' : 'FAILED');
                                const bg = st === 'PASSED' ? '#f0fdf4' : st === 'PARTIAL' ? '#f0f7ff' : st === 'NEEDS_REVIEW' ? '#fffbeb' : '#fef2f2';
                                const col = st === 'PASSED' ? '#15803d' : st === 'PARTIAL' ? '#165996' : st === 'NEEDS_REVIEW' ? '#b45309' : '#b91c1c';
                                const isEditing = editingCrit && editingCrit.resultId === r.id;
                                return (
                                  <div key={r.id} style={{ padding: '10px 12px', borderRadius: 8, background: bg, fontSize: 13 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                      <span style={{ fontWeight: 700, color: col }}>{r.criteriaName} ({st})</span>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <strong style={{ color: col }}>
                                          {Number(r.scoreEarned || 0).toFixed(2)} / {Number(r.maxScore || 0).toFixed(2)} đ
                                        </strong>
                                        <button
                                          type="button"
                                          className="btn btn-outline btn-sm"
                                          style={{ padding: '3px 9px', fontSize: 12, background: '#fff' }}
                                          onClick={() =>
                                            setEditingCrit({
                                              submissionId: ps.submissionId,
                                              resultId: r.id,
                                              maxScore: Number(r.maxScore || 1),
                                              scoreEarned: st === 'NEEDS_REVIEW' ? Number(r.maxScore || 1) : Number(r.scoreEarned || 0),
                                              reason: st === 'NEEDS_REVIEW' ? 'Trình bày cân đối, sạch đẹp — Đạt yêu cầu' : (r.feedback || ''),
                                            })
                                          }
                                        >
                                          <i className="fa-solid fa-pen" style={{ marginRight: 4 }} />
                                          {st === 'NEEDS_REVIEW' ? 'Chấm điểm' : 'Sửa điểm'}
                                        </button>
                                      </div>
                                    </div>
                                    <div style={{ fontSize: 12, color: '#475569', marginTop: 3 }}>
                                      {r.expectedValue && <>Mong đợi: <code>{r.expectedValue}</code> · </>}
                                      {r.actualValue && <>Thực tế: <code>{r.actualValue}</code></>}
                                    </div>
                                    {r.feedback && <div style={{ color: '#334155', marginTop: 3 }}>{r.feedback}</div>}

                                    {isEditing && (
                                      <form onSubmit={handleSaveManualGrade} style={{ marginTop: 10, padding: 10, background: '#fff', borderRadius: 8, border: '1px solid #cbd5e1', display: 'grid', gap: 8 }}>
                                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                                          <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                                            Điểm (tối đa {editingCrit.maxScore}):
                                            <input
                                              type="number"
                                              step="0.05"
                                              min={0}
                                              max={editingCrit.maxScore}
                                              value={editingCrit.scoreEarned}
                                              onChange={(e) => setEditingCrit((p) => ({ ...p, scoreEarned: e.target.value }))}
                                              style={{ marginLeft: 8, width: 84, padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1' }}
                                              required
                                            />
                                          </label>
                                          <input
                                            type="text"
                                            placeholder="Nhận xét / Lý do chấm điểm..."
                                            value={editingCrit.reason}
                                            onChange={(e) => setEditingCrit((p) => ({ ...p, reason: e.target.value }))}
                                            style={{ flex: 1, minWidth: 200, padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                                            required
                                          />
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                          {ps.originalFileName ? (
                                            <button
                                              type="button"
                                              className="btn btn-outline btn-sm"
                                              style={{ fontSize: 12, padding: '4px 10px' }}
                                              onClick={() => {
                                                if (previewSubId !== ps.submissionId) handleTogglePreview(ps.submissionId);
                                              }}
                                            >
                                              <i className="fa-solid fa-eye" style={{ marginRight: 5 }} />
                                              Xem bài trước khi chấm
                                            </button>
                                          ) : <span />}
                                          <div style={{ display: 'flex', gap: 8 }}>
                                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingCrit(null)}>Hủy</button>
                                            <button type="submit" className="btn btn-primary btn-sm" disabled={savingCrit}>
                                              {savingCrit ? 'Đang lưu...' : 'Lưu điểm'}
                                            </button>
                                          </div>
                                        </div>
                                      </form>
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
                </div>
              )}

              {/* Theory Answers (Collapsible) */}
              {answers.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setTheoryOpen((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      background: 'transparent',
                      border: 'none',
                      padding: '4px 0',
                      marginBottom: theoryOpen ? 10 : 0,
                      cursor: 'pointer',
                      fontSize: 15,
                      fontWeight: 700,
                      color: '#0f172a',
                    }}
                  >
                    <i
                      className="fa-solid fa-chevron-down"
                      style={{ fontSize: 12, color: '#64748b', transition: 'transform 0.2s', transform: theoryOpen ? 'rotate(0deg)' : 'rotate(-90deg)' }}
                    />
                    Phần Trắc nghiệm Lý thuyết ({answers.length} câu)
                  </button>

                  {theoryOpen && answers.map((ans) => (
                    <div key={ans.orderIndex} style={{ padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong>Câu {ans.orderIndex}: {ans.content}</strong>
                        <span className={`ca-badge ${ans.isCorrect ? 'ca-badge-green' : ans.answered ? 'ca-badge-red' : 'ca-badge-slate'}`}>
                          {ans.isCorrect ? 'Đúng' : ans.answered ? 'Sai' : 'Bỏ trống'}
                        </span>
                      </div>
                      {ans.explanation && <div style={{ fontSize: 12.5, color: '#475569', marginTop: 6 }}>Giải thích: {ans.explanation}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </InstructorLayout>
  );
}
