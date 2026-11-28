import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';

const STATUS_BADGE = {
  DRAFT: { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
  REVIEW: { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  PUBLISHED: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  CLOSED: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
};

const EMPTY_FORM = {
  title: '',
  certificate: 'Chứng chỉ tin học cơ bản',
  subjectId: '',
  examFormat: 'COMBINED',
  description: '',
  durationMinutes: 50,
  passScore: 700,
  mcqTotalScore: 400,
  questionMode: 'MANUAL',
  randomCount: 20,
  easyPercent: 30,
  mediumPercent: 50,
  hardPercent: 20,
};

export default function CertExamsManagePage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [criterionDefs, setCriterionDefs] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Create / Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Wizard modal
  const [showWizard, setShowWizard] = useState(false);
  const [wizard, setWizard] = useState({
    title: '',
    certificate: 'Tin học cơ bản',
    subjectId: '',
    examFormat: 'COMBINED',
    description: '',
    durationMinutes: 45,
    passScore: 700,
    mcqTotalScore: 400,
    randomMcqCount: '',
    taskTitle: '',
    taskDescription: '',
    taskDuration: 30,
    taskMaxScore: 600,
  });
  const [mcqFile, setMcqFile] = useState(null);
  const [mcqPreview, setMcqPreview] = useState(null);
  const [instructionFile, setInstructionFile] = useState(null);
  const [templateFile, setTemplateFile] = useState(null);
  const [wizardCriteria, setWizardCriteria] = useState([]);
  const [wizardSaving, setWizardSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/certbank/exams');
      setExams(res.data.exams || []);
      const subs = res.data.subjects || [];
      setSubjects(subs);
      setCriterionDefs(res.data.criterionDefs || []);
      if (subs.length > 0) {
        setForm((prev) => ({ ...prev, subjectId: prev.subjectId || subs[0].id }));
        setWizard((prev) => ({ ...prev, subjectId: prev.subjectId || subs[0].id }));
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách đề thi.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, subjectId: subjects[0]?.id || '' });
    setShowModal(true);
  };

  const openEdit = (exam) => {
    setEditingId(exam.id);
    setForm({
      title: exam.title || '',
      certificate: exam.certificate || '',
      subjectId: exam.subjectId || subjects[0]?.id || '',
      examFormat: exam.examFormat || 'COMBINED',
      description: exam.description || '',
      durationMinutes: exam.durationMinutes ?? 50,
      passScore: exam.passScore ?? 700,
      mcqTotalScore: exam.mcqTotalScore ?? 400,
      questionMode: exam.questionMode || 'MANUAL',
      randomCount: exam.randomCount ?? 20,
      easyPercent: exam.easyPercent ?? 30,
      mediumPercent: exam.mediumPercent ?? 50,
      hardPercent: exam.hardPercent ?? 20,
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const res = await api.put(`/api/web/certbank/exams/${editingId}`, form);
        toast.success(res.data.message || 'Đã cập nhật đề thi!');
        setShowModal(false);
        loadData();
      } else {
        const res = await api.post('/api/web/certbank/exams', form);
        toast.success(res.data.message || 'Đã tạo đề thi!');
        setShowModal(false);
        if (res.data.exam?.id) {
          navigate(`/certbank/exams/${res.data.exam.id}/builder`);
        } else {
          loadData();
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu đề thi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exam) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa đề thi "${exam.title}"? Toàn bộ lượt thi liên quan cũng sẽ bị xóa.`,
      'Xóa đề thi'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/certbank/exams/${exam.id}`);
      toast.success(res.data.message || 'Đã xóa đề thi!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa đề thi.');
    }
  };

  const handleQuickStatus = async (exam, status) => {
    try {
      const res = await api.patch(`/api/web/certbank/exams/${exam.id}/status`, { status });
      toast.success(res.data.message || 'Đã cập nhật trạng thái!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật trạng thái.');
    }
  };

  const handlePreviewMcq = async (file) => {
    setMcqFile(file);
    setMcqPreview(null);
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/api/web/certbank/exams/preview-mcq-file', fd);
      setMcqPreview(res.data);
    } catch (err) {
      setMcqPreview({ success: false, globalError: err.response?.data?.error || 'Lỗi đọc tệp.' });
    }
  };

  const handleWizardSubmit = async (e) => {
    e.preventDefault();
    setWizardSaving(true);
    try {
      const fd = new FormData();
      Object.entries(wizard).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, v);
      });
      if (mcqFile) fd.append('mcqFile', mcqFile);
      if (instructionFile) fd.append('instructionFile', instructionFile);
      if (templateFile) fd.append('templateFile', templateFile);
      wizardCriteria.forEach((c) => {
        if (c.name && c.name.trim()) {
          fd.append('criteriaNames', c.name.trim());
          fd.append('criteriaTypes', c.criterionType || 'CONTAINS_TEXT');
          fd.append('criteriaExpected', c.expectedValue || '');
          fd.append('criteriaScores', c.score ?? 10);
        }
      });
      const res = await api.post('/api/web/certbank/exams/wizard', fd);
      toast.success(res.data.message || 'Đã tạo đề thi thử thành công!');
      setShowWizard(false);
      setMcqFile(null);
      setMcqPreview(null);
      setInstructionFile(null);
      setTemplateFile(null);
      setWizardCriteria([]);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi tạo đề thi thử.');
    } finally {
      setWizardSaving(false);
    }
  };

  const filtered = exams.filter((e) => {
    if (statusFilter && e.status !== statusFilter) return false;
    if (search.trim()) {
      const kw = search.trim().toLowerCase();
      return (
        (e.title || '').toLowerCase().includes(kw) ||
        (e.certificate || '').toLowerCase().includes(kw) ||
        (e.subjectName || '').toLowerCase().includes(kw)
      );
    }
    return true;
  });

  const selectedWizardSub = subjects.find((s) => String(s.id) === String(wizard.subjectId));
  const wizardSubCriteriaDefs = criterionDefs.filter(
    (d) => !selectedWizardSub || d.subject === selectedWizardSub.code
  );

  const Layout = isAdmin ? AdminLayout : InstructorLayout;

  return (
    <Layout title="Quản lý Đề luyện tập & Thi thử">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, color: '#0c4a6e' }}>
            <i className="fa-solid fa-file-signature" style={{ color: '#0ea5e9', marginRight: 8 }} />
            Quản lý Đề thi mô phỏng Chứng chỉ
          </h2>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: 14 }}>
            Tạo đề thi kết hợp Lý thuyết trắc nghiệm & Thực hành Office chấm tự động.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/certbank/questions" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
            <i className="fa-solid fa-layer-group" /> Ngân hàng Câu hỏi
          </Link>
          <Link to="/certbank/practical-tasks" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
            <i className="fa-solid fa-laptop-code" /> Ngân hàng Thực hành
          </Link>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowWizard(true)}>
            <i className="fa-solid fa-wand-magic-sparkles" /> Tạo nhanh từ File (Wizard)
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <i className="fa-solid fa-plus" /> Tạo đề mới
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên đề, chứng chỉ, môn học..."
          style={{ flex: '1 1 260px', padding: '9px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '9px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14, minWidth: 170 }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="DRAFT">Bản nháp</option>
          <option value="REVIEW">Chờ duyệt</option>
          <option value="PUBLISHED">Đã xuất bản</option>
          <option value="CLOSED">Đã đóng</option>
        </select>
      </div>

      {/* Table */}
      <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #dbeafe', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 880, textAlign: 'left', fontSize: 14 }}>
          <thead style={{ background: '#f0f7ff', borderBottom: '1px solid #dbeafe' }}>
            <tr>
              <th style={{ padding: '12px 16px' }}>Đề thi & Chứng chỉ</th>
              <th style={{ padding: '12px 14px' }}>Môn / Định dạng</th>
              <th style={{ padding: '12px 14px' }}>Cấu trúc</th>
              <th style={{ padding: '12px 14px' }}>Thời lượng / Điểm đạt</th>
              <th style={{ padding: '12px 14px' }}>Lượt thi</th>
              <th style={{ padding: '12px 14px' }}>Trạng thái</th>
              <th style={{ padding: '12px 16px', textAlign: 'right' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ padding: 36, textAlign: 'center', color: '#64748b' }}>
                  <i className="fa-solid fa-spinner fa-spin" /> Đang tải dữ liệu...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: 36, textAlign: 'center', color: '#64748b' }}>
                  Chưa có đề thi nào phù hợp. Hãy bấm &ldquo;Tạo đề mới&rdquo; để bắt đầu.
                </td>
              </tr>
            ) : (
              filtered.map((exam) => {
                const badge = STATUS_BADGE[exam.status] || STATUS_BADGE.DRAFT;
                return (
                  <tr key={exam.id} style={{ borderBottom: '1px solid #edf6ff' }}>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ fontWeight: 700, color: '#0c4a6e' }}>{exam.title}</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        {exam.certificate} {exam.createdByName ? `• GV: ${exam.createdByName}` : ''}
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 600, color: '#0369a1' }}>{exam.subjectName}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{exam.formatLabel}</div>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      {!exam.practiceOnly && (
                        <div>
                          <i className="fa-solid fa-list-check" style={{ color: '#2563eb', marginRight: 4 }} />
                          {exam.questionCount} câu ({exam.effectiveMcqTotal} đ)
                        </div>
                      )}
                      {!exam.theoryOnly && (
                        <div>
                          <i className="fa-solid fa-laptop-code" style={{ color: '#7c3aed', marginRight: 4 }} />
                          {exam.taskCount} bài TH ({exam.practicalTotalScore} đ)
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <div><b>{exam.durationMinutes}</b> phút</div>
                      <div style={{ color: '#0284c7' }}>Đạt: {exam.passScore} / {exam.totalScore} đ</div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <Link
                        to={`/certbank/exams/${exam.id}/results`}
                        style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'none' }}
                      >
                        {exam.attemptCount || 0} lượt
                      </Link>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '4px 10px',
                          borderRadius: 20,
                          fontSize: 12,
                          fontWeight: 700,
                          background: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                        }}
                      >
                        {exam.statusLabel}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <Link
                          to={`/certbank/exams/${exam.id}/builder`}
                          className="btn btn-outline btn-sm"
                          style={{ textDecoration: 'none' }}
                          title="Cấu trúc đề"
                        >
                          <i className="fa-solid fa-sliders" /> Cấu trúc
                        </Link>
                        <Link
                          to={`/certbank/exams/${exam.id}/results`}
                          className="btn btn-outline btn-sm"
                          style={{ textDecoration: 'none' }}
                          title="Xem kết quả"
                        >
                          <i className="fa-solid fa-chart-bar" />
                        </Link>
                        {exam.canModify && (
                          <>
                            {isAdmin && exam.status !== 'PUBLISHED' && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => handleQuickStatus(exam, 'PUBLISHED')}
                                title="Xuất bản ngay"
                              >
                                <i className="fa-solid fa-globe" />
                              </button>
                            )}
                            {!isAdmin && exam.status === 'DRAFT' && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => handleQuickStatus(exam, 'REVIEW')}
                                title="Gửi duyệt"
                              >
                                <i className="fa-solid fa-paper-plane" />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => openEdit(exam)}
                              title="Chỉnh sửa"
                            >
                              <i className="fa-solid fa-pen" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: '#ef4444', borderColor: '#fecaca' }}
                              onClick={() => handleDelete(exam)}
                              title="Xóa"
                            >
                              <i className="fa-solid fa-trash" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setShowModal(false)}
        >
          <div
            style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 640, maxHeight: '90vh', overflowY: 'auto', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, color: '#0c4a6e' }}>
                {editingId ? 'Cập nhật Đề thi' : 'Tạo Đề thi mới'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>
            <form onSubmit={handleSave}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Tên đề thi *</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    placeholder="VD: Đề thi thử MOS Word 365 - Đề số 01"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Chứng chỉ</label>
                  <input
                    value={form.certificate}
                    onChange={(e) => setForm({ ...form, certificate: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Môn học</label>
                  <select
                    value={form.subjectId}
                    onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Định dạng đề</label>
                  <select
                    value={form.examFormat}
                    onChange={(e) => setForm({ ...form, examFormat: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  >
                    <option value="COMBINED">Kết hợp Lý thuyết & Thực hành</option>
                    <option value="THEORY_ONLY">Chỉ Lý thuyết (Trắc nghiệm)</option>
                    <option value="PRACTICE_ONLY">Chỉ Thực hành (Office)</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Thời lượng (phút)</label>
                  <input
                    type="number"
                    min={5}
                    value={form.durationMinutes}
                    onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Điểm đạt (Pass Score)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={form.passScore}
                    onChange={(e) => setForm({ ...form, passScore: Number(e.target.value) })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                {form.examFormat !== 'PRACTICE_ONLY' && (
                  <div>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Tổng điểm Trắc nghiệm</label>
                    <input
                      type="number"
                      step="0.5"
                      value={form.mcqTotalScore}
                      onChange={(e) => setForm({ ...form, mcqTotalScore: Number(e.target.value) })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    />
                  </div>
                )}
                {form.examFormat !== 'PRACTICE_ONLY' && (
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Chế độ lấy câu hỏi</label>
                    <select
                      value={form.questionMode}
                      onChange={(e) => setForm({ ...form, questionMode: e.target.value })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    >
                      <option value="MANUAL">Chọn thủ công trong Cấu trúc đề</option>
                      <option value="RANDOM">Lấy ngẫu nhiên theo ma trận độ khó</option>
                    </select>
                  </div>
                )}
                {form.examFormat !== 'PRACTICE_ONLY' && form.questionMode === 'RANDOM' && (
                  <>
                    <div>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Số câu ngẫu nhiên</label>
                      <input type="number" min={1} value={form.randomCount} onChange={(e) => setForm({ ...form, randomCount: Number(e.target.value) })} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 600 }}>Dễ (%)</label>
                        <input type="number" value={form.easyPercent} onChange={(e) => setForm({ ...form, easyPercent: Number(e.target.value) })} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 600 }}>TB (%)</label>
                        <input type="number" value={form.mediumPercent} onChange={(e) => setForm({ ...form, mediumPercent: Number(e.target.value) })} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 600 }}>Khó (%)</label>
                        <input type="number" value={form.hardPercent} onChange={(e) => setForm({ ...form, hardPercent: Number(e.target.value) })} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                      </div>
                    </div>
                  </>
                )}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Mô tả</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : 'Tạo & Cấu trúc đề'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Wizard Modal */}
      {showWizard && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setShowWizard(false)}
        >
          <div
            style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 760, maxHeight: '92vh', overflowY: 'auto', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, color: '#0c4a6e' }}>
                <i className="fa-solid fa-wand-magic-sparkles" style={{ color: '#0ea5e9', marginRight: 8 }} />
                Tạo nhanh Đề thi thử từ File
              </h3>
              <button type="button" onClick={() => setShowWizard(false)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>
            <form onSubmit={handleWizardSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Tên đề thi *</label>
                  <input required value={wizard.title} onChange={(e) => setWizard({ ...wizard, title: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Môn học</label>
                  <select value={wizard.subjectId} onChange={(e) => setWizard({ ...wizard, subjectId: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Định dạng đề</label>
                  <select value={wizard.examFormat} onChange={(e) => setWizard({ ...wizard, examFormat: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}>
                    <option value="COMBINED">Kết hợp</option>
                    <option value="THEORY_ONLY">Chỉ Lý thuyết</option>
                    <option value="PRACTICE_ONLY">Chỉ Thực hành</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Thời lượng (phút)</label>
                  <input type="number" value={wizard.durationMinutes} onChange={(e) => setWizard({ ...wizard, durationMinutes: Number(e.target.value) })} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Điểm đạt</label>
                  <input type="number" value={wizard.passScore} onChange={(e) => setWizard({ ...wizard, passScore: Number(e.target.value) })} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
              </div>

              {wizard.examFormat !== 'PRACTICE_ONLY' && (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <b style={{ color: '#1d4ed8' }}>Phần 1: Import file Trắc nghiệm (Excel / Word / PDF)</b>
                    <a href="/api/web/certbank/questions/import/template" style={{ fontSize: 12, color: '#0284c7' }}>
                      <i className="fa-solid fa-download" /> Tải file mẫu Excel
                    </a>
                  </div>
                  <input type="file" accept=".xlsx,.xls,.csv,.docx,.pdf,.txt" onChange={(e) => handlePreviewMcq(e.target.files?.[0] || null)} />
                  {mcqPreview && (
                    <div style={{ marginTop: 8, fontSize: 13, color: mcqPreview.success ? '#047857' : '#b91c1c' }}>
                      {mcqPreview.success
                        ? `Phân tích thành công: ${mcqPreview.validCount}/${mcqPreview.total} câu hợp lệ (${mcqPreview.errorCount} lỗi).`
                        : mcqPreview.globalError || 'Không thể đọc tệp.'}
                    </div>
                  )}
                </div>
              )}

              {wizard.examFormat !== 'THEORY_ONLY' && (
                <div style={{ background: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: 10, padding: 14, marginBottom: 14 }}>
                  <b style={{ color: '#6b21a8', display: 'block', marginBottom: 8 }}>Phần 2: Bài thực hành Office</b>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <input placeholder="Tên bài thực hành" value={wizard.taskTitle} onChange={(e) => setWizard({ ...wizard, taskTitle: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600 }}>File đề bài (.pdf/.docx/.txt)</label>
                      <input type="file" onChange={(e) => setInstructionFile(e.target.files?.[0] || null)} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600 }}>File mẫu (.docx/.xlsx/.pptx)</label>
                      <input type="file" onChange={(e) => setTemplateFile(e.target.files?.[0] || null)} />
                    </div>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>Tiêu chí chấm tự động ({wizardCriteria.length})</span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setWizardCriteria((prev) => [...prev, { name: '', criterionType: wizardSubCriteriaDefs[0]?.code || 'CONTAINS_TEXT', expectedValue: '', score: 10 }])}
                      >
                        + Thêm tiêu chí
                      </button>
                    </div>
                    {wizardCriteria.map((c, idx) => (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1.2fr 1fr 70px 34px', gap: 6, marginBottom: 6 }}>
                        <input placeholder="Tên tiêu chí" value={c.name} onChange={(e) => { const n = [...wizardCriteria]; n[idx].name = e.target.value; setWizardCriteria(n); }} style={{ padding: 6, borderRadius: 6, border: '1px solid #cbd5e1' }} />
                        <select value={c.criterionType} onChange={(e) => { const n = [...wizardCriteria]; n[idx].criterionType = e.target.value; setWizardCriteria(n); }} style={{ padding: 6, borderRadius: 6, border: '1px solid #cbd5e1' }}>
                          {wizardSubCriteriaDefs.map((d) => <option key={`${d.subject}-${d.code}`} value={d.code}>{d.label}</option>)}
                        </select>
                        <input placeholder="Giá trị" value={c.expectedValue} onChange={(e) => { const n = [...wizardCriteria]; n[idx].expectedValue = e.target.value; setWizardCriteria(n); }} style={{ padding: 6, borderRadius: 6, border: '1px solid #cbd5e1' }} />
                        <input type="number" value={c.score} onChange={(e) => { const n = [...wizardCriteria]; n[idx].score = Number(e.target.value); setWizardCriteria(n); }} style={{ padding: 6, borderRadius: 6, border: '1px solid #cbd5e1' }} />
                        <button type="button" onClick={() => setWizardCriteria(wizardCriteria.filter((_, i) => i !== idx))} style={{ border: '1px solid #fecaca', background: '#fff', color: '#ef4444', borderRadius: 6, cursor: 'pointer' }}>&times;</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowWizard(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={wizardSaving}>
                  {wizardSaving ? 'Đang khởi tạo...' : 'Khởi tạo Đề thi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
