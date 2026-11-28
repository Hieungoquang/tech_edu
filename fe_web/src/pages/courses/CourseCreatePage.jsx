import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const DEFAULT_CATEGORIES = [
  { value: 'Microsoft Word', label: 'Microsoft Word' },
  { value: 'Microsoft Excel', label: 'Microsoft Excel' },
  { value: 'Microsoft PowerPoint', label: 'Microsoft PowerPoint' },
  { value: 'CNTT', label: 'Kỹ năng CNTT cơ bản' },
  { value: 'Java', label: 'Java & Spring Boot Framework' },
  { value: 'Python', label: 'Python (Nhập môn, Data Science & AI)' },
  { value: 'JavaScript', label: 'JavaScript & React Frontend' },
  { value: 'C++', label: 'C++ (Lập trình Hướng đối tượng & Thuật toán)' },
  { value: 'C#', label: 'C# / .NET Core Development' },
  { value: 'SQL', label: 'Cơ sở Dữ liệu & SQL' },
  { value: 'Algorithms', label: 'Cấu trúc Dữ liệu & Giải thuật' },
];

export default function CourseCreatePage() {
  const { user, globalData, isInstructor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: globalData?.categories?.[0]?.name || 'Microsoft Word',
    level: 'Cơ bản',
    instructor: user?.fullName || user?.userName || 'Giảng viên',
    totalLessons: 1,
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Vui lòng nhập tên khóa học.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/api/web/courses/create', {
        ...form,
        totalLessons: Number(form.totalLessons) || 1,
      });
      toast.success(res.data?.message || 'Tạo khóa học thành công!');
      navigate('/courses');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi tạo khóa học.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isInstructor) {
    return (
      <MainLayout>
        <div className="container" style={{ padding: '60px 16px', textAlign: 'center' }}>
          <h2>Bạn không có quyền truy cập trang này</h2>
          <p style={{ color: 'var(--muted)' }}>Chỉ Giảng viên hoặc Quản trị viên mới có thể đăng khóa học mới.</p>
          <Link to="/courses" className="btn btn-primary">
            Quay lại danh sách khóa học
          </Link>
        </div>
      </MainLayout>
    );
  }

  const dbCategories = globalData?.categories || [];

  return (
    <MainLayout>
      <div className="section" style={{ paddingTop: 24 }}>
        <div className="container" style={{ maxWidth: 760 }}>
          <div className="card" style={{ padding: '36px 32px' }}>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 20px' }}>
              <i className="fa-solid fa-folder-plus" style={{ color: '#0ea5e9', marginRight: 8 }} />
              Đăng khóa học mới
            </h2>

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="auth-field">
                <label htmlFor="title">Tên khóa học *</label>
                <div className="auth-input-wrap">
                  <input
                    id="title"
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="description">Mô tả khóa học</label>
                <div className="auth-input-wrap">
                  <textarea
                    id="description"
                    className="textarea"
                    rows={4}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className="auth-field">
                  <label htmlFor="category">Danh mục / Chuyên đề</label>
                  <select
                    id="category"
                    className="select"
                    style={{ width: '100%' }}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    required
                  >
                    {dbCategories.length > 0
                      ? dbCategories.map((c) => (
                          <option key={c.id || c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))
                      : DEFAULT_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                  </select>
                </div>

                <div className="auth-field">
                  <label htmlFor="level">Mức độ / Trình độ</label>
                  <select
                    id="level"
                    className="select"
                    style={{ width: '100%' }}
                    value={form.level}
                    onChange={(e) => setForm({ ...form, level: e.target.value })}
                    required
                  >
                    <option value="Người mới bắt đầu">Người mới bắt đầu (Beginner)</option>
                    <option value="Cơ bản">Cơ bản (Fundamental)</option>
                    <option value="Trung cấp">Trung cấp (Intermediate)</option>
                    <option value="Nâng cao">Nâng cao (Advanced)</option>
                  </select>
                </div>
              </div>

              <div className="form-grid">
                <div className="auth-field">
                  <label htmlFor="instructor">Tên Giảng viên / Người đăng *</label>
                  <div className="auth-input-wrap">
                    <input
                      id="instructor"
                      type="text"
                      value={form.instructor}
                      onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="totalLessons">Số lượng bài học dự kiến</label>
                  <div className="auth-input-wrap">
                    <input
                      id="totalLessons"
                      type="number"
                      min={1}
                      value={form.totalLessons}
                      onChange={(e) => setForm({ ...form, totalLessons: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="password">Mật khẩu khóa học (tùy chọn — để trống nếu công khai)</label>
                <div className="auth-input-wrap">
                  <input
                    id="password"
                    type="text"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
              </div>

              <div className="actions" style={{ marginTop: 16, display: 'flex', gap: 12 }}>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Đang lưu...' : <><i className="fa-solid fa-check" style={{ marginRight: 6 }} />Đăng khóa học</>}
                </button>
                <Link to="/courses" className="btn btn-outline">
                  Hủy bỏ
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
