import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';

const EMPTY_FORM = {
  id: null,
  name: '',
  description: '',
  criterionType: '',
  targetObject: '',
  propertyName: '',
  expectedValue: '',
  unit: '',
  conditionType: 'EQUALS',
  score: 1.0,
  gradingMode: 'AUTO',
  verificationStatus: 'VERIFIED',
};

export default function CertTaskCriteriaPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();
  const aiFileInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [task, setTask] = useState(null);
  const [criteriaList, setCriteriaList] = useState([]);
  const [criterionTypes, setCriterionTypes] = useState([]);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const loadCriteria = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/web/certbank/tasks/${id}/criteria`);
      setTask(res.data.task);
      setCriteriaList(res.data.criteriaList || []);
      const types = res.data.criterionTypes || [];
      setCriterionTypes(types);
      if (types.length > 0) {
        setForm((prev) => ({ ...prev, criterionType: prev.criterionType || types[0].code }));
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách tiêu chí chấm.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadCriteria();
  }, [loadCriteria]);

  const openAdd = () => {
    setForm({
      ...EMPTY_FORM,
      criterionType: criterionTypes[0]?.code || '',
    });
    setShowModal(true);
  };

  const openEdit = (c) => {
    setForm({
      id: c.id,
      name: c.name || '',
      description: c.description || '',
      criterionType: c.criterionType || criterionTypes[0]?.code || '',
      targetObject: c.targetObject || '',
      propertyName: c.propertyName || '',
      expectedValue: c.expectedValue || '',
      unit: c.unit || '',
      conditionType: c.conditionType || 'EQUALS',
      score: c.score ?? 1.0,
      gradingMode: c.gradingMode || 'AUTO',
      verificationStatus: c.verificationStatus || 'VERIFIED',
    });
    setShowModal(true);
  };

  const handleSaveCriterion = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        description: form.description,
        criterionType: form.criterionType,
        targetObject: form.targetObject,
        propertyName: form.propertyName,
        expectedValue: form.expectedValue,
        unit: form.unit,
        conditionType: form.conditionType,
        score: Number(form.score) || 0,
        gradingMode: form.gradingMode,
        verificationStatus: form.verificationStatus,
      };
      if (form.id) {
        const res = await api.put(`/api/web/certbank/tasks/criteria/${form.id}`, payload);
        toast.success(res.data.message || 'Đã cập nhật tiêu chí!');
      } else {
        const res = await api.post(`/api/web/certbank/tasks/${id}/criteria`, payload);
        toast.success(res.data.message || 'Đã thêm tiêu chí chấm!');
      }
      setShowModal(false);
      loadCriteria();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu tiêu chí.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMode = async (c) => {
    const nextMode = c.gradingMode === 'MANUAL' ? 'AUTO' : 'MANUAL';
    try {
      await api.put(`/api/web/certbank/tasks/criteria/${c.id}`, {
        gradingMode: nextMode,
        automationSupport: nextMode === 'MANUAL' ? 'MANUAL' : 'FULL',
      });
      toast.success(`Đã chuyển sang chế độ ${nextMode === 'MANUAL' ? 'Chấm thủ công' : 'Chấm tự động'}.`);
      loadCriteria();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể đổi phương thức chấm.');
    }
  };

  const handleDelete = async (critId) => {
    const ok = await dialog.confirm('Bạn có chắc muốn xóa tiêu chí chấm này?', 'Xóa tiêu chí');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/certbank/tasks/criteria/${critId}`);
      toast.success(res.data.message || 'Đã xóa tiêu chí.');
      loadCriteria();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa tiêu chí.');
    }
  };

  const runAiAnalyze = async (file = null) => {
    setAnalyzing(true);
    try {
      const fd = new FormData();
      if (file) fd.append('file', file);
      const res = await api.post(`/api/web/certbank/tasks/${id}/analyze-ai`, fd);
      const aiCriteria = res.data?.criteria || [];
      if (aiCriteria.length === 0) {
        toast.warning('AI không trích xuất được tiêu chí nào từ đề bài.');
        return;
      }
      const bulkRes = await api.put(`/api/web/certbank/tasks/${id}/criteria/bulk`, {
        criteria: aiCriteria,
      });
      toast.success(
        `AI đã phân tích ${aiCriteria.length} tiêu chí${res.data.ocrUsed ? ' (có dùng OCR)' : ''}! ${bulkRes.data?.message || ''}`
      );
      loadCriteria();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi phân tích đề bằng AI.');
    } finally {
      setAnalyzing(false);
      if (aiFileInputRef.current) aiFileInputRef.current.value = '';
    }
  };

  const handleConfirmCriteria = async () => {
    setConfirming(true);
    try {
      const res = await api.post(`/api/web/certbank/tasks/${id}/criteria/confirm`);
      toast.success(res.data?.message || 'Đã xác nhận bộ tiêu chí!');
      loadCriteria();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xác nhận bộ tiêu chí.');
    } finally {
      setConfirming(false);
    }
  };

  const selectedDef = criterionTypes.find((d) => d.code === form.criterionType);
  const totalScore = Math.round(criteriaList.reduce((acc, c) => acc + (Number(c.score) || 0), 0) * 100) / 100;
  const isTotal10 = Math.abs(totalScore - 10.0) <= 0.05;
  const Layout = isAdmin ? AdminLayout : InstructorLayout;

  return (
    <Layout title={task ? `Tiêu chí chấm: ${task.title}` : 'Bộ tiêu chí chấm bài thực hành'}>
      <div style={{ marginBottom: 16 }}>
        <Link
          to={task?.subjectId ? `/certbank/practical-tasks?subjectId=${task.subjectId}` : '/certbank/practical-tasks'}
          style={{ color: '#fb923c', textDecoration: 'none', fontWeight: 600 }}
        >
          &larr; Quay lại danh sách bài thực hành
        </Link>
      </div>

      {loading ? (
        <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>
          <i className="fa-solid fa-spinner fa-spin" /> Đang tải...
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div>
              <h2 style={{ margin: 0, color: '#111111' }}>
                <i className="fa-solid fa-list-check" style={{ color: '#fb923c', marginRight: 8 }} />
                Tiêu chí chấm: {task?.title}
              </h2>
              <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13.5, color: '#475569' }}>
                <span>Môn: <b>{task?.subjectName}</b></span>
                <span>• Phiên bản: <b>v{task?.criteriaVersion || 1}</b></span>
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: 999,
                    fontWeight: 700,
                    background: isTotal10 ? '#ecfdf5' : '#fef2f2',
                    color: isTotal10 ? '#15803d' : '#dc2626',
                  }}
                >
                  Tổng điểm: {totalScore.toFixed(2)} / 10.00 đ
                </span>
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: 999,
                    fontWeight: 700,
                    background: task?.criteriaConfirmed ? '#eff6ff' : '#fff7ed',
                    color: task?.criteriaConfirmed ? '#1d4ed8' : '#c2410c',
                  }}
                >
                  {task?.criteriaConfirmed ? '✓ Đã xác nhận' : 'Chưa xác nhận'}
                </span>
              </div>
            </div>

            {task?.canModify && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  ref={aiFileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) runAiAnalyze(f);
                  }}
                />
                {task?.instructionFile && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={analyzing}
                    onClick={() => runAiAnalyze(null)}
                    style={{ borderColor: '#7c3aed', color: '#6d28d9' }}
                  >
                    <i className={`fa-solid ${analyzing ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />{' '}
                    {analyzing ? 'Đang phân tích...' : 'Phân tích lại đề bằng AI'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={analyzing}
                  onClick={() => aiFileInputRef.current?.click()}
                  style={{ borderColor: '#7c3aed', color: '#6d28d9' }}
                >
                  <i className="fa-solid fa-file-arrow-up" /> Tải đề &amp; Phân tích AI
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={openAdd}>
                  <i className="fa-solid fa-plus" /> Thêm tiêu chí
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!isTotal10 || confirming || criteriaList.length === 0}
                  onClick={handleConfirmCriteria}
                >
                  <i className="fa-solid fa-circle-check" /> {confirming ? 'Đang xác nhận...' : 'Xác nhận bộ tiêu chí'}
                </button>
              </div>
            )}
          </div>

          {!isTotal10 && criteriaList.length > 0 && (
            <div style={{ marginBottom: 14, padding: '10px 14px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13.5 }}>
              <i className="fa-solid fa-triangle-exclamation" /> Tổng điểm của tất cả tiêu chí phải đúng bằng <b>10.00</b> trước khi xác nhận và công khai bài thực hành (hiện tại: <b>{totalScore.toFixed(2)}</b>).
            </div>
          )}

          <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 960, textAlign: 'left', fontSize: 13.5 }}>
              <thead style={{ background: '#fff7ed', borderBottom: '1px solid #e5e7eb' }}>
                <tr>
                  <th style={{ padding: '12px 12px', width: 52 }}>STT</th>
                  <th style={{ padding: '12px 12px' }}>Nội dung yêu cầu</th>
                  <th style={{ padding: '12px 12px', width: 200 }}>Đối tượng kiểm tra</th>
                  <th style={{ padding: '12px 12px' }}>Giá trị yêu cầu</th>
                  <th style={{ padding: '12px 12px', width: 95 }}>Điểm tối đa</th>
                  <th style={{ padding: '12px 12px', width: 130 }}>Phương thức chấm</th>
                  <th style={{ padding: '12px 12px', width: 135 }}>Trạng thái</th>
                  <th style={{ padding: '12px 12px', width: 110, textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {criteriaList.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: 36, textAlign: 'center', color: '#527a9a' }}>
                      Chưa có tiêu chí chấm nào. Hãy bấm &ldquo;Tải đề &amp; Phân tích AI&rdquo; hoặc &ldquo;+ Thêm tiêu chí&rdquo;.
                    </td>
                  </tr>
                ) : (
                  criteriaList.map((c, idx) => {
                    const needsConfirm = c.verificationStatus === 'NEEDS_CONFIRMATION';
                    const isManual = c.gradingMode === 'MANUAL';
                    return (
                      <tr key={c.id} style={{ borderBottom: '1px solid #edf6ff' }}>
                        <td style={{ padding: '12px 12px', fontWeight: 700 }}>{idx + 1}</td>
                        <td style={{ padding: '12px 12px' }}>
                          <div style={{ fontWeight: 700, color: '#111111' }}>{c.name}</div>
                          {c.description && <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{c.description}</div>}
                        </td>
                        <td style={{ padding: '12px 12px' }}>
                          <div style={{ fontSize: 12.5, fontWeight: 600, color: '#1e40af' }}>{c.criterionTypeLabel}</div>
                          {c.targetObject && <div style={{ fontSize: 12, color: '#475569' }}>{c.targetObject}</div>}
                          <span style={{ fontSize: 11, fontFamily: 'monospace', background: '#eff6ff', color: '#111111', padding: '1px 5px', borderRadius: 4 }}>
                            {c.criterionType}
                          </span>
                        </td>
                        <td style={{ padding: '12px 12px', color: '#2b5b7c' }}>
                          <code>{c.expectedValue || '—'}</code>
                          {c.unit ? ` (${c.unit})` : ''}
                        </td>
                        <td style={{ padding: '12px 12px', fontWeight: 700, color: '#fb923c' }}>{c.score} đ</td>
                        <td style={{ padding: '12px 12px' }}>
                          <button
                            type="button"
                            onClick={() => task?.canModify && handleToggleMode(c)}
                            title="Nhấn để chuyển đổi Tự động / Thủ công"
                            style={{
                              padding: '4px 10px',
                              borderRadius: 999,
                              border: 'none',
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: task?.canModify ? 'pointer' : 'default',
                              background: isManual ? '#fef3c7' : '#eff6ff',
                              color: isManual ? '#b45309' : '#1d4ed8',
                            }}
                          >
                            {isManual ? 'Thủ công' : c.gradingMode === 'AI_ASSISTED' ? 'AI Hỗ trợ' : 'Tự động'}
                          </button>
                        </td>
                        <td style={{ padding: '12px 12px' }}>
                          <span
                            style={{
                              padding: '3px 9px',
                              borderRadius: 999,
                              fontSize: 11.5,
                              fontWeight: 700,
                              background: needsConfirm ? '#fff7ed' : '#ecfdf5',
                              color: needsConfirm ? '#c2410c' : '#15803d',
                            }}
                          >
                            {needsConfirm ? 'Cần xác nhận' : 'Đã kiểm chứng'}
                          </span>
                        </td>
                        <td style={{ padding: '12px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                          {task?.canModify && (
                            <div style={{ display: 'inline-flex', gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => openEdit(c)}
                                style={{ width: 30, height: 30, border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff', color: '#334155', cursor: 'pointer' }}
                                title="Chỉnh sửa"
                              >
                                <i className="fa-solid fa-pen" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(c.id)}
                                style={{ width: 30, height: 30, border: '1px solid #fecaca', borderRadius: 6, background: '#fff', color: '#ef4444', cursor: 'pointer' }}
                                title="Xóa tiêu chí"
                              >
                                <i className="fa-solid fa-trash" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Add / Edit Criterion Modal */}
      {showModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setShowModal(false)}
        >
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 600, maxHeight: '90vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>
                <i className="fa-solid fa-sliders" style={{ color: '#fb923c', marginRight: 8 }} />
                {form.id ? 'Chỉnh sửa tiêu chí chấm' : 'Thêm tiêu chí chấm'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>
            <form onSubmit={handleSaveCriterion}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Nội dung yêu cầu *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="VD: Tiêu đề dùng font Times New Roman"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Mô tả chi tiết</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Loại tiêu chí kiểm tra *</label>
                <select
                  required
                  value={form.criterionType}
                  onChange={(e) => setForm({ ...form, criterionType: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                >
                  {criterionTypes.map((def) => (
                    <option key={def.code} value={def.code}>
                      {def.label} ({def.code})
                    </option>
                  ))}
                </select>
                {selectedDef && (
                  <div style={{ marginTop: 6, padding: '8px 10px', background: '#fff7ed', borderRadius: 6, fontSize: 12, color: '#f97316' }}>
                    <div><b>Gợi ý cú pháp:</b> {selectedDef.hint}</div>
                    {selectedDef.example && (
                      <div style={{ marginTop: 2 }}>
                        <b>Ví dụ:</b> <code>{selectedDef.example}</code>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Đối tượng kiểm tra</label>
                  <input
                    value={form.targetObject}
                    onChange={(e) => setForm({ ...form, targetObject: e.target.value })}
                    placeholder="VD: Tiêu đề, Sheet1!F2:F10, Slide 1"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Đơn vị đo</label>
                  <input
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    placeholder="pt, cm, %, count..."
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Giá trị yêu cầu (Expected Value)</label>
                <input
                  value={form.expectedValue}
                  onChange={(e) => setForm({ ...form, expectedValue: e.target.value })}
                  placeholder={selectedDef?.example || 'Nhập giá trị mong đợi...'}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Điểm tối đa *</label>
                  <input
                    type="number"
                    step="0.25"
                    min={0}
                    max={10}
                    required
                    value={form.score}
                    onChange={(e) => setForm({ ...form, score: Number(e.target.value) })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Phương thức chấm</label>
                  <select
                    value={form.gradingMode}
                    onChange={(e) => setForm({ ...form, gradingMode: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  >
                    <option value="AUTO">Tự động</option>
                    <option value="AI_ASSISTED">AI Hỗ trợ</option>
                    <option value="MANUAL">Thủ công</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Kiểm chứng</label>
                  <select
                    value={form.verificationStatus}
                    onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  >
                    <option value="VERIFIED">Đã kiểm chứng</option>
                    <option value="NEEDS_CONFIRMATION">Cần xác nhận</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Đang lưu...' : 'Lưu tiêu chí'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
