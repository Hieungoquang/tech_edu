import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

const EMPTY_FORM = {
  title: '',
  category: 'Microsoft Word',
  level: 'Cơ bản',
  description: '',
  isActive: true,
};

export default function InstructorCoursesPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit' | null
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/instructor/courses');
      setCourses(res.data?.courses || []);
      setCategories(res.data?.categories || []);
      setTags(res.data?.tags || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách khóa học.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (q && !(c.title || '').toLowerCase().includes(q) && !(c.category || '').toLowerCase().includes(q)) return false;
      const ap = (c.approvalStatus || 'APPROVED').toUpperCase();
      if (statusFilter === 'PENDING' && ap !== 'PENDING') return false;
      if (statusFilter === 'REJECTED' && ap !== 'REJECTED') return false;
      if (statusFilter === 'ACTIVE' && !(ap === 'APPROVED' && c.isActive)) return false;
      if (statusFilter === 'HIDDEN' && !(ap === 'APPROVED' && !c.isActive)) return false;
      if (categoryFilter && (c.category || '').toLowerCase() !== categoryFilter.toLowerCase()) return false;
      return true;
    });
  }, [courses, search, statusFilter, categoryFilter]);

  const openCreate = () => {
    const defaultCat = categories[0]?.name || tags[0]?.name || 'Microsoft Word';
    setEditingId(null);
    setForm({ ...EMPTY_FORM, category: defaultCat });
    setModalMode('create');
  };

  const openEdit = (course) => {
    setEditingId(course.id);
    setForm({
      title: course.title || '',
      category: course.category || 'Microsoft Word',
      level: course.level || 'Cơ bản',
      description: course.description || '',
      isActive: course.isActive !== false,
    });
    setModalMode('edit');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.warning('Vui lòng nhập tiêu đề khóa học.');
      return;
    }
    setSaving(true);
    try {
      if (modalMode === 'edit' && editingId) {
        const res = await api.put(`/api/web/instructor/courses/${editingId}`, form);
        toast.success(res.data?.message || 'Đã cập nhật khóa học!');
      } else {
        const res = await api.post('/api/web/instructor/courses', form);
        toast.success(res.data?.message || 'Đã tạo khóa học mới!');
      }
      setModalMode(null);
      await loadCourses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu khóa học.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (course) => {
    const ok = await dialog.confirm(`Bạn có chắc chắn muốn xóa khóa học "${course.title}" và toàn bộ bài học bên trong?`, 'Xóa khóa học');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/instructor/courses/${course.id}`);
      toast.success(res.data?.message || 'Đã xóa khóa học.');
      await loadCourses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa khóa học.');
    }
  };

  return (
    <InstructorLayout title="Quản lý Khóa học">
      <div className="page-title-wrap">
        <div>
          <h1>Quản lý Khóa học của tôi</h1>
          <p>Tạo mới, chỉnh sửa thông tin, cập nhật lộ trình và tải lên tài liệu học tập.</p>
        </div>
        <button type="button" className="btn btn-sm btn-primary" onClick={openCreate}>
          <i className="fa-solid fa-plus" /> Tạo khóa học mới
        </button>
      </div>

      {/* Filter and Search */}
      <div className="filter-bar">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm tên khóa học, danh mục..."
          style={{ width: 280 }}
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          <option value="PENDING">Chờ duyệt</option>
          <option value="ACTIVE">Đã xuất bản</option>
          <option value="REJECTED">Bị từ chối</option>
          <option value="HIDDEN">Đang ẩn</option>
        </select>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">Tất cả danh mục / chuyên đề</option>
          {categories.length > 0 && (
            <optgroup label="Danh mục môn học">
              {categories.map((cat) => (
                <option key={`cat-${cat.id}`} value={cat.name}>{cat.name}</option>
              ))}
            </optgroup>
          )}
          {tags.length > 0 && (
            <optgroup label="Chuyên đề & Thẻ nhãn">
              {tags.map((tag) => (
                <option key={`tag-${tag.id}`} value={tag.name}>{tag.name}</option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      {/* Course Table */}
      <div className="admin-card">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Khóa học</th>
                <th>Phân loại</th>
                <th>Số bài giảng</th>
                <th>Học viên</th>
                <th>Trạng thái</th>
                <th>Đánh giá</th>
                <th>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--muted)' }}>Đang tải...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>
                    Chưa có khóa học nào phù hợp. Hãy nhấn <b>Tạo khóa học mới</b> để bắt đầu!
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 8,
                            background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 'bold',
                            fontSize: 18,
                            flexShrink: 0,
                          }}
                        >
                          {(c.title || 'C').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <b style={{ fontSize: '0.92rem', color: 'var(--ink)' }}>{c.title}</b>
                          <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                            {c.instructor ? `GV: ${c.instructor}` : 'Quản trị viên'} • {c.level || 'Cơ bản'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="badge-status role-instructor">{c.category || 'Chung'}</span>
                    </td>
                    <td>{`${c.totalLessons ?? 0} bài`}</td>
                    <td><b>{c.enrolledCount ?? 0}</b> học viên</td>
                    <td>
                      {((c.approvalStatus || 'APPROVED').toUpperCase() === 'PENDING') ? (
                        <span className="badge-status pending"><i className="fa-solid fa-clock" /> Chờ kiểm duyệt</span>
                      ) : ((c.approvalStatus || 'APPROVED').toUpperCase() === 'REJECTED') ? (
                        <div>
                          <span className="badge-status" style={{ background: '#fee2e2', color: '#dc2626' }}>
                            <i className="fa-solid fa-circle-xmark" /> Bị từ chối
                          </span>
                          {c.rejectionReason && (
                            <div style={{ fontSize: '0.73rem', color: '#dc2626', marginTop: 4, maxWidth: 190 }}>
                              {c.rejectionReason}
                            </div>
                          )}
                        </div>
                      ) : c.isActive ? (
                        <span className="badge-status published"><i className="fa-solid fa-circle-check" /> Đã xuất bản</span>
                      ) : (
                        <span className="badge-status pending"><i className="fa-solid fa-lock" /> Đang ẩn</span>
                      )}
                    </td>
                    <td><i className="fa-solid fa-star" style={{ color: '#f59e0b', marginRight: 4 }} />{c.rating ?? 5.0}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link
                          to={`/instructor/courses/curriculum?courseId=${c.id}`}
                          className="btn-action edit"
                          title="Chỉnh sửa giáo trình / Bài học"
                        >
                          <i className="fa-solid fa-list-check" />
                        </Link>
                        <button type="button" className="btn-action edit" title="Chỉnh sửa thông tin" onClick={() => openEdit(c)}>
                          <i className="fa-solid fa-pen-to-square" />
                        </button>
                        <button type="button" className="btn-action danger" title="Xóa khóa học" onClick={() => handleDelete(c)}>
                          <i className="fa-solid fa-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalMode && (
        <div
          className="admin-modal open"
          style={{ display: 'flex' }}
          onClick={() => setModalMode(null)}
        >
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h3>
                <i
                  className={`fa-solid ${modalMode === 'edit' ? 'fa-pen-to-square' : 'fa-folder-plus'}`}
                  style={{ color: 'var(--primary)', marginRight: 6 }}
                />
                {modalMode === 'edit' ? 'Sửa thông tin Khóa học' : 'Thêm mới Khóa học'}
              </h3>
              <button type="button" className="btn-action" onClick={() => setModalMode(null)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Tiêu đề Khóa học *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="VD: Lập trình ReactJS & Next.js Thực chiến"
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Danh mục / Chuyên đề</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    >
                      {categories.length > 0 && (
                        <optgroup label="Danh mục môn học">
                          {categories.map((cat) => (
                            <option key={`mcat-${cat.id}`} value={cat.name}>{cat.name}</option>
                          ))}
                        </optgroup>
                      )}
                      {tags.length > 0 && (
                        <optgroup label="Chuyên đề & Thẻ nhãn">
                          {tags.map((tag) => (
                            <option key={`mtag-${tag.id}`} value={tag.name}>{tag.name}</option>
                          ))}
                        </optgroup>
                      )}
                      {categories.length === 0 && tags.length === 0 && (
                        <option value="Microsoft Word">Microsoft Word</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Cấp độ</label>
                    <select
                      value={form.level}
                      onChange={(e) => setForm({ ...form, level: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    >
                      <option value="Cơ bản">Cơ bản (Beginner)</option>
                      <option value="Trung cấp">Trung cấp (Intermediate)</option>
                      <option value="Nâng cao">Nâng cao (Advanced)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Mô tả &amp; Lộ trình khóa học</label>
                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Mục tiêu khóa học, các dự án thực hành và kết quả đầu ra..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', resize: 'vertical', boxSizing: 'border-box' }}
                  />
                </div>

                {modalMode === 'create' ? (
                  <div style={{ padding: '10px 12px', borderRadius: 10, background: '#f0f7ff', border: '1px solid #bae0fd', color: '#134878', fontSize: '0.82rem' }}>
                    <i className="fa-solid fa-shield-halved" style={{ marginRight: 6 }} />
                    Khóa học mới tạo sẽ chuyển sang trạng thái <b>Chờ kiểm duyệt</b> để Quản trị viên phê duyệt trước khi hiển thị cho học viên.
                  </div>
                ) : (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    />
                    Công khai khóa học (áp dụng khi đã được Quản trị viên duyệt)
                  </label>
                )}
              </div>
              <div style={{ padding: '14px 22px', background: '#f0f7ff', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setModalMode(null)}>Hủy</button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={saving}>
                  {saving ? 'Đang lưu...' : modalMode === 'edit' ? 'Lưu thay đổi' : 'Lưu khóa học'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InstructorLayout>
  );
}
