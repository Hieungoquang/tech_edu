import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import MainLayout from '../../layouts/MainLayout';
import { formatScore10 } from '../../utils/scoreFormat';

export default function CertStudentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [history, setHistory] = useState([]);
  const [inProgressAttemptId, setInProgressAttemptId] = useState(null);
  const [starting, setStarting] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/web/certbank/student/exams/${id}`);
      setExam(res.data.exam);
      setHistory(res.data.history || []);
      setInProgressAttemptId(res.data.inProgressAttemptId || null);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải thông tin đề thi.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleStart = async () => {
    setStarting(true);
    try {
      const res = await api.post(`/api/web/certbank/student/exams/${id}/start`);
      if (res.data.attemptId) {
        navigate(`/certbank/simulation/room/${res.data.attemptId}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể bắt đầu phiên thi.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <MainLayout>
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '32px 20px 60px' }}>
        <div style={{ marginBottom: 16 }}>
          <Link to="/certbank/simulation" style={{ color: '#fb923c', textDecoration: 'none', fontWeight: 600 }}>
            &larr; Quay lại danh sách đề thi thử
          </Link>
        </div>

        {loading || !exam ? (
          <div style={{ padding: 60, textAlign: 'center', color: '#64748b' }}>
            <i className="fa-solid fa-spinner fa-spin" /> Đang tải thông tin đề thi...
          </div>
        ) : (
          <>
            <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 28, marginBottom: 24, boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)' }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#f97316', background: '#ffedd5', padding: '4px 12px', borderRadius: 20 }}>
                  {exam.subjectName}
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#6b21a8', background: '#f5f3ff', padding: '4px 12px', borderRadius: 20 }}>
                  {exam.formatLabel}
                </span>
              </div>

              <h1 style={{ margin: '0 0 8px', fontSize: 26, fontWeight: 800, color: '#111111' }}>{exam.title}</h1>
              <div style={{ fontSize: 14, color: '#527a9a', marginBottom: 16 }}>
                Chứng chỉ: <b>{exam.certificate}</b>
              </div>
              {exam.description && (
                <p style={{ color: '#334155', fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>{exam.description}</p>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 24 }}>
                <div style={{ background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>THỜI GIAN LÀM BÀI</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#111111', marginTop: 4 }}>
                    {exam.enableTimeLimit === false ? 'Không giới hạn' : `${exam.durationMinutes} phút`}
                  </div>
                </div>
                {!exam.practiceOnly && (
                  <div style={{ background: '#eff6ff', padding: 14, borderRadius: 10, border: '1px solid #bfdbfe' }}>
                    <div style={{ fontSize: 12, color: '#1e40af', fontWeight: 700 }}>TRẮC NGHIỆM</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#1d4ed8', marginTop: 4 }}>
                      {exam.questionCount} câu ({formatScore10(exam.effectiveMcqTotal)} đ)
                    </div>
                  </div>
                )}
                {!exam.theoryOnly && (
                  <div style={{ background: '#faf5ff', padding: 14, borderRadius: 10, border: '1px solid #e9d5ff' }}>
                    <div style={{ fontSize: 12, color: '#6b21a8', fontWeight: 700 }}>THỰC HÀNH OFFICE</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#7c3aed', marginTop: 4 }}>
                      {exam.taskCount} bài ({formatScore10(exam.practicalTotalScore)} đ)
                    </div>
                  </div>
                )}
                <div style={{ background: '#fff7ed', padding: 14, borderRadius: 10, border: '1px solid #fed7aa' }}>
                  <div style={{ fontSize: 12, color: '#f97316', fontWeight: 700 }}>ĐIỂM ĐẠT / THANG ĐIỂM</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#ea580c', marginTop: 4 }}>
                    {exam.passScore !== null && exam.passScore !== undefined
                      ? `${formatScore10(exam.passScore)} / 10 đ`
                      : 'Thang 10 đ'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                {inProgressAttemptId ? (
                  <Link
                    to={`/certbank/simulation/room/${inProgressAttemptId}`}
                    className="btn btn-primary"
                    style={{ padding: '12px 28px', fontSize: 15, fontWeight: 700, textDecoration: 'none', background: '#f59e0b', borderColor: '#f59e0b' }}
                  >
                    <i className="fa-solid fa-play" /> Tiếp tục phiên thi đang làm
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={starting}
                    onClick={handleStart}
                    style={{ padding: '12px 28px', fontSize: 15, fontWeight: 700 }}
                  >
                    <i className="fa-solid fa-rocket" /> {starting ? 'Đang khởi tạo phòng thi...' : 'Bắt đầu làm bài ngay'}
                  </button>
                )}
                <span style={{ fontSize: 13, color: '#64748b' }}>
                  {exam.maxAttempts > 0 ? `Giới hạn tối đa ${exam.maxAttempts} lượt thi.` : 'Không giới hạn số lần thi thử.'}
                </span>
              </div>
            </div>

            {/* Attempt History */}
            <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 24 }}>
              <h3 style={{ margin: '0 0 14px', color: '#111111' }}>
                <i className="fa-solid fa-clock-rotate-left" style={{ color: '#fb923c', marginRight: 8 }} />
                Lịch sử làm bài của bạn ({history.length})
              </h3>
              {history.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>Bạn chưa có lượt thi nào cho đề này.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 14 }}>
                    <thead style={{ background: '#fff7ed', borderBottom: '1px solid #e5e7eb' }}>
                      <tr>
                        <th style={{ padding: '10px 14px' }}>Lần</th>
                        <th style={{ padding: '10px 14px' }}>Trạng thái</th>
                        <th style={{ padding: '10px 14px' }}>Lý thuyết</th>
                        <th style={{ padding: '10px 14px' }}>Thực hành</th>
                        <th style={{ padding: '10px 14px' }}>Tổng điểm</th>
                        <th style={{ padding: '10px 14px' }}>Kết quả</th>
                        <th style={{ padding: '10px 14px', textAlign: 'right' }}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((a, idx) => (
                        <tr key={a.id} style={{ borderBottom: '1px solid #edf6ff' }}>
                          <td style={{ padding: '10px 14px', fontWeight: 700 }}>#{history.length - idx}</td>
                          <td style={{ padding: '10px 14px' }}>{a.statusLabel}</td>
                          <td style={{ padding: '10px 14px' }}>{a.mcqMaxScore > 0 ? `${formatScore10(a.mcqScore)} / ${formatScore10(a.mcqMaxScore)}` : '—'}</td>
                          <td style={{ padding: '10px 14px' }}>{a.practicalMaxScore > 0 ? `${formatScore10(a.practicalScore)} / ${formatScore10(a.practicalMaxScore)}` : '—'}</td>
                          <td style={{ padding: '10px 14px', fontWeight: 800, color: '#f97316' }}>{formatScore10(a.totalScore)} / {formatScore10(a.maxScore || 10)}</td>
                          <td style={{ padding: '10px 14px' }}>
                            {a.inProgress ? (
                              <span style={{ color: '#d97706', fontWeight: 700 }}>Đang làm</span>
                            ) : a.passed ? (
                              <span style={{ color: '#059669', fontWeight: 700 }}>Đạt</span>
                            ) : (
                              <span style={{ color: '#dc2626', fontWeight: 700 }}>Chưa đạt</span>
                            )}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                            {a.inProgress ? (
                              <Link to={`/certbank/simulation/room/${a.id}`} className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
                                Vào phòng thi
                              </Link>
                            ) : (
                              <Link to={`/certbank/simulation/result/${a.id}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                                Xem chi tiết
                              </Link>
                            )}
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
      </div>
    </MainLayout>
  );
}
