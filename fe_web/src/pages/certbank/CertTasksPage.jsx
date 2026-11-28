import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';

const EMPTY_FORM = {
  title: '',
  description: '',
  instructionText: '',
  duration: 30,
  maxScore: 100,
};

export default function CertTasksPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState([]);
  const [activeSubjectId, setActiveSubjectId] = useState(searchParams.get('subjectId') || '');
  const [tasks, setTasks] = useState([]);

  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [instructionFile, setInstructionFile] = useState(null);
  const [templateFile, setTemplateFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = activeSubjectId ? { subjectId: activeSubjectId } : {};
      const res = await api.get('/api/web/certbank/tasks', { params });
      setSubjects(res.data.subjects || []);
      if (res.data.activeSubjectId) {
        setActiveSubjectId(String(res.data.activeSubjectId));
      }
      setTasks(res.data.tasks || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách bài thực hành.');
    } finally {
      setLoading(false);
    }
  }, [activeSubjectId, toast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleTab = (subId) => {
    setActiveSubjectId(String(subId));
    setSearchParams({ subjectId: String(subId) });
  };

  const openCreate = () => {
    setEditingTask(null);
    setForm(EMPTY_FORM);
    setInstructionFile(null);
    setTemplateFile(null);
    setShowModal(true);
  };

  const openEdit = (t) => {
    setEditingTask(t);
    setForm({
      title: t.title || '',
      description: t.description || '',
      instructionText: t.instructionText || '',
      duration: t.duration ?? 30,
      maxScore: t.maxScore ?? 100,
    });
    setInstructionFile(null);
    setTemplateFile(null);
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('subjectId', activeSubjectId);
      fd.append('title', form.title);
      fd.append('description', form.description || '');
      fd.append('instructionText', form.instructionText || '');
      fd.append('duration', String(form.duration || 30));
      fd.append('maxScore', String(form.maxScore || 100));
      if (instructionFile) fd.append('instructionFile', instructionFile);
      if (templateFile) fd.append('templateFile', templateFile);

      if (editingTask) {
        const res = await api.post(`/api/web/certbank/tasks/${editingTask.id}`, fd);
        toast.success(res.data.message || 'Đã cập nhật bài thực hành!');
      } else {
        const res = await api.post('/api/web/certbank/tasks', fd);
        toast.success(res.data.message || 'Đã tạo bài thực hành!');
      }
      setShowModal(false);
      loadTasks();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu bài thực hành.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t) => {
    const ok = await dialog.confirm(
      `Xóa bài thực hành "${t.title}"? Toàn bộ tiêu chí chấm và bài nộp liên quan sẽ bị xóa.`,
      'Xóa bài thực hành'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/certbank/tasks/${t.id}`);
      toast.success(res.data.message || 'Đã xóa bài thực hành!');
      loadTasks();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa bài thực hành.');
    }
  };

  const Layout = isAdmin ? AdminLayout : InstructorLayout;

  return (
    <Layout title="Ngân hàng Bài thực hành Office">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, color: '#0c4a6e' }}>
            <i className="fa-solid fa-laptop-code" style={{ color: '#7c3aed', marginRight: 8 }} />
            Ngân hàng Bài thực hành Office
          </h2>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: 14 }}>
            Quản lý đề bài thực hành Word, Excel, PowerPoint cùng bộ tiêu chí chấm tự động Apache POI.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
          <i className="fa-solid fa-plus" /> Tạo bài thực hành
        </button>
      </div>

      {/* Subject Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {subjects.map((s) => {
          const active = String(s.id) === String(activeSubjectId);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => handleTab(s.id)}
              style={{
                padding: '9px 18px',
                borderRadius: 10,
                border: active ? '1.5px solid #7c3aed' : '1px solid #cbd5e1',
                background: active ? '#f5f3ff' : '#fff',
                color: active ? '#6d28d9' : '#334155',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {s.name}
            </button>
          );
        })}
      </div>

      {/* Tasks Table */}
      <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #dbeafe', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 780, textAlign: 'left', fontSize: 14 }}>
          <thead style={{ background: '#f0f7ff', borderBottom: '1px solid #dbeafe' }}>
            <tr>
              <th style={{ padding: '12px 16px' }}>Bài thực hành</th>
              <th style={{ padding: '12px 14px' }}>Tệp đính kèm</th>
              <th style={{ padding: '12px 14px', width: 120 }}>Thời gian / Điểm</th>
              <th style={{ padding: '12px 14px', width: 140 }}>Tiêu chí chấm</th>
              <th style={{ padding: '12px 16px', width: 180, textAlign: 'right' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ padding: 32, textAlign: 'center', color: '#64748b' }}><i className="fa-solid fa-spinner fa-spin" /> Đang tải...</td></tr>
            ) : tasks.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: 32, textAlign: 'center', color: '#64748b' }}>Chưa có bài thực hành nào cho môn học này.</td></tr>
            ) : (
              tasks.map((t) => (
                <tr key={t.id} style={{ borderBottom: '1px solid #edf6ff' }}>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 700, color: '#0c4a6e' }}>{t.title}</div>
                    {t.description && <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{t.description}</div>}
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 13 }}>
                    {t.instructionFile && (
                      <div>
                        <a
                          href={`/api/web/certbank/download/file?path=${encodeURIComponent(t.instructionFile)}&name=${encodeURIComponent(t.instructionFileName || 'de-bai')}`}
                          style={{ color: '#0284c7', textDecoration: 'none' }}
                        >
                          <i className="fa-solid fa-file-lines" /> {t.instructionFileName || 'File đề bài'}
                        </a>
                      </div>
                    )}
                    {t.templateFile && (
                      <div style={{ marginTop: 3 }}>
                        <a
                          href={`/api/web/certbank/download/file?path=${encodeURIComponent(t.templateFile)}&name=${encodeURIComponent(t.templateFileName || 'file-mau')}`}
                          style={{ color: '#7c3aed', textDecoration: 'none' }}
                        >
                          <i className="fa-solid fa-file-arrow-down" /> {t.templateFileName || 'File mẫu'}
                        </a>
                      </div>
                    )}
                    {!t.instructionFile && !t.templateFile && <span style={{ color: '#94a3b8' }}>Không có tệp</span>}
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 13 }}>
                    <div><b>{t.duration}</b> phút</div>
                    <div style={{ color: '#7c3aed', fontWeight: 700 }}>{t.maxScore} điểm</div>
                  </td>
                  <td style={{ padding: '12px 14px' }}>
                    <Link
                      to={`/certbank/practical-tasks/${t.id}/criteria`}
                      style={{ color: '#0ea5e9', fontWeight: 700, textDecoration: 'none' }}
                    >
                      <i className="fa-solid fa-list-check" /> {t.criteriaCount || 0} tiêu chí ({t.criteriaTotal || 0} đ)
                    </Link>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      <Link to={`/certbank/practical-tasks/${t.id}/criteria`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                        Tiêu chí
                      </Link>
                      {t.canModify && (
                        <>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(t)} title="Sửa">
                            <i className="fa-solid fa-pen" />
                          </button>
                          <button type="button" className="btn btn-outline btn-sm" style={{ color: '#ef4444', borderColor: '#fecaca' }} onClick={() => handleDelete(t)} title="Xóa">
                            <i className="fa-solid fa-trash" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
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
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 620, maxHeight: '90vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editingTask ? 'Chỉnh sửa Bài thực hành' : 'Tạo Bài thực hành mới'}</h3>
              <button type="button" onClick={() => setShowModal(false)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>
            <form onSubmit={handleSave}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Tiêu đề bài thực hành *</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Mô tả ngắn</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Hướng dẫn / Yêu cầu đề bài (hiển thị trực tiếp trong phòng thi)</label>
                <textarea rows={4} value={form.instructionText} onChange={(e) => setForm({ ...form, instructionText: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Thời gian gợi ý (phút)</label>
                  <input type="number" min={5} value={form.duration} onChange={(e) => setForm({ ...form, duration: Number(e.target.value) })} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Thang điểm tối đa</label>
                  <input type="number" step="10" value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) })} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                    File đề bài (.pdf/.docx/.txt)
                    {editingTask?.instructionFileName && <span style={{ color: '#0284c7', fontWeight: 400 }}> ({editingTask.instructionFileName})</span>}
                  </label>
                  <input type="file" accept=".pdf,.docx,.txt" onChange={(e) => setInstructionFile(e.target.files?.[0] || null)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                    File mẫu (.docx/.xlsx/.pptx)
                    {editingTask?.templateFileName && <span style={{ color: '#7c3aed', fontWeight: 400 }}> ({editingTask.templateFileName})</span>}
                  </label>
                  <input type="file" accept=".docx,.xlsx,.pptx" onChange={(e) => setTemplateFile(e.target.files?.[0] || null)} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu bài thực hành'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
