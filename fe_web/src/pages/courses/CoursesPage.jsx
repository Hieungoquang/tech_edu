import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import { canModifyCourse } from '../../utils/permissions';

function getCourseTheme(category = '') {
  const lower = (category || '').toLowerCase();
  if (lower.includes('word')) {
    return { bg: '#eff6ff', border: '#e5e7eb', icon: '/images/courses/word-icon.svg' };
  }
  if (lower.includes('excel')) {
    return { bg: '#ecfdf5', border: '#d1fae5', icon: '/images/courses/excel-icon.svg' };
  }
  if (lower.includes('powerpoint') || lower.includes('ppt')) {
    return { bg: '#fff7ed', border: '#ffedd5', icon: '/images/courses/powerpoint-icon.svg' };
  }
  return { bg: '#fff7ed', border: '#e5e7eb', icon: '/images/courses/cntt-icon.svg' };
}

export default function CoursesPage() {
  const { user, globalData, isInstructor } = useAuth();
  const toast = useToast();
  const dialog = useDialog();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [level, setLevel] = useState(searchParams.get('level') || '');

  // Modals
  const [previewCourse, setPreviewCourse] = useState(null);
  const [passwordCourse, setPasswordCourse] = useState(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [submittingPwd, setSubmittingPwd] = useState(false);

  const [editCourse, setEditCourse] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    category: 'Microsoft Word',
    level: 'Cơ bản',
    instructor: '',
    password: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (category) params.category = category;
      if (level) params.level = level;
      const res = await api.get('/api/web/courses', { params });
      const list = res.data?.courses || [];
      setCourses(list);
      setCategories(res.data?.categories || globalData?.categories || []);
      setTags(res.data?.tags || globalData?.tags || []);

      const previewId = searchParams.get('previewId');
      if (previewId) {
        const match = list.find((c) => String(c.id) === String(previewId));
        if (match) setPreviewCourse(match);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách khóa học.');
    } finally {
      setLoading(false);
    }
  }, [search, category, level, globalData, searchParams, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCourses();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchCourses]);

  const handleStartLearning = async (course) => {
    if (!user) {
      toast.info('Vui lòng đăng nhập để tham gia khóa học.');
      navigate('/auth/login');
      return;
    }

    if (course.requirePassword && !isInstructor) {
      setPreviewCourse(null);
      setPasswordCourse(course);
      setPasswordInput('');
      return;
    }

    try {
      await api.post(`/api/web/courses/${course.id}/enroll`, {});
      setPreviewCourse(null);
      navigate(`/courses/lesson?courseId=${course.id}`);
    } catch (err) {
      if (err.response?.data?.requirePassword) {
        setPreviewCourse(null);
        setPasswordCourse(course);
        setPasswordInput('');
      } else {
        toast.error(err.response?.data?.error || 'Không thể đăng ký khóa học.');
      }
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!passwordCourse) return;
    setSubmittingPwd(true);
    try {
      await api.post(`/api/web/courses/${passwordCourse.id}/enroll`, { password: passwordInput });
      toast.success('Mở khóa và đăng ký khóa học thành công!');
      const targetId = passwordCourse.id;
      setPasswordCourse(null);
      setPasswordInput('');
      navigate(`/courses/lesson?courseId=${targetId}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Mật khẩu khóa học không chính xác!');
    } finally {
      setSubmittingPwd(false);
    }
  };

  const openEditModal = (c, e) => {
    e.stopPropagation();
    setEditCourse(c);
    setEditForm({
      title: c.title || '',
      description: c.description || '',
      category: c.category || 'Microsoft Word',
      level: c.level || 'Cơ bản',
      instructor: c.instructor || user?.fullName || 'Admin',
      password: '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editCourse) return;
    setSavingEdit(true);
    try {
      const payload = { ...editForm };
      if (!payload.password) delete payload.password;
      await api.put(`/api/web/courses/${editCourse.id}`, payload);
      toast.success('Cập nhật khóa học thành công!');
      setEditCourse(null);
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật khóa học.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteCourse = async (c, e) => {
    e.stopPropagation();
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa khóa học "${c.title}" cùng toàn bộ bài giảng liên quan?`,
      'Xóa khóa học'
    );
    if (!ok) return;
    try {
      await api.delete(`/api/web/courses/${c.id}`);
      toast.success('Đã xóa khóa học thành công!');
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa khóa học.');
    }
  };

  const closePreview = () => {
    setPreviewCourse(null);
    if (searchParams.get('previewId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('previewId');
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <MainLayout>
      <div className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          {/* Toolbar */}
          <div
            className="toolbar"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}
          >
            <div style={{ display: 'flex', gap: 12, flex: 1, minWidth: 280, flexWrap: 'wrap' }}>
              <div className="search" style={{ flex: 1, minWidth: 220 }}>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm khóa học theo tên hoặc nội dung..."
                />
              </div>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Tất cả danh mục / chuyên đề</option>
                {categories.length > 0 && (
                  <optgroup label="Danh mục môn học">
                    {categories.map((cat) => (
                      <option key={cat.id || cat.name} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {tags.length > 0 && (
                  <optgroup label="Chuyên đề & Thẻ nhãn">
                    {tags.map((tag) => (
                      <option key={tag.id || tag.name} value={tag.name}>
                        {tag.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <select className="select" value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="">Tất cả cấp độ</option>
                <option value="Cơ bản">Cơ bản (Beginner)</option>
                <option value="Trung cấp">Trung cấp (Intermediate)</option>
                <option value="Nâng cao">Nâng cao (Advanced)</option>
              </select>
            </div>

            {isInstructor && (
              <div style={{ display: 'flex', gap: 8 }}>
                <Link
                  to="/courses/create"
                  className="btn btn-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', textDecoration: 'none' }}
                >
                  <i className="fa-solid fa-plus" /> Đăng khóa học mới
                </Link>
              </div>
            )}
          </div>

          {/* Course Grid */}
          {loading ? (
            <div style={{ padding: '64px 20px', textAlign: 'center', color: 'var(--muted)' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, color: '#fb923c', marginBottom: 10 }} />
              <p>Đang tải danh sách khóa học...</p>
            </div>
          ) : courses.length === 0 ? (
            <div
              className="empty-placeholder"
              style={{
                padding: '64px 20px',
                textAlign: 'center',
                background: '#fff',
                border: '1px dashed var(--line)',
                borderRadius: 16,
              }}
            >
              <div style={{ fontSize: 52, marginBottom: 12, color: '#fb923c' }}>
                <i className="fa-solid fa-book-open" />
              </div>
              <h3 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px' }}>
                Không tìm thấy khóa học phù hợp
              </h3>
              <p style={{ fontSize: 15, color: 'var(--muted)', maxWidth: 500, margin: '0 auto 20px' }}>
                Hãy thử thay đổi từ khóa tìm kiếm hoặc chọn danh mục / cấp độ khác.
              </p>
              {(search || category || level) && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setSearch('');
                    setCategory('');
                    setLevel('');
                  }}
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          ) : (
            <div className="grid-3">
              {courses.map((c) => {
                const theme = getCourseTheme(c.category);
                const desc =
                  c.description && c.description.trim() && c.description.trim().toUpperCase() !== 'DEMO MÔ TẢ'
                    ? c.description
                    : 'Hệ thống bài giảng lý thuyết trọng tâm kết hợp bài tập thực hành chuẩn kỹ năng CNTT.';
                return (
                  <div
                    key={c.id}
                    className="course-card"
                    onClick={() => setPreviewCourse(c)}
                    style={{
                      position: 'relative',
                      display: 'flex',
                      flexDirection: 'column',
                      cursor: 'pointer',
                    }}
                  >
                    <div
                      className="course-cover"
                      style={{
                        background: theme.bg,
                        borderBottom: `1px solid ${theme.border}`,
                        minHeight: 135,
                        padding: '20px 22px',
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-start',
                        gap: 14,
                      }}
                    >
                      <div
                        style={{
                          width: 64,
                          height: 64,
                          borderRadius: 14,
                          background: '#ffffff',
                          border: '1px solid rgba(15,23,42,0.06)',
                          boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                          padding: 8,
                          boxSizing: 'border-box',
                        }}
                      >
                        <img
                          src={theme.icon}
                          alt={c.category || 'Course'}
                          style={{ width: 46, height: 46, objectFit: 'contain', display: 'block' }}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontSize: 12.5,
                            fontWeight: 800,
                            color: '#334155',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                          }}
                        >
                          {c.category || 'Khóa học CNTT'}
                        </div>
                        {c.hasPassword && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              marginTop: 6,
                              fontSize: 11,
                              fontWeight: 700,
                              color: '#b45309',
                              background: '#fef3c7',
                              padding: '2px 8px',
                              borderRadius: 999,
                            }}
                          >
                            <i className="fa-solid fa-lock" /> Có mật khẩu
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="course-body" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="badge">{c.level || 'Cơ bản'}</span>
                        <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
                          <i className="fa-regular fa-file-lines" style={{ marginRight: 4, color: '#fb923c' }} />
                          {c.totalLessons || 0} bài học
                        </span>
                      </div>

                      <h3 style={{ marginTop: 10 }}>{c.title}</h3>
                      <p style={{ flex: 1, marginTop: 6 }}>{desc}</p>

                      {c.enrolled && (
                        <div style={{ marginTop: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#f97316', fontWeight: 700, marginBottom: 4 }}>
                            <span>Đã đăng ký</span>
                            <span>{c.progressPercent || 0}%</span>
                          </div>
                          <div style={{ height: 6, background: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${c.progressPercent || 0}%`,
                                height: '100%',
                                background: 'linear-gradient(90deg, #fdba74, #fb923c)',
                                borderRadius: 4,
                              }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="meta" style={{ marginTop: 12 }}>
                        {c.instructor && (
                          <span>
                            <i className="fa-regular fa-user" style={{ marginRight: 4 }} />
                            GV: {c.instructor}
                          </span>
                        )}
                      </div>

                      <div className="course-bottom" style={{ marginTop: 12, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                        <span>
                          <i className="fa-solid fa-users" style={{ marginRight: 4, color: '#94a3b8' }} />
                          {c.enrolledCount || 0} học viên
                        </span>
                        <b style={{ color: '#fb923c' }}>
                          {c.enrolled ? 'Tiếp tục học' : 'Xem chi tiết'}{' '}
                          <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                        </b>
                      </div>
                    </div>

                    {isInstructor && canModifyCourse(user, c) && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          padding: '10px 16px',
                          borderTop: '1px solid var(--line)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          background: '#fff7ed',
                          borderRadius: '0 0 12px 12px',
                        }}
                      >
                        <Link
                          to={`/courses/lesson?courseId=${c.id}`}
                          className="btn btn-sm btn-outline"
                          style={{ fontSize: 12, padding: '4px 8px', textDecoration: 'none' }}
                        >
                          <i className="fa-solid fa-book-open" style={{ marginRight: 5 }} />
                          Xem bài học
                        </Link>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            style={{ fontSize: 12, padding: '4px 8px' }}
                            onClick={(e) => openEditModal(c, e)}
                          >
                            <i className="fa-solid fa-pen-to-square" style={{ marginRight: 5 }} />
                            Sửa
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{
                              background: '#fee2e2',
                              color: '#dc2626',
                              border: '1px solid #fca5a5',
                              fontSize: 12,
                              padding: '4px 8px',
                              cursor: 'pointer',
                              borderRadius: 6,
                            }}
                            onClick={(e) => handleDeleteCourse(c, e)}
                          >
                            <i className="fa-solid fa-trash-can" style={{ marginRight: 5 }} />
                            Xóa
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Course Preview Modal */}
      {previewCourse && (
        <div
          className="admin-modal open"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={closePreview}
        >
          <div
            style={{
              maxWidth: 580,
              width: '92%',
              borderRadius: 16,
              overflow: 'hidden',
              background: '#fff',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ background: '#fff7ed', borderBottom: '1px solid #93c5fd', padding: '28px 24px 22px', position: 'relative' }}>
              <button
                type="button"
                onClick={closePreview}
                style={{
                  position: 'absolute',
                  top: 16,
                  right: 16,
                  background: 'rgba(255,255,255,0.85)',
                  border: '1px solid #e5e7eb',
                  color: '#111111',
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  cursor: 'pointer',
                }}
              >
                <i className="fa-solid fa-xmark" />
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span className="badge">{previewCourse.level || 'Cơ bản'}</span>
                <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', color: '#f97316' }}>
                  {previewCourse.category || 'KHÓA HỌC'}
                </span>
              </div>
              <h2 style={{ fontSize: 21, fontWeight: 800, color: '#111111', margin: '4px 0 0', lineHeight: 1.35 }}>
                {previewCourse.title}
              </h2>
            </div>

            <div style={{ padding: '22px 24px', background: '#fff' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 10,
                  background: '#fff7ed',
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 18,
                  textAlign: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 3 }}>
                    <i className="fa-solid fa-book-open" style={{ color: 'var(--primary)' }} /> Bài học
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>{previewCourse.totalLessons || 0} bài</div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 3 }}>
                    <i className="fa-solid fa-users" style={{ color: '#fb923c' }} /> Học viên
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>
                    {previewCourse.enrolledCount || 0} học viên
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 3 }}>
                    <i className="fa-solid fa-user-tie" style={{ color: '#fb923c' }} /> Giảng viên
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {previewCourse.instructor || 'Admin'}
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <h4 style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px' }}>
                  <i className="fa-solid fa-circle-info" style={{ color: 'var(--primary)', marginRight: 6 }} />
                  Giới thiệu khóa học
                </h4>
                <p style={{ fontSize: 13.5, color: '#2b5b7c', lineHeight: 1.55, margin: 0, maxHeight: 160, overflowY: 'auto', whiteSpace: 'pre-line' }}>
                  {previewCourse.description || 'Chưa có mô tả chi tiết cho khóa học này.'}
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                <button type="button" className="btn btn-outline" onClick={closePreview}>
                  Thoát
                </button>
                <button type="button" className="btn btn-primary" onClick={() => handleStartLearning(previewCourse)}>
                  {previewCourse.enrolled ? 'Tiếp tục học' : 'Vào học ngay'} <i className="fa-solid fa-arrow-right" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Password Modal */}
      {passwordCourse && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setPasswordCourse(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 420, padding: 24, boxShadow: '0 20px 40px rgba(15,23,42,0.2)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px', color: '#111111', fontSize: 18 }}>
              <i className="fa-solid fa-lock" style={{ color: '#f59e0b', marginRight: 8 }} />
              Khóa học yêu cầu mật khẩu
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: 14, color: '#527a9a' }}>
              Vui lòng nhập mật khẩu để mở khóa <strong>{passwordCourse.title}</strong>.
            </p>
            <form onSubmit={handlePasswordSubmit}>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Nhập mật khẩu khóa học..."
                required
                autoFocus
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  marginBottom: 16,
                  boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setPasswordCourse(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={submittingPwd}>
                  {submittingPwd ? 'Đang kiểm tra...' : 'Mở khóa & Vào học'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Course Modal */}
      {editCourse && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setEditCourse(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 560, overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '16px 22px', borderBottom: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 17, color: '#111111' }}>Chỉnh sửa khóa học</h3>
              <button type="button" onClick={() => setEditCourse(null)} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer' }}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit}>
              <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>Tiêu đề khóa học *</label>
                  <input
                    type="text"
                    required
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>Danh mục</label>
                    <input
                      type="text"
                      value={editForm.category}
                      onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>Cấp độ</label>
                    <select
                      value={editForm.level}
                      onChange={(e) => setEditForm({ ...editForm, level: e.target.value })}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                    >
                      <option value="Cơ bản">Cơ bản</option>
                      <option value="Trung cấp">Trung cấp</option>
                      <option value="Nâng cao">Nâng cao</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>Giảng viên phụ trách</label>
                  <input
                    type="text"
                    value={editForm.instructor}
                    onChange={(e) => setEditForm({ ...editForm, instructor: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>Mô tả</label>
                  <textarea
                    rows={4}
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ padding: '14px 22px', background: '#fff7ed', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditCourse(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
