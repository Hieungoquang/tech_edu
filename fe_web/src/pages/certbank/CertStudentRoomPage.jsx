import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

function formatTimer(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

export default function CertStudentRoomPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(null);
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [allowedExt, setAllowedExt] = useState('');
  const [remaining, setRemaining] = useState(null);
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving' | 'error'
  const [uploadingTaskId, setUploadingTaskId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const autoSubmittedRef = useRef(false);

  const loadRoom = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/web/certbank/student/room/${attemptId}`);
      if (res.data.alreadySubmitted) {
        navigate(`/certbank/simulation/result/${attemptId}`, { replace: true });
        return;
      }
      setAttempt(res.data.attempt);
      setExam(res.data.exam);
      setAnswers(res.data.answers || []);
      setSubmissions(res.data.submissions || []);
      setAllowedExt(res.data.allowedExtension || '');
      setRemaining(res.data.remainingSeconds ?? 0);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể vào phòng thi.');
      navigate('/certbank/simulation');
    } finally {
      setLoading(false);
    }
  }, [attemptId, navigate, toast]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  const doSubmit = useCallback(async (isAuto) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await api.post(`/api/web/certbank/student/room/${attemptId}/submit`, { autoSubmit: isAuto });
      toast.success(isAuto ? 'Hết giờ! Hệ thống đã tự động nộp bài.' : 'Đã nộp bài và chấm điểm thành công!');
      navigate(`/certbank/simulation/result/${attemptId}`, { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi nộp bài.');
      setSubmitting(false);
    }
  }, [attemptId, navigate, submitting, toast]);

  // Countdown timer
  useEffect(() => {
    if (remaining === null || loading) return;
    if (remaining <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        doSubmit(true);
      }
      return;
    }
    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [remaining, loading, doSubmit]);

  const handleSelectOption = async (ans, optionId) => {
    const isMulti = ans.type === 'MULTIPLE_CHOICE';
    const current = ans.selectedOptionIds || [];
    let next;
    if (isMulti) {
      next = current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId];
    } else {
      next = [optionId];
    }

    setAnswers((prev) =>
      prev.map((a) => (a.id === ans.id ? { ...a, selectedOptionIds: next, answered: next.length > 0 } : a))
    );
    setSaveState('saving');
    try {
      await api.post(`/api/web/certbank/student/room/${attemptId}/answer`, {
        questionId: ans.questionId,
        optionIds: next,
      });
      setSaveState('saved');
    } catch {
      setSaveState('error');
      toast.error('Không thể lưu đáp án, vui lòng kiểm tra kết nối!');
    }
  };

  const handleUploadTask = async (taskId, file) => {
    if (!file) return;
    setUploadingTaskId(taskId);
    try {
      const fd = new FormData();
      fd.append('taskId', String(taskId));
      fd.append('file', file);
      const res = await api.post(`/api/web/certbank/student/room/${attemptId}/upload-task`, fd);
      toast.success(res.data.message || 'Đã nộp tệp thực hành!');
      if (res.data.submission) {
        setSubmissions((prev) => prev.map((s) => (s.taskId === taskId ? res.data.submission : s)));
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi tải tệp lên.');
    } finally {
      setUploadingTaskId(null);
    }
  };

  const handleManualSubmit = async () => {
    const answeredCount = answers.filter((a) => a.answered).length;
    const uploadedCount = submissions.filter((s) => s.hasFile).length;
    const summaryLines = [];
    if (answers.length > 0) summaryLines.push(`• Trắc nghiệm: đã làm ${answeredCount}/${answers.length} câu`);
    if (submissions.length > 0) summaryLines.push(`• Thực hành: đã nộp ${uploadedCount}/${submissions.length} bài`);

    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn nộp bài ngay bây giờ?\n\n${summaryLines.join('\n')}`,
      'Xác nhận nộp bài thi'
    );
    if (ok) doSubmit(false);
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0f7ff', color: '#111111' }}>
        <div style={{ textAlign: 'center' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 32, color: '#4a9dec' }} />
          <div style={{ marginTop: 12, fontWeight: 600 }}>Đang chuẩn bị phòng thi...</div>
        </div>
      </div>
    );
  }

  const answeredCount = answers.filter((a) => a.answered).length;
  const isWarningTime = remaining !== null && remaining <= 300;

  return (
    <div style={{ minHeight: '100vh', background: '#f0f7ff', color: '#111111' }}>
      {/* Sticky Header */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 1000,
          background: '#fff',
          borderBottom: '1px solid #e5e7eb',
          boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
          minHeight: 66,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 20px',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <Link
            to={`/certbank/simulation/exam/${exam?.id}`}
            style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid #cbd5e1', color: '#334155', textDecoration: 'none', fontSize: 13, fontWeight: 700 }}
          >
            <i className="fa-solid fa-arrow-left" /> Thoát
          </Link>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 15, color: '#111111', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 380 }}>
              {exam?.title}
            </div>
            <div style={{ fontSize: 12, color: '#527a9a' }}>
              Thí sinh: <b>{attempt?.studentName}</b>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: isWarningTime ? '#fff1f2' : '#f0f7ff',
              border: `1.5px solid ${isWarningTime ? '#fca5a5' : '#bae0fd'}`,
              color: isWarningTime ? '#e11d48' : '#2b84d8',
              padding: '6px 16px',
              borderRadius: 30,
              fontFamily: 'monospace',
              fontSize: 18,
              fontWeight: 800,
            }}
          >
            <i className="fa-regular fa-clock" />
            <span>{formatTimer(remaining)}</span>
          </div>

          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: 20,
              background: saveState === 'error' ? '#fef2f2' : '#f0f7ff',
              color: saveState === 'error' ? '#dc2626' : '#4a9dec',
              border: '1px solid #e5e7eb',
            }}
          >
            {saveState === 'saving' ? 'Đang lưu...' : saveState === 'error' ? 'Lỗi lưu!' : (<><i className="fa-solid fa-circle-check" style={{ color: '#16a34a', marginRight: 4 }} />Đã lưu tự động</>)}
          </span>

          <button
            type="button"
            disabled={submitting}
            onClick={handleManualSubmit}
            style={{
              padding: '9px 20px',
              borderRadius: 10,
              border: 'none',
              background: '#4a9dec',
              color: '#fff',
              fontWeight: 800,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            <i className="fa-solid fa-paper-plane" /> {submitting ? 'Đang chấm bài...' : 'Nộp bài'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div style={{ maxWidth: 1260, margin: '0 auto', padding: '24px 20px 60px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 290px', gap: 22, alignItems: 'start' }}>
        <div>
          {/* Theory MCQ Section */}
          {answers.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <h2 style={{ margin: '0 0 14px', fontSize: 18, color: '#1d4ed8' }}>
                <i className="fa-solid fa-list-check" /> PHẦN LÝ THUYẾT TRẮC NGHIỆM ({answeredCount}/{answers.length} câu đã làm)
              </h2>
              {answers.map((ans) => {
                const isMulti = ans.type === 'MULTIPLE_CHOICE';
                return (
                  <div
                    key={ans.id}
                    id={`q-${ans.orderIndex}`}
                    style={{
                      background: '#fff',
                      borderRadius: 14,
                      border: ans.answered ? '1.5px solid #bae0fd' : '1px solid #e5e7eb',
                      padding: 20,
                      marginBottom: 14,
                      scrollMarginTop: 84,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <span style={{ fontWeight: 800, fontSize: 14, color: '#4a9dec' }}>
                        Câu {ans.orderIndex}
                      </span>
                      <span style={{ fontSize: 12, color: '#64748b' }}>
                        {isMulti ? 'Chọn nhiều đáp án' : 'Chọn 1 đáp án'}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 15, color: '#0f172a', marginBottom: 14, lineHeight: 1.5 }}>
                      {ans.content}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {(ans.options || []).map((opt) => {
                        const selected = (ans.selectedOptionIds || []).includes(opt.id);
                        return (
                          <label
                            key={opt.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              padding: '10px 14px',
                              borderRadius: 10,
                              border: selected ? '1.5px solid #4a9dec' : '1px solid #e2e8f0',
                              background: selected ? '#f0f7ff' : '#fff',
                              cursor: 'pointer',
                              fontSize: 14,
                            }}
                          >
                            <input
                              type={isMulti ? 'checkbox' : 'radio'}
                              name={`ans-${ans.id}`}
                              checked={selected}
                              onChange={() => handleSelectOption(ans, opt.id)}
                            />
                            <b style={{ color: '#2b84d8' }}>{opt.letter}.</b>
                            <span>{opt.content}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Practical Office Tasks Section */}
          {submissions.length > 0 && (
            <div id="practical-section" style={{ scrollMarginTop: 84 }}>
              <h2 style={{ margin: '0 0 14px', fontSize: 18, color: '#6d28d9' }}>
                <i className="fa-solid fa-laptop-code" /> PHẦN THỰC HÀNH OFFICE ({submissions.filter((s) => s.hasFile).length}/{submissions.length} bài đã nộp)
              </h2>
              {submissions.map((sub, idx) => (
                <div
                  key={sub.id}
                  style={{
                    background: '#fff',
                    borderRadius: 14,
                    border: sub.hasFile ? '1.5px solid #c4b5fd' : '1px solid #e5e7eb',
                    padding: 22,
                    marginBottom: 16,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 17, color: '#111111' }}>
                        Bài thực hành {idx + 1}: {sub.taskTitle}
                      </h3>
                      {sub.taskDescription && (
                        <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>{sub.taskDescription}</div>
                      )}
                    </div>
                    <span style={{ fontWeight: 800, color: '#7c3aed', fontSize: 14, whiteSpace: 'nowrap' }}>
                      {sub.examScore} điểm
                    </span>
                  </div>

                  {sub.instructionText && (
                    <div
                      style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: 10,
                        padding: 14,
                        fontSize: 14,
                        lineHeight: 1.6,
                        whiteSpace: 'pre-line',
                        marginBottom: 14,
                      }}
                    >
                      {sub.instructionText}
                    </div>
                  )}

                  {/* Download files */}
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                    {sub.instructionFile && (
                      <a
                        href={`/api/web/certbank/download/file?path=${encodeURIComponent(sub.instructionFile)}&name=${encodeURIComponent(sub.instructionFileName || 'de-bai')}`}
                        className="btn btn-outline btn-sm"
                        style={{ textDecoration: 'none' }}
                      >
                        <i className="fa-solid fa-file-pdf" /> Tải file đề bài ({sub.instructionFileName})
                      </a>
                    )}
                    {sub.templateFile && (
                      <a
                        href={`/api/web/certbank/download/file?path=${encodeURIComponent(sub.templateFile)}&name=${encodeURIComponent(sub.templateFileName || 'file-mau')}`}
                        className="btn btn-outline btn-sm"
                        style={{ textDecoration: 'none', color: '#7c3aed', borderColor: '#ddd6fe' }}
                      >
                        <i className="fa-solid fa-file-arrow-down" /> Tải file mẫu ({sub.templateFileName})
                      </a>
                    )}
                  </div>

                  {/* Upload submission */}
                  <div style={{ background: '#faf5ff', border: '1px dashed #a78bfa', borderRadius: 10, padding: 14 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#6b21a8', marginBottom: 8 }}>
                      Nộp tệp bài làm {allowedExt ? `(Định dạng: ${allowedExt})` : ''}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <input
                        type="file"
                        accept={allowedExt || '.docx,.xlsx,.pptx'}
                        disabled={uploadingTaskId === sub.taskId}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadTask(sub.taskId, f);
                        }}
                      />
                      {uploadingTaskId === sub.taskId && (
                        <span style={{ fontSize: 13, color: '#7c3aed', fontWeight: 600 }}>
                          <i className="fa-solid fa-spinner fa-spin" /> Đang tải lên...
                        </span>
                      )}
                    </div>
                    {sub.hasFile && (
                      <div style={{ marginTop: 10, fontSize: 13, color: '#059669', fontWeight: 700 }}>
                        <i className="fa-solid fa-circle-check" /> Đã nộp: {sub.originalFileName}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Navigator Panel */}
        <aside style={{ position: 'sticky', top: 86, background: '#fff', borderRadius: 14, border: '1px solid #e5e7eb', padding: 18 }}>
          <h4 style={{ margin: '0 0 12px', fontSize: 14, color: '#111111' }}>Bảng điều hướng bài thi</h4>
          {answers.length > 0 && (
            <>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                Trắc nghiệm: <b>{answeredCount}/{answers.length}</b> câu
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6, marginBottom: 16 }}>
                {answers.map((ans) => (
                  <button
                    key={ans.id}
                    type="button"
                    onClick={() => document.getElementById(`q-${ans.orderIndex}`)?.scrollIntoView({ behavior: 'smooth' })}
                    style={{
                      height: 36,
                      borderRadius: 8,
                      border: ans.answered ? '1.5px solid #4a9dec' : '1px solid #cbd5e1',
                      background: ans.answered ? '#4a9dec' : '#fff',
                      color: ans.answered ? '#fff' : '#334155',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {ans.orderIndex}
                  </button>
                ))}
              </div>
            </>
          )}

          {submissions.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>
                Thực hành: <b>{submissions.filter((s) => s.hasFile).length}/{submissions.length}</b> bài
              </div>
              <button
                type="button"
                onClick={() => document.getElementById('practical-section')?.scrollIntoView({ behavior: 'smooth' })}
                style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd6fe', background: '#faf5ff', color: '#6d28d9', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}
              >
                <i className="fa-solid fa-laptop-code" /> Đi tới phần Thực hành
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={handleManualSubmit}
            style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: 'none', background: '#4a9dec', color: '#fff', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}
          >
            <i className="fa-solid fa-check-double" /> Nộp bài & Chấm điểm
          </button>
        </aside>
      </div>
    </div>
  );
}
