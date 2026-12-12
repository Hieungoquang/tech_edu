import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';

const OPTIONS = ['A', 'B', 'C', 'D'];

export default function ExamResultPage() {
  const { id } = useParams();
  const location = useLocation();
  const toast = useToast();

  const [loading, setLoading] = useState(!location.state?.resultData);
  const [data, setData] = useState(location.state?.resultData || null);

  useEffect(() => {
    if (location.state?.resultData) return;
    let mounted = true;
    const loadResult = async () => {
      try {
        const res = await api.get(`/api/web/exam/result/${id}`);
        if (mounted && res.data?.success) {
          setData(res.data);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải kết quả bài thi.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadResult();
    return () => { mounted = false; };
  }, [id, location.state]);

  const askAi = (r) => {
    if (typeof window.explainQuestionWithAi === 'function') {
      window.explainQuestionWithAi(
        `Câu hỏi: ${r.questionText}`,
        `Đáp án em chọn: ${r.userChoice || 'Chưa chọn'}`,
        `Đáp án đúng là: ${r.correctAnswer}`,
        'Thi trắc nghiệm CNTT'
      );
    } else {
      toast.info('Mở trợ lý AI ở góc dưới bên phải để phân tích câu hỏi này.');
    }
  };

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 24, minHeight: '80vh' }}>
        <div className="container">
          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28 }} />
            </div>
          ) : !data ? (
            <div className="card" style={{ padding: 40, textAlign: 'center' }}>
              <h3>Không tìm thấy kết quả thi</h3>
              <Link to="/mock-exam" className="btn btn-primary">Quay lại Danh sách đề thi</Link>
            </div>
          ) : (
            <>
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
                <div>
                  <div style={{ marginBottom: 8 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '8px 16px',
                        borderRadius: 9999,
                        fontWeight: 800,
                        fontSize: 15,
                        background: data.isPassed ? '#ffedd5' : '#fee2e2',
                        color: data.isPassed ? '#f97316' : '#b91c1c',
                        border: `1px solid ${data.isPassed ? '#e5e7eb' : '#fca5a5'}`,
                      }}
                    >
                      <i className={`fa-solid ${data.isPassed ? 'fa-circle-check' : 'fa-circle-xmark'}`} />
                      {data.isPassed ? 'KẾT QUẢ: ĐẠT (PASSED)' : 'KẾT QUẢ: KHÔNG ĐẠT (FAILED)'}
                    </span>
                  </div>
                  <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--ink)', margin: '0 0 6px' }}>{data.examTitle}</h1>
                  <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14.5 }}>
                    Bài nộp đã được hệ thống tự động chấm điểm an toàn trên Server.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <Link to={`/mock-exam/${data.examId}/room`} className="btn btn-outline" style={{ background: '#fff', borderRadius: 10, fontSize: 13.5, padding: '8px 14px' }}>
                    <i className="fa-solid fa-rotate-right" /> Thi lại bài này
                  </Link>
                  <Link to="/mock-exam" className="btn btn-primary" style={{ borderRadius: 10, fontSize: 13.5, padding: '8px 14px' }}>
                    <i className="fa-solid fa-list" /> Danh sách đề thi
                  </Link>
                </div>
              </div>

              {/* Gamification Rewards Banner */}
              {data.totalXp != null && (
                <div style={{ background: '#fff7ed', border: '1px solid #e5e7eb', borderRadius: 14, padding: '18px 24px', color: '#111111', marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <i className="fa-solid fa-fire" style={{ fontSize: 26, color: '#f97316' }} />
                      <div>
                        <div style={{ fontSize: 11, color: '#f97316', fontWeight: 700, textTransform: 'uppercase' }}>Streak học tập</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#ea580c' }}>{data.streak || 1} ngày liên tiếp</div>
                      </div>
                    </div>
                    <div style={{ height: 32, width: 1, background: '#fed7aa' }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <i className="fa-solid fa-bolt" style={{ fontSize: 26, color: '#eab308' }} />
                      <div>
                        <div style={{ fontSize: 11, color: '#f97316', fontWeight: 700, textTransform: 'uppercase' }}>Điểm thưởng bài thi</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#111111' }}>
                          {data.score >= 100 ? '+230 XP (100% Tuyệt đối!)' : data.isPassed ? '+80 XP (Vượt qua bài thi)' : '+10 XP (Cố gắng lần sau nhé!)'}
                        </div>
                      </div>
                    </div>
                    {data.newBadges && data.newBadges.length > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.8)', border: '1px solid #e5e7eb', padding: '6px 12px', borderRadius: 8 }}>
                        <i className="fa-solid fa-medal" style={{ fontSize: 20, color: '#f59e0b' }} />
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#fb923c' }}>Mở khóa {data.newBadges.length} huy hiệu mới!</span>
                      </div>
                    )}
                  </div>
                  <Link to="/progress/achievements" className="btn btn-sm" style={{ background: '#fff', color: '#111111', border: '1px solid #e5e7eb', textDecoration: 'none', fontWeight: 700, fontSize: 13, padding: '8px 16px', borderRadius: 8 }}>
                    Xem BXH &amp; Huy hiệu <i className="fa-solid fa-arrow-right" />
                  </Link>
                </div>
              )}

              {/* Metrics Overview */}
              <div className="dashboard-grid" style={{ marginBottom: 32 }}>
                <div className="metric">
                  <div className="label">Điểm số Tỷ lệ %</div>
                  <div className="value" style={{ color: 'var(--primary)' }}>{data.score}%</div>
                  <small style={{ color: 'var(--muted)' }}>Điểm đạt yêu cầu: {data.passMark || 70}%</small>
                </div>
                <div className="metric">
                  <div className="label">Số câu trả lời Đúng</div>
                  <div className="value" style={{ color: '#fb923c' }}>{data.correctAnswers} / {data.totalQuestions}</div>
                  <small style={{ color: 'var(--muted)' }}>Số câu đúng / Tổng số câu</small>
                </div>
                <div className="metric">
                  <div className="label">Kết quả Đánh giá</div>
                  <div className="value" style={{ color: data.isPassed ? '#f97316' : '#991b1b' }}>{data.isPassed ? 'ĐẠT' : 'KHÔNG ĐẠT'}</div>
                  <small style={{ color: 'var(--muted)' }}>{data.isPassed ? 'Chúc mừng bạn đã vượt qua!' : 'Vui lòng ôn tập và thi lại.'}</small>
                </div>
                <div className="metric">
                  <div className="label">Chấm điểm</div>
                  <div className="value" style={{ fontSize: '1.25rem' }}>Hoàn tất</div>
                  <small style={{ color: 'var(--muted)' }}>Tự động trên Server</small>
                </div>
              </div>

              {/* Detailed Review */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                  <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#111111' }}>
                    <i className="fa-solid fa-list-check" style={{ color: 'var(--primary)', marginRight: 8 }} />
                    Chi Tiết Bài Làm &amp; Lời Giải
                  </h2>
                  <Link to="/mock-exam/history" className="btn btn-outline btn-sm">Xem lịch sử thi thử <i className="fa-solid fa-arrow-right" /></Link>
                </div>

                {(data.reviews || []).map((r) => (
                  <div key={r.questionId || r.index} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 20, marginBottom: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <span style={{ fontWeight: 800, color: 'var(--primary)' }}>Câu {r.index} / {data.totalQuestions}</span>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: 13.5,
                          padding: '4px 12px',
                          borderRadius: 6,
                          background: r.isCorrect ? '#ffedd5' : '#fee2e2',
                          color: r.isCorrect ? '#f97316' : '#991b1b',
                        }}
                      >
                        <i className={`fa-solid ${r.isCorrect ? 'fa-check' : 'fa-xmark'}`} /> {r.isCorrect ? 'ĐÚNG (+1đ)' : 'SAI (0đ)'}
                      </span>
                    </div>

                    <h4 style={{ fontSize: '1.05rem', margin: '0 0 16px', color: '#111111' }}>{r.questionText}</h4>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {OPTIONS.map((opt) => {
                        const txt = r[`option${opt}`];
                        if (!txt) return null;
                        const isUser = r.userChoice === opt;
                        const isTarget = r.correctAnswer === opt;
                        let border = '#e5e7eb';
                        let bg = '#fff';
                        if (isTarget) {
                          border = '#fdba74'; bg = '#fff7ed';
                        } else if (isUser && !isTarget) {
                          border = '#ef4444'; bg = '#fff5f5';
                        }

                        return (
                          <div key={opt} style={{ padding: '10px 14px', borderRadius: 8, border: `1px solid ${border}`, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 14.5, fontWeight: isTarget ? 700 : 400, color: isTarget ? '#f97316' : '#111111' }}>
                            <span><strong>{opt}.</strong> {txt}</span>
                            <div style={{ display: 'flex', gap: 6 }}>
                              {isUser && <span className="badge" style={{ background: '#e5e7eb', color: '#1e4e68', fontSize: 11.5, padding: '2px 8px', borderRadius: 6 }}>Đã chọn</span>}
                              {isTarget && <span className="badge" style={{ background: '#ffedd5', color: '#111111', border: '1px solid #fed7aa', fontSize: 11.5, padding: '2px 8px', borderRadius: 6 }}>Đáp án đúng</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {r.explanation && (
                      <div style={{ marginTop: 14, padding: '12px 16px', background: '#eff6ff', borderLeft: '4px solid #3b82f6', borderRadius: 6, color: '#1e40af', fontSize: 13.5 }}>
                        <i className="fa-regular fa-lightbulb" style={{ marginRight: 6 }} />
                        <strong>Lời giải chi tiết:</strong> {r.explanation}
                      </div>
                    )}

                    {!r.isCorrect && (
                      <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          onClick={() => askAi(r)}
                          style={{ background: '#fff7ed', color: '#fb923c', border: '1px solid #fed7aa', padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <i className="fa-solid fa-wand-magic-sparkles" /> AI Phân tích nguyên nhân làm sai
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </main>
    </MainLayout>
  );
}
