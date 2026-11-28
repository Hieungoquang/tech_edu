import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

const OPTIONS = ['A', 'B', 'C', 'D'];

export default function ExamRoomPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [examData, setExamData] = useState(null);
  const [answers, setAnswers] = useState({}); // { [questionId]: 'A' }
  const [flagged, setFlagged] = useState({}); // { [questionId]: true }
  const [timeLeft, setTimeLeft] = useState(3600);
  const [submitting, setSubmitting] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Đã đồng bộ');
  const [highlightedId, setHighlightedId] = useState(null);

  const submittedRef = useRef(false);
  const answersRef = useRef({});
  answersRef.current = answers;

  useEffect(() => {
    let mounted = true;
    const startRoom = async () => {
      try {
        const res = await api.get(`/api/web/exam/${id}/room`);
        if (mounted && res.data?.success) {
          setExamData(res.data);
          setTimeLeft((res.data.durationMinutes || 60) * 60);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể vào phòng thi.');
        navigate('/mock-exam');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    startRoom();
    return () => { mounted = false; };
  }, [id, navigate]);

  const submitExamNow = useCallback(async (isAuto = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      const res = await api.post(`/api/web/exam/${id}/submit`, {
        answers: answersRef.current,
      });
      if (res.data?.success) {
        toast.success(isAuto ? 'Hết giờ! Hệ thống đã tự động nộp bài.' : 'Đã nộp bài thi thành công!');
        navigate(`/mock-exam/result/${res.data.resultId}`, { state: { resultData: res.data }, replace: true });
      } else {
        submittedRef.current = false;
        toast.error(res.data?.error || 'Lỗi nộp bài thi.');
      }
    } catch (err) {
      submittedRef.current = false;
      toast.error(err.response?.data?.error || 'Lỗi khi nộp bài thi.');
    } finally {
      setSubmitting(false);
    }
  }, [id, navigate, toast]);

  // Countdown timer
  useEffect(() => {
    if (loading || !examData || (examData.questions || []).length === 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          submitExamNow(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, examData, submitExamNow]);

  const handleSelectOption = async (q, idx, opt) => {
    setAnswers((prev) => ({ ...prev, [q.id]: opt }));
    setSaveStatus('Đang lưu...');
    try {
      await api.post(`/api/web/exam/${id}/save-answer`, { questionIndex: idx, answer: opt });
      setSaveStatus('Đã lưu tự động');
    } catch {
      setSaveStatus('Lưu cục bộ');
    }
  };

  const toggleFlag = (qId) => {
    setFlagged((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const scrollToQuestion = (qId) => {
    const el = document.getElementById(`exam-q-${qId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedId(qId);
      setTimeout(() => setHighlightedId(null), 1200);
    }
  };

  const handleConfirmSubmit = async () => {
    const total = examData?.questions?.length || 0;
    const answered = Object.keys(answers).length;
    const unanswered = total - answered;
    const msg =
      unanswered > 0
        ? `Bạn mới trả lời ${answered}/${total} câu (còn ${unanswered} câu chưa chọn).\nBạn có chắc chắn muốn nộp bài ngay bây giờ?`
        : `Bạn đã hoàn thành tất cả ${total} câu hỏi.\nXác nhận nộp bài thi để xem điểm ngay?`;
    const ok = await dialog.confirm(msg, 'Xác nhận nộp bài thi');
    if (ok) {
      submitExamNow(false);
    }
  };

  const handleExit = async () => {
    const ok = await dialog.confirm('Bạn có chắc chắn muốn thoát khỏi phòng thi? Kết quả chưa nộp sẽ không được lưu.', 'Thoát phòng thi');
    if (ok) {
      try {
        await api.post(`/api/web/exam/${id}/cancel`);
      } catch {
        // ignore
      }
      navigate('/practice');
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0f7ff', color: '#0c4a6e' }}>
        <div style={{ textAlign: 'center' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 32, color: '#0ea5e9', marginBottom: 12 }} />
          <div style={{ fontWeight: 700 }}>Đang chuẩn bị phòng thi...</div>
        </div>
      </div>
    );
  }

  const questions = examData?.questions || [];
  const answeredCount = Object.keys(answers).length;
  const flaggedCount = Object.values(flagged).filter(Boolean).length;
  const isTimeWarning = timeLeft <= 300;

  return (
    <div style={{ minHeight: '100vh', background: '#f0f7ff', color: '#0c4a6e' }}>
      {/* Azota Sticky Header */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 1000,
          background: '#fff',
          borderBottom: '1px solid #dbeafe',
          boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
          height: 66,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
          <button
            type="button"
            onClick={handleExit}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', color: '#2b5b7c', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
          >
            <i className="fa-solid fa-arrow-left" /> Thoát
          </button>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0c4a6e', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 420 }}>
              {examData?.examTitle || 'Phòng Thi Trắc Nghiệm'}
            </h1>
            <div style={{ fontSize: 12, color: '#527a9a' }}>
              <i className="fa-solid fa-user-graduate" /> Thí sinh: <b>{user?.fullName || user?.userName || 'Học viên'}</b>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: isTimeWarning ? '#fff1f2' : '#f0f7ff',
              border: `1.5px solid ${isTimeWarning ? '#fca5a5' : '#bae6fd'}`,
              color: isTimeWarning ? '#f43f5e' : '#0369a1',
              padding: '6px 16px',
              borderRadius: 30,
              fontFamily: 'monospace',
              fontSize: 18,
              fontWeight: 800,
            }}
          >
            <i className="fa-solid fa-stopwatch" />
            <span>{formatTimer(timeLeft)}</span>
          </div>
          <span style={{ fontSize: 12, color: '#0284c7', fontWeight: 600, background: '#f0f7ff', padding: '4px 10px', borderRadius: 20, border: '1px solid #dbeafe' }}>
            <i className="fa-solid fa-cloud-check" /> {saveStatus}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toàn màn hình"
            style={{ width: 38, height: 38, borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', color: '#527a9a', cursor: 'pointer' }}
          >
            <i className="fa-solid fa-expand" />
          </button>
          <button
            type="button"
            disabled={submitting || questions.length === 0}
            onClick={handleConfirmSubmit}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 18px',
              background: '#0ea5e9',
              color: '#fff',
              border: 'none',
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <i className={`fa-solid ${submitting ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
            {submitting ? 'Đang nộp...' : 'Nộp bài'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      {questions.length === 0 ? (
        <div style={{ maxWidth: 640, margin: '60px auto', background: '#fff', borderRadius: 16, padding: 40, textAlign: 'center', border: '1px solid #dbeafe' }}>
          <div style={{ fontSize: 48, marginBottom: 12, color: '#94a3b8' }}><i className="fa-solid fa-inbox" /></div>
          <h3>Đề thi hiện chưa có câu hỏi nào</h3>
          <Link to="/practice" className="btn btn-primary">Quay lại Luyện tập</Link>
        </div>
      ) : (
        <div style={{ maxWidth: 1380, margin: '20px auto', padding: '0 20px 40px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 24, alignItems: 'start' }}>
          {/* Questions List */}
          <div>
            {questions.map((q, idx) => {
              const selected = answers[q.id];
              const isFlagged = Boolean(flagged[q.id]);
              return (
                <div
                  key={q.id}
                  id={`exam-q-${q.id}`}
                  style={{
                    background: '#fff',
                    borderRadius: 16,
                    border: highlightedId === q.id ? '2px solid #38bdf8' : '1px solid #dbeafe',
                    padding: 24,
                    marginBottom: 20,
                    boxShadow: highlightedId === q.id ? '0 0 0 4px rgba(56,189,248,0.2)' : '0 2px 8px rgba(0,0,0,0.02)',
                    transition: 'all 0.25s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, paddingBottom: 12, borderBottom: '1px dashed #dbeafe' }}>
                    <span style={{ background: '#f0f7ff', color: '#0284c7', fontSize: 13.5, fontWeight: 800, padding: '5px 12px', borderRadius: 6, border: '1px solid #bae6fd' }}>
                      Câu {idx + 1} / {questions.length}
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleFlag(q.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '6px 12px',
                        borderRadius: 20,
                        border: `1px solid ${isFlagged ? '#f59e0b' : '#cbd5e1'}`,
                        background: isFlagged ? '#fef3c7' : '#fff',
                        color: isFlagged ? '#b45309' : '#527a9a',
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <i className="fa-solid fa-flag" /> {isFlagged ? 'Đã đánh dấu' : 'Đánh dấu xem lại'}
                    </button>
                  </div>

                  <div style={{ fontSize: 15.5, fontWeight: 600, color: '#0c4a6e', lineHeight: 1.65, marginBottom: 20 }}>
                    {q.questionText}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {OPTIONS.map((opt) => {
                      const optText = q[`option${opt}`];
                      if (!optText) return null;
                      const isSel = selected === opt;
                      return (
                        <div
                          key={opt}
                          onClick={() => handleSelectOption(q, idx, opt)}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 14,
                            padding: '12px 18px',
                            borderRadius: 12,
                            border: `1.5px solid ${isSel ? '#0284c7' : '#dbeafe'}`,
                            background: isSel ? '#f0f7ff' : '#fff',
                            cursor: 'pointer',
                            transition: 'all 0.18s ease',
                          }}
                        >
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: '50%',
                              border: `1.5px solid ${isSel ? '#38bdf8' : '#cbd5e1'}`,
                              background: isSel ? '#e0f2fe' : '#f0f7ff',
                              color: isSel ? '#0369a1' : '#2b5b7c',
                              fontSize: 14,
                              fontWeight: 800,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {opt}
                          </div>
                          <div style={{ flex: 1, fontSize: 15, color: isSel ? '#0369a1' : '#1e4e68', fontWeight: isSel ? 600 : 400, lineHeight: 1.5, paddingTop: 5 }}>
                            {optText}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Sidebar: Question Palette */}
          <aside style={{ position: 'sticky', top: 86 }}>
            <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #dbeafe', padding: 20, boxShadow: '0 4px 16px rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#0c4a6e', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <i className="fa-solid fa-table-cells" style={{ color: '#0ea5e9' }} /> Phiếu trả lời trắc nghiệm
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#527a9a', marginBottom: 8 }}>
                <span>Đã làm: <b style={{ color: '#0284c7' }}>{answeredCount}/{questions.length}</b></span>
                <span>Đánh dấu: <b style={{ color: '#d97706' }}>{flaggedCount}</b></span>
              </div>

              {/* Progress bar */}
              <div style={{ height: 8, background: '#edf6ff', borderRadius: 99, overflow: 'hidden', marginBottom: 16 }}>
                <div style={{ width: `${questions.length ? (answeredCount * 100) / questions.length : 0}%`, height: '100%', background: '#0ea5e9', transition: 'width 0.25s ease' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, maxHeight: 340, overflowY: 'auto', paddingRight: 2 }}>
                {questions.map((q, idx) => {
                  const isAns = Boolean(answers[q.id]);
                  const isFlg = Boolean(flagged[q.id]);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => scrollToQuestion(q.id)}
                      style={{
                        height: 38,
                        borderRadius: 8,
                        border: `1.5px solid ${isFlg ? '#f59e0b' : isAns ? '#0284c7' : '#cbd5e1'}`,
                        background: isFlg ? '#fef3c7' : isAns ? '#e0f2fe' : '#fff',
                        color: isFlg ? '#b45309' : isAns ? '#0369a1' : '#2b5b7c',
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSubmit}
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginTop: 18, padding: 12, fontWeight: 800, borderRadius: 10 }}
              >
                <i className="fa-solid fa-paper-plane" /> Nộp bài thi ngay
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
