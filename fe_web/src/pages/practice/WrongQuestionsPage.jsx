import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/dashboard/DashboardUI';
import '../../components/dashboard/dashboard.css';

export default function WrongQuestionsPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState({
    totalCount: 0,
    unmasteredCount: 0,
    masteredCount: 0,
    subjects: [],
    questions: [],
  });

  const [subjectId, setSubjectId] = useState('');
  const [filterMode, setFilterMode] = useState('UNMASTERED'); // UNMASTERED | ALL | MASTERED
  const [activeIndex, setActiveIndex] = useState(0);

  // Answer states for the active question
  const [selectedIds, setSelectedIds] = useState([]);
  const [textAnswer, setTextAnswer] = useState('');
  const [matchingMap, setMatchingMap] = useState({});
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);

  const loadQuestions = useCallback(async (selectedSubjectId = subjectId) => {
    setLoading(true);
    setError(null);
    try {
      const params = selectedSubjectId ? { subjectId: selectedSubjectId } : {};
      const res = await api.get('/api/web/practice/wrong-questions', { params });
      setData({
        totalCount: res.data?.totalCount || 0,
        unmasteredCount: res.data?.unmasteredCount || 0,
        masteredCount: res.data?.masteredCount || 0,
        subjects: res.data?.subjects || [],
        questions: res.data?.questions || [],
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Không thể tải danh sách câu hỏi sai.');
    } finally {
      setLoading(false);
    }
  }, [subjectId]);

  useEffect(() => {
    loadQuestions(subjectId);
  }, [subjectId, loadQuestions]);

  const visibleQuestions = useMemo(() => {
    const list = data.questions || [];
    if (filterMode === 'UNMASTERED') return list.filter((q) => !q.mastered);
    if (filterMode === 'MASTERED') return list.filter((q) => q.mastered);
    return list;
  }, [data.questions, filterMode]);

  useEffect(() => {
    setActiveIndex(0);
    setSelectedIds([]);
    setTextAnswer('');
    setMatchingMap({});
    setCheckResult(null);
  }, [filterMode, subjectId]);

  const currentQuestion = visibleQuestions[activeIndex] || null;

  const resetInputs = () => {
    setSelectedIds([]);
    setTextAnswer('');
    setMatchingMap({});
    setCheckResult(null);
  };

  const handleSelectQuestion = (idx) => {
    setActiveIndex(idx);
    resetInputs();
  };

  const handleToggleOption = (optId, isMultiple) => {
    if (checkResult) return;
    if (isMultiple) {
      setSelectedIds((prev) =>
        prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId]
      );
    } else {
      setSelectedIds([optId]);
    }
  };

  const handleCheckAnswer = async () => {
    if (!currentQuestion) return;
    const qType = currentQuestion.type || 'SINGLE_CHOICE';

    if (qType === 'FILL_IN_BLANK' && !textAnswer.trim()) {
      toast.warning('Vui lòng nhập đáp án trước khi kiểm tra.');
      return;
    }
    if (qType === 'MATCHING') {
      const lefts = currentQuestion.matchingLefts || [];
      if (lefts.some((l) => !matchingMap[l])) {
        toast.warning('Vui lòng ghép đủ tất cả các cặp trước khi kiểm tra.');
        return;
      }
    }
    if (qType !== 'FILL_IN_BLANK' && qType !== 'MATCHING' && selectedIds.length === 0) {
      toast.warning('Vui lòng chọn ít nhất một đáp án.');
      return;
    }

    setChecking(true);
    try {
      const payload = {
        questionId: currentQuestion.questionId,
        selectedOptionIds: selectedIds,
        answerText: qType === 'MATCHING' ? JSON.stringify(matchingMap) : textAnswer,
      };
      const res = await api.post('/api/web/practice/wrong-questions/check', payload);
      setCheckResult(res.data);

      // Update local mastered status without losing current question view
      setData((prev) => {
        const updated = (prev.questions || []).map((q) =>
          q.questionId === currentQuestion.questionId
            ? { ...q, mastered: Boolean(res.data?.isCorrect) }
            : q
        );
        const masteredCount = updated.filter((q) => q.mastered).length;
        return {
          ...prev,
          questions: updated,
          masteredCount,
          unmasteredCount: updated.length - masteredCount,
        };
      });

      if (res.data?.isCorrect) {
        toast.success('Chính xác! Câu này đã được đánh dấu là Đã nắm vững.');
      } else {
        toast.error('Chưa chính xác. Hãy xem giải thích bên dưới và thử lại sau nhé!');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể kiểm tra đáp án.');
    } finally {
      setChecking(false);
    }
  };

  const handleNext = () => {
    if (activeIndex + 1 < visibleQuestions.length) {
      handleSelectQuestion(activeIndex + 1);
    } else if (visibleQuestions.length > 0) {
      handleSelectQuestion(0);
    }
  };

  return (
    <MainLayout>
      <div style={{ background: '#F3F7FA', minHeight: '82vh', padding: '24px 0 56px', fontFamily: 'var(--td-font)' }}>
        <div className="container" style={{ maxWidth: 1180 }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
            <div>
              <Link to="/practice" style={{ fontSize: 13.5, color: '#1D6FB8', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <i className="fa-solid fa-arrow-left" /> Quay lại Trung tâm luyện tập
              </Link>
              <h1 style={{ margin: '0 0 6px', fontSize: 25, fontWeight: 800, color: '#172B3A' }}>
                Ôn tập câu sai thông minh
              </h1>
              <p style={{ margin: 0, fontSize: 14, color: '#475569' }}>
                Tổng hợp các câu bạn từng trả lời sai trong bài Đánh giá năng lực để ôn tập lại cho đến khi nắm vững.
              </p>
            </div>
            <Link to="/assessments" className="btn btn-outline btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <i className="fa-solid fa-clipboard-check" /> Đánh giá năng lực
            </Link>
          </div>

          {/* Summary Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 20 }}>
            <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, padding: '14px 18px' }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#64748B' }}>Tổng số câu từng sai</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#0F172A', marginTop: 4 }}>{data.totalCount}</div>
            </div>
            <div style={{ background: '#F0F7FF', border: '1px solid #BAE0FD', borderRadius: 12, padding: '14px 18px' }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#165996' }}>Cần ôn tập</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#1D6FB8', marginTop: 4 }}>{data.unmasteredCount}</div>
            </div>
            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 12, padding: '14px 18px' }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#047857' }}>Đã nắm vững</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#16A34A', marginTop: 4 }}>{data.masteredCount}</div>
            </div>
          </div>

          {/* Filter Bar */}
          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, padding: '14px 18px', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                { key: 'UNMASTERED', label: `Cần ôn (${data.unmasteredCount})` },
                { key: 'ALL', label: `Tất cả (${data.totalCount})` },
                { key: 'MASTERED', label: `Đã nắm vững (${data.masteredCount})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`btn btn-sm ${filterMode === tab.key ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setFilterMode(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 700, color: '#475569' }}>Môn học:</label>
              <select
                className="form-control"
                style={{ minWidth: 200, padding: '6px 10px', borderRadius: 8, border: '1px solid #CBD5E1' }}
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">Tất cả môn học</option>
                {(data.subjects || []).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingSkeleton cards={2} rows={4} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => loadQuestions(subjectId)} />
          ) : visibleQuestions.length === 0 ? (
            <EmptyState
              icon="fa-solid fa-circle-check"
              title={data.totalCount === 0 ? 'Chưa có câu sai nào từ Đánh giá năng lực' : 'Bạn đã ôn xong toàn bộ câu sai trong mục này!'}
              description={data.totalCount === 0
                ? 'Khi bạn làm bài kiểm tra ở mục Đánh giá năng lực, các câu trả lời sai sẽ tự động xuất hiện tại đây để bạn ôn tập.'
                : 'Chuyển sang tab "Tất cả" hoặc làm thêm bài đánh giá năng lực mới.'}
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 320px) 1fr', gap: 18, alignItems: 'start' }}>
              {/* Question List Sidebar */}
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, padding: 14, maxHeight: 580, overflowY: 'auto' }}>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: '#172B3A', marginBottom: 10 }}>
                  Danh sách câu hỏi ({visibleQuestions.length})
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {visibleQuestions.map((q, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={q.questionId}
                        type="button"
                        onClick={() => handleSelectQuestion(idx)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: isActive ? '2px solid #2B84D8' : '1px solid #E2E8F0',
                          background: isActive ? '#F0F7FF' : '#FFFFFF',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#1D6FB8' }}>Câu #{idx + 1}</span>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: 99,
                              background: q.mastered ? '#DCFCE7' : '#FEE2E2',
                              color: q.mastered ? '#15803D' : '#B91C1C',
                            }}
                          >
                            {q.mastered ? 'Đã nắm' : `Sai ${q.wrongCount} lần`}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {q.content}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 2 }}>
                          {q.subjectName}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Question Card */}
              {currentQuestion && (
                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 99, background: '#EFF6FF', color: '#1D4ED8' }}>
                        {currentQuestion.subjectName}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 99, background: '#F1F5F9', color: '#475569' }}>
                        {currentQuestion.typeLabel || currentQuestion.type}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 99, background: '#FEF2F2', color: '#DC2626' }}>
                        Sai {currentQuestion.wrongCount} lần
                      </span>
                    </div>
                    <span style={{ fontSize: 12.5, color: '#64748B' }}>
                      Nguồn: {currentQuestion.examTitle}
                    </span>
                  </div>

                  <h2 style={{ margin: '0 0 18px', fontSize: 17.5, fontWeight: 700, color: '#0F172A', lineHeight: 1.55 }}>
                    {currentQuestion.content}
                  </h2>

                  {/* Answer Input Area */}
                  {currentQuestion.type === 'FILL_IN_BLANK' ? (
                    <div style={{ marginBottom: 18 }}>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Nhập câu trả lời của bạn..."
                        value={textAnswer}
                        disabled={Boolean(checkResult)}
                        onChange={(e) => setTextAnswer(e.target.value)}
                        style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14.5 }}
                      />
                    </div>
                  ) : currentQuestion.type === 'MATCHING' ? (
                    <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
                      {(currentQuestion.matchingLefts || []).map((left) => (
                        <div key={left} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'center', padding: 10, borderRadius: 10, background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{left}</div>
                          <select
                            className="form-control"
                            disabled={Boolean(checkResult)}
                            value={matchingMap[left] || ''}
                            onChange={(e) => setMatchingMap((p) => ({ ...p, [left]: e.target.value }))}
                            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #CBD5E1' }}
                          >
                            <option value="">-- Chọn cặp ghép --</option>
                            {(currentQuestion.matchingRights || []).map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
                      {currentQuestion.type === 'MULTIPLE_CHOICE' && (
                        <div style={{ fontSize: 12.5, color: '#64748B', fontStyle: 'italic' }}>
                          (Câu hỏi nhiều đáp án — có thể chọn nhiều phương án)
                        </div>
                      )}
                      {(currentQuestion.options || []).map((opt) => {
                        const isSelected = selectedIds.includes(opt.id);
                        const correctIds = checkResult?.correctOptionIds || [];
                        const isCorrectOpt = Boolean(checkResult) && correctIds.includes(opt.id);
                        const isWrongSelected = Boolean(checkResult) && isSelected && !isCorrectOpt;

                        let borderColor = isSelected ? '#2B84D8' : '#E2E8F0';
                        let bg = isSelected ? '#F0F7FF' : '#FFFFFF';
                        if (isCorrectOpt) {
                          borderColor = '#16A34A';
                          bg = '#ECFDF5';
                        } else if (isWrongSelected) {
                          borderColor = '#DC2626';
                          bg = '#FEF2F2';
                        }

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={Boolean(checkResult)}
                            onClick={() => handleToggleOption(opt.id, currentQuestion.type === 'MULTIPLE_CHOICE')}
                            style={{
                              textAlign: 'left',
                              padding: '12px 16px',
                              borderRadius: 10,
                              border: `2px solid ${borderColor}`,
                              background: bg,
                              cursor: checkResult ? 'default' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                              fontSize: 14.5,
                              color: '#0F172A',
                            }}
                          >
                            <span>{opt.content}</span>
                            {isCorrectOpt && <i className="fa-solid fa-circle-check" style={{ color: '#16A34A' }} />}
                            {isWrongSelected && <i className="fa-solid fa-circle-xmark" style={{ color: '#DC2626' }} />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Feedback & Explanation */}
                  {checkResult && (
                    <div
                      style={{
                        padding: 16,
                        borderRadius: 12,
                        marginBottom: 18,
                        background: checkResult.isCorrect ? '#ECFDF5' : '#FEF2F2',
                        border: `1px solid ${checkResult.isCorrect ? '#A7F3D0' : '#FECACA'}`,
                        color: checkResult.isCorrect ? '#065F46' : '#991B1B',
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 6 }}>
                        {checkResult.isCorrect
                          ? 'Chính xác! Bạn đã nắm vững câu hỏi này.'
                          : 'Chưa chính xác. Hãy xem đáp án đúng và giải thích bên dưới.'}
                      </div>
                      {currentQuestion.type === 'FILL_IN_BLANK' && checkResult.correctTextAnswer && (
                        <div style={{ fontSize: 13.5, marginBottom: 4 }}>
                          <strong>Đáp án đúng:</strong> {checkResult.correctTextAnswer}
                        </div>
                      )}
                      {checkResult.explanation && (
                        <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>
                          <strong>Giải thích:</strong> {checkResult.explanation}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 10 }}>
                      {!checkResult ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={checking}
                          onClick={handleCheckAnswer}
                        >
                          <i className="fa-solid fa-check" /> {checking ? 'Đang kiểm tra...' : 'Kiểm tra đáp án'}
                        </button>
                      ) : (
                        <>
                          {!checkResult.isCorrect && (
                            <button type="button" className="btn btn-outline" onClick={resetInputs}>
                              <i className="fa-solid fa-rotate-right" /> Thử lại câu này
                            </button>
                          )}
                          <button type="button" className="btn btn-primary" onClick={handleNext}>
                            Câu tiếp theo <i className="fa-solid fa-arrow-right" />
                          </button>
                        </>
                      )}
                    </div>

                    <div style={{ fontSize: 13, color: '#64748B' }}>
                      Câu {activeIndex + 1} / {visibleQuestions.length}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
