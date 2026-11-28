import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import AiChatWidget from '../../components/AiChatWidget';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

function getVideoEmbedInfo(url) {
  if (!url) return null;
  const trimmed = url.trim();
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  if (ytMatch) {
    return { type: 'youtube', src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0` };
  }
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(trimmed)) {
    return { type: 'video', src: trimmed };
  }
  return { type: 'iframe', src: trimmed };
}

function formatLessonHeading(lesson) {
  if (!lesson?.title) return 'Bài học';
  const lower = lesson.title.toLowerCase();
  if (lower.startsWith('bài') || lower.startsWith('lesson')) return lesson.title;
  return `Bài ${lesson.orderIndex || 1}: ${lesson.title}`;
}

export default function LessonPlayerPage() {
  const { courseId: paramCourseId, lessonId: paramLessonId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isInstructor } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const resolvedCourseId = paramCourseId || searchParams.get('courseId');
  const resolvedLessonId = paramLessonId || searchParams.get('lessonId');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [videoSize, setVideoSize] = useState('medium');
  const [activeTab, setActiveTab] = useState('content'); // content | comments | notes

  // Password gate
  const [passwordInput, setPasswordInput] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  // Completing
  const [completing, setCompleting] = useState(false);

  // Quiz & Practice
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [practiceFile, setPracticeFile] = useState(null);
  const [gradingPractice, setGradingPractice] = useState(false);
  const [practiceResult, setPracticeResult] = useState(null);

  // Comments
  const [comments, setComments] = useState([]);
  const [commentsTotal, setCommentsTotal] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Notes
  const [notes, setNotes] = useState([]);
  const [newNote, setNewNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Load /css/lesson.css
  useEffect(() => {
    const id = 'techedu-lesson-css';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = '/css/lesson.css';
      document.head.appendChild(link);
    }
  }, []);

  const loadLessonData = useCallback(async () => {
    setLoading(true);
    try {
      let url = '/api/web/courses';
      if (resolvedCourseId && resolvedLessonId) {
        url = `/api/web/courses/${resolvedCourseId}/lessons/${resolvedLessonId}`;
      } else if (resolvedLessonId) {
        url = `/api/web/lessons/${resolvedLessonId}`;
      } else if (resolvedCourseId) {
        url = `/api/web/courses/${resolvedCourseId}/lessons`;
      } else {
        navigate('/courses', { replace: true });
        return;
      }
      const res = await api.get(url);
      setData(res.data);
      setQuizAnswers({});
      setQuizResult(null);
      setPracticeFile(null);
      setPracticeResult(null);
    } catch (err) {
      if (err.response?.status !== 401) {
        toast.error(err.response?.data?.error || 'Không thể tải nội dung bài học.');
      }
    } finally {
      setLoading(false);
    }
  }, [resolvedCourseId, resolvedLessonId, navigate, toast]);

  useEffect(() => {
    loadLessonData();
  }, [loadLessonData]);

  const currentLessonId = data?.lesson?.id;
  const currentCourseId = data?.course?.id;

  const fetchComments = useCallback(async () => {
    if (!currentLessonId) return;
    try {
      const res = await api.get(`/api/lesson-comments/lesson/${currentLessonId}`);
      setComments(res.data?.comments || []);
      setCommentsTotal(res.data?.totalCount || 0);
    } catch {
      // ignore
    }
  }, [currentLessonId]);

  const fetchNotes = useCallback(async () => {
    if (!currentLessonId || !user) return;
    try {
      const res = await api.get('/api/lesson-notes', { params: { lessonId: currentLessonId } });
      setNotes(res.data?.notes || []);
    } catch {
      // ignore
    }
  }, [currentLessonId, user]);

  useEffect(() => {
    if (currentLessonId) {
      fetchComments();
      fetchNotes();
    }
  }, [currentLessonId, fetchComments, fetchNotes]);

  const goToLesson = (cId, lId) => {
    setSidebarOpen(false);
    navigate(`/courses/lesson?courseId=${cId}&lessonId=${lId}`);
  };

  const handleUnlockCourse = async (e) => {
    e.preventDefault();
    if (!currentCourseId) return;
    setUnlocking(true);
    try {
      await api.post(`/api/web/courses/${currentCourseId}/verify-password`, { password: passwordInput });
      toast.success('Mở khóa khóa học thành công!');
      setPasswordInput('');
      loadLessonData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Mật khẩu không chính xác!');
    } finally {
      setUnlocking(false);
    }
  };

  const handleCompleteLesson = async (goNext = false) => {
    if (!currentLessonId) return;
    setCompleting(true);
    try {
      const res = await api.post(`/api/web/lessons/${currentLessonId}/complete`);
      const d = res.data;
      toast.success(d?.message || 'Đã hoàn thành bài học!');
      if (d?.newBadges?.length > 0) {
        toast.info(`Bạn vừa nhận huy hiệu mới: ${d.newBadges.join(', ')}`);
      }
      if (goNext && d?.nextLesson?.id) {
        goToLesson(currentCourseId, d.nextLesson.id);
      } else {
        loadLessonData();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể đánh dấu hoàn thành.');
    } finally {
      setCompleting(false);
    }
  };

  const handleSubmitQuiz = (e) => {
    e.preventDefault();
    const questions = data?.linkedQuestions || [];
    if (questions.length === 0) return;

    let correct = 0;
    questions.forEach((q) => {
      const chosen = (quizAnswers[q.id] || '').toUpperCase();
      const expected = (q.correctAnswer || '').trim().toUpperCase();
      if (chosen && chosen === expected) correct++;
    });

    const percent = Math.round((correct * 100) / questions.length);
    const passed = percent >= 70;
    setQuizResult({ correct, total: questions.length, percent, passed });
    if (passed) {
      toast.success(`Tuyệt vời! Bạn đạt ${correct}/${questions.length} (${percent}%).`);
      if (!data?.isCompleted) {
        handleCompleteLesson(false);
      }
    } else {
      toast.warning(`Bạn đạt ${correct}/${questions.length} (${percent}%). Cần đạt ≥ 70% để vượt qua.`);
    }
  };

  const handleEvaluatePractice = async () => {
    if (!practiceFile || !currentLessonId) {
      toast.warning('Vui lòng chọn file bài làm trước khi nộp.');
      return;
    }
    setGradingPractice(true);
    try {
      const formData = new FormData();
      formData.append('practiceFile', practiceFile);
      formData.append('lessonId', currentLessonId);
      const res = await api.post('/lessons/evaluate-practice', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPracticeResult(res.data);
      if (res.data?.passed) {
        toast.success(`Đạt yêu cầu! Điểm thực hành: ${res.data.score}/100`);
        if (!data?.isCompleted) {
          handleCompleteLesson(false);
        }
      } else if (res.data?.success) {
        toast.warning(`Điểm thực hành: ${res.data.score}/100. Hãy xem chi tiết nhận xét để cải thiện.`);
      } else {
        toast.error(res.data?.message || 'Không thể chấm bài thực hành.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lỗi thẩm định bài thực hành.');
    } finally {
      setGradingPractice(false);
    }
  };

  // Comments actions
  const handlePostComment = async (e, parentId = null) => {
    e.preventDefault();
    const content = (parentId ? replyText : newComment).trim();
    if (!content || !currentLessonId) return;
    setPostingComment(true);
    try {
      await api.post(`/api/lesson-comments/lesson/${currentLessonId}`, { content, parentId });
      if (parentId) {
        setReplyText('');
        setReplyingTo(null);
      } else {
        setNewComment('');
      }
      fetchComments();
      toast.success('Đã gửi bình luận!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thể gửi bình luận.');
    } finally {
      setPostingComment(false);
    }
  };

  const handleToggleLike = async (commentId) => {
    try {
      await api.post(`/api/lesson-comments/${commentId}/like`);
      fetchComments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Vui lòng đăng nhập để thích bình luận.');
    }
  };

  const handleDeleteComment = async (commentId) => {
    const ok = await dialog.confirm('Bạn có chắc muốn xóa bình luận này?', 'Xóa bình luận');
    if (!ok) return;
    try {
      await api.delete(`/api/lesson-comments/${commentId}`);
      fetchComments();
      toast.success('Đã xóa bình luận.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thể xóa bình luận.');
    }
  };

  // Notes actions
  const handleCreateNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !currentLessonId) return;
    setSavingNote(true);
    try {
      await api.post('/api/lesson-notes', {
        lessonId: currentLessonId,
        courseId: currentCourseId,
        content: newNote.trim(),
      });
      setNewNote('');
      fetchNotes();
      toast.success('Đã lưu ghi chú!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu ghi chú.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleUpdateNote = async (noteId) => {
    if (!editingNoteText.trim()) return;
    try {
      await api.put(`/api/lesson-notes/${noteId}`, { content: editingNoteText.trim() });
      setEditingNoteId(null);
      setEditingNoteText('');
      fetchNotes();
      toast.success('Đã cập nhật ghi chú!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật ghi chú.');
    }
  };

  const handleDeleteNote = async (noteId) => {
    const ok = await dialog.confirm('Xóa ghi chú cá nhân này?', 'Xóa ghi chú');
    if (!ok) return;
    try {
      await api.delete(`/api/lesson-notes/${noteId}`);
      fetchNotes();
      toast.success('Đã xóa ghi chú.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa ghi chú.');
    }
  };

  const handleDeleteCurrentLesson = async () => {
    if (!currentLessonId) return;
    const ok = await dialog.confirm('Bạn có chắc chắn muốn xóa bài học này?', 'Xóa bài học');
    if (!ok) return;
    try {
      await api.delete(`/api/web/lessons/${currentLessonId}`);
      toast.success('Đã xóa bài học!');
      navigate(`/courses/lesson?courseId=${currentCourseId}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa bài học.');
    }
  };

  if (loading) {
    return (
      <MainLayout hideAi>
        <div style={{ padding: '80px 20px', textAlign: 'center', color: 'var(--muted)' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 30, color: '#0ea5e9', marginBottom: 12 }} />
          <p>Đang tải bài học...</p>
        </div>
      </MainLayout>
    );
  }

  if (!data?.course) {
    return (
      <MainLayout hideAi>
        <div className="container" style={{ padding: '60px 20px', textAlign: 'center' }}>
          <h2>Không tìm thấy khóa học hoặc bài học</h2>
          <Link to="/courses" className="btn btn-primary" style={{ marginTop: 12 }}>
            <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} />
            Danh sách khóa học
          </Link>
        </div>
      </MainLayout>
    );
  }

  const {
    course,
    lesson,
    lessons = [],
    prevLesson,
    nextLesson,
    isLastLesson,
    isCompleted,
    completedLessonIds = [],
    completedLessonsCount = 0,
    totalLessonsCount = 0,
    courseProgressPercent = 0,
    requirePassword,
    hasQuiz,
    hasPractice,
    hasExercise,
    linkedQuestions = [],
    canClaimCertificate,
  } = data;

  const completedSet = new Set(completedLessonIds);
  const filteredLessons = lessons.filter((l) =>
    !sidebarSearch.trim() || (l.title || '').toLowerCase().includes(sidebarSearch.trim().toLowerCase())
  );
  const videoEmbed = getVideoEmbedInfo(lesson?.videoUrl);
  const videoMaxWidth = videoSize === 'small' ? 620 : videoSize === 'medium' ? 780 : '100%';

  return (
    <MainLayout hideAi>
      {/* Sub-bar */}
      <div className="lesson-subbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="w3-mobile-sidebar-toggle"
            onClick={() => setSidebarOpen((o) => !o)}
          >
            <i className="fa-solid fa-bars-staggered" /> Giáo trình
          </button>

          <div className="lesson-breadcrumb">
            <Link to="/">
              <i className="fa-solid fa-house" /> Trang chủ
            </Link>
            <span className="separator">/</span>
            <Link to={`/courses?previewId=${course.id}`}>{course.title}</Link>
            {lesson && (
              <>
                <span className="separator">/</span>
                <span className="current-title">{formatLessonHeading(lesson)}</span>
              </>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {isInstructor && (
            <>
              <Link
                to={`/lessons/create?courseId=${course.id}`}
                className="btn btn-sm btn-primary"
                style={{ fontSize: 12.5, padding: '5px 12px', textDecoration: 'none' }}
              >
                <i className="fa-solid fa-plus" /> Thêm bài học
              </Link>
              {lesson && (
                <button
                  type="button"
                  onClick={handleDeleteCurrentLesson}
                  className="btn btn-sm"
                  style={{
                    background: '#fee2e2',
                    color: '#dc2626',
                    border: '1px solid #fca5a5',
                    fontSize: 12.5,
                    padding: '5px 10px',
                    borderRadius: 6,
                    cursor: 'pointer',
                  }}
                >
                  <i className="fa-solid fa-trash" /> Xóa bài
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Password Gate */}
      {requirePassword ? (
        <div style={{ maxWidth: 460, margin: '60px auto', padding: 28, background: '#fff', borderRadius: 16, border: '1px solid #dbeafe', boxShadow: '0 10px 30px rgba(15,23,42,0.08)', textAlign: 'center' }}>
          <div style={{ fontSize: 42, color: '#f59e0b', marginBottom: 12 }}>
            <i className="fa-solid fa-lock" />
          </div>
          <h2 style={{ margin: '0 0 8px', color: '#0c4a6e' }}>Khóa học có mật khẩu bảo vệ</h2>
          <p style={{ color: '#527a9a', fontSize: 14, marginBottom: 20 }}>
            Nhập mật khẩu để truy cập nội dung khóa học <strong>{course.title}</strong>.
          </p>
          <form onSubmit={handleUnlockCourse}>
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Nhập mật khẩu khóa học..."
              required
              style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #cbd5e1', marginBottom: 14, boxSizing: 'border-box' }}
            />
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
              <Link to="/courses" className="btn btn-outline">
                Quay lại
              </Link>
              <button type="submit" className="btn btn-primary" disabled={unlocking}>
                {unlocking ? 'Đang kiểm tra...' : 'Mở khóa ngay'}
              </button>
            </div>
          </form>
        </div>
      ) : lessons.length === 0 ? (
        <div style={{ padding: '60px 20px', textAlign: 'center', minHeight: '55vh' }}>
          <div style={{ fontSize: 64, marginBottom: 16, color: '#0284c7' }}>
            <i className="fa-solid fa-book-open" />
          </div>
          <h2 style={{ color: '#0c4a6e' }}>Khóa học chưa có bài giảng</h2>
          <p style={{ color: '#527a9a', marginBottom: 24 }}>Khóa học này hiện đang được biên soạn bài học.</p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
            <Link to="/courses" className="btn btn-outline">
              <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} />
              Danh sách khóa học
            </Link>
            {isInstructor && (
              <Link to={`/lessons/create?courseId=${course.id}`} className="btn btn-primary">
                + Đăng bài học mới
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="w3-tutorial-layout">
          {/* LEFT SIDEBAR */}
          <aside className={`w3-sidebar-menu${sidebarOpen ? ' open' : ''}`} id="lessonSidebarMenu">
            <div className="w3-sidebar-header">
              <div className="w3-sidebar-title">
                <span>{course.title}</span>
                <span style={{ fontSize: 12, color: '#0284c7', fontWeight: 800 }}>{courseProgressPercent}%</span>
              </div>
              <div className="w3-progress-wrap">
                <div className="w3-progress-info">
                  <span>Tiến độ học</span>
                  <span>
                    <strong>{completedLessonsCount}</strong>/{totalLessonsCount} bài
                  </span>
                </div>
                <div className="w3-progress-bar">
                  <div className="w3-progress-fill" style={{ width: `${courseProgressPercent}%` }} />
                </div>
              </div>
            </div>

            <div className="w3-sidebar-search">
              <input
                type="text"
                placeholder="Tìm bài học..."
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
              />
            </div>

            <ul className="w3-sidebar-list">
              {filteredLessons.map((item, idx) => {
                const isActive = lesson && lesson.id === item.id;
                const done = completedSet.has(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => goToLesson(course.id, item.id)}
                      className={`w3-lesson-link${isActive ? ' active' : done ? ' completed' : ''}`}
                      style={{ width: '100%', textAlign: 'left', border: 'none', background: isActive ? undefined : 'transparent', cursor: 'pointer' }}
                    >
                      <div className="w3-lesson-num">
                        {done ? <i className="fa-solid fa-check" style={{ fontSize: 10.5 }} /> : idx + 1}
                      </div>
                      <span className="w3-lesson-text">{item.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* MAIN CONTENT */}
          <main className="w3-main-article">
            {lesson && (
              <>
                {/* Top Nav */}
                <div className="w3-nav-btn-group">
                  {prevLesson ? (
                    <button type="button" className="w3-btn-prev" onClick={() => goToLesson(course.id, prevLesson.id)}>
                      <i className="fa-solid fa-chevron-left" style={{ marginRight: 6 }} />
                      Bài trước
                    </button>
                  ) : (
                    <button type="button" className="w3-btn-prev disabled" disabled>
                      <i className="fa-solid fa-chevron-left" style={{ marginRight: 6 }} />
                      Bài trước
                    </button>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {isCompleted ? (
                      <span className="w3-status-badge completed">
                        <i className="fa-solid fa-circle-check" /> Đã hoàn thành
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCompleteLesson(false)}
                        disabled={completing}
                        className="btn btn-sm btn-primary"
                        style={{ borderRadius: 999, padding: '6px 14px', fontSize: 13 }}
                      >
                        <i className="fa-solid fa-check" /> {completing ? 'Đang lưu...' : 'Đánh dấu hoàn thành'}
                      </button>
                    )}
                  </div>

                  <div>
                    {nextLesson ? (
                      <button
                        type="button"
                        className="w3-btn-next"
                        onClick={() => (isCompleted ? goToLesson(course.id, nextLesson.id) : handleCompleteLesson(true))}
                      >
                        Bài sau <i className="fa-solid fa-chevron-right" style={{ marginLeft: 6 }} />
                      </button>
                    ) : canClaimCertificate || isCompleted ? (
                      <Link
                        to="/certificates"
                        className="w3-btn-next"
                        style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <i className="fa-solid fa-award" /> Nhận Chứng Chỉ
                      </Link>
                    ) : (
                      <button type="button" className="w3-btn-next" onClick={() => handleCompleteLesson(false)} disabled={completing}>
                        {isLastLesson ? <>Hoàn thành <i className="fa-solid fa-circle-check" style={{ marginLeft: 4 }} /></> : 'Hoàn thành'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Lesson Header */}
                <div className="w3-lesson-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span className="w3-tag-pill">
                      {lesson.practiceCompiler === 'excel'
                        ? 'Microsoft Excel'
                        : lesson.practiceCompiler === 'word'
                        ? 'Microsoft Word'
                        : lesson.practiceCompiler === 'powerpoint'
                        ? 'Microsoft PowerPoint'
                        : course.category || 'Tin học văn phòng'}
                    </span>
                    {lesson.duration > 0 && (
                      <span style={{ fontSize: 12.5, color: 'var(--w3-muted, #527a9a)' }}>
                        <i className="fa-regular fa-clock" /> {lesson.duration} phút
                      </span>
                    )}
                  </div>
                  <h1 className="w3-lesson-h1" style={{ margin: '0 0 8px' }}>
                    {formatLessonHeading(lesson)}
                  </h1>
                  {lesson.description && (
                    <p style={{ margin: 0, color: '#527a9a', fontSize: 14.5 }}>{lesson.description}</p>
                  )}
                </div>

                {/* Tabs: Content / Comments / Notes */}
                <div style={{ display: 'flex', gap: 8, borderBottom: '2px solid #dbeafe', margin: '18px 0 22px' }}>
                  {[
                    { key: 'content', label: 'Nội dung bài học', icon: 'fa-book-open' },
                    { key: 'comments', label: `Thảo luận (${commentsTotal})`, icon: 'fa-comments' },
                    { key: 'notes', label: `Ghi chú cá nhân (${notes.length})`, icon: 'fa-note-sticky' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      style={{
                        padding: '10px 18px',
                        border: 'none',
                        borderBottom: activeTab === tab.key ? '3px solid #0ea5e9' : '3px solid transparent',
                        background: 'none',
                        color: activeTab === tab.key ? '#0284c7' : '#527a9a',
                        fontWeight: 700,
                        fontSize: 14,
                        cursor: 'pointer',
                        marginBottom: -2,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <i className={`fa-solid ${tab.icon}`} />
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* TAB 1: CONTENT + VIDEO + PDF + EXERCISE */}
                {activeTab === 'content' && (
                  <>
                    {/* Video Player */}
                    {videoEmbed && (
                      <div className="w3-video-card" style={{ maxWidth: videoMaxWidth, margin: '0 auto 24px' }}>
                        <div className="w3-video-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <i className="fa-solid fa-circle-play" style={{ color: '#0ea5e9' }} />
                            <span>Video bài giảng</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 11, color: '#527a9a' }}>Khung hình:</span>
                            {[
                              { k: 'small', label: 'Nhỏ' },
                              { k: 'medium', label: 'Vừa' },
                              { k: 'large', label: 'Rộng' },
                            ].map((s) => (
                              <button
                                key={s.k}
                                type="button"
                                className={`btn-video-size${videoSize === s.k ? ' active' : ''}`}
                                onClick={() => setVideoSize(s.k)}
                              >
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div style={{ position: 'relative', paddingTop: '56.25%', background: '#0f172a' }}>
                          {videoEmbed.type === 'video' ? (
                            <video
                              controls
                              src={videoEmbed.src}
                              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                            />
                          ) : (
                            <iframe
                              src={videoEmbed.src}
                              title={lesson.title}
                              allowFullScreen
                              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
                            />
                          )}
                        </div>
                      </div>
                    )}

                    {/* PDF Viewer */}
                    {lesson.pdfUrl && (
                      <div style={{ marginBottom: 24, border: '1px solid #dbeafe', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
                        <div style={{ padding: '10px 16px', background: '#f0f7ff', borderBottom: '1px solid #dbeafe', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ color: '#0c4a6e', fontSize: 14 }}>
                            <i className="fa-solid fa-file-pdf" style={{ color: '#ef4444', marginRight: 6 }} />
                            Tài liệu PDF đính kèm
                          </strong>
                          <a href={lesson.pdfUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline">
                            Mở tab mới <i className="fa-solid fa-arrow-up-right-from-square" style={{ marginLeft: 4 }} />
                          </a>
                        </div>
                        <iframe src={lesson.pdfUrl} title="PDF Viewer" style={{ width: '100%', height: 560, border: 'none' }} />
                      </div>
                    )}

                    {/* HTML Article Content */}
                    <article className="w3-article-content">
                      <div
                        dangerouslySetInnerHTML={{
                          __html: lesson.content || '<p>Nội dung chi tiết bài học đang được cập nhật.</p>',
                        }}
                      />
                    </article>

                    {/* Integrated Exercise & Practice */}
                    {hasExercise && (
                      <div className="w3-exercise-container" id="exerciseSection" style={{ marginTop: 28 }}>
                        <div className="w3-exercise-header">
                          <h3 className="w3-exercise-title">
                            <i className="fa-solid fa-laptop-code" /> Bài tập củng cố & Thực hành
                          </h3>
                          <span style={{ fontSize: 12, background: 'rgba(255,255,255,0.2)', padding: '3px 10px', borderRadius: 12, fontWeight: 700 }}>
                            Yêu cầu đạt: ≥ 70%
                          </span>
                        </div>

                        <div className="w3-exercise-body">
                          {/* Quiz Section */}
                          {hasQuiz && linkedQuestions.length > 0 && (
                            <form onSubmit={handleSubmitQuiz} style={{ marginBottom: 28 }}>
                              <div style={{ fontWeight: 800, fontSize: 15, color: '#0c4a6e', marginBottom: 14 }}>
                                <i className="fa-solid fa-list-check" style={{ color: '#0ea5e9', marginRight: 8 }} />
                                Câu hỏi trắc nghiệm ({linkedQuestions.length} câu)
                              </div>

                              {quizResult && (
                                <div
                                  style={{
                                    padding: '12px 16px',
                                    borderRadius: 10,
                                    marginBottom: 16,
                                    background: quizResult.passed ? '#ecfdf5' : '#fef2f2',
                                    border: `1px solid ${quizResult.passed ? '#86efac' : '#fecaca'}`,
                                    color: quizResult.passed ? '#166534' : '#991b1b',
                                    fontWeight: 700,
                                  }}
                                >
                                  Kết quả: {quizResult.correct}/{quizResult.total} câu đúng ({quizResult.percent}%) —{' '}
                                  {quizResult.passed ? <>ĐẠT YÊU CẦU <i className="fa-solid fa-check" style={{ marginLeft: 4 }} /></> : 'CHƯA ĐẠT (cần ≥ 70%)'}
                                </div>
                              )}

                              {linkedQuestions.map((q, idx) => (
                                <div key={q.id} className="w3-quiz-card" style={{ marginBottom: 14 }}>
                                  <div className="w3-quiz-q-title">
                                    Câu {idx + 1}: {q.questionText}
                                  </div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    {['A', 'B', 'C', 'D'].map((opt) => {
                                      const text = q[`option${opt}`];
                                      if (!text) return null;
                                      const checked = quizAnswers[q.id] === opt;
                                      return (
                                        <label key={opt} className="w3-quiz-opt" style={{ cursor: 'pointer' }}>
                                          <input
                                            type="radio"
                                            name={`q_${q.id}`}
                                            value={opt}
                                            checked={checked}
                                            onChange={() => setQuizAnswers({ ...quizAnswers, [q.id]: opt })}
                                          />
                                          <span>
                                            {opt}. {text}
                                          </span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                  {quizResult && q.explanation && (
                                    <div style={{ marginTop: 8, fontSize: 13, color: '#0369a1', background: '#f0f7ff', padding: '8px 12px', borderRadius: 8 }}>
                                      <strong>Đáp án đúng: {q.correctAnswer}.</strong> {q.explanation}
                                    </div>
                                  )}
                                </div>
                              ))}

                              <button type="submit" className="btn btn-primary">
                                <i className="fa-solid fa-paper-plane" /> Nộp bài trắc nghiệm
                              </button>
                            </form>
                          )}

                          {/* Practice Section */}
                          {hasPractice && (
                            <div>
                              <div style={{ fontWeight: 800, fontSize: 15, color: '#0c4a6e', marginBottom: 12 }}>
                                <i className="fa-solid fa-file-excel" style={{ color: '#10b981', marginRight: 8 }} />
                                Thực hành Office & Thẩm định tự động
                              </div>

                              {lesson.practiceInstructions && (
                                <div
                                  style={{
                                    background: '#f0f7ff',
                                    borderLeft: '4px solid #3b82f6',
                                    borderRadius: '0 8px 8px 0',
                                    padding: '14px 18px',
                                    marginBottom: 16,
                                    fontSize: 14,
                                    color: '#1e4e68',
                                    whiteSpace: 'pre-line',
                                  }}
                                >
                                  <strong style={{ color: '#1e40af' }}>Yêu cầu bài tập:</strong>
                                  <div style={{ marginTop: 6 }}>{lesson.practiceInstructions}</div>
                                </div>
                              )}

                              {lesson.practiceFileUrl && (
                                <div className="w3-download-file-card" style={{ marginBottom: 16 }}>
                                  <div>
                                    <div style={{ fontSize: 14, fontWeight: 700, color: '#0369a1' }}>
                                      <i className="fa-solid fa-download" /> File đề bài & Dữ liệu mẫu
                                    </div>
                                    <div style={{ fontSize: 12.5, color: '#527a9a' }}>
                                      Tải file mẫu về máy <i className="fa-solid fa-arrow-right" style={{ margin: '0 4px', fontSize: 10 }} /> Làm bài <i className="fa-solid fa-arrow-right" style={{ margin: '0 4px', fontSize: 10 }} /> Nộp file kết quả bên dưới
                                    </div>
                                  </div>
                                  <a
                                    href={`/lessons/${lesson.id}/download-practice-file`}
                                    download
                                    className="btn btn-sm btn-primary"
                                    style={{ textDecoration: 'none' }}
                                  >
                                    <i className="fa-solid fa-file-arrow-down" /> Tải file mẫu
                                  </a>
                                </div>
                              )}

                              <div className="w3-upload-box" style={{ padding: 16, border: '2px dashed #cbd5e1', borderRadius: 10, background: '#fff' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                                  <input
                                    type="file"
                                    accept=".xlsx,.xls,.docx,.doc,.pptx,.ppt"
                                    onChange={(e) => setPracticeFile(e.target.files?.[0] || null)}
                                  />
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    disabled={gradingPractice || !practiceFile}
                                    onClick={handleEvaluatePractice}
                                  >
                                    {gradingPractice ? 'Đang chấm bài...' : 'Chấm bài tự động'}
                                  </button>
                                </div>

                                {practiceResult && (
                                  <div
                                    style={{
                                      marginTop: 14,
                                      padding: 14,
                                      borderRadius: 10,
                                      background: practiceResult.passed ? '#ecfdf5' : '#fffbeb',
                                      border: `1px solid ${practiceResult.passed ? '#86efac' : '#fde68a'}`,
                                    }}
                                  >
                                    <div style={{ fontWeight: 800, color: '#0c4a6e', marginBottom: 6 }}>
                                      Điểm: {practiceResult.score ?? 0}/100 — {practiceResult.passed ? <>ĐẠT <i className="fa-solid fa-check" style={{ marginLeft: 4 }} /></> : 'CHƯA ĐẠT'}
                                    </div>
                                    {practiceResult.summary && <p style={{ margin: '0 0 8px', fontSize: 13.5 }}>{practiceResult.summary}</p>}
                                    {Array.isArray(practiceResult.details) && practiceResult.details.length > 0 && (
                                      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                                        {practiceResult.details.map((d, i) => (
                                          <li key={i}>{typeof d === 'string' ? d : JSON.stringify(d)}</li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* TAB 2: COMMENTS */}
                {activeTab === 'comments' && (
                  <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #dbeafe', padding: 22 }}>
                    <h3 style={{ margin: '0 0 14px', color: '#0c4a6e' }}>
                      <i className="fa-solid fa-comments" style={{ color: '#0ea5e9', marginRight: 8 }} />
                      Thảo luận bài học ({commentsTotal})
                    </h3>

                    <form onSubmit={(e) => handlePostComment(e, null)} style={{ marginBottom: 22 }}>
                      <textarea
                        rows={3}
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Đặt câu hỏi hoặc chia sẻ kinh nghiệm về bài học này..."
                        style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box', fontFamily: 'inherit' }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                        <button type="submit" className="btn btn-primary" disabled={postingComment || !newComment.trim()}>
                          {postingComment ? 'Đang gửi...' : 'Gửi bình luận'}
                        </button>
                      </div>
                    </form>

                    {comments.length === 0 ? (
                      <p style={{ color: '#527a9a', textAlign: 'center', padding: 24 }}>Chưa có bình luận nào. Hãy là người đầu tiên thảo luận!</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {comments.map((c) => (
                          <div key={c.id} style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <strong style={{ color: '#0c4a6e' }}>{c.authorName}</strong>
                                {c.authorRole && c.authorRole !== 'STUDENT' && (
                                  <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#e0f2fe', color: '#0369a1' }}>
                                    {c.authorRole}
                                  </span>
                                )}
                                <span style={{ fontSize: 12, color: '#64748b' }}>{c.timeAgo}</span>
                              </div>
                              {c.canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(c.id)}
                                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: 12.5 }}
                                >
                                  Xóa
                                </button>
                              )}
                            </div>
                            <p style={{ margin: '0 0 10px', color: '#1e293b', whiteSpace: 'pre-line', fontSize: 14 }}>{c.content}</p>
                            <div style={{ display: 'flex', gap: 14, fontSize: 12.5 }}>
                              <button
                                type="button"
                                onClick={() => handleToggleLike(c.id)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: c.isLiked ? '#0ea5e9' : '#64748b', fontWeight: 600 }}
                              >
                                <i className={`fa-${c.isLiked ? 'solid' : 'regular'} fa-thumbs-up`} /> Thích ({c.likesCount || 0})
                              </button>
                              <button
                                type="button"
                                onClick={() => setReplyingTo(replyingTo === c.id ? null : c.id)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontWeight: 600 }}
                              >
                                <i className="fa-solid fa-reply" /> Trả lời
                              </button>
                            </div>

                            {replyingTo === c.id && (
                              <form onSubmit={(e) => handlePostComment(e, c.id)} style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                                <input
                                  type="text"
                                  value={replyText}
                                  onChange={(e) => setReplyText(e.target.value)}
                                  placeholder="Viết câu trả lời..."
                                  style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
                                />
                                <button type="submit" className="btn btn-sm btn-primary" disabled={postingComment}>
                                  Gửi
                                </button>
                              </form>
                            )}

                            {Array.isArray(c.replies) && c.replies.length > 0 && (
                              <div style={{ marginTop: 12, paddingLeft: 18, borderLeft: '2px solid #bae6fd', display: 'flex', flexDirection: 'column', gap: 10 }}>
                                {c.replies.map((r) => (
                                  <div key={r.id} style={{ background: '#fff', padding: 10, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                                      <div>
                                        <strong style={{ color: '#0c4a6e' }}>{r.authorName}</strong>{' '}
                                        <span style={{ color: '#64748b' }}>{r.timeAgo}</span>
                                      </div>
                                      {r.canDelete && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteComment(r.id)}
                                          style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: 12 }}
                                        >
                                          Xóa
                                        </button>
                                      )}
                                    </div>
                                    <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>{r.content}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: PERSONAL NOTES */}
                {activeTab === 'notes' && (
                  <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #dbeafe', padding: 22 }}>
                    <h3 style={{ margin: '0 0 14px', color: '#0c4a6e' }}>
                      <i className="fa-solid fa-note-sticky" style={{ color: '#f59e0b', marginRight: 8 }} />
                      Ghi chú cá nhân ({notes.length})
                    </h3>

                    <form onSubmit={handleCreateNote} style={{ marginBottom: 20 }}>
                      <textarea
                        rows={3}
                        value={newNote}
                        onChange={(e) => setNewNote(e.target.value)}
                        placeholder="Ghi lại ý chính, công thức hoặc lưu ý quan trọng cho bài học này..."
                        style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box', fontFamily: 'inherit' }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                        <button type="submit" className="btn btn-primary" disabled={savingNote || !newNote.trim()}>
                          {savingNote ? 'Đang lưu...' : '+ Lưu ghi chú'}
                        </button>
                      </div>
                    </form>

                    {notes.length === 0 ? (
                      <p style={{ color: '#527a9a', textAlign: 'center', padding: 24 }}>Bạn chưa có ghi chú nào cho bài học này.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {notes.map((n) => (
                          <div key={n.id} style={{ padding: 14, borderRadius: 12, background: '#fffbeb', border: '1px solid #fde68a' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 12, color: '#92400e' }}>
                              <span>
                                {n.timestampDisplay && (
                                  <strong style={{ marginRight: 8 }}>
                                    <i className="fa-regular fa-clock" style={{ marginRight: 4 }} />
                                    {n.timestampDisplay}
                                  </strong>
                                )}
                                {n.createdAt}
                              </span>
                              <div style={{ display: 'flex', gap: 10 }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNoteId(n.id);
                                    setEditingNoteText(n.content);
                                  }}
                                  style={{ background: 'none', border: 'none', color: '#0284c7', cursor: 'pointer', fontWeight: 600 }}
                                >
                                  Sửa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNote(n.id)}
                                  style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontWeight: 600 }}
                                >
                                  Xóa
                                </button>
                              </div>
                            </div>
                            {editingNoteId === n.id ? (
                              <div>
                                <textarea
                                  rows={3}
                                  value={editingNoteText}
                                  onChange={(e) => setEditingNoteText(e.target.value)}
                                  style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                                />
                                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                                  <button type="button" className="btn btn-sm btn-primary" onClick={() => handleUpdateNote(n.id)}>
                                    Lưu
                                  </button>
                                  <button type="button" className="btn btn-sm btn-outline" onClick={() => setEditingNoteId(null)}>
                                    Hủy
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p style={{ margin: 0, color: '#1e293b', whiteSpace: 'pre-line', fontSize: 14 }}>{n.content}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      )}

      <AiChatWidget lessonId={lesson?.id || null} courseId={course?.id || null} />
    </MainLayout>
  );
}
