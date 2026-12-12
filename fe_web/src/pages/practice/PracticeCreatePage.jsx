import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function PracticeCreatePage() {
  const { isInstructor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    questionText: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctAnswer: 'A',
    category: 'Microsoft Word',
    difficulty: 1,
    points: 1,
    explanation: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.questionText.trim()) {
      toast.warning('Vui lòng nhập nội dung câu hỏi.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/api/web/practice/create', {
        ...form,
        difficulty: Number(form.difficulty),
        points: Number(form.points) || 1,
      });
      if (res.data?.success) {
        toast.success(res.data.message || 'Tạo câu hỏi trắc nghiệm thành công!');
        navigate('/practice');
      } else {
        toast.error(res.data?.error || 'Không thể tạo câu hỏi.');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi tạo câu hỏi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isInstructor) {
    return (
      <MainLayout>
        <main className="section" style={{ paddingTop: 40 }}>
          <div className="container" style={{ maxWidth: 640, textAlign: 'center' }}>
            <div className="card" style={{ padding: 36 }}>
              <h2 style={{ color: '#111111' }}>Không có quyền truy cập</h2>
              <p style={{ color: '#527a9a' }}>Chỉ Giảng viên hoặc Quản trị viên mới có thể tạo câu hỏi trắc nghiệm.</p>
              <Link to="/practice" className="btn btn-primary">Quay lại Luyện tập</Link>
            </div>
          </div>
        </main>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 24 }}>
        <div className="container" style={{ maxWidth: 760 }}>
          <div className="card" style={{ padding: '36px 32px' }}>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 20px' }}>
              Đăng câu hỏi trắc nghiệm mới
            </h2>

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="auth-field">
                <label htmlFor="questionText">Nội dung câu hỏi</label>
                <textarea
                  id="questionText"
                  name="questionText"
                  className="textarea"
                  rows={3}
                  value={form.questionText}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="optionA">Đáp án A</label>
                <input id="optionA" name="optionA" type="text" value={form.optionA} onChange={handleChange} required />
              </div>

              <div className="auth-field">
                <label htmlFor="optionB">Đáp án B</label>
                <input id="optionB" name="optionB" type="text" value={form.optionB} onChange={handleChange} required />
              </div>

              <div className="auth-field">
                <label htmlFor="optionC">Đáp án C</label>
                <input id="optionC" name="optionC" type="text" value={form.optionC} onChange={handleChange} required />
              </div>

              <div className="auth-field">
                <label htmlFor="optionD">Đáp án D</label>
                <input id="optionD" name="optionD" type="text" value={form.optionD} onChange={handleChange} required />
              </div>

              <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
                <div className="auth-field">
                  <label htmlFor="correctAnswer">Đáp án đúng</label>
                  <select id="correctAnswer" name="correctAnswer" className="select" style={{ width: '100%' }} value={form.correctAnswer} onChange={handleChange}>
                    <option value="A">Đáp án A</option>
                    <option value="B">Đáp án B</option>
                    <option value="C">Đáp án C</option>
                    <option value="D">Đáp án D</option>
                  </select>
                </div>

                <div className="auth-field">
                  <label htmlFor="category">Danh mục</label>
                  <select id="category" name="category" className="select" style={{ width: '100%' }} value={form.category} onChange={handleChange}>
                    <option value="Microsoft Word">Microsoft Word</option>
                    <option value="Microsoft Excel">Microsoft Excel</option>
                    <option value="Microsoft PowerPoint">Microsoft PowerPoint</option>
                    <option value="Tin học cơ bản">Tin học cơ bản</option>
                    <option value="Tin học nâng cao">Tin học nâng cao</option>
                    <option value="Lập trình & CNTT">Lập trình &amp; CNTT</option>
                  </select>
                </div>

                <div className="auth-field">
                  <label htmlFor="difficulty">Độ khó</label>
                  <select id="difficulty" name="difficulty" className="select" style={{ width: '100%' }} value={form.difficulty} onChange={handleChange}>
                    <option value={1}>Cơ bản (Dễ)</option>
                    <option value={2}>Trung bình</option>
                    <option value={3}>Nâng cao (Khó)</option>
                  </select>
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="explanation">Lời giải thích chi tiết (AI / Giảng viên)</label>
                <textarea
                  id="explanation"
                  name="explanation"
                  className="textarea"
                  rows={3}
                  value={form.explanation}
                  onChange={handleChange}
                />
              </div>

              <div className="actions" style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Đang lưu...' : <><i className="fa-solid fa-check" /> Đăng câu hỏi trắc nghiệm</>}
                </button>
                <Link to="/practice" className="btn btn-outline">Hủy bỏ</Link>
              </div>
            </form>
          </div>
        </div>
      </main>
    </MainLayout>
  );
}
