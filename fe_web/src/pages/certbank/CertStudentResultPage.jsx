import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import MainLayout from '../../layouts/MainLayout';
import { formatScore10 } from '../../utils/scoreFormat';

export default function CertStudentResultPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(null);
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [showAnswers, setShowAnswers] = useState(true);
  const [restarting, setRestarting] = useState(false);

  const loadResult = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/web/certbank/student/result/${attemptId}`);
      if (res.data.inProgress) {
        navigate(`/certbank/simulation/room/${attemptId}`, { replace: true });
        return;
      }
      setAttempt(res.data.attempt);
      setExam(res.data.exam);
      setAnswers(res.data.answers || []);
      setSubmissions(res.data.submissions || []);
      setShowAnswers(Boolean(res.data.showAnswers));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải kết quả thi.');
      navigate('/certbank/simulation');
    } finally {
      setLoading(false);
    }
  }, [attemptId, navigate, toast]);

  useEffect(() => {
    loadResult();
  }, [loadResult]);

  const handleRetake = async () => {
    if (!exam?.id) return;
    setRestarting(true);
    try {
      const res = await api.post(`/api/web/certbank/student/exams/${exam.id}/start`);
      if (res.data.attemptId) {
        navigate(`/certbank/simulation/room/${res.data.attemptId}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể bắt đầu lượt thi mới.');
    } finally {
      setRestarting(false);
    }
  };

  return (
    <MainLayout>
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '32px 20px 60px' }}>
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <Link to="/certbank/simulation" style={{ color: '#4a9dec', textDecoration: 'none', fontWeight: 600 }}>
            &larr; Quay lại danh sách đề thi thử
          </Link>
          {exam && (
            <button
              type="button"
              disabled={restarting}
              onClick={handleRetake}
              className="btn btn-primary btn-sm"
              style={{ borderRadius: 8, padding: '8px 16px', fontWeight: 700 }}
            >
              <i className="fa-solid fa-rotate-right" /> {restarting ? 'Đang khởi tạo...' : 'Thi lại đề này'}
            </button>
          )}
        </div>

        {loading || !attempt || !exam ? (
          <div style={{ padding: 60, textAlign: 'center', color: '#64748b' }}>
            <i className="fa-solid fa-spinner fa-spin" /> Đang tải kết quả...
          </div>
        ) : (
          <>
            {/* Result Hero Banner */}
            <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 32, textAlign: 'center', marginBottom: 24, boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  marginBottom: 14,
                  background: attempt.passed ? '#ecfdf5' : '#fef2f2',
                  color: attempt.passed ? '#059669' : '#dc2626',
                }}
              >
                <i className={attempt.passed ? 'fa-solid fa-trophy' : 'fa-solid fa-triangle-exclamation'} style={{ fontSize: 30 }} />
              </div>

              <h1 style={{ fontSize: 25, fontWeight: 800, margin: '0 0 6px', color: '#111111' }}>{exam.title}</h1>
              <div style={{ fontSize: 14, color: '#527a9a', marginBottom: 18 }}>
                Thí sinh: <b>{attempt.studentName}</b> · Hoàn thành trong: <b>{attempt.durationText}</b>
                {attempt.autoSubmitted && <span style={{ color: '#d97706', fontWeight: 600 }}> (Tự động nộp khi hết giờ)</span>}
              </div>

              <div
                style={{
                  display: 'inline-block',
                  padding: '10px 24px',
                  borderRadius: 30,
                  fontWeight: 800,
                  fontSize: 16,
                  marginBottom: 24,
                  background: attempt.passed ? '#ecfdf5' : '#fef2f2',
                  color: attempt.passed ? '#047857' : '#dc2626',
                  border: `2px solid ${attempt.passed ? '#a7f3d0' : '#fecaca'}`,
                }}
              >
                {attempt.passed
                  ? 'KẾT QUẢ: ĐẠT YÊU CẦU'
                  : `KẾT QUẢ: CHƯA ĐẠT (ĐIỂM ĐẠT: ${formatScore10(attempt.passScore)} / 10)`}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, maxWidth: 680, margin: '0 auto', textAlign: 'left' }}>
                {attempt.mcqMaxScore > 0 && (
                  <div style={{ background: '#eff6ff', padding: 16, borderRadius: 12, border: '1px solid #bfdbfe' }}>
                    <div style={{ fontSize: 12, color: '#1e40af', fontWeight: 700 }}>LÝ THUYẾT</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: '#1d4ed8', margin: '4px 0' }}>
                      {formatScore10(attempt.mcqScore)} / {formatScore10(attempt.mcqMaxScore)}
                    </div>
                    <div style={{ fontSize: 12, color: '#527a9a' }}>
                      Đúng <b>{attempt.correctCount}</b> / {attempt.questionCount} câu
                    </div>
                  </div>
                )}
                {attempt.practicalMaxScore > 0 && (
                  <div style={{ background: '#faf5ff', padding: 16, borderRadius: 12, border: '1px solid #e9d5ff' }}>
                    <div style={{ fontSize: 12, color: '#6b21a8', fontWeight: 700 }}>THỰC HÀNH</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: '#7e22ce', margin: '4px 0' }}>
                      {formatScore10(attempt.practicalScore)} / {formatScore10(attempt.practicalMaxScore)}
                    </div>
                    <div style={{ fontSize: 12, color: '#527a9a' }}>Chấm tự động theo tiêu chí Office</div>
                  </div>
                )}
                <div style={{ background: '#f0f7ff', padding: 16, borderRadius: 12, border: '1px solid #bae0fd' }}>
                  <div style={{ fontSize: 12, color: '#2b84d8', fontWeight: 700 }}>TỔNG ĐIỂM (THANG 10)</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: '#1d6fb8', margin: '4px 0' }}>
                    {formatScore10(attempt.totalScore)} / {formatScore10(attempt.maxScore || 10)}
                  </div>
                  <div style={{ fontSize: 12, color: '#527a9a' }}>
                    {attempt.passScore !== null && attempt.passScore !== undefined ? (
                      <>Điểm đạt: <b>{formatScore10(attempt.passScore)}</b> đ</>
                    ) : (
                      'Chế độ Luyện tập'
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Practical Auto-Grading Breakdown */}
            {submissions.length > 0 && (
              <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 24, marginBottom: 24 }}>
                <h3 style={{ margin: '0 0 16px', color: '#111111' }}>
                  <i className="fa-solid fa-file-word" style={{ color: '#7c3aed', marginRight: 8 }} />
                  Chi tiết chấm tự động phần Thực hành Office
                </h3>
                {submissions.map((sub) => (
                  <div key={sub.id} style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, marginBottom: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                      <div>
                        <h4 style={{ margin: 0, fontSize: 16, color: '#111111' }}>{sub.taskTitle}</h4>
                        <div style={{ fontSize: 12, color: '#527a9a', marginTop: 2 }}>
                          File nộp: <b>{sub.originalFileName || 'Chưa nộp file'}</b>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#7c3aed' }}>
                          {formatScore10(sub.scaledScore)} / {formatScore10(sub.examScore)} điểm
                        </div>
                        {sub.gradingSummary && <div style={{ fontSize: 12, color: '#527a9a' }}>{sub.gradingSummary}</div>}
                      </div>
                    </div>

                    {sub.results && sub.results.length > 0 && (
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, textAlign: 'left' }}>
                          <thead style={{ background: '#f0f7ff', borderBottom: '1px solid #e5e7eb' }}>
                            <tr>
                              <th style={{ padding: '8px 12px' }}>Tiêu chí chấm</th>
                              <th style={{ padding: '8px 12px', width: 150 }}>Yêu cầu</th>
                              <th style={{ padding: '8px 12px', width: 170 }}>Thực tế phát hiện</th>
                              <th style={{ padding: '8px 12px', width: 100 }}>Kết quả</th>
                              <th style={{ padding: '8px 12px', width: 80 }}>Điểm</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sub.results.map((r) => (
                              <tr key={r.id} style={{ borderBottom: '1px solid #edf6ff' }}>
                                <td style={{ padding: '8px 12px', fontWeight: 600 }}>{r.criteriaName}</td>
                                <td style={{ padding: '8px 12px', color: '#527a9a' }}>{r.expectedValue || '—'}</td>
                                <td style={{ padding: '8px 12px' }}>{r.actualValue || r.feedback || '—'}</td>
                                <td style={{ padding: '8px 12px' }}>
                                  {r.passed ? (
                                    <span style={{ color: '#059669', fontWeight: 700 }}><i className="fa-solid fa-check" /> Đạt</span>
                                  ) : (
                                    <span style={{ color: '#dc2626', fontWeight: 700 }}><i className="fa-solid fa-xmark" /> Chưa đạt</span>
                                  )}
                                </td>
                                <td style={{ padding: '8px 12px', fontWeight: 700 }}>{r.scoreEarned} đ</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Theory MCQ Review */}
            {answers.length > 0 && (
              <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: 24 }}>
                <h3 style={{ margin: '0 0 16px', color: '#111111' }}>
                  <i className="fa-solid fa-list-check" style={{ color: '#111111', marginRight: 8 }} />
                  Xem lại câu trả lời phần Trắc nghiệm
                </h3>
                {answers.map((ans) => (
                  <div
                    key={ans.id}
                    style={{
                      border: '1px solid #e5e7eb',
                      borderLeft: `4px solid ${ans.isCorrect ? '#4a9dec' : '#ef4444'}`,
                      borderRadius: 10,
                      padding: 16,
                      marginBottom: 14,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: 13 }}>Câu hỏi {ans.orderIndex}</span>
                      {ans.isCorrect ? (
                        <span style={{ color: '#059669', fontWeight: 700, fontSize: 12 }}>
                          <i className="fa-solid fa-check" /> Đúng (+{formatScore10(ans.scoreEarned)} đ)
                        </span>
                      ) : (
                        <span style={{ color: '#dc2626', fontWeight: 700, fontSize: 12 }}>
                          <i className="fa-solid fa-xmark" /> Sai (0 đ)
                        </span>
                      )}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 14, color: '#111111', marginBottom: 10 }}>{ans.content}</div>
                    <div style={{ fontSize: 13 }}>
                      {(ans.options || []).map((opt) => {
                        let style = { padding: '6px 10px', borderRadius: 6, marginBottom: 4, color: '#2b5b7c' };
                        if (showAnswers && opt.isCorrect) {
                          style = { ...style, background: '#ecfdf5', color: '#047857', fontWeight: 700 };
                        } else if (opt.selected && (!showAnswers || !opt.isCorrect)) {
                          style = { ...style, background: '#fef2f2', color: '#991b1b', fontWeight: 600 };
                        }
                        return (
                          <div key={opt.id} style={style}>
                            <span>{opt.letter}) {opt.content}</span>
                            {showAnswers && opt.isCorrect && (
                              <span style={{ fontSize: 11, marginLeft: 8, color: '#059669' }}>(Đáp án đúng)</span>
                            )}
                            {opt.selected && (!showAnswers || !opt.isCorrect) && (
                              <span style={{ fontSize: 11, marginLeft: 8, color: '#dc2626' }}>(Bạn đã chọn)</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {showAnswers && ans.explanation && (
                      <div style={{ marginTop: 10, padding: 10, background: '#f0f7ff', borderRadius: 6, fontSize: 12, color: '#2b5b7c' }}>
                        <b>Giải thích:</b> {ans.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}
