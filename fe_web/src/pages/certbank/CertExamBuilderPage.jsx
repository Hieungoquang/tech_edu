import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';
import { formatScore10 } from '../../utils/scoreFormat';

export default function CertExamBuilderPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [examQuestions, setExamQuestions] = useState([]);
  const [examTasks, setExamTasks] = useState([]);
  const [availableQuestions, setAvailableQuestions] = useState([]);
  const [availableTasks, setAvailableTasks] = useState([]);
  const [status, setStatus] = useState('DRAFT');

  // Modals
  const [showAddQ, setShowAddQ] = useState(false);
  const [selectedQIds, setSelectedQIds] = useState([]);
  const [qSearch, setQSearch] = useState('');

  const [showAutoPick, setShowAutoPick] = useState(false);
  const [autoPickCount, setAutoPickCount] = useState(10);
  const [autoPickDiff, setAutoPickDiff] = useState('');

  const [showAddTask, setShowAddTask] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [taskExamScore, setTaskExamScore] = useState(6);

  const loadBuilder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/web/certbank/exams/${id}/builder`);
      setExam(res.data.exam);
      setStatus(res.data.exam?.status || 'DRAFT');
      setExamQuestions(res.data.examQuestions || []);
      setExamTasks(res.data.examTasks || []);
      setAvailableQuestions(res.data.availableQuestions || []);
      const tasks = res.data.availableTasks || [];
      setAvailableTasks(tasks);
      if (tasks.length > 0 && !selectedTaskId) {
        setSelectedTaskId(String(tasks[0].id));
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải cấu trúc đề thi.');
    } finally {
      setLoading(false);
    }
  }, [id, toast, selectedTaskId]);

  useEffect(() => {
    loadBuilder();
  }, [loadBuilder]);

  const handleSaveStatus = async () => {
    try {
      const res = await api.patch(`/api/web/certbank/exams/${id}/status`, { status });
      toast.success(res.data.message || 'Đã cập nhật trạng thái!');
      loadBuilder();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật trạng thái.');
    }
  };

  const handleAddQuestions = async () => {
    if (selectedQIds.length === 0) {
      toast.warning('Vui lòng chọn ít nhất một câu hỏi.');
      return;
    }
    try {
      const res = await api.post(`/api/web/certbank/exams/${id}/questions`, { questionIds: selectedQIds });
      toast.success(res.data.message || 'Đã thêm câu hỏi!');
      setSelectedQIds([]);
      setShowAddQ(false);
      loadBuilder();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi thêm câu hỏi.');
    }
  };

  const handleAutoPick = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/api/web/certbank/exams/${id}/questions/auto-pick`, {
        count: autoPickCount,
        difficulty: autoPickDiff,
      });
      toast.success(res.data.message || 'Đã bốc câu hỏi ngẫu nhiên!');
      setShowAutoPick(false);
      loadBuilder();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi bốc câu hỏi.');
    }
  };

  const handleRemoveQuestion = async (questionId) => {
    const ok = await dialog.confirm('Bỏ câu hỏi này khỏi đề thi?', 'Xác nhận');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/certbank/exams/${id}/questions/${questionId}`);
      toast.success(res.data.message || 'Đã xóa câu hỏi khỏi đề!');
      loadBuilder();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa câu hỏi.');
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!selectedTaskId) {
      toast.warning('Vui lòng chọn bài thực hành.');
      return;
    }
    try {
      const res = await api.post(`/api/web/certbank/exams/${id}/tasks`, {
        taskId: Number(selectedTaskId),
        examScore: Number(taskExamScore),
      });
      toast.success(res.data.message || 'Đã thêm bài thực hành!');
      setShowAddTask(false);
      loadBuilder();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi thêm bài thực hành.');
    }
  };

  const handleRemoveTask = async (taskId) => {
    const ok = await dialog.confirm('Bỏ bài thực hành này khỏi đề thi?', 'Xác nhận');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/certbank/exams/${id}/tasks/${taskId}`);
      toast.success(res.data.message || 'Đã xóa bài thực hành!');
      loadBuilder();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa bài thực hành.');
    }
  };

  const existingQIdSet = new Set(examQuestions.map((eq) => eq.question?.id));
  const existingTaskIdSet = new Set(examTasks.map((et) => et.task?.id));

  const filteredAvailableQ = availableQuestions.filter((q) => {
    if (existingQIdSet.has(q.id)) return false;
    if (!qSearch.trim()) return true;
    const kw = qSearch.trim().toLowerCase();
    return (q.content || '').toLowerCase().includes(kw) || (q.topicName || '').toLowerCase().includes(kw);
  });

  const Layout = isAdmin ? AdminLayout : InstructorLayout;

  return (
    <Layout title={exam ? `Cấu trúc đề: ${exam.title}` : 'Cấu trúc đề thi'}>
      <div style={{ marginBottom: 16 }}>
        <Link to="/certbank/exams" style={{ color: '#4a9dec', textDecoration: 'none', fontWeight: 600 }}>
          <i className="fa-solid fa-arrow-left" /> Quay lại danh sách đề luyện tập
        </Link>
      </div>

      {loading || !exam ? (
        <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>
          <i className="fa-solid fa-spinner fa-spin" /> Đang tải cấu trúc đề thi...
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
            <div>
              <h2 style={{ margin: 0, color: '#111111' }}>
                <i className="fa-solid fa-sliders" style={{ color: '#4a9dec', marginRight: 8 }} />
                {exam.title}
              </h2>
              <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: 14 }}>
                Môn: <b>{exam.subjectName}</b> • {exam.certificate}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontWeight: 600 }}
              >
                <option value="DRAFT">Bản nháp (DRAFT)</option>
                <option value="REVIEW">Chờ duyệt (REVIEW)</option>
                {isAdmin && <option value="PUBLISHED">Xuất bản (PUBLISHED)</option>}
                {isAdmin && <option value="CLOSED">Đóng đề (CLOSED)</option>}
              </select>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveStatus}>
                <i className="fa-solid fa-floppy-disk" /> {isAdmin ? 'Lưu trạng thái' : 'Gửi kiểm duyệt'}
              </button>
              <Link to={`/certbank/exams/${exam.id}/results`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                <i className="fa-solid fa-square-poll-vertical" /> Xem kết quả
              </Link>
            </div>
          </div>

          {/* Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 24 }}>
            <div style={{ background: '#fff', padding: 16, borderRadius: 10, border: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: 12, color: '#527a9a', fontWeight: 700 }}>DẠNG ĐỀ THI</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#111111', marginTop: 6 }}>{exam.formatLabel}</div>
            </div>
            <div style={{ background: '#fff', padding: 16, borderRadius: 10, border: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: 12, color: '#527a9a', fontWeight: 700 }}>THỜI LƯỢNG</div>
              <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{exam.durationMinutes} phút</div>
            </div>
            {!exam.practiceOnly && (
              <div style={{ background: '#fff', padding: 16, borderRadius: 10, border: '1px solid #e5e7eb' }}>
                <div style={{ fontSize: 12, color: '#527a9a', fontWeight: 700 }}>PHẦN 1: TRẮC NGHIỆM</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#111111', marginTop: 4 }}>
                  {exam.questionCount} câu ({formatScore10(exam.effectiveMcqTotal)} đ)
                </div>
              </div>
            )}
            {!exam.theoryOnly && (
              <div style={{ background: '#fff', padding: 16, borderRadius: 10, border: '1px solid #e5e7eb' }}>
                <div style={{ fontSize: 12, color: '#527a9a', fontWeight: 700 }}>PHẦN 2: THỰC HÀNH</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#7c3aed', marginTop: 4 }}>
                  {exam.taskCount} bài ({formatScore10(exam.practicalTotalScore)} đ)
                </div>
              </div>
            )}
            <div style={{ background: '#fff', padding: 16, borderRadius: 10, border: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: 12, color: '#527a9a', fontWeight: 700 }}>ĐIỂM ĐẠT / THANG ĐIỂM</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#2b84d8', marginTop: 4 }}>
                {exam.passScore !== null && exam.passScore !== undefined ? `${formatScore10(exam.passScore)} / 10 đ` : 'Không bắt buộc (Thang 10)'}
              </div>
            </div>
          </div>

          {/* Section 1: MCQ */}
          {!exam.practiceOnly && (
            <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', padding: 20, marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <h3 style={{ margin: 0, color: '#111111' }}>
                  <i className="fa-solid fa-list-check" style={{ color: '#111111', marginRight: 8 }} />
                  PHẦN 1: CÂU HỎI TRẮC NGHIỆM
                </h3>
                {!exam.randomMode && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAutoPick(true)}>
                      <i className="fa-solid fa-shuffle" /> Bốc ngẫu nhiên
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAddQ(true)}>
                      <i className="fa-solid fa-plus" /> Chọn từ ngân hàng
                    </button>
                  </div>
                )}
              </div>

              {exam.randomMode ? (
                <div style={{ background: '#eff6ff', padding: 14, borderRadius: 8, color: '#1e40af', fontSize: 14, border: '1px solid #bfdbfe' }}>
                  <i className="fa-solid fa-shuffle" /> Đề thi sử dụng cơ chế <b>Lấy ngẫu nhiên</b>: <b>{exam.randomCount} câu</b> từ ngân hàng câu hỏi (Dễ: {exam.easyPercent}%, Trung bình: {exam.mediumPercent}%, Khó: {exam.hardPercent}%).
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680, textAlign: 'left', fontSize: 14 }}>
                    <thead style={{ background: '#f0f7ff', borderBottom: '1px solid #e5e7eb' }}>
                      <tr>
                        <th style={{ padding: '10px 14px', width: 55 }}>STT</th>
                        <th style={{ padding: '10px 14px' }}>Nội dung câu hỏi</th>
                        <th style={{ padding: '10px 14px', width: 140 }}>Chủ đề</th>
                        <th style={{ padding: '10px 14px', width: 100 }}>Độ khó</th>
                        <th style={{ padding: '10px 14px', width: 90 }}>Đáp án</th>
                        <th style={{ padding: '10px 14px', width: 70, textAlign: 'center' }}>Xóa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {examQuestions.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ padding: 28, textAlign: 'center', color: '#527a9a' }}>
                            Chưa chọn câu hỏi nào vào đề. Bấm &ldquo;Chọn từ ngân hàng&rdquo; hoặc &ldquo;Bốc ngẫu nhiên&rdquo;.
                          </td>
                        </tr>
                      ) : (
                        examQuestions.map((eq, idx) => (
                          <tr key={eq.id} style={{ borderBottom: '1px solid #edf6ff' }}>
                            <td style={{ padding: '10px 14px' }}>{idx + 1}</td>
                            <td style={{ padding: '10px 14px', fontWeight: 600 }}>{eq.question?.content}</td>
                            <td style={{ padding: '10px 14px' }}>{eq.question?.topicName || 'Chung'}</td>
                            <td style={{ padding: '10px 14px' }}>{eq.question?.difficultyLabel}</td>
                            <td style={{ padding: '10px 14px', fontWeight: 700, color: '#4a9dec' }}>{eq.question?.correctLetters}</td>
                            <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                              <button
                                type="button"
                                onClick={() => handleRemoveQuestion(eq.question?.id)}
                                style={{ width: 30, height: 30, border: '1px solid #fecaca', borderRadius: 6, background: '#fff', color: '#ef4444', cursor: 'pointer' }}
                                title="Xóa khỏi đề"
                              >
                                <i className="fa-solid fa-trash" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Section 2: Practical Tasks */}
          {!exam.theoryOnly && (
            <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <h3 style={{ margin: 0, color: '#111111' }}>
                  <i className="fa-solid fa-laptop-code" style={{ color: '#7c3aed', marginRight: 8 }} />
                  PHẦN 2: BÀI THỰC HÀNH OFFICE
                </h3>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAddTask(true)}>
                  <i className="fa-solid fa-plus" /> Chọn bài thực hành từ ngân hàng
                </button>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640, textAlign: 'left', fontSize: 14 }}>
                  <thead style={{ background: '#f0f7ff', borderBottom: '1px solid #e5e7eb' }}>
                    <tr>
                      <th style={{ padding: '10px 14px', width: 55 }}>STT</th>
                      <th style={{ padding: '10px 14px' }}>Tên bài thực hành</th>
                      <th style={{ padding: '10px 14px', width: 150 }}>Số tiêu chí chấm</th>
                      <th style={{ padding: '10px 14px', width: 140 }}>Điểm trong đề</th>
                      <th style={{ padding: '10px 14px', width: 70, textAlign: 'center' }}>Xóa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examTasks.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ padding: 28, textAlign: 'center', color: '#527a9a' }}>
                          Chưa có bài thực hành nào trong đề.
                        </td>
                      </tr>
                    ) : (
                      examTasks.map((et, idx) => (
                        <tr key={et.id} style={{ borderBottom: '1px solid #edf6ff' }}>
                          <td style={{ padding: '10px 14px' }}>{idx + 1}</td>
                          <td style={{ padding: '10px 14px', fontWeight: 700 }}>
                            <Link to={`/certbank/practical-tasks/${et.task?.id}/criteria`} style={{ color: '#111111', textDecoration: 'none' }}>
                              {et.task?.title}
                            </Link>
                          </td>
                          <td style={{ padding: '10px 14px' }}>{et.task?.criteriaCount || 0} tiêu chí</td>
                          <td style={{ padding: '10px 14px', fontWeight: 700, color: '#7c3aed' }}>{et.examScore} điểm</td>
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => handleRemoveTask(et.task?.id)}
                              style={{ width: 30, height: 30, border: '1px solid #fecaca', borderRadius: 6, background: '#fff', color: '#ef4444', cursor: 'pointer' }}
                            >
                              <i className="fa-solid fa-trash" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Add Questions */}
      {showAddQ && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setShowAddQ(false)}
        >
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 740, maxHeight: '88vh', display: 'flex', flexDirection: 'column', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Chọn câu hỏi từ Ngân hàng ({selectedQIds.length} đã chọn)</h3>
              <button type="button" onClick={() => setShowAddQ(false)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>
            <input
              value={qSearch}
              onChange={(e) => setQSearch(e.target.value)}
              placeholder="Tìm nội dung hoặc chủ đề câu hỏi..."
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', marginBottom: 12, boxSizing: 'border-box' }}
            />
            <div style={{ flex: 1, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
              {filteredAvailableQ.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>Không còn câu hỏi nào chưa thêm.</div>
              ) : (
                filteredAvailableQ.map((q) => {
                  const checked = selectedQIds.includes(q.id);
                  return (
                    <label
                      key={q.id}
                      style={{ display: 'flex', gap: 10, padding: '10px 14px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', background: checked ? '#f0f7ff' : '#fff' }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedQIds((prev) => (prev.includes(q.id) ? prev.filter((x) => x !== q.id) : [...prev, q.id]))
                        }
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, color: '#0f172a' }}>{q.content}</div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                          {q.topicName || 'Chung'} • {q.difficultyLabel} • Đáp án: <b>{q.correctLetters}</b>
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
              <button type="button" className="btn btn-outline" onClick={() => setShowAddQ(false)}>Hủy</button>
              <button type="button" className="btn btn-primary" onClick={handleAddQuestions}>Thêm vào đề</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Auto-pick */}
      {showAutoPick && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setShowAutoPick(false)}
        >
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 420, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 14px' }}>Bốc câu hỏi ngẫu nhiên vào đề</h3>
            <form onSubmit={handleAutoPick}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Số lượng câu muốn thêm</label>
                <input type="number" min={1} max={100} value={autoPickCount} onChange={(e) => setAutoPickCount(Number(e.target.value))} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Độ khó (tùy chọn)</label>
                <select value={autoPickDiff} onChange={(e) => setAutoPickDiff(e.target.value)} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}>
                  <option value="">Tất cả độ khó</option>
                  <option value="EASY">Dễ</option>
                  <option value="MEDIUM">Trung bình</option>
                  <option value="HARD">Khó</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowAutoPick(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Bốc ngay</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add Practical Task */}
      {showAddTask && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setShowAddTask(false)}
        >
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 480, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 14px' }}>Thêm Bài thực hành vào đề</h3>
            <form onSubmit={handleAddTask}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Chọn bài thực hành</label>
                <select
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                >
                  {availableTasks
                    .filter((t) => !existingTaskIdSet.has(t.id))
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.criteriaCount} tiêu chí)
                      </option>
                    ))}
                </select>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Điểm bài thực hành trong đề</label>
                <input
                  type="number"
                  step="10"
                  min={10}
                  value={taskExamScore}
                  onChange={(e) => setTaskExamScore(Number(e.target.value))}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowAddTask(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Thêm bài thực hành</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
