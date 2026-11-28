import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function LessonCreatePage() {
  const { isInstructor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialCourseId = searchParams.get('courseId') || '';

  const [courses, setCourses] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    courseId: initialCourseId,
    title: '',
    description: '',
    content: '',
    orderIndex: 1,
    duration: 15,
    videoUrl: '',
    pdfUrl: '',
    exerciseType: 'none', // quiz | practice | both | none
    practiceCompiler: 'excel',
    practiceInstructions: '',
    selectedDocumentUrl: '',
  });

  const [contentFile, setContentFile] = useState(null);
  const [quizFile, setQuizFile] = useState(null);
  const [practiceFile, setPracticeFile] = useState(null);

  useEffect(() => {
    if (!isInstructor) return;
    (async () => {
      try {
        const res = await api.get('/api/web/lessons/create-meta');
        const list = res.data?.courses || [];
        setCourses(list);
        setDocuments(res.data?.documents || []);
        if (!initialCourseId && list.length > 0) {
          setForm((prev) => ({ ...prev, courseId: String(list[0].id) }));
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải danh sách khóa học.');
      } finally {
        setLoadingMeta(false);
      }
    })();
  }, [isInstructor, initialCourseId, toast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.courseId || !form.title.trim()) {
      toast.error('Vui lòng chọn khóa học và nhập tiêu đề bài học.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('courseId', form.courseId);
      fd.append('title', form.title.trim());
      fd.append('description', form.description);
      fd.append('content', form.content);
      fd.append('orderIndex', String(form.orderIndex || 1));
      fd.append('duration', String(form.duration || 15));
      if (form.videoUrl.trim()) fd.append('videoUrl', form.videoUrl.trim());
      if (form.pdfUrl.trim()) fd.append('pdfUrl', form.pdfUrl.trim());

      if (contentFile) fd.append('contentFile', contentFile);

      if (form.exerciseType === 'quiz' || form.exerciseType === 'both') {
        if (quizFile) fd.append('quizFile', quizFile);
      }

      if (form.exerciseType === 'practice' || form.exerciseType === 'both') {
        fd.append('practiceCompiler', form.practiceCompiler);
        if (form.practiceInstructions.trim()) fd.append('practiceInstructions', form.practiceInstructions.trim());
        if (practiceFile) fd.append('practiceFile', practiceFile);
        else if (form.selectedDocumentUrl) fd.append('selectedDocumentUrl', form.selectedDocumentUrl);
      }

      const res = await api.post('/api/web/lessons/create', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || 'Tạo bài học thành công!');
      const created = res.data?.lesson;
      if (created?.id) {
        navigate(`/courses/lesson?courseId=${created.courseId}&lessonId=${created.id}`);
      } else {
        navigate(`/courses/lesson?courseId=${form.courseId}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi tạo bài học.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isInstructor) {
    return (
      <MainLayout>
        <div className="container" style={{ padding: '60px 16px', textAlign: 'center' }}>
          <h2>Bạn không có quyền truy cập trang này</h2>
          <Link to="/courses" className="btn btn-primary">
            Quay lại khóa học
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="section" style={{ paddingTop: 24 }}>
        <div className="container" style={{ maxWidth: 800 }}>
          <div className="card" style={{ padding: '32px 28px' }}>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 20px' }}>
              <i className="fa-solid fa-file-circle-plus" style={{ color: '#0ea5e9', marginRight: 8 }} />
              Đăng bài học mới
            </h2>

            {loadingMeta ? (
              <p style={{ color: 'var(--muted)' }}>Đang tải dữ liệu...</p>
            ) : (
              <form onSubmit={handleSubmit} className="auth-form">
                <div className="auth-field">
                  <label htmlFor="courseId">Thuộc khóa học *</label>
                  <select
                    id="courseId"
                    className="select"
                    style={{ width: '100%' }}
                    value={form.courseId}
                    onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                    required
                  >
                    <option value="" disabled>
                      -- Chọn khóa học --
                    </option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="auth-field">
                  <label htmlFor="title">Tiêu đề bài học *</label>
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
                  <label htmlFor="description">Tóm tắt & Mục tiêu bài học</label>
                  <div className="auth-input-wrap">
                    <textarea
                      id="description"
                      className="textarea"
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="content">Nội dung chi tiết bài học (hỗ trợ HTML)</label>
                  <div className="auth-input-wrap">
                    <textarea
                      id="content"
                      className="textarea"
                      rows={6}
                      value={form.content}
                      onChange={(e) => setForm({ ...form, content: e.target.value })}
                    />
                  </div>
                  <div style={{ marginTop: 8, fontSize: 13, color: 'var(--muted)' }}>
                    Hoặc tải lên file bài giảng (.docx, .pdf, .txt) để tự động trích xuất nội dung:{' '}
                    <input type="file" accept=".docx,.doc,.pdf,.txt,.md" onChange={(e) => setContentFile(e.target.files?.[0] || null)} />
                  </div>
                </div>

                <div className="form-grid">
                  <div className="auth-field">
                    <label htmlFor="orderIndex">Thứ tự bài học</label>
                    <div className="auth-input-wrap">
                      <input
                        id="orderIndex"
                        type="number"
                        min={1}
                        value={form.orderIndex}
                        onChange={(e) => setForm({ ...form, orderIndex: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="auth-field">
                    <label htmlFor="duration">Thời lượng (phút)</label>
                    <div className="auth-input-wrap">
                      <input
                        id="duration"
                        type="number"
                        min={1}
                        value={form.duration}
                        onChange={(e) => setForm({ ...form, duration: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="auth-field">
                    <label htmlFor="videoUrl">Link Video (YouTube / MP4)</label>
                    <div className="auth-input-wrap">
                      <input
                        id="videoUrl"
                        type="text"
                        value={form.videoUrl}
                        onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="auth-field">
                    <label htmlFor="pdfUrl">Link tài liệu PDF (tùy chọn)</label>
                    <div className="auth-input-wrap">
                      <input
                        id="pdfUrl"
                        type="text"
                        value={form.pdfUrl}
                        onChange={(e) => setForm({ ...form, pdfUrl: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Exercise attachment */}
                <div className="auth-field">
                  <label style={{ fontWeight: 700, marginBottom: 8 }}>Bài tập đính kèm</label>
                  <div style={{ background: '#f0f7ff', border: '1px solid var(--line)', borderRadius: 10, padding: 14 }}>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                      {[
                        { v: 'none', l: 'Không có bài tập' },
                        { v: 'quiz', l: 'Trắc nghiệm' },
                        { v: 'practice', l: 'Thực hành Office' },
                        { v: 'both', l: 'Cả hai' },
                      ].map((opt) => (
                        <label
                          key={opt.v}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            background: '#fff',
                            padding: '6px 12px',
                            borderRadius: 8,
                            border: '1px solid #cbd5e1',
                            cursor: 'pointer',
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                        >
                          <input
                            type="radio"
                            name="exerciseType"
                            value={opt.v}
                            checked={form.exerciseType === opt.v}
                            onChange={() => setForm({ ...form, exerciseType: opt.v })}
                          />
                          {opt.l}
                        </label>
                      ))}
                    </div>

                    {(form.exerciseType === 'quiz' || form.exerciseType === 'both') && (
                      <div style={{ marginBottom: 12, padding: 12, background: '#fff', borderRadius: 8, border: '1px dashed #cbd5e1' }}>
                        <label style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>
                          File câu hỏi trắc nghiệm (.txt, .docx, .xlsx, .csv, .json)
                        </label>
                        <input
                          type="file"
                          accept=".txt,.csv,.docx,.xlsx,.doc,.json"
                          onChange={(e) => setQuizFile(e.target.files?.[0] || null)}
                        />
                      </div>
                    )}

                    {(form.exerciseType === 'practice' || form.exerciseType === 'both') && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 12, background: '#fff', borderRadius: 8, border: '1px solid #dbeafe' }}>
                        <select
                          value={form.practiceCompiler}
                          onChange={(e) => setForm({ ...form, practiceCompiler: e.target.value })}
                          className="select"
                        >
                          <option value="excel">Thực hành Excel (.xlsx)</option>
                          <option value="word">Thực hành Word (.docx)</option>
                          <option value="powerpoint">Thực hành PowerPoint (.pptx)</option>
                        </select>
                        <textarea
                          rows={3}
                          placeholder="Nhập yêu cầu bài tập thực hành..."
                          value={form.practiceInstructions}
                          onChange={(e) => setForm({ ...form, practiceInstructions: e.target.value })}
                          className="textarea"
                        />
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                            Tải file dữ liệu mẫu từ máy tính:
                          </label>
                          <input type="file" onChange={(e) => setPracticeFile(e.target.files?.[0] || null)} />
                        </div>
                        {documents.length > 0 && (
                          <div>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                              Hoặc chọn từ thư viện tài liệu:
                            </label>
                            <select
                              value={form.selectedDocumentUrl}
                              onChange={(e) => setForm({ ...form, selectedDocumentUrl: e.target.value })}
                              className="select"
                              style={{ width: '100%' }}
                            >
                              <option value="">-- Không chọn --</option>
                              {documents.map((doc) => (
                                <option key={doc.id} value={doc.filePath}>
                                  {doc.title} {doc.fileName ? `(${doc.fileName})` : ''}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="actions" style={{ marginTop: 18, display: 'flex', gap: 12 }}>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Đang lưu...' : <><i className="fa-solid fa-check" style={{ marginRight: 6 }} />Đăng bài học</>}
                  </button>
                  <Link to={form.courseId ? `/courses/lesson?courseId=${form.courseId}` : '/courses'} className="btn btn-outline">
                    Hủy bỏ
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
