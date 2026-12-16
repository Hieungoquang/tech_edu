import React, { useEffect, useState, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { PRACTICE_SESSION_KEY } from '../../components/PracticeSetupModal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const OPTIONS = ['A', 'B', 'C', 'D'];

export default function PracticeQuizPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isCustomSession = searchParams.get('custom') === '1' && !id;
  const { isInstructor } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [quizTitle, setQuizTitle] = useState('Luyện tập Trắc nghiệm Tin học');
  const [questions, setQuestions] = useState([]);
  const [mode, setMode] = useState('instant'); // 'instant' | 'end'
  const [enableAiExplain, setEnableAiExplain] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({}); // { [questionId]: 'A' }
  const [flagged, setFlagged] = useState([]); // [questionId]
  const [paused, setPaused] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [serverSummary, setServerSummary] = useState(null);

  useEffect(() => {
    let mounted = true;
    const loadQuiz = async () => {
      setLoading(true);
      if (isCustomSession) {
        try {
          const saved = JSON.parse(sessionStorage.getItem(PRACTICE_SESSION_KEY) || 'null');
          if (saved && Array.isArray(saved.questions) && saved.questions.length > 0) {
            setQuizTitle(saved.quizTitle || 'Luyện tập Trắc nghiệm');
            setQuestions(saved.questions);
            setAnswers(saved.answers || {});
            setFlagged(saved.flagged || []);
            setCurrentIdx(saved.currentIdx || 0);
            setElapsedSec(saved.elapsedSec || 0);
            setMode(saved.config?.showAnswerImmediately === false ? 'end' : 'instant');
            setEnableAiExplain(saved.config?.enableAiExplain !== false);
            setLoading(false);
            return;
          }
        } catch {
          /* fallback to API */
        }
      }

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
    return () => {
      mounted = false;
    };
  }, [id, isCustomSession, toast]);

  // Auto-save custom session progress for recovery on reload (Section 7.3)
  useEffect(() => {
    if (!isCustomSession || loading || questions.length === 0) return;
    try {
      const existing = JSON.parse(sessionStorage.getItem(PRACTICE_SESSION_KEY) || '{}');
      sessionStorage.setItem(
        PRACTICE_SESSION_KEY,
        JSON.stringify({
          ...existing,
          quizTitle,
          questions,
          answers,
          flagged,
          currentIdx,
          elapsedSec,
          submitted,
        })
      );
    } catch {
      /* ignore */
    }
  }, [isCustomSession, loading, quizTitle, questions, answers, flagged, currentIdx, elapsedSec, submitted]);

  // Timer (supports Pause/Resume in Practice mode)
  useEffect(() => {
    if (loading || submitted || paused || questions.length === 0) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [loading, submitted, paused, questions.length]);

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleSelectOption = (q, opt) => {
    if (submitted || paused) return;
    if (mode === 'instant' && answers[q.id]) return;
    setAnswers((prev) => ({ ...prev, [q.id]: opt }));
  };

  const toggleFlag = (qId) => {
    setFlagged((prev) => (prev.includes(qId) ? prev.filter((x) => x !== qId) : [...prev, qId]));
  };

  const handleFinishQuiz = async () => {
    setSubmitted(true);
    setPaused(false);
    if (isCustomSession) {
      sessionStorage.removeItem(PRACTICE_SESSION_KEY);
    }
    try {
      const url = id ? `/api/web/practice/quiz/${id}/submit` : '/api/web/practice/quiz/submit';
      const res = await api.post(url, {
        answers,
        questionIds: questions.map((q) => q.id),
      });
      if (res.data?.success) {
        setServerSummary(res.data);
      }
    } catch {
      /* fallback to client calculation */
    }
  };

  const handleReset = () => {
    setAnswers({});
    setFlagged([]);
    setSubmitted(false);
    setPaused(false);
    setServerSummary(null);
    setCurrentIdx(0);
    setElapsedSec(0);
  };

  const handleRetryWrong = () => {
    const wrongQuestions = questions.filter((q) => {
      const c = answers[q.id];
      return !c || !q.correctAnswer || c.toUpperCase() !== q.correctAnswer.toUpperCase();
    });
    if (wrongQuestions.length === 0) {
      toast.info('Bạn đã trả lời đúng toàn bộ câu hỏi!');
      return;
    }
    setQuizTitle(`Luyện lại ${wrongQuestions.length} câu làm sai`);
    setQuestions(wrongQuestions);
    setAnswers({});
    setFlagged([]);
    setSubmitted(false);
    setPaused(false);
    setServerSummary(null);
    setCurrentIdx(0);
    setElapsedSec(0);
  };

  const handleAiHint = (q) => {
    if (typeof window.openAiTutor === 'function') {
      window.openAiTutor(`Hãy gợi ý cách suy luận (không tiết lộ ngay đáp án) cho câu hỏi sau:\n"${q.questionText}"`);
    } else {
      toast.info('Hãy mở trợ lý Clippy AI ở góc dưới bên phải để nhận gợi ý.');
    }
  };

  const handleAiExplain = (q, chosen) => {
    const chosenText = chosen ? `${chosen}. ${q[`option${chosen}`] || ''}` : 'Chưa trả lời';
    const correctKey = (q.correctAnswer || 'A').toUpperCase();
    const correctText = `${correctKey}. ${q[`option${correctKey}`] || ''}`;
    if (typeof window.explainQuestionWithAi === 'function') {
      window.explainQuestionWithAi(q.questionText, `Đáp án đã chọn: ${chosenText}`, `Đáp án đúng: ${correctText}`, q.category || quizTitle);
    } else if (typeof window.openAiTutor === 'function') {
      window.openAiTutor(`Giải thích giúp mình vì sao đáp án đúng của câu "${q.questionText}" là ${correctText} (mình chọn ${chosenText}).`);
    }
  };

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter((q) => {
    const c = answers[q.id];
    return c && q.correctAnswer && c.toUpperCase() === q.correctAnswer.toUpperCase();
  }).length;
  const wrongCount = questions.filter((q) => {
    const c = answers[q.id];
    return c && (!q.correctAnswer || c.toUpperCase() !== q.correctAnswer.toUpperCase());
  }).length;
  const skippedCount = questions.length - answeredCount;
  const scorePercent = questions.length > 0 ? Math.round((correctCount * 100) / questions.length) : 0;

  const topicBreakdown = useMemo(() => {
    if (serverSummary?.topicBreakdown) return serverSummary.topicBreakdown;
    const map = {};
    questions.forEach((q) => {
      const cat = q.category || 'Tin học cơ bản';
      if (!map[cat]) map[cat] = { topic: cat, correct: 0, total: 0 };
      map[cat].total++;
      const c = answers[q.id];
      if (c && q.correctAnswer && c.toUpperCase() === q.correctAnswer.toUpperCase()) {
        map[cat].correct++;
      }
    });
    return Object.values(map).map((t) => ({ ...t, percent: t.total ? Math.round((t.correct * 100) / t.total) : 0 }));
  }, [serverSummary, questions, answers]);

  const currentQ = questions[currentIdx];

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 22, paddingBottom: 56, minHeight: '80vh' }}>
        <div className="container" style={{ maxWidth: 1180 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#64748b' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, color: '#4a9dec', marginBottom: 10 }} />
              <div>Đang tải bộ câu hỏi luyện tập...</div>
            </div>
          ) : questions.length === 0 ? (
            <div style={{ padding: '72px 20px', textAlign: 'center', background: '#fff', borderRadius: 16, border: '1.5px dashed #cbd5e1' }}>
              <div style={{ fontSize: 44, marginBottom: 12, color: '#4a9dec' }}>
                <i className="fa-solid fa-circle-question" />
              </div>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: '0 0 8px' }}>Chưa có câu hỏi nào</h2>
              <p style={{ fontSize: 15, color: '#64748b', maxWidth: 500, margin: '0 auto 22px' }}>
                Bạn có thể quay lại Trung tâm Luyện tập để cấu hình lại bộ lọc môn học hoặc độ khó.
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                {isInstructor && (
                  <Link to="/practice/create" className="btn btn-primary">+ Đăng câu hỏi mới</Link>
                )}
                <Link to="/practice" className="btn btn-outline">
                  <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} /> Quay lại Luyện tập
                </Link>
              </div>
            </div>
          ) : submitted ? (
            /* ==================== RESULT SUMMARY & REVIEW ==================== */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div
                style={{
                  background: '#fff',
                  borderRadius: 18,
                  border: '1px solid #e5e7eb',
                  padding: '26px 28px',
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
                  <div>
                    <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: scorePercent >= 70 ? '#dcfce7' : '#fef2f2', color: scorePercent >= 70 ? '#15803d' : '#b91c1c' }}>
                      {scorePercent >= 70 ? 'ĐẠT YÊU CẦU ✓' : 'CẦN ÔN TẬP THÊM'}
                    </span>
                    <h1 style={{ margin: '8px 0 4px', fontSize: 22, fontWeight: 800, color: '#0f172a' }}>{quizTitle}</h1>
                    <div style={{ fontSize: 13.5, color: '#64748b' }}>
                      Thời gian làm bài: <strong>{formatTime(elapsedSec)}</strong>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 38, fontWeight: 900, color: scorePercent >= 70 ? '#16a34a' : '#ef4444', lineHeight: 1 }}>
                      {scorePercent}%
                    </div>
                    <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                      {correctCount}/{questions.length} câu đúng
                    </div>
                  </div>
                </div>

                {/* Stats Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 20 }}>
                  <div style={{ padding: 14, borderRadius: 12, background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#15803d' }}>Câu đúng</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: '#166534' }}>{correctCount}</div>
                  </div>
                  <div style={{ padding: 14, borderRadius: 12, background: '#fef2f2', border: '1px solid #fecaca' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#b91c1c' }}>Câu sai</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: '#991b1b' }}>{wrongCount}</div>
                  </div>
                  <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>Bỏ trống</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: '#334155' }}>{skippedCount}</div>
                  </div>
                </div>

                {/* Topic Breakdown */}
                {topicBreakdown.length > 0 && (
                  <div style={{ marginBottom: 20, padding: 16, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: '#111111', marginBottom: 10 }}>
                      <i className="fa-solid fa-chart-bar" style={{ marginRight: 6 }} />
                      Kết quả theo chủ đề
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {topicBreakdown.map((t) => (
                        <div key={t.topic}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                            <span>{t.topic}</span>
                            <span style={{ color: t.percent >= 70 ? '#16a34a' : '#dc2626' }}>
                              {t.correct}/{t.total} ({t.percent}%)
                            </span>
                          </div>
                          <div style={{ height: 7, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
                            <div style={{ width: `${t.percent}%`, height: '100%', background: t.percent >= 70 ? '#22c55e' : '#ef4444' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {(wrongCount > 0 || skippedCount > 0) && (
                    <button type="button" onClick={handleRetryWrong} className="btn btn-primary" style={{ background: '#dc2626', borderColor: '#dc2626' }}>
                      <i className="fa-solid fa-rotate-right" style={{ marginRight: 6 }} />
                      Luyện lại {wrongCount + skippedCount} câu chưa đúng
                    </button>
                  )}
                  <button type="button" onClick={handleReset} className="btn btn-outline">
                    <i className="fa-solid fa-redo" style={{ marginRight: 6 }} /> Làm lại toàn bộ
                  </button>
                  <Link to="/practice" className="btn btn-outline" style={{ textDecoration: 'none' }}>
                    <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} /> Về Trung tâm Luyện tập
                  </Link>
                </div>
              </div>

              {/* Detailed Review List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {questions.map((q, i) => {
                  const chosen = answers[q.id];
                  const correctKey = (q.correctAnswer || '').toUpperCase();
                  const isCorrect = chosen && chosen.toUpperCase() === correctKey;
                  return (
                    <div
                      key={q.id}
                      style={{
                        background: '#fff',
                        borderRadius: 14,
                        border: `1.5px solid ${isCorrect ? '#bbf7d0' : '#fecaca'}`,
                        padding: 18,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
                        <div style={{ fontWeight: 700, fontSize: 15, color: '#0f172a' }}>
                          Câu {i + 1}: {q.questionText}
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 700, padding: '2px 10px', borderRadius: 999, background: isCorrect ? '#dcfce7' : '#fee2e2', color: isCorrect ? '#15803d' : '#b91c1c', flexShrink: 0 }}>
                          {isCorrect ? 'Đúng ✓' : chosen ? 'Sai ✗' : 'Bỏ trống'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                        {OPTIONS.map((opt) => {
                          const text = q[`option${opt}`];
                          if (!text) return null;
                          const isOptCorrect = opt === correctKey;
                          const isOptChosen = chosen && chosen.toUpperCase() === opt;
                          let bg = '#f8fafc';
                          let border = '#e2e8f0';
                          if (isOptCorrect) {
                            bg = '#ecfdf5';
                            border = '#22c55e';
                          } else if (isOptChosen) {
                            bg = '#fef2f2';
                            border = '#ef4444';
                          }
                          return (
                            <div key={opt} style={{ padding: '8px 12px', borderRadius: 8, background: bg, border: `1px solid ${border}`, fontSize: 13.5 }}>
                              <strong>{opt}.</strong> {text}
                              {isOptCorrect && <span style={{ marginLeft: 8, color: '#15803d', fontWeight: 700 }}>(Đáp án đúng)</span>}
                              {isOptChosen && !isOptCorrect && <span style={{ marginLeft: 8, color: '#dc2626', fontWeight: 700 }}>(Bạn chọn)</span>}
                            </div>
                          );
                        })}
                      </div>

                      {q.explanation && (
                        <div style={{ padding: '10px 12px', borderRadius: 8, background: '#f0f7ff', border: '1px solid #bae0fd', fontSize: 13, color: '#2b84d8', marginBottom: 8 }}>
                          <strong>Giải thích:</strong> {q.explanation}
                        </div>
                      )}

                      {enableAiExplain && !isCorrect && (
                        <button
                          type="button"
                          onClick={() => handleAiExplain(q, chosen)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 8,
                            border: '1px solid #bae0fd',
                            background: '#f0f7ff',
                            color: '#4a9dec',
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <i className="fa-solid fa-wand-magic-sparkles" style={{ marginRight: 6 }} />
                          Hỏi Clippy AI giải thích chi tiết
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ==================== ACTIVE PRACTICE RUNNER ==================== */
            <div>
              {/* Top Bar */}
              <div
                style={{
                  background: '#fff',
                  border: '1px solid #e5e7eb',
                  borderRadius: 14,
                  padding: '14px 18px',
                  marginBottom: 18,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#4a9dec', marginBottom: 2 }}>
                    CHẾ ĐỘ LUYỆN TẬP • {mode === 'instant' ? 'Xem đáp án ngay' : 'Xem đáp án cuối bài'}
                  </div>
                  <h1 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>{quizTitle}</h1>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, fontWeight: 800, color: '#111111', background: '#f0f7ff', padding: '6px 12px', borderRadius: 10, border: '1px solid #bae0fd' }}>
                    <i className="fa-regular fa-clock" style={{ marginRight: 6 }} />
                    {formatTime(elapsedSec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    className="btn btn-sm btn-outline"
                  >
                    <i className={`fa-solid ${paused ? 'fa-play' : 'fa-pause'}`} style={{ marginRight: 5 }} />
                    {paused ? 'Tiếp tục' : 'Tạm dừng'}
                  </button>
                  <button
                    type="button"
                    onClick={handleFinishQuiz}
                    className="btn btn-sm btn-primary"
                  >
                    <i className="fa-solid fa-check-double" style={{ marginRight: 5 }} />
                    Nộp bài ({answeredCount}/{questions.length})
                  </button>
                </div>
              </div>

              {paused ? (
                <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', padding: '60px 24px', textAlign: 'center' }}>
                  <div style={{ fontSize: 40, color: '#4a9dec', marginBottom: 12 }}>
                    <i className="fa-solid fa-circle-pause" />
                  </div>
                  <h2 style={{ margin: '0 0 8px', color: '#0f172a' }}>Đã tạm dừng lượt luyện tập</h2>
                  <p style={{ margin: '0 0 20px', color: '#64748b' }}>
                    Tiến độ làm bài của bạn ({answeredCount}/{questions.length} câu) đã được giữ nguyên.
                  </p>
                  <button type="button" className="btn btn-primary" onClick={() => setPaused(false)}>
                    <i className="fa-solid fa-play" style={{ marginRight: 6 }} /> Tiếp tục làm bài
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px', gap: 20, alignItems: 'start' }}>
                  {/* Question Card */}
                  {currentQ && (
                    <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', padding: 24 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 800, color: '#4a9dec', background: '#f0f7ff', padding: '4px 11px', borderRadius: 999 }}>
                          Câu {currentIdx + 1} / {questions.length}
                          {currentQ.category ? ` • ${currentQ.category}` : ''}
                        </span>
                        <div style={{ display: 'flex', gap: 8 }}>
                          {enableAiExplain && (
                            <button
                              type="button"
                              onClick={() => handleAiHint(currentQ)}
                              style={{ padding: '5px 11px', borderRadius: 8, border: '1px solid #fde68a', background: '#fffbeb', color: '#92400e', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
                            >
                              <i className="fa-solid fa-lightbulb" style={{ marginRight: 5 }} /> Gợi ý AI
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleFlag(currentQ.id)}
                            style={{
                              padding: '5px 11px',
                              borderRadius: 8,
                              border: `1px solid ${flagged.includes(currentQ.id) ? '#f59e0b' : '#cbd5e1'}`,
                              background: flagged.includes(currentQ.id) ? '#fef3c7' : '#fff',
                              color: flagged.includes(currentQ.id) ? '#b45309' : '#475569',
                              fontSize: 12.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <i className="fa-solid fa-flag" style={{ marginRight: 5 }} />
                            {flagged.includes(currentQ.id) ? 'Đã đánh dấu' : 'Xem lại sau'}
                          </button>
                        </div>
                      </div>

                      <h2 style={{ margin: '0 0 18px', fontSize: 17.5, fontWeight: 700, color: '#0f172a', lineHeight: 1.55 }}>
                        {currentQ.questionText}
                      </h2>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {OPTIONS.map((opt) => {
                          const text = currentQ[`option${opt}`];
                          if (!text) return null;
                          const chosen = answers[currentQ.id];
                          const isSelected = chosen === opt;
                          const showFeedback = mode === 'instant' && Boolean(chosen);
                          const isRight = opt === (currentQ.correctAnswer || '').toUpperCase();

                          let border = isSelected ? '#4a9dec' : '#e2e8f0';
                          let bg = isSelected ? '#f0f7ff' : '#fff';
                          if (showFeedback) {
                            if (isRight) {
                              border = '#22c55e';
                              bg = '#ecfdf5';
                            } else if (isSelected) {
                              border = '#ef4444';
                              bg = '#fef2f2';
                            }
                          }

                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleSelectOption(currentQ, opt)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 12,
                                padding: '12px 15px',
                                borderRadius: 12,
                                border: `1.5px solid ${border}`,
                                background: bg,
                                textAlign: 'left',
                                cursor: showFeedback ? 'default' : 'pointer',
                                fontSize: 14.5,
                                color: '#0f172a',
                              }}
                            >
                              <span
                                style={{
                                  width: 28,
                                  height: 28,
                                  borderRadius: 8,
                                  background: isSelected ? '#4a9dec' : '#f1f5f9',
                                  color: isSelected ? '#fff' : '#334155',
                                  display: 'grid',
                                  placeItems: 'center',
                                  fontWeight: 800,
                                  fontSize: 13,
                                  flexShrink: 0,
                                }}
                              >
                                {opt}
                              </span>
                              <span style={{ flex: 1 }}>{text}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Instant feedback explanation + AI explain */}
                      {mode === 'instant' && answers[currentQ.id] && (
                        <div style={{ marginTop: 16, padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e5e7eb' }}>
                          <div style={{ fontWeight: 800, fontSize: 14, color: answers[currentQ.id] === (currentQ.correctAnswer || '').toUpperCase() ? '#15803d' : '#dc2626', marginBottom: 6 }}>
                            {answers[currentQ.id] === (currentQ.correctAnswer || '').toUpperCase()
                              ? '✓ Chính xác!'
                              : `✗ Chưa đúng — Đáp án đúng là ${currentQ.correctAnswer}`}
                          </div>
                          {currentQ.explanation && (
                            <div style={{ fontSize: 13.5, color: '#334155', marginBottom: 8 }}>{currentQ.explanation}</div>
                          )}
                          {enableAiExplain && answers[currentQ.id] !== (currentQ.correctAnswer || '').toUpperCase() && (
                            <button
                              type="button"
                              onClick={() => handleAiExplain(currentQ, answers[currentQ.id])}
                              style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #bae0fd', background: '#fff', color: '#4a9dec', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
                            >
                              <i className="fa-solid fa-wand-magic-sparkles" style={{ marginRight: 5 }} />
                              Nhờ Clippy AI giải thích câu này
                            </button>
                          )}
                        </div>
                      )}

                      {/* Prev / Next */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={currentIdx === 0}
                          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                        >
                          <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} /> Câu trước
                        </button>
                        {currentIdx < questions.length - 1 ? (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                          >
                            Câu tiếp theo <i className="fa-solid fa-arrow-right" style={{ marginLeft: 6 }} />
                          </button>
                        ) : (
                          <button type="button" className="btn btn-primary" onClick={handleFinishQuiz}>
                            Hoàn thành &amp; Xem kết quả
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Question Navigator Sidebar */}
                  <aside style={{ background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', padding: 18, position: 'sticky', top: 84 }}>
                    <div style={{ fontWeight: 800, fontSize: 14.5, color: '#0f172a', marginBottom: 12 }}>
                      Danh sách câu hỏi ({answeredCount}/{questions.length})
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                      {questions.map((q, idx) => {
                        const ans = answers[q.id];
                        const isCur = idx === currentIdx;
                        const isFlag = flagged.includes(q.id);
                        let bg = '#f8fafc';
                        let color = '#334155';
                        let border = '#e2e8f0';
                        if (ans) {
                          if (mode === 'instant') {
                            const ok = ans.toUpperCase() === (q.correctAnswer || '').toUpperCase();
                            bg = ok ? '#dcfce7' : '#fee2e2';
                            color = ok ? '#15803d' : '#b91c1c';
                            border = ok ? '#86efac' : '#fca5a5';
                          } else {
                            bg = '#e0effe';
                            color = '#2b84d8';
                            border = '#bae0fd';
                          }
                        }
                        if (isCur) border = '#111111';
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => setCurrentIdx(idx)}
                            style={{
                              position: 'relative',
                              height: 36,
                              borderRadius: 8,
                              border: `1.5px solid ${border}`,
                              background: bg,
                              color,
                              fontWeight: 700,
                              fontSize: 13,
                              cursor: 'pointer',
                            }}
                          >
                            {idx + 1}
                            {isFlag && (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: 2,
                                  right: 2,
                                  width: 6,
                                  height: 6,
                                  borderRadius: '50%',
                                  background: '#f59e0b',
                                }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </aside>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </MainLayout>
  );
}
