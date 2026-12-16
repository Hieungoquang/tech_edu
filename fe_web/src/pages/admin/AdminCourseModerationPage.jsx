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

function renderApprovalBadge(approvalStatus, isActiveOrPublished) {
  const st = (approvalStatus || 'APPROVED').toUpperCase();
  if (st === 'PENDING') {
    return (
      <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 700, background: '#fef3c7', color: '#b45309' }}>
        <i className="fa-solid fa-clock" style={{ marginRight: 4 }} /> Chờ duyệt
      </span>
    );
  }
  if (st === 'REJECTED') {
    return (
      <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 700, background: '#fee2e2', color: '#dc2626' }}>
        <i className="fa-solid fa-circle-xmark" style={{ marginRight: 4 }} /> Từ chối
      </span>
    );
  }
  if (isActiveOrPublished) {
    return (
      <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 700, background: '#dcfce7', color: '#15803d' }}>
        <i className="fa-solid fa-circle-check" style={{ marginRight: 4 }} /> Đã duyệt
      </span>
    );
  }
  return (
    <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 700, background: '#f1f5f9', color: '#475569' }}>
      <i className="fa-solid fa-eye-slash" style={{ marginRight: 4 }} /> Đang ẩn
    </span>
  );
}

export default function AdminCourseModerationPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [activeTab, setActiveTab] = useState('courses'); // 'courses' | 'lessons'

  // Courses state
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState({
    totalCourses: 0,
    activeCount: 0,
    hiddenCount: 0,
    pendingCount: 0,
    rejectedCount: 0,
    pendingLessonsCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Lessons state
  const [lessons, setLessons] = useState([]);
  const [lessonStats, setLessonStats] = useState({
    totalLessons: 0,
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
  });
  const [lessonsLoading, setLessonsLoading] = useState(false);
  const [lessonSearch, setLessonSearch] = useState('');
  const [lessonStatusFilter, setLessonStatusFilter] = useState('ALL');

  // Create/Edit Course Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyCourse);
  const [saving, setSaving] = useState(false);

  // Reject Reason Modal
  const [rejectTarget, setRejectTarget] = useState(null); // { type: 'course' | 'lesson', id, title }
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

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
        pendingCount: res.data.pendingCount || 0,
        rejectedCount: res.data.rejectedCount || 0,
        pendingLessonsCount: res.data.pendingLessonsCount || 0,
      });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách khóa học.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, toast]);

  const fetchLessons = useCallback(async () => {
    setLessonsLoading(true);
    try {
      const params = {};
      if (lessonSearch.trim()) params.search = lessonSearch.trim();
      if (lessonStatusFilter !== 'ALL') params.status = lessonStatusFilter;
      const res = await api.get('/api/web/admin/lessons', { params });
      setLessons(res.data.lessons || []);
      setLessonStats({
        totalLessons: res.data.totalLessons || 0,
        pendingCount: res.data.pendingCount || 0,
        approvedCount: res.data.approvedCount || 0,
        rejectedCount: res.data.rejectedCount || 0,
      });
      setStats((prev) => ({ ...prev, pendingLessonsCount: res.data.pendingCount || 0 }));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách bài học.');
    } finally {
      setLessonsLoading(false);
    }
  }, [lessonSearch, lessonStatusFilter, toast]);

  useEffect(() => {
    const t = setTimeout(fetchCourses, 150);
    return () => clearTimeout(t);
  }, [fetchCourses]);

  useEffect(() => {
    if (activeTab === 'lessons') {
      const t = setTimeout(fetchLessons, 150);
      return () => clearTimeout(t);
    }
  }, [activeTab, fetchLessons]);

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

  const handleApproveCourse = async (c) => {
    try {
      const res = await api.post(`/api/web/admin/courses/${c.id}/approve`);
      toast.success(res.data.message || 'Đã phê duyệt khóa học.');
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Phê duyệt thất bại.');
    }
  };

  const handleApproveLesson = async (l) => {
    try {
      const res = await api.post(`/api/web/admin/lessons/${l.id}/approve`);
      toast.success(res.data.message || 'Đã phê duyệt bài học.');
      fetchLessons();
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Phê duyệt bài học thất bại.');
    }
  };

  const openRejectModal = (type, item) => {
    setRejectTarget({ type, id: item.id, title: item.title });
    setRejectReason(item.rejectionReason || '');
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setRejecting(true);
    try {
      const endpoint =
        rejectTarget.type === 'course'
          ? `/api/web/admin/courses/${rejectTarget.id}/reject`
          : `/api/web/admin/lessons/${rejectTarget.id}/reject`;
      const res = await api.post(endpoint, { reason: rejectReason.trim() });
      toast.success(res.data.message || 'Đã từ chối nội dung.');
      setRejectTarget(null);
      setRejectReason('');
      if (rejectTarget.type === 'course') fetchCourses();
      else {
        fetchLessons();
        fetchCourses();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Thao tác từ chối thất bại.');
    } finally {
      setRejecting(false);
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
    <AdminLayout title="Kiểm duyệt Khóa học & Bài học">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#111111' }}>Kiểm duyệt Khóa học &amp; Bài học</h1>
          <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.9rem' }}>
            Phê duyệt hoặc từ chối khóa học và bài giảng do Giảng viên đăng tải trước khi xuất bản cho Học viên.
          </p>
        </div>
        {activeTab === 'courses' && (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <i className="fa-solid fa-plus" /> Tạo Khóa học Mới
          </button>
        )}
      </div>

      {/* Mode Tabs */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setActiveTab('courses')}
          style={{
            padding: '10px 18px',
            borderRadius: 12,
            border: activeTab === 'courses' ? '1px solid #111111' : '1px solid #e2e8f0',
            background: activeTab === 'courses' ? '#111111' : '#ffffff',
            color: activeTab === 'courses' ? '#ffffff' : '#334155',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <i className="fa-solid fa-book-open" />
          Kiểm duyệt Khóa học
          {stats.pendingCount > 0 && (
            <span style={{ background: '#4a9dec', color: '#111111', borderRadius: 999, padding: '1px 8px', fontSize: '0.75rem', fontWeight: 800 }}>
              {stats.pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lessons')}
          style={{
            padding: '10px 18px',
            borderRadius: 12,
            border: activeTab === 'lessons' ? '1px solid #111111' : '1px solid #e2e8f0',
            background: activeTab === 'lessons' ? '#111111' : '#ffffff',
            color: activeTab === 'lessons' ? '#ffffff' : '#334155',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <i className="fa-solid fa-file-video" />
          Kiểm duyệt Bài học
          {stats.pendingLessonsCount > 0 && (
            <span style={{ background: '#4a9dec', color: '#111111', borderRadius: 999, padding: '1px 8px', fontSize: '0.75rem', fontWeight: 800 }}>
              {stats.pendingLessonsCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'courses' ? (
        <>
          {/* Course KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginBottom: 20 }}>
            {[
              { label: 'Tổng Khóa học', value: stats.totalCourses, color: '#111111' },
              { label: 'Chờ kiểm duyệt', value: stats.pendingCount, color: '#d97706' },
              { label: 'Đang xuất bản', value: stats.activeCount, color: '#16a34a' },
              { label: 'Bị từ chối', value: stats.rejectedCount, color: '#dc2626' },
              { label: 'Đang ẩn', value: stats.hiddenCount, color: '#64748b' },
            ].map((s, i) => (
              <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16 }}>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Course Filters & Table */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 18 }}>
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
                <option value="PENDING">Chờ kiểm duyệt</option>
                <option value="APPROVED">Đã phê duyệt</option>
                <option value="REJECTED">Đã từ chối</option>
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
                      <th style={{ padding: '10px 8px' }}>Giảng viên</th>
                      <th style={{ padding: '10px 8px', textAlign: 'center' }}>Bài học / HV</th>
                      <th style={{ padding: '10px 8px' }}>Kiểm duyệt</th>
                      <th style={{ padding: '10px 8px', textAlign: 'right' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {courses.map((c) => {
                      const ap = (c.approvalStatus || 'APPROVED').toUpperCase();
                      return (
                        <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9', background: ap === 'PENDING' ? '#fffbeb' : 'transparent' }}>
                          <td style={{ padding: '10px 8px' }}>
                            <div style={{ fontWeight: 700, color: '#111111' }}>
                              {c.title}{' '}
                              {c.hasPassword && <i className="fa-solid fa-key" title="Có mật khẩu" style={{ color: '#d97706', fontSize: '0.78rem', marginLeft: 4 }} />}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {c.description}
                            </div>
                            {ap === 'REJECTED' && c.rejectionReason && (
                              <div style={{ fontSize: '0.75rem', color: '#dc2626', marginTop: 3 }}>
                                Lý do: {c.rejectionReason}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '10px 8px' }}>{c.category}</td>
                          <td style={{ padding: '10px 8px' }}>{c.instructor || 'Quản trị viên'}</td>
                          <td style={{ padding: '10px 8px', textAlign: 'center' }}>
                            <b>{c.totalLessons ?? 0}</b> bài · <b>{c.enrolledCount ?? 0}</b> HV
                          </td>
                          <td style={{ padding: '10px 8px' }}>
                            {renderApprovalBadge(c.approvalStatus, c.isActive)}
                          </td>
                          <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {ap !== 'APPROVED' && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => handleApproveCourse(c)}
                                title="Phê duyệt & Xuất bản"
                                style={{ marginRight: 6, background: '#16a34a', color: '#fff', border: 'none' }}
                              >
                                <i className="fa-solid fa-check" /> Duyệt
                              </button>
                            )}
                            {ap !== 'REJECTED' && (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => openRejectModal('course', c)}
                                title="Từ chối khóa học"
                                style={{ marginRight: 6, color: '#dc2626', borderColor: '#fecaca' }}
                              >
                                <i className="fa-solid fa-xmark" /> Từ chối
                              </button>
                            )}
                            <Link to={`/courses/${c.id}`} className="btn btn-outline btn-sm" title="Xem khóa học" style={{ marginRight: 6 }}>
                              <i className="fa-solid fa-eye" />
                            </Link>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(c)} title="Chỉnh sửa" style={{ marginRight: 6 }}>
                              <i className="fa-solid fa-pen" />
                            </button>
                            {ap === 'APPROVED' && (
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggle(c)} title="Ẩn / Hiện" style={{ marginRight: 6 }}>
                                <i className={`fa-solid ${c.isActive ? 'fa-eye-slash' : 'fa-eye'}`} />
                              </button>
                            )}
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDelete(c)} title="Xóa" style={{ color: '#dc2626', borderColor: '#fecaca' }}>
                              <i className="fa-solid fa-trash" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {courses.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                          Không có khóa học nào phù hợp.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Lesson KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginBottom: 20 }}>
            {[
              { label: 'Tổng Bài học', value: lessonStats.totalLessons, color: '#111111' },
              { label: 'Chờ kiểm duyệt', value: lessonStats.pendingCount, color: '#d97706' },
              { label: 'Đã phê duyệt', value: lessonStats.approvedCount, color: '#16a34a' },
              { label: 'Bị từ chối', value: lessonStats.rejectedCount, color: '#dc2626' },
            ].map((s, i) => (
              <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16 }}>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Lesson Filters & Table */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 18 }}>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
              <input
                type="text"
                placeholder="Tìm theo tên bài học, khóa học, giảng viên..."
                value={lessonSearch}
                onChange={(e) => setLessonSearch(e.target.value)}
                style={{ flex: 1, minWidth: 220, padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
              <select
                value={lessonStatusFilter}
                onChange={(e) => setLessonStatusFilter(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="PENDING">Chờ kiểm duyệt</option>
                <option value="APPROVED">Đã phê duyệt</option>
                <option value="REJECTED">Đã từ chối</option>
              </select>
            </div>

            {lessonsLoading ? (
              <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải danh sách bài học...</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                      <th style={{ padding: '10px 8px' }}>Bài học</th>
                      <th style={{ padding: '10px 8px' }}>Thuộc khóa học</th>
                      <th style={{ padding: '10px 8px' }}>Giảng viên</th>
                      <th style={{ padding: '10px 8px', textAlign: 'center' }}>Loại / Thời lượng</th>
                      <th style={{ padding: '10px 8px' }}>Kiểm duyệt</th>
                      <th style={{ padding: '10px 8px', textAlign: 'right' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lessons.map((l) => {
                      const ap = (l.approvalStatus || 'APPROVED').toUpperCase();
                      return (
                        <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9', background: ap === 'PENDING' ? '#fffbeb' : 'transparent' }}>
                          <td style={{ padding: '10px 8px' }}>
                            <div style={{ fontWeight: 700, color: '#111111' }}>{l.title}</div>
                            {l.description && (
                              <div style={{ fontSize: '0.78rem', color: '#64748b', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {l.description}
                              </div>
                            )}
                            {ap === 'REJECTED' && l.rejectionReason && (
                              <div style={{ fontSize: '0.75rem', color: '#dc2626', marginTop: 3 }}>
                                Lý do: {l.rejectionReason}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '10px 8px', fontWeight: 600 }}>{l.courseTitle}</td>
                          <td style={{ padding: '10px 8px' }}>{l.instructor}</td>
                          <td style={{ padding: '10px 8px', textAlign: 'center' }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                              {l.lessonType || (l.videoUrl ? 'VIDEO' : 'THEORY')} · {l.duration || 15}p
                            </span>
                          </td>
                          <td style={{ padding: '10px 8px' }}>
                            {renderApprovalBadge(l.approvalStatus, l.isPublished)}
                          </td>
                          <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {ap !== 'APPROVED' && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => handleApproveLesson(l)}
                                title="Phê duyệt & Xuất bản bài học"
                                style={{ marginRight: 6, background: '#16a34a', color: '#fff', border: 'none' }}
                              >
                                <i className="fa-solid fa-check" /> Duyệt
                              </button>
                            )}
                            {ap !== 'REJECTED' && (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => openRejectModal('lesson', l)}
                                title="Từ chối bài học"
                                style={{ marginRight: 6, color: '#dc2626', borderColor: '#fecaca' }}
                              >
                                <i className="fa-solid fa-xmark" /> Từ chối
                              </button>
                            )}
                            <Link to={`/lessons/${l.id}`} className="btn btn-outline btn-sm" title="Xem trước bài học">
                              <i className="fa-solid fa-eye" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                    {lessons.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                          Không có bài học nào phù hợp.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, padding: 16 }}
          onClick={() => setRejectTarget(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 460, padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px', color: '#111111' }}>
              Từ chối {rejectTarget.type === 'course' ? 'khóa học' : 'bài học'}
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '0.86rem', color: '#64748b' }}>
              Nội dung: <b>{rejectTarget.title}</b>
            </p>
            <form onSubmit={handleConfirmReject} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 6 }}>
                  Lý do từ chối (gửi cho Giảng viên để chỉnh sửa)
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="VD: Thiếu mô tả chi tiết, nội dung video chưa rõ ràng..."
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setRejectTarget(null)}>Hủy</button>
                <button type="submit" className="btn" disabled={rejecting} style={{ background: '#dc2626', color: '#fff', border: 'none' }}>
                  {rejecting ? 'Đang xử lý...' : 'Xác nhận từ chối'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Course Modal */}
      {modalOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={() => setModalOpen(false)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px', color: '#111111' }}>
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
