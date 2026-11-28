import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

const emptyExam = {
  title: '',
  description: '',
  category: 'Microsoft Word',
  type: 'Đề thi thử',
  durationMinutes: 60,
  passMark: 70,
  maxAttempts: 0,
  shuffleQuestions: false,
  shuffleOptions: false,
  isContest: false,
  prizeInfo: '',
  randomCount: 0,
  batchText: '',
};

export default function AdminMockExamsPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [exams, setExams] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState({ totalExams: 0, activeCount: 0, hiddenCount: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyExam);
  const [saving, setSaving] = useState(false);

  const fetchExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/admin/mock-exams');
      setExams(res.data.exams || []);
      setCategories(res.data.categories || []);
      setStats({
        totalExams: res.data.totalExams || 0,
        activeCount: res.data.activeCount || 0,
        hiddenCount: res.data.hiddenCount || 0,
      });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách đề thi.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/api/web/admin/mock-exams', form);
      toast.success(res.data.message);
      setModalOpen(false);
      setForm(emptyExam);
      fetchExams();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Tạo đề thi thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (exam) => {
    try {
      const res = await api.post(`/api/web/admin/mock-exams/${exam.id}/toggle-active`);
      toast.success(res.data.message);
      fetchExams();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi đổi trạng thái.');
    }
  };

  const handleDelete = async (exam) => {
    const ok = await dialog.confirm(`Xóa vĩnh viễn đề thi "${exam.title}" cùng toàn bộ câu hỏi và kết quả thi?`, 'Xác nhận xóa');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/mock-exams/${exam.id}`);
      toast.success(res.data.message);
      fetchExams();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa đề thi.');
    }
  };

  const filtered = exams.filter((ex) =>
    !search.trim() ||
    (ex.title || '').toLowerCase().includes(search.toLowerCase()) ||
    (ex.category || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminLayout title="Quản lý Đề thi thử (Mock Exams)">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#0c4a6e' }}>Quản lý Bộ đề Thi thử & Cuộc thi</h1>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.9rem' }}>
            Tạo đề thi từ ngân hàng câu hỏi ngẫu nhiên, dán văn bản hoặc quản lý câu hỏi chi tiết.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/admin/question-bank" className="btn btn-outline">
            <i className="fa-solid fa-layer-group" /> Ngân hàng Câu hỏi
          </Link>
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <i className="fa-solid fa-plus" /> Tạo Đề thi Mới
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 20 }}>
        <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0284c7' }}>{stats.totalExams}</div>
          <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Tổng bộ đề thi</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#16a34a' }}>{stats.activeCount}</div>
          <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Đã xuất bản</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#d97706' }}>{stats.hiddenCount}</div>
          <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Bản nháp / Ẩn</div>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 14, padding: 18 }}>
        <div style={{ marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Tìm đề thi theo tên hoặc danh mục..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', maxWidth: 360, padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải danh sách đề thi...</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px 8px' }}>Tên Đề thi</th>
                  <th style={{ padding: '10px 8px' }}>Danh mục</th>
                  <th style={{ padding: '10px 8px', textAlign: 'center' }}>Số câu</th>
                  <th style={{ padding: '10px 8px', textAlign: 'center' }}>Thời gian</th>
                  <th style={{ padding: '10px 8px' }}>Trạng thái</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ex) => (
                  <tr key={ex.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 8px' }}>
                      <div style={{ fontWeight: 700, color: '#0c4a6e' }}>
                        {ex.title}
                        {ex.isContest && (
                          <span style={{ marginLeft: 6, padding: '2px 7px', borderRadius: 999, background: '#fef3c7', color: '#b45309', fontSize: '0.7rem' }}>
                            Cuộc thi
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{ex.type} · Tạo bởi {ex.createdBy}</div>
                    </td>
                    <td style={{ padding: '10px 8px' }}>{ex.category}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'center', fontWeight: 700, color: '#0284c7' }}>{ex.totalQuestions ?? 0}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'center' }}>{ex.durationMinutes} phút</td>
                    <td style={{ padding: '10px 8px' }}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          background: ex.status === 'PUBLISHED' ? '#dcfce7' : '#f1f5f9',
                          color: ex.status === 'PUBLISHED' ? '#15803d' : '#64748b',
                        }}
                      >
                        {ex.status === 'PUBLISHED' ? 'Xuất bản' : 'Nháp'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Link to={`/admin/mock-exams/${ex.id}/questions`} className="btn btn-outline btn-sm" title="Quản lý câu hỏi" style={{ marginRight: 6 }}>
                        <i className="fa-solid fa-list-ol" /> Câu hỏi
                      </Link>
                      <Link to={`/admin/mock-exams/${ex.id}/leaderboard`} className="btn btn-outline btn-sm" title="Bảng xếp hạng" style={{ marginRight: 6 }}>
                        <i className="fa-solid fa-trophy" />
                      </Link>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggle(ex)} title="Xuất bản / Nháp" style={{ marginRight: 6 }}>
                        <i className={`fa-solid ${ex.status === 'PUBLISHED' ? 'fa-eye-slash' : 'fa-rocket'}`} />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDelete(ex)} title="Xóa" style={{ color: '#dc2626', borderColor: '#fecaca' }}>
                        <i className="fa-solid fa-trash" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>Chưa có đề thi nào.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {modalOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={() => setModalOpen(false)}
        >
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 580, maxHeight: '90vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px', color: '#0c4a6e' }}>Tạo Đề thi thử Mới</h3>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Tên đề thi *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="VD: Đề thi thử MOS Word 2019 - Đề số 1"
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Danh mục</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                    <option value="Microsoft Word">Microsoft Word</option>
                    <option value="Microsoft Excel">Microsoft Excel</option>
                    <option value="PowerPoint">PowerPoint</option>
                    <option value="Lập trình">Lập trình</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Loại đề</label>
                  <input
                    type="text"
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Thời gian (phút)</label>
                  <input
                    type="number"
                    min={5}
                    value={form.durationMinutes}
                    onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Điểm đạt (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={form.passMark}
                    onChange={(e) => setForm({ ...form, passMark: Number(e.target.value) })}
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Rút ngẫu nhiên (câu)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.randomCount}
                    onChange={(e) => setForm({ ...form, randomCount: Number(e.target.value) })}
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Mô tả</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>
                  Dán nhanh câu hỏi (tùy chọn - định dạng Câu 1: ... A. ... B. ... Đáp án: A)
                </label>
                <textarea
                  rows={4}
                  value={form.batchText}
                  onChange={(e) => setForm({ ...form, batchText: e.target.value })}
                  placeholder={'Câu 1: Phím tắt lưu file trong Word?\nA. Ctrl+S\nB. Ctrl+C\nĐáp án: A'}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '0.82rem' }}
                />
              </div>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
                  <input type="checkbox" checked={form.shuffleQuestions} onChange={(e) => setForm({ ...form, shuffleQuestions: e.target.checked })} />
                  Xáo trộn câu hỏi
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
                  <input type="checkbox" checked={form.shuffleOptions} onChange={(e) => setForm({ ...form, shuffleOptions: e.target.checked })} />
                  Xáo trộn đáp án
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
                  <input type="checkbox" checked={form.isContest} onChange={(e) => setForm({ ...form, isContest: e.target.checked })} />
                  Đấu trường / Cuộc thi
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Đang tạo...' : 'Khởi tạo Đề thi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
