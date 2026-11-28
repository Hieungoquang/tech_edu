import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

function formatDateTime(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ').substring(0, 16);
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

const QUIZ_TYPES = ['Quiz bài học', 'Kiểm tra giữa kỳ', 'Kiểm tra cuối khóa', 'Đề luyện tập', 'Đề thi thử'];

const EMPTY_FORM = {
  title: '',
  type: 'Quiz bài học',
  category: '',
  durationMinutes: 20,
  description: '',
};

export default function InstructorQuizzesPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [quizItems, setQuizItems] = useState([]);
  const [courses, setCourses] = useState([]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/instructor/quizzes');
      setQuizItems(res.data?.quizItems || []);
      setCourses(res.data?.courses || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách bộ đề trắc nghiệm.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const categories = useMemo(() => {
    const set = new Set();
    courses.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return Array.from(set);
  }, [courses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quizItems.filter((row) => {
      const ex = row.exam || {};
      if (q) {
        const hay = `${ex.title || ''} ${ex.category || ''} ${ex.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (typeFilter && ex.type !== typeFilter) return false;
      return true;
    });
  }, [quizItems, search, typeFilter]);

  const totalAttempts = useMemo(
    () => quizItems.reduce((acc, r) => acc + (r.attemptCount || 0), 0),
    [quizItems]
  );

  const totalQuestionsAll = useMemo(
    () => quizItems.reduce((acc, r) => acc + (r.exam?.totalQuestions || 0), 0),
    [quizItems]
  );

  const openCreateModal = () => {
    setForm({
      ...EMPTY_FORM,
      category: categories[0] || '',
    });
    setModalOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.warning('Vui lòng nhập tiêu đề bộ đề trắc nghiệm.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/api/web/instructor/quizzes', {
        title: form.title.trim(),
        type: form.type || 'Quiz bài học',
        category: form.category.trim(),
        durationMinutes: Number(form.durationMinutes) || 20,
        description: form.description.trim(),
      });
      toast.success(res.data?.message || 'Đã tạo bộ đề trắc nghiệm thành công!');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tạo bộ đề trắc nghiệm.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exam) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa bộ đề "${exam.title}" cùng toàn bộ câu hỏi bên trong?`,
      'Xóa bộ đề trắc nghiệm'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/instructor/quizzes/${exam.id}`);
      toast.success(res.data?.message || 'Đã xóa bộ đề trắc nghiệm!');
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bộ đề.');
    }
  };

  return (
    <InstructorLayout title="Bộ đề Trắc nghiệm (Quizzes)">
      <div className="page-title-wrap">
        <div>
          <h1>Quản lý Bộ đề Trắc nghiệm</h1>
          <p>Tạo bài kiểm tra nhanh theo bài học, theo dõi lượt làm bài và điểm trung bình của học viên.</p>
        </div>
        <button type="button" className="btn btn-sm btn-primary" onClick={openCreateModal}>
          <i className="fa-solid fa-plus" /> Tạo bộ đề mới
        </button>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue"><i className="fa-solid fa-circle-question" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : quizItems.length}</h3>
            <span>Tổng số bộ đề</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon emerald"><i className="fa-solid fa-list-ol" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : totalQuestionsAll}</h3>
            <span>Tổng số câu hỏi</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon amber"><i className="fa-solid fa-users-line" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : totalAttempts}</h3>
            <span>Tổng lượt làm bài</span>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="filter-bar">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên bộ đề, danh mục..."
          style={{ width: 280 }}
        />
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">Tất cả phân loại</option>
          {QUIZ_TYPES.map((t) => (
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
                <th>Tiêu đề bộ đề</th>
                <th>Phân loại</th>
                <th>Danh mục</th>
                <th>Số câu hỏi</th>
                <th>Thời gian</th>
                <th>Lượt làm</th>
                <th>Điểm TB</th>
                <th>Ngày tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>Đang tải...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                    Chưa có bộ đề trắc nghiệm nào. Bấm <b>Tạo bộ đề mới</b> để bắt đầu.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => {
                  const ex = row.exam || {};
                  return (
                    <tr key={ex.id}>
                      <td>
                        <b style={{ fontSize: '0.92rem', color: 'var(--ink)' }}>{ex.title}</b>
                        {ex.description && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--muted)', maxWidth: 320, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {ex.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge-status" style={{ background: '#edf6ff', color: '#0369a1' }}>
                          {ex.type || 'Quiz bài học'}
                        </span>
                      </td>
                      <td>{ex.category || <span style={{ color: 'var(--muted)' }}>--</span>}</td>
                      <td><b>{ex.totalQuestions ?? 0}</b> câu</td>
                      <td>{ex.durationMinutes ?? 20} phút</td>
                      <td>{row.attemptCount ?? 0} lượt</td>
                      <td>
                        <span style={{ fontWeight: 700, color: (row.avgScore || 0) >= 5 ? '#0284c7' : '#d97706' }}>
                          {row.attemptCount > 0 ? `${row.avgScore}/10` : '--'}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{formatDateTime(ex.createdAt)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <Link
                            to={`/instructor/mock-exams/${ex.id}/questions`}
                            className="btn-action edit"
                            title="Quản lý câu hỏi & Import Excel"
                          >
                            <i className="fa-solid fa-list-check" />
                          </Link>
                          <button
                            type="button"
                            className="btn-action danger"
                            title="Xóa bộ đề"
                            onClick={() => handleDelete(ex)}
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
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
                <i className="fa-solid fa-circle-question" style={{ color: 'var(--primary)', marginRight: 8 }} />
                Tạo bộ đề trắc nghiệm mới
              </h3>
              <button type="button" className="btn-action" onClick={() => setModalOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Tiêu đề bộ đề *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="VD: Kiểm tra chương 1 - Tin học văn phòng"
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Phân loại</label>
                    <select
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    >
                      {QUIZ_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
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
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Danh mục / Chủ đề</label>
                  <input
                    type="text"
                    list="quiz-category-list"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="VD: Microsoft Word, Excel, Lập trình Java..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                  <datalist id="quiz-category-list">
                    {categories.map((cat) => <option key={cat} value={cat} />)}
                  </datalist>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Mô tả ngắn</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Mô tả phạm vi kiến thức, yêu cầu của bộ đề..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ padding: '14px 22px', background: '#f0f7ff', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={saving}>
                  {saving ? 'Đang tạo...' : 'Tạo bộ đề'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InstructorLayout>
  );
}
