import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import './AssessmentStyles.css';

function formatClock(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

export default function AssessmentRoomPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [attemptStatus, setAttemptStatus] = useState('IN_PROGRESS');
  const [theoryScore10, setTheoryScore10] = useState(null);
  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [practicalTasks, setPracticalTasks] = useState([]);
  const [activePracticalTab, setActivePracticalTab] = useState(0);
  const [uploadingTaskId, setUploadingTaskId] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [saveStatus, setSaveStatus] = useState('saved'); // saved | saving | error
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const autoSubmittedRef = useRef(false);
  const warnedRef = useRef(false);

  const loadRoom = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/assessments/student/attempts/${attemptId}/room`);
      if (res.data?.alreadySubmitted) {
        navigate(`/assessments/result/${attemptId}`, { replace: true });
        return;
      }
      setAttemptStatus(res.data.status || 'IN_PROGRESS');
      setTheoryScore10(res.data.theoryScore10 != null ? Number(res.data.theoryScore10) : null);
      setExam(res.data.exam);
      setQuestions(res.data.questions || []);
      setPracticalTasks(res.data.practicalTasks || []);
      setRemaining(res.data.remainingSeconds ?? 0);
      autoSubmittedRef.current = false;
      warnedRef.current = false;
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể vào phòng làm bài đánh giá.');
      navigate('/assessments');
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
    setConfirmOpen(false);
    try {
      if (attemptStatus === 'PRACTICAL_IN_PROGRESS') {
        const res = await api.post(`/api/assessments/student/attempts/${attemptId}/submit-practical`, { autoSubmit: isAuto });
        toast.success(res.data?.message || (isAuto ? 'Hết giờ thực hành! Hệ thống đã tự động nộp bài.' : 'Đã nộp bài thực hành thành công!'));
        navigate(`/assessments/result/${attemptId}`, { replace: true });
      } else if (exam?.examFormat !== 'THEORY_ONLY' && (practicalTasks.length > 0 || attemptStatus === 'THEORY_IN_PROGRESS')) {
        const res = await api.post(`/api/assessments/student/attempts/${attemptId}/submit-theory`, { autoSubmit: isAuto });
        toast.success(res.data?.message || 'Đã nộp phần Lý thuyết!');
        if (res.data?.finished) {
          navigate(`/assessments/result/${attemptId}`, { replace: true });
        } else {
          setSubmitting(false);
          loadRoom();
        }
      } else {
        const res = await api.post(`/api/assessments/student/attempts/${attemptId}/submit`, { autoSubmit: isAuto });
        toast.success(res.data?.message || (isAuto ? 'Hết giờ! Hệ thống đã tự động nộp bài.' : 'Đã nộp bài thành công!'));
        navigate(`/assessments/result/${attemptId}`, { replace: true });
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi nộp bài.');
      setSubmitting(false);
    }
  }, [attemptId, attemptStatus, exam, loadRoom, navigate, practicalTasks.length, submitting, toast]);

  const handleStartPractical = async () => {
    setSubmitting(true);
    try {
      await api.post(`/api/assessments/student/attempts/${attemptId}/start-practical`);
      toast.success('Đã bắt đầu phần thi Thực hành!');
      await loadRoom();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể bắt đầu phần thực hành.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkipPractical = async () => {
    setSubmitting(true);
    try {
      const res = await api.post(`/api/assessments/student/attempts/${attemptId}/skip-practical`);
      toast.info(res.data?.message || 'Điểm lý thuyết và thực hành đã được ghi nhận là 0.');
      navigate(`/assessments/result/${attemptId}`, { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể hoàn tất thao tác.');
      setSubmitting(false);
    }
  };

  const handleRetakeTheory = async () => {
    setSubmitting(true);
    try {
      const res = await api.post(`/api/assessments/student/attempts/${attemptId}/retake-theory`);
      if (res.data?.newAttemptId) {
        toast.info('Đã tạo lượt làm lại phần trắc nghiệm!');
        navigate(`/assessments/room/${res.data.newAttemptId}`, { replace: true });
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tạo lượt làm lại trắc nghiệm.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadPractical = async (task, file) => {
    if (!file) return;
    const reqExt = task.acceptedExtension || '.docx';
    if (!file.name.toLowerCase().endsWith(reqExt.toLowerCase())) {
      toast.error(`Bài ${task.subjectName} chỉ chấp nhận tệp định dạng ${reqExt.toUpperCase()}.`);
      return;
    }
    setUploadingTaskId(task.taskId);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post(`/api/assessments/student/attempts/${attemptId}/practical/${task.taskId}/upload`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || 'Đã tải lên tệp bài làm!');
      setPracticalTasks((prev) =>
        prev.map((t) => (t.taskId === task.taskId ? { ...t, uploaded: true, uploadedFileName: file.name } : t))
      );
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi tải lên tệp bài làm.');
    } finally {
      setUploadingTaskId(null);
    }
  };

  // Server-controlled countdown timer
  useEffect(() => {
    if (remaining === null || loading) return;
    if (remaining <= 300 && remaining > 0 && !warnedRef.current) {
      warnedRef.current = true;
      toast.warning('Còn dưới 5 phút! Vui lòng rà soát lại các câu hỏi và chuẩn bị nộp bài.');
    }
    if (remaining <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        doSubmit(true);
      }
      return;
    }
    const t = setInterval(() => {
      setRemaining((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => clearInterval(t);
  }, [remaining, loading, doSubmit, toast]);

  const persistAnswer = async (questionId, patch) => {
    setSaveStatus('saving');
    try {
      await api.post(`/api/assessments/student/attempts/${attemptId}/answer`, {
        questionId,
        ...patch,
      });
      setSaveStatus('saved');
    } catch (err) {
      setSaveStatus('error');
      toast.error(err.response?.data?.error || 'Mất kết nối khi lưu đáp án. Hệ thống sẽ thử lại khi bạn chọn.');
    }
  };

  const handleSelectOption = (q, optionId) => {
    const isMulti = q.type === 'MULTIPLE_CHOICE';
    const cur = q.selectedOptionIds || [];
    const next = isMulti
      ? (cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId])
      : [optionId];

    setQuestions((prev) =>
      prev.map((item) =>
        item.questionId === q.questionId
          ? { ...item, selectedOptionIds: next, answered: next.length > 0 }
          : item
      )
    );
    persistAnswer(q.questionId, { selectedOptionIds: next });
  };

  const handleTextChange = (q, text) => {
    setQuestions((prev) =>
      prev.map((item) =>
        item.questionId === q.questionId
          ? { ...item, answerText: text, answered: Boolean(text.trim()) }
          : item
      )
    );
  };

  const handleTextBlur = (q) => {
    persistAnswer(q.questionId, { answerText: q.answerText || '' });
  };

  const handleMatchingChange = (q, leftKey, rightVal) => {
    let map = {};
    try { map = q.answerText ? JSON.parse(q.answerText) : {}; } catch { map = {}; }
    if (rightVal) map[leftKey] = rightVal;
    else delete map[leftKey];
    const json = JSON.stringify(map);
    const hasAny = Object.keys(map).length > 0;
    setQuestions((prev) =>
      prev.map((item) =>
        item.questionId === q.questionId
          ? { ...item, answerText: json, answered: hasAny }
          : item
      )
    );
    persistAnswer(q.questionId, { answerText: json });
  };

  const handleToggleFlag = (q) => {
    const nextFlag = !q.flagged;
    setQuestions((prev) =>
      prev.map((item) => (item.questionId === q.questionId ? { ...item, flagged: nextFlag } : item))
    );
    persistAnswer(q.questionId, { flagged: nextFlag });
  };

  const currentQ = questions[currentIndex];
  const answeredCount = questions.filter((q) => q.answered).length;
  const flaggedCount = questions.filter((q) => q.flagged).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const progressPct = questions.length > 0 ? Math.round((answeredCount * 100) / questions.length) : 0;

  if (loading || !exam) {
    return (
      <div className="ca-room-shell" style={{ alignItems: 'center', justifyContent: 'center', padding: 48 }}>
        <div style={{ color: '#f97316', fontWeight: 700, fontSize: 16 }}>
          <i className="fa-solid fa-spinner fa-spin" /> Đang tải phòng làm bài đánh giá...
        </div>
      </div>
    );
  }

  if (attemptStatus === 'THEORY_SUBMITTED') {
    const theoryPassed = theoryScore10 === null || theoryScore10 >= 5;
    if (!theoryPassed) {
      return (
        <div className="ca-room-shell" style={{ alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div className="ca-panel" style={{ maxWidth: 560, width: '100%', textAlign: 'center', padding: 32, border: '1px solid #fecaca' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fef2f2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, marginBottom: 14 }}>
              <i className="fa-solid fa-triangle-exclamation" />
            </div>
            <h2 style={{ margin: '0 0 8px', color: '#991b1b' }}>Chưa đủ điều kiện làm phần Thực hành</h2>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#dc2626', marginBottom: 10 }}>
              Điểm trắc nghiệm: {theoryScore10.toFixed(2)} / 10
            </div>
            <p style={{ color: '#475569', fontSize: 14.5, lineHeight: 1.6 }}>
              Điểm trắc nghiệm dưới <b>5.0</b> nên bạn không được làm phần thực hành.
              <br />
              <b>Bạn có muốn làm lại phần trắc nghiệm không?</b>
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline" disabled={submitting} onClick={() => navigate('/assessments')} style={{ padding: '10px 20px', borderRadius: 10, fontWeight: 600 }}>
                Không, quay lại
              </button>
              <button type="button" className="btn btn-primary" disabled={submitting} onClick={handleRetakeTheory} style={{ padding: '10px 24px', borderRadius: 10, fontWeight: 700 }}>
                <i className="fa-solid fa-rotate-right" /> {submitting ? 'Đang tạo lượt mới...' : 'Có, làm lại trắc nghiệm'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="ca-room-shell" style={{ alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div className="ca-panel" style={{ maxWidth: 560, width: '100%', textAlign: 'center', padding: 32, border: '1px solid #bbf7d0' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#ecfdf5', color: '#16a34a', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, marginBottom: 14 }}>
            <i className="fa-solid fa-circle-check" />
          </div>
          <h2 style={{ margin: '0 0 8px', color: '#15803d' }}>Bạn đã đạt phần Lý thuyết!</h2>
          {theoryScore10 !== null && (
            <div style={{ fontSize: 20, fontWeight: 800, color: '#16a34a', marginBottom: 10 }}>
              Điểm lý thuyết: {theoryScore10.toFixed(2)} / 10 (Đạt ngưỡng)
            </div>
          )}
          <p style={{ color: '#0f172a', fontSize: 15, fontWeight: 600, lineHeight: 1.6, margin: '0 0 8px' }}>
            Bạn có muốn chuyển qua phần Thực hành ({exam.practicalDurationMinutes || exam.durationMinutes} phút) không?
          </p>
          <p style={{ color: '#b91c1c', fontSize: 13.5, lineHeight: 1.5, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 14px', margin: '10px 0 0' }}>
            Lưu ý: Nếu chọn <b>Không</b>, cả điểm Lý thuyết và điểm Thực hành của lượt đánh giá này sẽ được tính là <b>0.00 / 10</b>.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 22, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline"
              disabled={submitting}
              onClick={handleSkipPractical}
              style={{ padding: '10px 20px', borderRadius: 10, fontWeight: 600, borderColor: '#fca5a5', color: '#dc2626' }}
            >
              Không (Chấm 0 điểm)
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={submitting}
              onClick={handleStartPractical}
              style={{ padding: '10px 24px', borderRadius: 10, fontWeight: 700 }}
            >
              <i className="fa-solid fa-laptop-code" /> {submitting ? 'Đang khởi tạo...' : 'Có, chuyển sang phần thực hành'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (attemptStatus === 'PRACTICAL_IN_PROGRESS') {
    const activeTask = practicalTasks[activePracticalTab] || practicalTasks[0];
    const uploadedCount = practicalTasks.filter((t) => t.uploaded).length;
    return (
      <div className="ca-room-shell">
        <header className="ca-room-topbar">
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#2563eb', textTransform: 'uppercase' }}>
              Phần 2: Thực hành Office · Đã tải {uploadedCount}/{practicalTasks.length} bài
            </div>
            <h1 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{exam.title}</h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className={`ca-timer ${remaining !== null && remaining <= 300 ? 'warning' : ''}`}>
              <i className="fa-regular fa-clock" />
              <span>{formatClock(remaining)}</span>
            </div>

            <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => setConfirmOpen(true)} style={{ borderRadius: 10, fontWeight: 700 }}>
              <i className="fa-solid fa-paper-plane" /> Nộp bài thực hành
            </button>
          </div>
        </header>

        <div style={{ maxWidth: 1080, width: '100%', margin: '20px auto', padding: '0 16px' }}>
          {/* 3 Tabs: Word / Excel / PowerPoint */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
            {practicalTasks.map((t, idx) => {
              const active = idx === activePracticalTab;
              return (
                <button
                  key={t.taskId}
                  type="button"
                  onClick={() => setActivePracticalTab(idx)}
                  style={{
                    padding: '10px 18px',
                    borderRadius: 10,
                    border: active ? '2px solid #f97316' : '1px solid #cbd5e1',
                    background: active ? '#fff7ed' : '#ffffff',
                    color: active ? '#c2410c' : '#334155',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span>{t.subjectName || t.subjectCode}</span>
                  <span
                    style={{
                      fontSize: 11,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: t.uploaded ? '#ecfdf5' : '#f1f5f9',
                      color: t.uploaded ? '#15803d' : '#64748b',
                    }}
                  >
                    {t.uploaded ? '✓ Đã tải file' : 'Chưa tải file'}
                  </span>
                </button>
              );
            })}
          </div>

          {activeTask ? (
            <div className="ca-panel" style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <div>
                  <span className="ca-badge ca-badge-blue" style={{ marginBottom: 6 }}>{activeTask.subjectName}</span>
                  <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{activeTask.title}</h2>
                </div>
                <span className="ca-badge ca-badge-orange">Điểm tối đa: {activeTask.examScore} đ</span>
              </div>

              {(activeTask.instructionFileUrl || activeTask.templateFileUrl) && (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16, paddingBottom: 14, borderBottom: '1px solid #e2e8f0' }}>
                  {activeTask.instructionFileUrl && (
                    <a href={activeTask.instructionFileUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                      <i className="fa-solid fa-file-pdf" style={{ color: '#dc2626', marginRight: 6 }} />
                      Tải đề bài ({activeTask.instructionFileName || 'Đề bài'})
                    </a>
                  )}
                  {activeTask.templateFileUrl && (
                    <a href={activeTask.templateFileUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                      <i className="fa-solid fa-download" style={{ color: '#2563eb', marginRight: 6 }} />
                      Tải dữ liệu thực hành ({activeTask.templateFileName || 'Dữ liệu mẫu'})
                    </a>
                  )}
                </div>
              )}

              <div style={{ whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.65, color: '#1e293b', background: '#f8fafc', padding: 16, borderRadius: 10, marginBottom: 18 }}>
                {activeTask.instructionText || activeTask.description || 'Thực hiện các thao tác trên phần mềm Office theo đề bài và tải lên tệp bài làm hoàn chỉnh bên dưới.'}
              </div>

              <div style={{ border: '2px dashed #cbd5e1', borderRadius: 12, padding: 20, background: activeTask.uploaded ? '#f0fdf4' : '#ffffff', textAlign: 'center' }}>
                <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 6 }}>
                  {activeTask.uploaded
                    ? `Đã tải lên: ${activeTask.uploadedFileName}`
                    : `Tải lên tệp bài làm (${activeTask.acceptedExtension || '.docx'})`}
                </div>
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', marginTop: 6 }}>
                  <i className={`fa-solid ${uploadingTaskId === activeTask.taskId ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`} style={{ marginRight: 6 }} />
                  {uploadingTaskId === activeTask.taskId ? 'Đang tải lên...' : activeTask.uploaded ? 'Chọn tệp khác để thay thế' : 'Chọn tệp bài làm'}
                  <input
                    type="file"
                    accept={activeTask.acceptedExtension || '.docx,.xlsx,.pptx'}
                    style={{ display: 'none' }}
                    onChange={(e) => handleUploadPractical(activeTask, e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="ca-panel" style={{ textAlign: 'center', padding: 36 }}>Không có bài thực hành trong bộ đề.</div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => setConfirmOpen(true)} style={{ padding: '10px 26px', borderRadius: 10, fontWeight: 700 }}>
              <i className="fa-solid fa-paper-plane" /> Nộp bài thực hành
            </button>
          </div>
        </div>

        {confirmOpen && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <div style={{ background: '#fff', borderRadius: 16, maxWidth: 440, width: '100%', padding: 24 }}>
              <h3 style={{ margin: '0 0 8px' }}>Xác nhận nộp bài thực hành?</h3>
              <p style={{ color: '#475569', fontSize: 14, lineHeight: 1.6 }}>
                Bạn đã tải lên <strong>{uploadedCount}/{practicalTasks.length}</strong> tệp bài làm.
                {uploadedCount < practicalTasks.length && (
                  <span style={{ display: 'block', color: '#dc2626', fontWeight: 700, marginTop: 6 }}>
                    Cảnh báo: Còn {practicalTasks.length - uploadedCount} phần chưa tải file bài làm (sẽ tính 0 điểm cho phần thiếu)!
                  </span>
                )}
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
                <button type="button" className="btn btn-outline" onClick={() => setConfirmOpen(false)}>Tiếp tục làm bài</button>
                <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => doSubmit(false)}>
                  {submitting ? 'Đang chấm điểm...' : 'Xác nhận nộp bài'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  let matchingMap = {};
  if (currentQ?.type === 'MATCHING' && currentQ.answerText) {
    try { matchingMap = JSON.parse(currentQ.answerText); } catch { matchingMap = {}; }
  }

  return (
    <div className="ca-room-shell">
      {/* Top Bar */}
      <header className="ca-room-topbar">
        <div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#f97316', textTransform: 'uppercase' }}>
            Đánh giá năng lực · Thang điểm 10
          </div>
          <h1 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{exam.title}</h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: saveStatus === 'error' ? '#dc2626' : '#16a34a' }}>
            <i className={`fa-solid ${saveStatus === 'saving' ? 'fa-spinner fa-spin' : saveStatus === 'error' ? 'fa-triangle-exclamation' : 'fa-cloud-check'}`} />{' '}
            {saveStatus === 'saving' ? 'Đang lưu...' : saveStatus === 'error' ? 'Lỗi lưu' : 'Đã tự động lưu'}
          </span>

          <div className={`ca-timer ${remaining !== null && remaining <= 300 ? 'warning' : ''}`}>
            <i className="fa-regular fa-clock" />
            <span>{formatClock(remaining)}</span>
          </div>

          <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => setConfirmOpen(true)} style={{ borderRadius: 10, fontWeight: 700 }}>
            <i className="fa-solid fa-paper-plane" /> Nộp bài
          </button>
        </div>
      </header>

      {/* Progress Bar */}
      <div style={{ height: 5, background: '#e2e8f0', width: '100%' }}>
        <div style={{ height: '100%', width: `${progressPct}%`, background: '#2563eb', transition: 'width 0.25s ease' }} />
      </div>

      {/* Main Content + Right Palette */}
      <div className="ca-room-body">
        {/* Question Card */}
        <div className="ca-panel" style={{ marginBottom: 0 }}>
          {currentQ ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="ca-badge ca-badge-blue">Câu {currentIndex + 1} / {questions.length}</span>
                  <span className="ca-badge ca-badge-slate">{currentQ.typeLabel}</span>
                  <span className="ca-badge ca-badge-orange">{currentQ.topicName}</span>
                </div>
                {exam.allowFlagQuestions && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => handleToggleFlag(currentQ)}
                    style={{
                      borderColor: currentQ.flagged ? '#f97316' : '#cbd5e1',
                      background: currentQ.flagged ? '#fff7ed' : '#fff',
                      color: currentQ.flagged ? '#ea580c' : '#475569',
                    }}
                  >
                    <i className="fa-solid fa-flag" /> {currentQ.flagged ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại'}
                  </button>
                )}
              </div>

              <div style={{ fontSize: '1.08rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.6, marginBottom: 20 }}>
                {currentQ.content}
              </div>

              {/* SINGLE_CHOICE / MULTIPLE_CHOICE / TRUE_FALSE */}
              {['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE'].includes(currentQ.type) && (
                <div style={{ display: 'grid', gap: 10 }}>
                  {(currentQ.options || []).map((opt, idx) => {
                    const selected = (currentQ.selectedOptionIds || []).includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        className={`ca-option-item ${selected ? 'selected' : ''}`}
                        onClick={() => handleSelectOption(currentQ, opt.id)}
                      >
                        <input
                          type={currentQ.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'}
                          checked={selected}
                          onChange={() => {}}
                          style={{ marginTop: 3 }}
                        />
                        <div style={{ fontSize: 14.5, color: '#0f172a', lineHeight: 1.5 }}>
                          <strong>{String.fromCharCode(65 + idx)}.</strong> {opt.content}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* FILL_IN_BLANK */}
              {currentQ.type === 'FILL_IN_BLANK' && (
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 8 }}>
                    Nhập câu trả lời của bạn vào ô bên dưới (tự động lưu khi rời ô):
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    style={{ fontSize: 15, padding: '12px 14px' }}
                    placeholder="Nhập đáp án..."
                    value={currentQ.answerText || ''}
                    onChange={(e) => handleTextChange(currentQ, e.target.value)}
                    onBlur={() => handleTextBlur(currentQ)}
                  />
                </div>
              )}

              {/* MATCHING */}
              {currentQ.type === 'MATCHING' && (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ fontSize: 13, color: '#475569', fontWeight: 600 }}>
                    Chọn phương án ở cột phải tương ứng với từng mục ở cột trái:
                  </div>
                  {(currentQ.leftItems || []).map((leftText, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'center', padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, background: '#f8fafc' }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{idx + 1}. {leftText}</div>
                      <select
                        className="form-control"
                        value={matchingMap[leftText] || ''}
                        onChange={(e) => handleMatchingChange(currentQ, leftText, e.target.value)}
                      >
                        <option value="">-- Chọn đáp án ghép cặp --</option>
                        {(currentQ.rightItems || []).map((rText, rIdx) => (
                          <option key={rIdx} value={rText}>{rText}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {/* Bottom Navigation */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 26, paddingTop: 16, borderTop: '1px solid #f1f5f9', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={currentIndex === 0 || !exam.allowBackNavigation}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  <i className="fa-solid fa-arrow-left" /> Câu trước
                </button>
                <div style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>
                  Đã trả lời {answeredCount}/{questions.length} câu ({progressPct}%)
                </div>
                {currentIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  >
                    Câu tiếp theo <i className="fa-solid fa-arrow-right" />
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => setConfirmOpen(true)}>
                    <i className="fa-solid fa-paper-plane" /> Nộp bài
                  </button>
                )}
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>Bài đánh giá chưa có câu hỏi.</div>
          )}
        </div>

        {/* Right Question Navigator Palette */}
        <aside className="ca-panel" style={{ marginBottom: 0, position: 'sticky', top: 84 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '0.98rem', fontWeight: 700 }}>
            Danh sách câu hỏi ({answeredCount}/{questions.length})
          </h3>

          <div className="ca-palette-grid" style={{ marginBottom: 16 }}>
            {questions.map((q, idx) => {
              const stateCls = q.flagged ? 'flagged' : q.answered ? 'answered' : 'unanswered';
              const isCur = idx === currentIndex;
              const disabled = !exam.allowBackNavigation && idx < currentIndex;
              return (
                <button
                  key={q.questionId}
                  type="button"
                  disabled={disabled}
                  className={`ca-q-dot ${stateCls} ${isCur ? 'current' : ''}`}
                  onClick={() => setCurrentIndex(idx)}
                  title={`Câu ${idx + 1}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Color Legend */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12, color: '#475569', marginBottom: 16, paddingTop: 12, borderTop: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: '#e2e8f0', display: 'inline-block' }} /> Chưa trả lời ({unansweredCount})
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: '#2563eb', display: 'inline-block' }} /> Đã trả lời ({answeredCount})
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: '#f97316', display: 'inline-block' }} /> Xem lại ({flaggedCount})
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, border: '2px solid #1e3a8a', display: 'inline-block' }} /> Hiện tại
            </div>
          </div>

          <button type="button" className="btn btn-primary" style={{ width: '100%', borderRadius: 10, fontWeight: 700 }} disabled={submitting} onClick={() => setConfirmOpen(true)}>
            <i className="fa-solid fa-paper-plane" /> Nộp bài đánh giá
          </button>
        </aside>
      </div>

      {/* Submit Confirmation Modal */}
      {confirmOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 16, maxWidth: 440, width: '100%', padding: 24 }}>
            <h3 style={{ margin: '0 0 8px' }}>Xác nhận nộp bài?</h3>
            <p style={{ color: '#475569', fontSize: 14, lineHeight: 1.6 }}>
              Bạn đã trả lời <strong>{answeredCount}/{questions.length}</strong> câu hỏi.
              {unansweredCount > 0 && (
                <span style={{ display: 'block', color: '#dc2626', fontWeight: 700, marginTop: 6 }}>
                  Cảnh báo: Còn {unansweredCount} câu hỏi chưa trả lời (sẽ tính 0 điểm)!
                </span>
              )}
              {flaggedCount > 0 && (
                <span style={{ display: 'block', color: '#ea580c', fontWeight: 600, marginTop: 4 }}>
                  Bạn còn {flaggedCount} câu đang đánh dấu cần xem lại.
                </span>
              )}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="btn btn-outline" onClick={() => setConfirmOpen(false)}>Tiếp tục làm bài</button>
              <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => doSubmit(false)}>
                {submitting ? 'Đang chấm điểm...' : 'Xác nhận nộp bài'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
