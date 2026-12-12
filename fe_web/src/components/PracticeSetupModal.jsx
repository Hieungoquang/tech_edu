import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useToast } from '../context/ToastContext';

export const PRACTICE_SESSION_KEY = 'techedu_active_practice_session_v1';

const DIFFICULTIES = [
  { id: 'ALL', label: 'Hỗn hợp' },
  { id: 'EASY', label: 'Cơ bản (Dễ)' },
  { id: 'MEDIUM', label: 'Trung bình' },
  { id: 'HARD', label: 'Nâng cao (Khó)' },
];

const QUESTION_COUNTS = [10, 20, 30, 50];

export default function PracticeSetupModal({
  isOpen,
  onClose,
  meta,
  initialSubject = 'Tất cả môn học',
  initialTopics = [],
  initialOnlyWrong = false,
}) {
  const navigate = useNavigate();
  const toast = useToast();

  const [subject, setSubject] = useState(initialSubject || 'Tất cả môn học');
  const [selectedTopics, setSelectedTopics] = useState(initialTopics || []);
  const [difficulty, setDifficulty] = useState('ALL');
  const [questionCount, setQuestionCount] = useState(20);
  const [shuffle, setShuffle] = useState(true);
  const [showAnswerImmediately, setShowAnswerImmediately] = useState(true);
  const [enableAiExplain, setEnableAiExplain] = useState(true);
  const [onlyWrongQuestions, setOnlyWrongQuestions] = useState(Boolean(initialOnlyWrong));
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSubject(initialSubject || 'Tất cả môn học');
    setSelectedTopics(initialTopics || []);
    setOnlyWrongQuestions(Boolean(initialOnlyWrong));
  }, [isOpen, initialSubject, initialTopics, initialOnlyWrong]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const subjects = meta?.subjects || [{ name: 'Tất cả môn học', count: meta?.totalQuestions || 0, topics: [] }];
  const currentSubjectObj = useMemo(
    () => subjects.find((s) => s.name === subject) || subjects[0],
    [subjects, subject]
  );
  const availableTopics = currentSubjectObj?.topics || [];
  const wrongQuestionCount = meta?.wrongQuestionCount || 0;

  if (!isOpen) return null;

  const toggleTopic = (topic) => {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const handleStart = async (e) => {
    e.preventDefault();
    setStarting(true);
    try {
      const res = await api.post('/api/web/practice/start', {
        subject,
        topics: selectedTopics,
        difficulty,
        questionCount,
        shuffle,
        showAnswerImmediately,
        enableAiExplain,
        onlyWrongQuestions,
      });

      if (res.data?.warning) {
        toast.warning(res.data.warning);
      }

      const sessionPayload = {
        quizTitle: res.data.quizTitle || 'Luyện tập Trắc nghiệm',
        questions: res.data.questions || [],
        config: res.data.config || {
          subject,
          topics: selectedTopics,
          difficulty,
          questionCount,
          shuffle,
          showAnswerImmediately,
          enableAiExplain,
          onlyWrongQuestions,
        },
        answers: {},
        flagged: [],
        currentIdx: 0,
        elapsedSec: 0,
        createdAt: Date.now(),
      };

      sessionStorage.setItem(PRACTICE_SESSION_KEY, JSON.stringify(sessionPayload));
      if (onClose) onClose();
      navigate('/practice/quiz?custom=1');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tạo lượt luyện tập.');
    } finally {
      setStarting(false);
    }
  };

  const labelStyle = {
    display: 'block',
    fontSize: 13.5,
    fontWeight: 700,
    color: '#0f172a',
    marginBottom: 6,
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9995,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Thiết lập lượt luyện tập"
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 18,
          width: '100%',
          maxWidth: 660,
          maxHeight: '92vh',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
          border: '1px solid #e5e7eb',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)',
          }}
        >
          <div>
            <h2 style={{ margin: '0 0 3px', fontSize: 19, fontWeight: 800, color: '#111111' }}>
              <i className="fa-solid fa-sliders" style={{ color: '#fb923c', marginRight: 8 }} />
              Thiết lập lượt luyện tập
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
              Tùy chỉnh môn học, chủ đề, độ khó và chế độ hỗ trợ AI theo nhu cầu ôn tập của bạn.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              background: '#fff',
              color: '#475569',
              cursor: 'pointer',
            }}
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleStart} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Môn học */}
            <div>
              <label htmlFor="ps-subject" style={labelStyle}>
                Môn học <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <select
                id="ps-subject"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setSelectedTopics([]);
                }}
                style={{
                  width: '100%',
                  padding: '10px 13px',
                  borderRadius: 10,
                  border: '1.5px solid #cbd5e1',
                  fontSize: 14,
                  background: '#fff',
                }}
              >
                {subjects.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} ({s.count} câu khả dụng)
                  </option>
                ))}
              </select>
            </div>

            {/* Chủ đề (Multi-select chips) */}
            {availableTopics.length > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ ...labelStyle, marginBottom: 0 }}>
                    Chủ đề <span style={{ fontWeight: 500, color: '#64748b', fontSize: 12.5 }}>(chọn nhiều hoặc để trống = tất cả)</span>
                  </label>
                  {selectedTopics.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedTopics([])}
                      style={{ background: 'none', border: 'none', color: '#fb923c', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Bỏ chọn ({selectedTopics.length})
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {availableTopics.map((topic) => {
                    const active = selectedTopics.includes(topic);
                    const count = meta?.categoryCounts?.[topic];
                    return (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => toggleTopic(topic)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 999,
                          border: active ? '1.5px solid #fb923c' : '1px solid #cbd5e1',
                          background: active ? '#ffedd5' : '#fff',
                          color: active ? '#f97316' : '#334155',
                          fontSize: 12.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {active && <i className="fa-solid fa-check" style={{ marginRight: 5 }} />}
                        {topic}
                        {typeof count === 'number' && <span style={{ opacity: 0.75 }}> ({count})</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Độ khó */}
            <div>
              <label style={labelStyle}>Độ khó</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
                {DIFFICULTIES.map((d) => {
                  const active = difficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDifficulty(d.id)}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 10,
                        border: active ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
                        background: active ? '#ffedd5' : '#fff',
                        color: active ? '#4338ca' : '#334155',
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Số câu */}
            <div>
              <label style={labelStyle}>Số lượng câu hỏi</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {QUESTION_COUNTS.map((cnt) => {
                  const active = Number(questionCount) === cnt;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setQuestionCount(cnt)}
                      style={{
                        minWidth: 74,
                        padding: '8px 14px',
                        borderRadius: 10,
                        border: active ? '1.5px solid #fb923c' : '1px solid #cbd5e1',
                        background: active ? '#fb923c' : '#fff',
                        color: active ? '#fff' : '#334155',
                        fontSize: 13.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {cnt} câu
                    </button>
                  );
                })}
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value) || 10)}
                  style={{
                    width: 82,
                    padding: '8px 10px',
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    fontSize: 13.5,
                    fontWeight: 700,
                    textAlign: 'center',
                  }}
                  title="Hoặc nhập số câu tùy chỉnh"
                />
              </div>
            </div>

            {/* Cấu hình chế độ luyện tập */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                padding: '14px 16px',
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} style={{ width: 17, height: 17, accentColor: '#fb923c' }} />
                Xáo trộn thứ tự câu hỏi
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                <input type="checkbox" checked={showAnswerImmediately} onChange={(e) => setShowAnswerImmediately(e.target.checked)} style={{ width: 17, height: 17, accentColor: '#fb923c' }} />
                Hiển thị đáp án và giải thích ngay sau từng câu
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                <input type="checkbox" checked={enableAiExplain} onChange={(e) => setEnableAiExplain(e.target.checked)} style={{ width: 17, height: 17, accentColor: '#fb923c' }} />
                Bật trợ lý AI gợi ý và giải thích lỗi sai (LLM + RAG)
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: wrongQuestionCount > 0 ? '#b91c1c' : '#94a3b8',
                  cursor: wrongQuestionCount > 0 ? 'pointer' : 'not-allowed',
                }}
              >
                <input
                  type="checkbox"
                  disabled={wrongQuestionCount === 0}
                  checked={onlyWrongQuestions}
                  onChange={(e) => setOnlyWrongQuestions(e.target.checked)}
                  style={{ width: 17, height: 17, accentColor: '#ef4444' }}
                />
                Chỉ luyện các câu từng làm sai ({wrongQuestionCount} câu)
              </label>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '14px 24px',
              borderTop: '1px solid #e2e8f0',
              background: '#f8fafc',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 10,
            }}
          >
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={starting}>
              Hủy bỏ
            </button>
            <button type="submit" className="btn btn-primary" disabled={starting} style={{ padding: '10px 22px', fontWeight: 700 }}>
              <i className="fa-solid fa-play" style={{ marginRight: 6 }} />
              {starting ? 'Đang khởi tạo...' : 'Bắt đầu luyện tập'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
