import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';

export default function CertTaskCriteriaPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [task, setTask] = useState(null);
  const [criteriaList, setCriteriaList] = useState([]);
  const [criterionTypes, setCriterionTypes] = useState([]);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    name: '',
    criterionType: '',
    expectedValue: '',
    score: 10,
  });
  const [saving, setSaving] = useState(false);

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
      name: '',
      criterionType: criterionTypes[0]?.code || '',
      expectedValue: '',
      score: 10,
    });
    setShowModal(true);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post(`/api/web/certbank/tasks/${id}/criteria`, {
        name: form.name,
        criterionType: form.criterionType,
        expectedValue: form.expectedValue,
        score: Number(form.score) || 10,
      });
      toast.success(res.data.message || 'Đã thêm tiêu chí chấm!');
      setShowModal(false);
      loadCriteria();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi thêm tiêu chí.');
    } finally {
      setSaving(false);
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

  const selectedDef = criterionTypes.find((d) => d.code === form.criterionType);
  const totalScore = criteriaList.reduce((acc, c) => acc + (Number(c.score) || 0), 0);
  const Layout = isAdmin ? AdminLayout : InstructorLayout;

  return (
    <Layout title={task ? `Tiêu chí chấm: ${task.title}` : 'Bộ tiêu chí chấm bài thực hành'}>
      <div style={{ marginBottom: 16 }}>
        <Link
          to={task?.subjectId ? `/certbank/practical-tasks?subjectId=${task.subjectId}` : '/certbank/practical-tasks'}
          style={{ color: '#0ea5e9', textDecoration: 'none', fontWeight: 600 }}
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
            <div>
              <h2 style={{ margin: 0, color: '#0c4a6e' }}>
                <i className="fa-solid fa-list-check" style={{ color: '#0ea5e9', marginRight: 8 }} />
                Tiêu chí chấm: {task?.title}
              </h2>
              <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: 14 }}>
                Môn: <b>{task?.subjectName}</b> • Tổng điểm tiêu chí hiện tại: <b>{totalScore}</b> / {task?.maxScore} đ
              </p>
            </div>
            {task?.canModify && (
              <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}>
                <i className="fa-solid fa-plus" /> Thêm tiêu chí
              </button>
            )}
          </div>

          <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #dbeafe', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720, textAlign: 'left', fontSize: 14 }}>
              <thead style={{ background: '#f0f7ff', borderBottom: '1px solid #dbeafe' }}>
                <tr>
                  <th style={{ padding: '12px 16px', width: 60 }}>STT</th>
                  <th style={{ padding: '12px 16px' }}>Tên tiêu chí</th>
                  <th style={{ padding: '12px 16px', width: 220 }}>Loại kiểm tra</th>
                  <th style={{ padding: '12px 16px' }}>Giá trị mong đợi</th>
                  <th style={{ padding: '12px 16px', width: 100 }}>Điểm</th>
                  <th style={{ padding: '12px 16px', width: 80, textAlign: 'center' }}>Xóa</th>
                </tr>
              </thead>
              <tbody>
                {criteriaList.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: 32, textAlign: 'center', color: '#527a9a' }}>
                      Chưa có tiêu chí chấm nào. Hãy bấm &ldquo;+ Thêm tiêu chí&rdquo; để cấu hình chấm tự động.
                    </td>
                  </tr>
                ) : (
                  criteriaList.map((c, idx) => (
                    <tr key={c.id} style={{ borderBottom: '1px solid #edf6ff' }}>
                      <td style={{ padding: '12px 16px' }}>{idx + 1}</td>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: '#0c4a6e' }}>{c.name}</td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#1e40af' }}>{c.criterionTypeLabel}</div>
                        <span style={{ fontSize: 11, fontFamily: 'monospace', background: '#eff6ff', color: '#2563eb', padding: '2px 6px', borderRadius: 4 }}>
                          {c.criterionType}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', color: '#2b5b7c' }}>{c.expectedValue || '—'}</td>
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: '#0ea5e9' }}>{c.score} đ</td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        {task?.canModify && (
                          <button
                            type="button"
                            onClick={() => handleDelete(c.id)}
                            style={{ width: 32, height: 32, border: '1px solid #fecaca', borderRadius: 6, background: '#fff', color: '#ef4444', cursor: 'pointer' }}
                            title="Xóa tiêu chí"
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Add Criterion Modal */}
      {showModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setShowModal(false)}
        >
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 560, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>
                <i className="fa-solid fa-plus-circle" style={{ color: '#0ea5e9', marginRight: 8 }} />
                Thêm tiêu chí chấm tự động
              </h3>
              <button type="button" onClick={() => setShowModal(false)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>
            <form onSubmit={handleAdd}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Tên tiêu chí *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="VD: Khổ giấy A4, Căn lề, Công thức SUM..."
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Loại tiêu chí chấm (Apache POI Inspector) *</label>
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
                  <div style={{ marginTop: 6, padding: '8px 10px', background: '#f0f9ff', borderRadius: 6, fontSize: 12, color: '#0369a1' }}>
                    <div><b>Gợi ý cú pháp:</b> {selectedDef.hint}</div>
                    {selectedDef.example && (
                      <div style={{ marginTop: 2 }}>
                        <b>Ví dụ:</b> <code>{selectedDef.example}</code>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Giá trị mong đợi (Expected Value)</label>
                <input
                  value={form.expectedValue}
                  onChange={(e) => setForm({ ...form, expectedValue: e.target.value })}
                  placeholder={selectedDef?.example || 'Nhập giá trị mong đợi...'}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Điểm số *</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  required
                  value={form.score}
                  onChange={(e) => setForm({ ...form, score: Number(e.target.value) })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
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
