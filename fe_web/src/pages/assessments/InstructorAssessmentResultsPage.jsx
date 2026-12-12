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
      if (res.data?.success) setAttemptDetail(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải chi tiết bài làm.');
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
        backgroundColor: 'rgba(249, 115, 22, 0.8)',
        borderRadius: 6,
      },
    ],
  };

  return (
    <InstructorLayout title="Kết quả & Thống kê đánh giá">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <Link to="/instructor/assessments" style={{ fontSize: 13, color: '#f97316', fontWeight: 600, textDecoration: 'none' }}>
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
                          <span className={`ca-badge ${a.passed ? 'ca-badge-green' : 'ca-badge-red'}`}>
                            {a.passed ? 'Đạt' : 'Chưa đạt'}
                          </span>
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
      {attemptDetail && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setAttemptDetail(null)}>
          <div style={{ background: '#fff', borderRadius: 16, maxWidth: 760, width: '100%', maxHeight: '86vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Chi tiết bài làm: {attemptDetail.attempt?.studentName}</h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setAttemptDetail(null)}>Đóng</button>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
              <span className="ca-badge ca-badge-blue">Điểm: {Number(attemptDetail.attempt?.totalScore || 0).toFixed(2)}/10</span>
              <span className={`ca-badge ${attemptDetail.attempt?.passed ? 'ca-badge-green' : 'ca-badge-red'}`}>
                {attemptDetail.attempt?.passed ? 'Đạt' : 'Chưa đạt'}
              </span>
              <span className="ca-badge ca-badge-slate">Thời gian: {attemptDetail.attempt?.durationText}</span>
            </div>
            {(attemptDetail.answers || []).map((ans) => (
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
        </div>
      )}
    </InstructorLayout>
  );
}
