import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const OPTIONS = ['A', 'B', 'C', 'D'];

export default function PracticeQuizPage() {
  const { id } = useParams();
  const { isInstructor } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [quizTitle, setQuizTitle] = useState('Luyện tập Trắc nghiệm Tin học');
  const [questions, setQuestions] = useState([]);
  const [mode, setMode] = useState('instant'); // 'instant' | 'exam'
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({}); // { [questionId]: 'A' }
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [serverSummary, setServerSummary] = useState(null);

  useEffect(() => {
    let mounted = true;
    const loadQuiz = async () => {
      setLoading(true);
      try {
        const url = id ? `/api/web/practice/quiz/${id}` : '/api/web/practice/quiz';
        const res = await api.get(url);
        if (mounted && res.data?.success) {
          setQuizTitle(res.data.quizTitle || 'Luyện tập Trắc nghiệm Tin học');
          setQuestions(res.data.questions || []);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải bộ câu hỏi.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadQuiz();
    return () => { mounted = false; };
  }, [id]);

  useEffect(() => {
    if (loading || submitted || questions.length === 0) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [loading, submitted, questions.length]);

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleSelectOption = (q, opt) => {
    if (submitted) return;
    if (mode === 'instant' && answers[q.id]) return; // lock once answered in instant mode
    setAnswers((prev) => ({ ...prev, [q.id]: opt }));
  };

  const handleFinishQuiz = async () => {
    setSubmitted(true);
    try {
      const url = id ? `/api/web/practice/quiz/${id}/submit` : '/api/web/practice/quiz/submit';
      const res = await api.post(url, { answers });
      if (res.data?.success) {
        setServerSummary(res.data);
      }
    } catch {
      // Fallback to client calculation
    }
  };

  const handleReset = () => {
    setAnswers({});
    setSubmitted(false);
    setServerSummary(null);
    setCurrentIdx(0);
    setElapsedSec(0);
  };

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter((q) => {
    const c = answers[q.id];
    return c && q.correctAnswer && c.toUpperCase() === q.correctAnswer.toUpperCase();
  }).length;
  const wrongCount = answeredCount - correctCount;
  const scorePercent = questions.length > 0 ? Math.round((correctCount * 100) / questions.length) : 0;

  const currentQ = questions[currentIdx];

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 24, minHeight: '80vh' }}>
        <div className="container">
          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, marginBottom: 10 }} />
              <div>Đang tải bộ câu hỏi...</div>
            </div>
          ) : questions.length === 0 ? (
            <div className="empty-placeholder" style={{ padding: '80px 20px', textAlign: 'center', background: '#fff', borderRadius: 16, border: '1.5px dashed var(--line, #dbeafe)' }}>
              <div style={{ fontSize: 48, marginBottom: 12, color: '#0284c7' }}><i className="fa-solid fa-circle-question" /></div>
              <h2 style={{ fontSize: 26, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px' }}>Hiện chưa có dữ liệu</h2>
              <p style={{ fontSize: 16, color: 'var(--muted)', maxWidth: 520, margin: '0 auto 24px' }}>
                Bộ câu hỏi trắc nghiệm sẽ hiển thị tại đây sau khi giảng viên hoặc quản trị viên đăng bài.
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                {isInstructor && (
                  <Link to="/practice/create" className="btn btn-primary">+ Đăng câu hỏi mới</Link>
                )}
                <Link to="/practice" className="btn btn-outline"><i className="fa-solid fa-arrow-left" /> Quay lại danh sách luyện tập</Link>
              </div>
            </div>
          ) : (
            <>
              {/* Top Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, background: '#fff', border: '1px solid #dbeafe', borderRadius: 16, padding: '16px 22px', marginBottom: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Link to="/practice" className="btn btn-outline btn-sm" style={{ borderRadius: 10, fontWeight: 700 }}>
                    <i className="fa-solid fa-arrow-left" /> Quay lại
                  </Link>
                  <div>
                    <h1 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: '#0c4a6e' }}>{quizTitle}</h1>
                    <div style={{ fontSize: 12.5, color: '#527a9a' }}>Chọn trực tiếp vào đáp án A, B, C hoặc D để làm bài</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 15, color: '#0284c7', background: '#f0f7ff', padding: '6px 12px', borderRadius: 10, border: '1px solid #dbeafe' }}>
                    <i className="fa-regular fa-clock" /> {formatTime(elapsedSec)}
                  </span>
                  <div style={{ display: 'inline-flex', background: '#edf6ff', padding: 4, borderRadius: 10, gap: 4 }}>
                    <button
                      type="button"
                      onClick={() => setMode('instant')}
                      style={{
                        border: 'none',
                        background: mode === 'instant' ? '#fff' : 'transparent',
                        color: mode === 'instant' ? '#0284c7' : '#527a9a',
                        padding: '7px 14px',
                        borderRadius: 8,
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <i className="fa-solid fa-bolt" /> Biết kết quả ngay
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('exam')}
                      style={{
                        border: 'none',
                        background: mode === 'exam' ? '#fff' : 'transparent',
                        color: mode === 'exam' ? '#0284c7' : '#527a9a',
                        padding: '7px 14px',
                        borderRadius: 8,
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <i className="fa-solid fa-clipboard-check" /> Làm hết rồi chấm
                    </button>
                  </div>
                </div>
              </div>

              {/* Main 2-column grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 24, alignItems: 'start' }}>
                <div>
                  {/* Summary Banner when submitted */}
                  {submitted && (
                    <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 18, padding: '28px 24px', textAlign: 'center', marginBottom: 20 }}>
                      <div style={{ fontSize: 44, marginBottom: 8 }}>
                        {scorePercent >= 70 ? (
                          <i className="fa-solid fa-trophy" style={{ color: '#f59e0b' }} />
                        ) : (
                          <i className="fa-solid fa-pen-to-square" style={{ color: '#0284c7' }} />
                        )}
                      </div>
                      <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800, color: '#0c4a6e' }}>
                        Kết quả luyện tập: {serverSummary?.score ?? scorePercent}%
                      </h2>
                      <p style={{ margin: '0 0 18px', color: '#527a9a', fontSize: 14.5 }}>
                        Đúng <strong>{serverSummary?.correctAnswers ?? correctCount}/{serverSummary?.totalQuestions ?? questions.length}</strong> câu • Thời gian: <strong>{formatTime(elapsedSec)}</strong>
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                        <button type="button" className="btn btn-primary" onClick={handleReset}>
                          <i className="fa-solid fa-rotate-right" /> Làm lại bộ câu hỏi
                        </button>
                        <Link to="/practice" className="btn btn-outline">Về trang Luyện tập</Link>
                      </div>
                    </div>
                  )}

                  {/* Active Question Card */}
                  {currentQ && (
                    <section style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 18, padding: 28, boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 18, paddingBottom: 14, borderBottom: '1px solid #edf6ff' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ background: '#f0f7ff', color: '#0284c7', fontWeight: 800, fontSize: 13.5, padding: '5px 12px', borderRadius: 8, border: '1px solid #dbeafe' }}>
                            Câu {currentIdx + 1} / {questions.length}
                          </span>
                          <span style={{ background: '#e0f2fe', color: '#0369a1', fontWeight: 700, fontSize: 12.5, padding: '4px 10px', borderRadius: 8 }}>
                            {currentQ.category || 'Tin học'}
                          </span>
                          <span style={{ background: '#f0f7ff', color: '#2b5b7c', fontWeight: 600, fontSize: 12, padding: '4px 10px', borderRadius: 8, border: '1px solid #dbeafe' }}>
                            {currentQ.difficultyLabel || 'Cơ bản'}
                          </span>
                        </div>
                        <span style={{ fontSize: 12.5, color: '#527a9a', fontWeight: 600 }}>{currentQ.points || 1} điểm</span>
                      </div>

                      <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0c4a6e', lineHeight: 1.55, margin: '0 0 22px' }}>
                        {currentQ.questionText}
                      </h3>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {OPTIONS.map((opt) => {
                          const text = currentQ[`option${opt}`];
                          if (!text) return null;
                          const userChoice = answers[currentQ.id];
                          const reveal = submitted || (mode === 'instant' && Boolean(userChoice));
                          const isSelected = userChoice === opt;
                          const isCorrectOpt = currentQ.correctAnswer?.toUpperCase() === opt;

                          let borderColor = '#dbeafe';
                          let bg = '#ffffff';
                          let circleBg = '#edf6ff';
                          let circleColor = '#1e4e68';

                          if (reveal) {
                            if (isCorrectOpt) {
                              borderColor = '#0284c7';
                              bg = '#f0f9ff';
                              circleBg = '#e0f2fe';
                              circleColor = '#0369a1';
                            } else if (isSelected && !isCorrectOpt) {
                              borderColor = '#fda4af';
                              bg = '#fff1f2';
                              circleBg = '#ffe4e6';
                              circleColor = '#9f1239';
                            }
                          } else if (isSelected) {
                            borderColor = '#0284c7';
                            bg = '#f0f7ff';
                            circleBg = '#e0f2fe';
                            circleColor = '#0369a1';
                          }

                          return (
                            <div
                              key={opt}
                              onClick={() => handleSelectOption(currentQ, opt)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 14,
                                padding: '15px 18px',
                                border: `2px solid ${borderColor}`,
                                borderRadius: 14,
                                background: bg,
                                cursor: submitted ? 'default' : 'pointer',
                                transition: 'all 0.18s ease',
                              }}
                            >
                              <div
                                style={{
                                  width: 36,
                                  height: 36,
                                  borderRadius: '50%',
                                  background: circleBg,
                                  color: circleColor,
                                  border: '2px solid #cbd5e1',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 800,
                                  fontSize: 14,
                                  flexShrink: 0,
                                }}
                              >
                                {opt}
                              </div>
                              <div style={{ flex: 1, fontSize: 15, color: '#0c4a6e', fontWeight: isSelected || (reveal && isCorrectOpt) ? 600 : 500 }}>
                                {text}
                              </div>
                              {reveal && isCorrectOpt && (
                                <i className="fa-solid fa-circle-check" style={{ fontSize: 18, color: '#0284c7' }} />
                              )}
                              {reveal && isSelected && !isCorrectOpt && (
                                <i className="fa-solid fa-circle-xmark" style={{ fontSize: 18, color: '#f43f5e' }} />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Explanation */}
                      {(submitted || (mode === 'instant' && answers[currentQ.id])) && (
                        <div
                          style={{
                            marginTop: 20,
                            padding: '16px 20px',
                            borderRadius: 12,
                            background: answers[currentQ.id] === currentQ.correctAnswer ? '#f0f7ff' : '#fffbeb',
                            border: `1px solid ${answers[currentQ.id] === currentQ.correctAnswer ? '#dbeafe' : '#fde68a'}`,
                            color: answers[currentQ.id] === currentQ.correctAnswer ? '#0369a1' : '#92400e',
                            fontSize: 14,
                            lineHeight: 1.6,
                          }}
                        >
                          <strong>
                            {answers[currentQ.id] === currentQ.correctAnswer ? (
                              <><i className="fa-solid fa-check" /> Chính xác!</>
                            ) : (
                              <><i className="fa-solid fa-xmark" /> Đáp án đúng là {currentQ.correctAnswer}.</>
                            )}
                          </strong>{' '}
                          {currentQ.explanation || 'Hãy ôn lại kiến thức liên quan để ghi nhớ tốt hơn.'}
                        </div>
                      )}

                      {/* Navigation */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: 26, paddingTop: 20, borderTop: '1px solid #dbeafe' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={currentIdx === 0}
                          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                        >
                          <i className="fa-solid fa-chevron-left" /> Câu trước
                        </button>

                        {currentIdx < questions.length - 1 ? (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                          >
                            Câu tiếp theo <i className="fa-solid fa-chevron-right" />
                          </button>
                        ) : (
                          !submitted && (
                            <button type="button" className="btn btn-primary" onClick={handleFinishQuiz}>
                              <i className="fa-solid fa-flag-checkered" /> Chấm điểm &amp; Xem kết quả
                            </button>
                          )
                        )}
                      </div>
                    </section>
                  )}
                </div>

                {/* Sidebar Palette */}
                <aside style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 18, padding: 22, position: 'sticky', top: 88 }}>
                  <div style={{ fontWeight: 800, fontSize: 15, color: '#0c4a6e', marginBottom: 4 }}>
                    <i className="fa-solid fa-grip" style={{ color: '#0ea5e9' }} /> Danh sách câu hỏi
                  </div>
                  <div style={{ fontSize: 12.5, color: '#527a9a' }}>
                    Đã trả lời {answeredCount}/{questions.length} câu
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, margin: '14px 0' }}>
                    <div style={{ background: '#f0f7ff', border: '1px solid #dbeafe', borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}>
                      <span style={{ fontSize: 17, fontWeight: 800, display: 'block', color: '#0284c7' }}>{answeredCount}</span>
                      <span style={{ fontSize: 11, color: '#527a9a', fontWeight: 600 }}>Đã làm</span>
                    </div>
                    <div style={{ background: '#f0f7ff', border: '1px solid #dbeafe', borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}>
                      <span style={{ fontSize: 17, fontWeight: 800, display: 'block', color: '#0ea5e9' }}>
                        {submitted || mode === 'instant' ? correctCount : '-'}
                      </span>
                      <span style={{ fontSize: 11, color: '#527a9a', fontWeight: 600 }}>Đúng</span>
                    </div>
                    <div style={{ background: '#f0f7ff', border: '1px solid #dbeafe', borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}>
                      <span style={{ fontSize: 17, fontWeight: 800, display: 'block', color: '#f43f5e' }}>
                        {submitted || mode === 'instant' ? wrongCount : '-'}
                      </span>
                      <span style={{ fontSize: 11, color: '#527a9a', fontWeight: 600 }}>Sai</span>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginTop: 12, maxHeight: 280, overflowY: 'auto' }}>
                    {questions.map((q, idx) => {
                      const ans = answers[q.id];
                      const reveal = submitted || (mode === 'instant' && Boolean(ans));
                      const isCorrect = ans && q.correctAnswer && ans.toUpperCase() === q.correctAnswer.toUpperCase();
                      let bg = '#fff';
                      let border = '#cbd5e1';
                      let color = '#2b5b7c';

                      if (reveal && ans) {
                        if (isCorrect) {
                          bg = '#e0f2fe'; border = '#0284c7'; color = '#0369a1';
                        } else {
                          bg = '#ffe4e6'; border = '#fda4af'; color = '#9f1239';
                        }
                      } else if (ans) {
                        bg = '#e0f2fe'; border = '#0284c7'; color = '#0369a1';
                      }

                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setCurrentIdx(idx)}
                          style={{
                            height: 38,
                            borderRadius: 9,
                            border: `1.5px solid ${border}`,
                            background: bg,
                            color,
                            fontWeight: 700,
                            fontSize: 13,
                            cursor: 'pointer',
                            outline: idx === currentIdx ? '2px solid #38bdf8' : 'none',
                            outlineOffset: 1,
                          }}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {!submitted ? (
                      <button type="button" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleFinishQuiz}>
                        <i className="fa-solid fa-paper-plane" /> Nộp bài &amp; Chấm điểm
                      </button>
                    ) : (
                      <button type="button" className="btn btn-outline" style={{ width: '100%', justifyContent: 'center' }} onClick={handleReset}>
                        <i className="fa-solid fa-rotate-right" /> Làm lại
                      </button>
                    )}
                  </div>
                </aside>
              </div>
            </>
          )}
        </div>
      </main>
    </MainLayout>
  );
}
