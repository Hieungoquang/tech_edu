import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import CreateLessonModal from '../../components/CreateLessonModal';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function LessonCreatePage() {
  const { isInstructor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialCourseId = searchParams.get('courseId') || '';
  const editLessonId = searchParams.get('lessonId') || '';
  const isEditMode = Boolean(editLessonId);

  const [initialLesson, setInitialLesson] = useState(null);
  const [existingChapters, setExistingChapters] = useState([]);
  const [courseTitle, setCourseTitle] = useState('');
  const [defaultOrderIndex, setDefaultOrderIndex] = useState(1);
  const [loadingLesson, setLoadingLesson] = useState(isEditMode);

  const backUrl = initialCourseId
    ? editLessonId
      ? `/courses/lesson?courseId=${initialCourseId}&lessonId=${editLessonId}`
      : `/courses/lesson?courseId=${initialCourseId}`
    : '/courses';

  useEffect(() => {
    if (!editLessonId) {
      setInitialLesson(null);
      setLoadingLesson(false);
      if (initialCourseId) {
        api
          .get(`/api/web/courses/${initialCourseId}`)
          .then((res) => {
            const list = res.data?.lessons || [];
            setCourseTitle(res.data?.course?.title || '');
            setExistingChapters(list.map((item) => item.chapterTitle).filter(Boolean));
            const maxOrder = list.reduce((m, item) => Math.max(m, Number(item.orderIndex) || 0), 0);
            setDefaultOrderIndex(maxOrder + 1);
          })
          .catch(() => {});
      }
      return;
    }
    let cancelled = false;
    setLoadingLesson(true);
    api
      .get(`/api/web/lessons/${editLessonId}`)
      .then((res) => {
        if (cancelled) return;
        const l = res.data?.lesson || null;
        setInitialLesson(l);
        setCourseTitle(res.data?.course?.title || '');
        const list = res.data?.lessons || [];
        setExistingChapters(list.map((item) => item.chapterTitle).filter(Boolean));
      })
      .catch((err) => {
        if (cancelled) return;
        toast.error(err.response?.data?.error || 'Không thể tải thông tin bài giảng để chỉnh sửa.');
      })
      .finally(() => {
        if (!cancelled) setLoadingLesson(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editLessonId, toast]);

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
      <div className="section" style={{ paddingTop: 24, paddingBottom: 48 }}>
        <div className="container" style={{ maxWidth: 780 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#527a9a' }}>
              <Link to={backUrl} style={{ color: '#527a9a', textDecoration: 'none' }}>Khóa học</Link>
              <span style={{ margin: '0 6px' }}>/</span>
              <span style={{ color: '#fb923c' }}>{isEditMode ? 'Chỉnh sửa bài giảng' : 'Thêm bài giảng'}</span>
            </div>
            <Link to={backUrl} className="btn btn-outline btn-sm">
              <i className="fa-solid fa-arrow-left" /> Quay lại
            </Link>
          </div>

          {loadingLesson ? (
            <div style={{ background: '#fff', borderRadius: 18, border: '1px solid #e5e7eb', padding: 48, textAlign: 'center', color: '#64748b' }}>
              Đang tải thông tin bài giảng...
            </div>
          ) : (
            <CreateLessonModal
              mode="page"
              isOpen
              fixedCourseId={initialLesson?.courseId ? String(initialLesson.courseId) : initialCourseId}
              fixedCourseTitle={courseTitle}
              defaultOrderIndex={defaultOrderIndex}
              existingChapters={existingChapters}
              initialLesson={initialLesson}
              onClose={() => navigate(backUrl)}
              onCreated={(saved) => {
                if (saved?.id) {
                  navigate(`/courses/lesson?courseId=${saved.courseId}&lessonId=${saved.id}`);
                } else {
                  navigate(backUrl);
                }
              }}
            />
          )}
        </div>
      </div>
    </MainLayout>
  );
}
