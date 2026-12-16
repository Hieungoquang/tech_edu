import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import { useAuth } from '../../context/AuthContext';
import { canModifyInstructorItem } from '../../utils/permissions';

function formatDateTime(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ').substring(0, 16);
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

const EXAM_TYPES = ['Đề thi thử', 'Đề luyện tập', 'Đề thi chứng chỉ', 'Quiz bài học'];
const EXAM_CATEGORIES = [
  'MOS Word',
  'MOS Excel',
  'MOS PowerPoint',
  'IC3 Spark / GS6',
  'Ứng dụng CNTT Cơ bản',
  'Ứng dụng CNTT Nâng cao',
  'Lập trình & Thuật toán',
];

const EMPTY_FORM = {
  title: '',
  type: 'Đề thi thử',
  category: 'MOS Word',
  durationMinutes: 60,
  description: '',
};

export default function InstructorMockExamsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState([]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/instructor/mock-exams');
      setExams(res.data?.exams || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách đề thi thử.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams.filter((ex) => {
      if (q) {
        const hay = `${ex.title || ''} ${ex.category || ''} ${ex.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (typeFilter && ex.type !== typeFilter) return false;
      return true;
    });
  }, [exams, search, typeFilter]);

  const totalQuestionsAll = useMemo(
    () => exams.reduce((acc, ex) => acc + (ex.totalQuestions || 0), 0),
    [exams]
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.warning('Tên đề thi không được để trống.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/api/web/instructor/mock-exams', {
        title: form.title.trim(),
        type: form.type || 'Đề thi thử',
        category: form.category.trim(),
        durationMinutes: Number(form.durationMinutes) || 60,
        description: form.description.trim(),
      });
      toast.success(res.data?.message || 'Đã tạo đề thi thành công!');
      setModalOpen(false);
      setForm(EMPTY_FORM);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tạo đề thi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ex) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa đề thi "${ex.title}" cùng toàn bộ ${ex.totalQuestions ?? 0} câu hỏi?`,
      'Xóa đề thi thử'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/instructor/mock-exams/${ex.id}`);
      toast.success(res.data?.message || 'Đã xóa đề thi thành công!');
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa đề thi.');
    }
  };

  return (
    <InstructorLayout title="Quản lý Đề thi thử">
      <div className="page-title-wrap">
        <div>
          <h1>Quản lý Đề thi thử (Mock Exams)</h1>
          <p>Khởi tạo đề thi chứng chỉ, thiết lập thời gian làm bài và quản lý ngân hàng câu hỏi kèm Import Excel.</p>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => {
            setForm(EMPTY_FORM);
            setModalOpen(true);
          }}
        >
          <i className="fa-solid fa-plus" /> Tạo đề thi mới
        </button>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue"><i className="fa-solid fa-clipboard-list" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : exams.length}</h3>
            <span>Đề thi của bạn</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon emerald"><i className="fa-solid fa-circle-question" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : totalQuestionsAll}</h3>
            <span>Tổng số câu hỏi</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon purple"><i className="fa-solid fa-check-circle" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : exams.filter((e) => e.isActive !== false).length}</h3>
            <span>Đang mở cho học viên</span>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="filter-bar">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên đề thi, chứng chỉ..."
          style={{ width: 280 }}
        />
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">Tất cả loại đề</option>
          {EXAM_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="admin-card">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên đề thi</th>
                <th>Danh mục</th>
                <th>Loại đề</th>
                <th>Số câu hỏi</th>
                <th>Thời lượng</th>
                <th>Người tạo</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>Đang tải...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                    Chưa có đề thi thử nào. Bấm <b>Tạo đề thi mới</b> để bắt đầu.
                  </td>
                </tr>
              ) : (
                filtered.map((ex) => (
                  <tr key={ex.id}>
                    <td>
                      <b style={{ fontSize: '0.92rem', color: 'var(--ink)' }}>{ex.title}</b>
                      {ex.description && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)', maxWidth: 320, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {ex.description}
                        </div>
                      )}
                    </td>
                    <td>{ex.category || <span style={{ color: 'var(--muted)' }}>--</span>}</td>
                    <td>
                      <span className="badge-status" style={{ background: '#edf6ff', color: '#2b84d8' }}>
                        {ex.type || 'Đề thi thử'}
                      </span>
                    </td>
                    <td><b>{ex.totalQuestions ?? 0}</b> câu</td>
                    <td>{ex.durationMinutes ?? 60} phút</td>
                    <td>
                      <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{ex.createdBy || 'Giảng viên'}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>{formatDateTime(ex.createdAt)}</div>
                    </td>
                    <td>
                      {ex.isActive !== false ? (
                        <span className="badge-status active">Đang mở</span>
                      ) : (
                        <span className="badge-status pending">Đang ẩn</span>
                      )}
                    </td>
                    <td>
                      {canModifyInstructorItem(user, ex) && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <Link
                            to={`/instructor/mock-exams/${ex.id}/questions`}
                            className="btn btn-sm btn-primary"
                            title="Quản lý câu hỏi"
                            style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                          >
                            <i className="fa-solid fa-list-ol" /> Câu hỏi
                          </Link>
                          <button
                            type="button"
                            className="btn-action danger"
                            title="Xóa đề thi"
                            onClick={() => handleDelete(ex)}
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {modalOpen && (
        <div className="admin-modal open" style={{ display: 'flex' }} onClick={() => setModalOpen(false)}>
          <div className="admin-modal-dialog" style={{ maxWidth: 560, width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h3>
                <i className="fa-solid fa-clipboard-list" style={{ color: 'var(--primary)', marginRight: 8 }} />
                Tạo đề thi thử mới
              </h3>
              <button type="button" className="btn-action" onClick={() => setModalOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Tên đề thi *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="VD: Đề thi thử MOS Excel 2019 - Đề số 01"
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Loại đề</label>
                    <select
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    >
                      {EXAM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Thời lượng (phút)</label>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={form.durationMinutes}
                      onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Danh mục / Chứng chỉ</label>
                  <input
                    type="text"
                    list="mock-exam-categories"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Chọn hoặc nhập danh mục..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                  <datalist id="mock-exam-categories">
                    {EXAM_CATEGORIES.map((cat) => <option key={cat} value={cat} />)}
                  </datalist>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Mô tả đề thi</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Ghi chú nội dung, cấu trúc và hướng dẫn làm bài..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ padding: '14px 22px', background: '#f0f7ff', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={saving}>
                  {saving ? 'Đang tạo...' : 'Tạo đề thi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InstructorLayout>
  );
}
