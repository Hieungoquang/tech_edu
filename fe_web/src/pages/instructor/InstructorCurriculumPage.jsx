import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import CreateLessonModal from '../../components/CreateLessonModal';

const EMPTY_LESSON = {
  title: '',
  orderIndex: 1,
  duration: 20,
  contentType: 'video',
  videoUrl: '',
  pdfUrl: '',
  description: '',
  content: '',
  isPublished: true,
};

export default function InstructorCurriculumPage() {
  const toast = useToast();
  const dialog = useDialog();
  const [searchParams, setSearchParams] = useSearchParams();
  const courseIdParam = searchParams.get('courseId');

  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [lessons, setLessons] = useState([]);

  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit' | null
  const [editingLessonId, setEditingLessonId] = useState(null);
  const [form, setForm] = useState(EMPTY_LESSON);
  const [saving, setSaving] = useState(false);

  const loadCurriculum = useCallback(async (cid) => {
    setLoading(true);
    try {
      const url = cid
        ? `/api/web/instructor/courses/curriculum/${cid}`
        : '/api/web/instructor/courses/curriculum';
      const res = await api.get(url);
      setCourses(res.data?.courses || []);
      setSelectedCourse(res.data?.selectedCourse || null);
      setLessons(res.data?.lessons || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải cấu trúc bài giảng.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCurriculum(courseIdParam);
  }, [courseIdParam, loadCurriculum]);

  const handleSelectCourse = (newCourseId) => {
    if (newCourseId) {
      setSearchParams({ courseId: newCourseId });
    } else {
      setSearchParams({});
    }
  };

  const openCreateModal = () => {
    if (!selectedCourse) {
      toast.warning('Vui lòng chọn một khóa học trước.');
      return;
    }
    setEditingLessonId(null);
    setForm({
      ...EMPTY_LESSON,
      orderIndex: lessons.length + 1,
    });
    setModalMode('create');
  };

  const openEditModal = (lesson) => {
    setEditingLessonId(lesson.id);
    const hasVideo = Boolean(lesson.videoUrl && lesson.videoUrl.trim());
    setForm({
      title: lesson.title || '',
      orderIndex: lesson.orderIndex ?? 1,
      duration: lesson.duration ?? 20,
      contentType: hasVideo ? 'video' : 'theory',
      videoUrl: lesson.videoUrl || '',
      pdfUrl: lesson.pdfUrl || '',
      description: lesson.description || '',
      content: lesson.content || '',
      isPublished: lesson.isPublished !== false,
    });
    setModalMode('edit');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.warning('Vui lòng nhập tên bài học.');
      return;
    }
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      orderIndex: Number(form.orderIndex) || 1,
      duration: Number(form.duration) || 20,
      videoUrl: form.contentType === 'video' ? form.videoUrl.trim() : '',
      pdfUrl: form.pdfUrl.trim(),
      description: form.description,
      content: form.content,
      isPublished: form.isPublished,
    };
    try {
      if (modalMode === 'edit' && editingLessonId) {
        const res = await api.put(`/api/web/instructor/lessons/${editingLessonId}`, payload);
        toast.success(res.data?.message || 'Đã cập nhật bài học!');
      } else {
        const res = await api.post(`/api/web/instructor/courses/${selectedCourse.id}/lessons`, payload);
        toast.success(res.data?.message || 'Đã thêm bài học mới!');
      }
      setModalMode(null);
      await loadCurriculum(selectedCourse?.id);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu bài học.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lesson) => {
    const ok = await dialog.confirm(`Bạn có chắc chắn muốn xóa bài học "${lesson.title}"?`, 'Xóa bài học');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/instructor/lessons/${lesson.id}`);
      toast.success(res.data?.message || 'Đã xóa bài học!');
      await loadCurriculum(selectedCourse?.id);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bài học.');
    }
  };

  const handleMove = async (index, delta) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= lessons.length || !selectedCourse) return;
    const reordered = [...lessons];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    setLessons(reordered);
    try {
      const res = await api.post(`/api/web/instructor/courses/${selectedCourse.id}/lessons/reorder`, {
        lessonIds: reordered.map((l) => l.id),
      });
      if (res.data?.lessons) setLessons(res.data.lessons);
      toast.success('Đã cập nhật thứ tự bài học!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể sắp xếp lại bài học.');
      await loadCurriculum(selectedCourse.id);
    }
  };

  return (
    <InstructorLayout title="Cấu trúc Bài giảng">
      <div className="page-title-wrap">
        <div>
          <h1>Cấu trúc bài giảng &amp; Giáo trình</h1>
          <p>Sắp xếp chương/phần, đính kèm Video, PDF/Slide và nội dung bài học.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {selectedCourse && (
            <Link to={`/courses/${selectedCourse.id}`} className="btn btn-sm btn-outline">
              <i className="fa-solid fa-eye" /> Xem khóa học
            </Link>
          )}
          <button type="button" className="btn btn-sm btn-primary" onClick={openCreateModal} disabled={!selectedCourse}>
            <i className="fa-solid fa-circle-plus" /> Thêm Bài học
          </button>
        </div>
      </div>

      {/* Course Selector */}
      <div className="admin-card" style={{ marginBottom: 20 }}>
        <div className="admin-card-body" style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600, color: 'var(--ink)' }}>Đang chọn khóa học:</span>
            <select
              value={selectedCourse?.id || ''}
              onChange={(e) => handleSelectCourse(e.target.value)}
              style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid var(--line)', fontWeight: 600, minWidth: 260 }}
            >
              {courses.length === 0 && <option value="">Chưa có khóa học nào</option>}
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.totalLessons ?? 0} bài)
                </option>
              ))}
            </select>
          </div>
          {selectedCourse && (
            ((selectedCourse.approvalStatus || 'APPROVED').toUpperCase() === 'PENDING') ? (
              <span className="badge-status pending"><i className="fa-solid fa-clock" /> Khóa học chờ duyệt</span>
            ) : ((selectedCourse.approvalStatus || 'APPROVED').toUpperCase() === 'REJECTED') ? (
              <span className="badge-status" style={{ background: '#fee2e2', color: '#dc2626' }}><i className="fa-solid fa-circle-xmark" /> Bị từ chối</span>
            ) : selectedCourse.isActive ? (
              <span className="badge-status published"><i className="fa-solid fa-eye" /> Đã xuất bản</span>
            ) : (
              <span className="badge-status pending"><i className="fa-solid fa-lock" /> Đang ẩn</span>
            )
          )}
        </div>
      </div>

      {/* Curriculum Lessons List */}
      <div className="curriculum-module">
        <div className="curriculum-module-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <i className="fa-solid fa-book-open" style={{ color: '#111111' }} />
            <span style={{ fontWeight: 700, color: 'var(--ink)' }}>
              {selectedCourse ? selectedCourse.title : 'Giáo trình khóa học'}
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)', fontWeight: 'normal' }}>
              ({lessons.length} bài học)
            </span>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>Đang tải danh sách bài học...</div>
        ) : lessons.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
            Chưa có bài học nào trong giáo trình khóa học này. Hãy bấm <b>+ Thêm Bài học</b> để tạo bài giảng mới!
          </div>
        ) : (
          lessons.map((l, idx) => (
            <div className="curriculum-lesson-item" key={l.id}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <i className={`fa-solid ${l.videoUrl ? 'fa-circle-play' : 'fa-file-lines'}`} style={{ color: '#fb923c' }} />
                <div>
                  <b style={{ fontSize: '0.88rem' }}>
                    {l.orderIndex != null ? `${l.orderIndex}. ` : ''}{l.title}
                  </b>
                  <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                    Thời lượng: {l.duration || 15} phút{l.videoUrl ? ` • ${l.videoUrl}` : ''}
                  </div>
                  {((l.approvalStatus || 'APPROVED').toUpperCase() === 'REJECTED') && l.rejectionReason && (
                    <div style={{ fontSize: '0.74rem', color: '#dc2626', marginTop: 2 }}>
                      Lý do từ chối: {l.rejectionReason}
                    </div>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {((l.approvalStatus || 'APPROVED').toUpperCase() === 'PENDING') ? (
                  <span className="badge-status pending" style={{ fontSize: '0.72rem' }}>
                    <i className="fa-solid fa-clock" /> Chờ duyệt
                  </span>
                ) : ((l.approvalStatus || 'APPROVED').toUpperCase() === 'REJECTED') ? (
                  <span className="badge-status" style={{ background: '#fee2e2', color: '#dc2626', fontSize: '0.72rem' }}>
                    <i className="fa-solid fa-circle-xmark" /> Từ chối
                  </span>
                ) : (
                  <span className="badge-status published" style={{ fontSize: '0.72rem' }}>
                    <i className="fa-solid fa-check" /> Đã duyệt
                  </span>
                )}
                <span className="lesson-type-tag video">
                  <i className={`fa-solid ${l.videoUrl ? 'fa-video' : 'fa-book-open'}`} /> {l.videoUrl ? 'Video' : 'Lý thuyết'}
                </span>
                <button
                  type="button"
                  className="btn-action"
                  title="Di chuyển lên"
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, -1)}
                >
                  <i className="fa-solid fa-arrow-up" />
                </button>
                <button
                  type="button"
                  className="btn-action"
                  title="Di chuyển xuống"
                  disabled={idx === lessons.length - 1}
                  onClick={() => handleMove(idx, 1)}
                >
                  <i className="fa-solid fa-arrow-down" />
                </button>
                <button type="button" className="btn-action edit" title="Sửa bài học" onClick={() => openEditModal(l)}>
                  <i className="fa-solid fa-pen" />
                </button>
                <button type="button" className="btn-action danger" title="Xóa bài học" onClick={() => handleDelete(l)}>
                  <i className="fa-solid fa-trash" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Lesson Modal */}
      {modalMode === 'create' && selectedCourse && (
        <CreateLessonModal
          mode="modal"
          isOpen
          fixedCourseId={selectedCourse.id}
          fixedCourseTitle={selectedCourse.title}
          defaultOrderIndex={lessons.length + 1}
          existingChapters={lessons.map((l) => l.chapterTitle).filter(Boolean)}
          onClose={() => setModalMode(null)}
          onCreated={() => {
            setModalMode(null);
            loadCurriculum(selectedCourse.id);
          }}
        />
      )}

      {/* Edit Lesson Modal */}
      {modalMode === 'edit' && (
        <div className="admin-modal open" style={{ display: 'flex' }} onClick={() => setModalMode(null)}>
          <div className="admin-modal-dialog" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h3>
                <i
                  className={`fa-solid ${modalMode === 'edit' ? 'fa-pen-to-square' : 'fa-file-circle-plus'}`}
                  style={{ color: 'var(--primary)', marginRight: 6 }}
                />
                {modalMode === 'edit' ? 'Chỉnh sửa bài học' : 'Thêm bài học mới'}
              </h3>
              <button type="button" className="btn-action" onClick={() => setModalMode(null)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14, maxHeight: '72vh', overflowY: 'auto' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Tên bài học *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="VD: 1.1 Cài đặt môi trường & Khởi tạo dự án"
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Thứ tự bài (Index)</label>
                    <input
                      type="number"
                      min={1}
                      value={form.orderIndex}
                      onChange={(e) => setForm({ ...form, orderIndex: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Thời lượng (phút)</label>
                    <input
                      type="number"
                      min={1}
                      value={form.duration}
                      onChange={(e) => setForm({ ...form, duration: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Hình thức bài học</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, background: '#fff', padding: '8px 12px', border: '1.5px solid #cbd5e1', borderRadius: 8 }}>
                      <input
                        type="radio"
                        checked={form.contentType === 'theory'}
                        onChange={() => setForm({ ...form, contentType: 'theory', videoUrl: '' })}
                      />
                      <span><i className="fa-solid fa-book-open" style={{ color: '#111111', marginRight: 4 }} /> Chỉ có lý thuyết</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, background: '#fff', padding: '8px 12px', border: '1.5px solid #cbd5e1', borderRadius: 8 }}>
                      <input
                        type="radio"
                        checked={form.contentType === 'video'}
                        onChange={() => setForm({ ...form, contentType: 'video' })}
                      />
                      <span><i className="fa-solid fa-video" style={{ color: '#fb923c', marginRight: 4 }} /> Có video bài giảng</span>
                    </label>
                  </div>

                  {form.contentType === 'video' && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Video URL (YouTube / Link trực tiếp)</label>
                      <input
                        type="text"
                        value={form.videoUrl}
                        onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                        placeholder="https://youtube.com/watch?v=..."
                        style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Slide / Tài liệu PDF URL (tùy chọn)</label>
                  <input
                    type="text"
                    value={form.pdfUrl}
                    onChange={(e) => setForm({ ...form, pdfUrl: e.target.value })}
                    placeholder="https://..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Nội dung chi tiết (HTML / Text)</label>
                  <textarea
                    rows={6}
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    placeholder="Nhập nội dung lý thuyết bài giảng..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', lineHeight: 1.6, boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ padding: '14px 22px', background: '#fff7ed', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setModalMode(null)}>Đóng</button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={saving}>
                  {saving ? 'Đang lưu...' : modalMode === 'edit' ? 'Lưu thay đổi' : 'Lưu bài học'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InstructorLayout>
  );
}
