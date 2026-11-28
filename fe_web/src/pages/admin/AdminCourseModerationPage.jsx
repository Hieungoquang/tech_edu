import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

const emptyCourse = {
  title: '',
  description: '',
  category: 'Lập trình',
  level: 'Cơ bản',
  instructor: '',
  password: '',
  isActive: true,
  firstLessonTitle: '',
  firstLessonContent: '',
};

export default function AdminCourseModerationPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState({ totalCourses: 0, activeCount: 0, hiddenCount: 0, officeCount: 0, progCount: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyCourse);
  const [saving, setSaving] = useState(false);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (categoryFilter !== 'ALL') params.category = categoryFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      const res = await api.get('/api/web/admin/courses', { params });
      setCourses(res.data.courses || []);
      setCategories(res.data.categories || []);
      setStats({
        totalCourses: res.data.totalCourses || 0,
        activeCount: res.data.activeCount || 0,
        hiddenCount: res.data.hiddenCount || 0,
        officeCount: res.data.officeCount || 0,
        progCount: res.data.progCount || 0,
      });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách khóa học.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, toast]);

  useEffect(() => {
    const t = setTimeout(fetchCourses, 150);
    return () => clearTimeout(t);
  }, [fetchCourses]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyCourse, category: categories[0]?.name || 'Lập trình' });
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditingId(c.id);
    setForm({
      title: c.title || '',
      description: c.description || '',
      category: c.category || 'Lập trình',
      level: c.level || 'Cơ bản',
      instructor: c.instructor || '',
      password: '',
      isActive: c.isActive !== false,
      firstLessonTitle: '',
      firstLessonContent: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const res = await api.put(`/api/web/admin/courses/${editingId}`, form);
        toast.success(res.data.message || 'Đã cập nhật khóa học.');
      } else {
        const res = await api.post('/api/web/admin/courses', form);
        toast.success(res.data.message || 'Đã tạo khóa học mới.');
      }
      setModalOpen(false);
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lưu khóa học thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (c) => {
    try {
      const res = await api.post(`/api/web/admin/courses/${c.id}/toggle-active`);
      toast.success(res.data.message);
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể đổi trạng thái.');
    }
  };

  const handleDelete = async (c) => {
    const ok = await dialog.confirm(
      `Xóa khóa học "${c.title}" cùng toàn bộ bài giảng và lượt đăng ký liên quan?`,
      'Xác nhận xóa khóa học'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/courses/${c.id}`);
      toast.success(res.data.message);
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Xóa khóa học thất bại.');
    }
  };

  return (
    <AdminLayout title="Kiểm duyệt & Quản lý Khóa học">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#0c4a6e' }}>Kiểm duyệt Khóa học</h1>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.9rem' }}>
            Tạo mới, chỉnh sửa, xuất bản hoặc ẩn các khóa học trên toàn hệ thống.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <i className="fa-solid fa-plus" /> Tạo Khóa học Mới
        </button>
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginBottom: 20 }}>
        {[
          { label: 'Tổng Khóa học', value: stats.totalCourses, color: '#0284c7' },
          { label: 'Đang xuất bản', value: stats.activeCount, color: '#16a34a' },
          { label: 'Đang ẩn', value: stats.hiddenCount, color: '#d97706' },
          { label: 'Tin học văn phòng', value: stats.officeCount, color: '#0ea5e9' },
          { label: 'Lập trình & CNTT', value: stats.progCount, color: '#6366f1' },
        ].map((s, i) => (
          <div key={i} style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters & Table */}
      <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 14, padding: 18 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Tìm theo tên khóa học, giảng viên..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 220, padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          >
            <option value="ALL">Tất cả danh mục</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>{cat.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang xuất bản</option>
            <option value="HIDDEN">Đang ẩn</option>
          </select>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải danh sách khóa học...</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px 8px' }}>Khóa học</th>
                  <th style={{ padding: '10px 8px' }}>Danh mục</th>
                  <th style={{ padding: '10px 8px' }}>Cấp độ</th>
                  <th style={{ padding: '10px 8px' }}>Giảng viên</th>
                  <th style={{ padding: '10px 8px', textAlign: 'center' }}>Bài học / HV</th>
                  <th style={{ padding: '10px 8px' }}>Trạng thái</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 8px' }}>
                      <div style={{ fontWeight: 700, color: '#0c4a6e' }}>
                        {c.title} {c.hasPassword && <i className="fa-solid fa-key" title="Có mật khẩu" style={{ color: '#d97706', fontSize: '0.78rem', marginLeft: 4 }} />}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.description}
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px' }}>{c.category}</td>
                    <td style={{ padding: '10px 8px' }}>{c.level}</td>
                    <td style={{ padding: '10px 8px' }}>{c.instructor || 'Quản trị viên'}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'center' }}>
                      <b>{c.totalLessons ?? 0}</b> bài · <b>{c.enrolledCount ?? 0}</b> HV
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          background: c.isActive ? '#dcfce7' : '#fef3c7',
                          color: c.isActive ? '#15803d' : '#b45309',
                        }}
                      >
                        {c.isActive ? 'Xuất bản' : 'Đang ẩn'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Link to={`/courses/${c.id}`} className="btn btn-outline btn-sm" title="Xem khóa học" style={{ marginRight: 6 }}>
                        <i className="fa-solid fa-eye" />
                      </Link>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(c)} title="Chỉnh sửa" style={{ marginRight: 6 }}>
                        <i className="fa-solid fa-pen" />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggle(c)} title="Ẩn / Xuất bản" style={{ marginRight: 6 }}>
                        <i className={`fa-solid ${c.isActive ? 'fa-eye-slash' : 'fa-check'}`} />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDelete(c)} title="Xóa" style={{ color: '#dc2626', borderColor: '#fecaca' }}>
                        <i className="fa-solid fa-trash" />
                      </button>
                    </td>
                  </tr>
                ))}
                {courses.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                      Không có khóa học nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={() => setModalOpen(false)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px', color: '#0c4a6e' }}>
              {editingId ? 'Chỉnh sửa Khóa học' : 'Tạo Khóa học Mới'}
            </h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Tên khóa học *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Mô tả</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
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
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                    <option value="Lập trình">Lập trình</option>
                    <option value="Microsoft Word">Microsoft Word</option>
                    <option value="Microsoft Excel">Microsoft Excel</option>
                    <option value="PowerPoint">PowerPoint</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Cấp độ</label>
                  <select
                    value={form.level}
                    onChange={(e) => setForm({ ...form, level: e.target.value })}
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  >
                    <option value="Cơ bản">Cơ bản</option>
                    <option value="Trung cấp">Trung cấp</option>
                    <option value="Nâng cao">Nâng cao</option>
                    <option value="Chuyên sâu">Chuyên sâu</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Giảng viên phụ trách</label>
                  <input
                    type="text"
                    value={form.instructor}
                    onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                    placeholder="Để trống lấy tên Admin"
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Mật khẩu khóa học (tùy chọn)</label>
                  <input
                    type="text"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Để trống nếu công khai"
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>
              {!editingId && (
                <>
                  <hr style={{ border: 'none', borderTop: '1px dashed #e2e8f0', margin: '4px 0' }} />
                  <div>
                    <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Tiêu đề bài học mở đầu (tùy chọn)</label>
                    <input
                      type="text"
                      value={form.firstLessonTitle}
                      onChange={(e) => setForm({ ...form, firstLessonTitle: e.target.value })}
                      placeholder="VD: Bài 1: Giới thiệu tổng quan"
                      style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Nội dung bài học mở đầu</label>
                    <textarea
                      rows={2}
                      value={form.firstLessonContent}
                      onChange={(e) => setForm({ ...form, firstLessonContent: e.target.value })}
                      style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                    />
                  </div>
                </>
              )}
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                Xuất bản ngay sau khi lưu
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Đang lưu...' : (editingId ? 'Cập nhật' : 'Tạo khóa học')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
