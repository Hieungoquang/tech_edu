import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import AiChatWidget from '../../components/AiChatWidget';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import { handlePreviewImgError, sanitizeLessonHtml } from '../../utils/lessonHtmlUtils';
import { canModifyCourse, canDeleteComment } from '../../utils/permissions';

const BADGE_LABELS = {
  FIRST_LESSON: 'Bước đầu tiên',
  LESSON_10: 'Học viên chăm chỉ',
  LESSON_25: 'Kỷ luật sắt đá',
  LESSON_50: 'Bậc thầy kiến thức',
  COURSE_COMPLETE: 'Tốt nghiệp khóa học',
  FIRST_EXAM: 'Chiến binh thi thử',
  EXAM_PASS: 'Vượt ải thành công',
  EXAM_PERFECT: 'Thợ săn điểm 10',
  EXAM_5_PASS: '5 lần chiến thắng',
  STREAK_3: 'Ngọn lửa nhỏ',
  STREAK_7: 'Tuần lễ rực cháy',
  STREAK_14: 'Chiến binh 2 tuần',
  STREAK_30: 'Huyền thoại 30 ngày',
  FIRST_COMMENT: 'Phát biểu đầu tiên',
  COMMENT_10: 'Thành viên tích cực',
  FIRST_ENROLL: 'Nhà khám phá',
  ENROLL_3: 'Ham học hỏi',
  PATH_STAGE_1: 'Đúng hướng',
  MISTAKE_FIRST_FIXED: 'Học từ lỗi sai',
  MISTAKE_10_FIXED: 'Vượt qua thử thách',
  COMPETENCY_MASTER: 'Làm chủ kiến thức',
};

const formatBadgeNames = (list = []) =>
  list.map((code) => BADGE_LABELS[String(code || '').trim()] || code).join(', ');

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

function extractChapterNumber(title) {
  if (!title) return Number.MAX_SAFE_INTEGER;
  const match = title.match(/(?:chương|chapter|phần)\s*(\d+)/i);
  return match ? parseInt(match[1], 10) : Number.MAX_SAFE_INTEGER;
}

function groupLessonsByChapter(lessons) {
  const sortedLessons = [...lessons].sort((a, b) => {
    const orderDiff = (a.orderIndex ?? 0) - (b.orderIndex ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return (a.id ?? 0) - (b.id ?? 0);
  });

  const groups = [];
  const map = new Map();
  const hasAnyChapter = sortedLessons.some((l) => l.chapterTitle && l.chapterTitle.trim());

  sortedLessons.forEach((l) => {
    const ch = hasAnyChapter
      ? (l.chapterTitle && l.chapterTitle.trim()) || 'Nội dung khác'
      : 'Chương 1: Nội dung khóa học';
    if (!map.has(ch)) {
      const g = {
        title: ch,
        chapterNum: extractChapterNumber(ch),
        minOrder: l.orderIndex ?? Number.MAX_SAFE_INTEGER,
        minId: l.id ?? Number.MAX_SAFE_INTEGER,
        items: [],
      };
      map.set(ch, g);
      groups.push(g);
    }
    map.get(ch).items.push(l);
  });

  groups.sort((a, b) => {
    if (a.chapterNum !== b.chapterNum) return a.chapterNum - b.chapterNum;
    if (a.minOrder !== b.minOrder) return a.minOrder - b.minOrder;
    return a.minId - b.minId;
  });

  return groups;
}

export default function LessonPlayerPage() {
  const { courseId: paramCourseId, lessonId: paramLessonId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isStaff } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const resolvedCourseId =
    (paramCourseId && /^\d+$/.test(paramCourseId) ? paramCourseId : null) ||
    searchParams.get('courseId');
  const resolvedLessonId =
    (paramLessonId && /^\d+$/.test(paramLessonId) ? paramLessonId : null) ||
    searchParams.get('lessonId');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [activeTab, setActiveTab] = useState('overview'); // overview | documents | notes | qna

  // Password gate
  const [passwordInput, setPasswordInput] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  // Completing
  const [completing, setCompleting] = useState(false);

  // Quiz & Practice
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [checkpointAnswers, setCheckpointAnswers] = useState({});
  const [checkpointResult, setCheckpointResult] = useState(null);
  const [submittingCheckpoint, setSubmittingCheckpoint] = useState(false);
  const [practiceFile, setPracticeFile] = useState(null);
  const [gradingPractice, setGradingPractice] = useState(false);
  const [practiceResult, setPracticeResult] = useState(null);

  // Comments (Hỏi đáp)
  const [comments, setComments] = useState([]);
  const [commentsTotal, setCommentsTotal] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Notes (Ghi chú)
  const [notes, setNotes] = useState([]);
  const [newNote, setNewNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const openEditLessonPage = (target) => {
    if (!target || !course) return;
    navigate(`/lessons/create?courseId=${course.id}&lessonId=${target.id}`);
  };

  // Sidebar collapse/expand & drag-and-drop reorder
  const [collapsedChapters, setCollapsedChapters] = useState({});
  const [draggedLessonId, setDraggedLessonId] = useState(null);
  const [dragOverLessonId, setDragOverLessonId] = useState(null);
  const [reordering, setReordering] = useState(false);

  const toggleChapter = (chapterTitle) => {
    setCollapsedChapters((prev) => ({ ...prev, [chapterTitle]: !prev[chapterTitle] }));
  };

  const handleDropLesson = async (targetLessonId) => {
    if (!isStaff || !canModifyCourse(user, data?.course) || !data?.course || !draggedLessonId || draggedLessonId === targetLessonId || reordering) {
      setDraggedLessonId(null);
      setDragOverLessonId(null);
      return;
    }
    const currentList = data.lessons || [];
    const fromIdx = currentList.findIndex((l) => l.id === draggedLessonId);
    const toIdx = currentList.findIndex((l) => l.id === targetLessonId);
    if (fromIdx < 0 || toIdx < 0) {
      setDraggedLessonId(null);
      setDragOverLessonId(null);
      return;
    }

    const draggedItem = currentList[fromIdx];
    const targetItem = currentList[toIdx];
    const updatedDragged = {
      ...draggedItem,
      chapterTitle: targetItem.chapterTitle ?? draggedItem.chapterTitle,
    };

    const reordered = [...currentList];
    reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, updatedDragged);
    const withOrder = reordered.map((l, idx) => ({ ...l, orderIndex: idx + 1 }));

    // Optimistic update
    setData((prev) => (prev ? { ...prev, lessons: withOrder } : prev));
    setDraggedLessonId(null);
    setDragOverLessonId(null);
    setReordering(true);

    try {
      if ((draggedItem.chapterTitle || '') !== (updatedDragged.chapterTitle || '')) {
        await api.put(`/api/web/instructor/lessons/${draggedItem.id}`, {
          chapterTitle: updatedDragged.chapterTitle || '',
        });
      }
      await api.post(`/api/web/instructor/courses/${data.course.id}/lessons/reorder`, {
        lessonIds: withOrder.map((l) => l.id),
      });
      toast.success('Đã cập nhật thứ tự bài giảng!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu thứ tự bài giảng.');
      loadLessonData();
    } finally {
      setReordering(false);
    }
  };

  // Load /css/lesson.css for article typography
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
      setCheckpointAnswers({});
      setCheckpointResult(null);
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
      /* ignore */
    }
  }, [currentLessonId]);

  const fetchNotes = useCallback(async () => {
    if (!currentLessonId || !user) return;
    try {
      const res = await api.get('/api/lesson-notes', { params: { lessonId: currentLessonId } });
      setNotes(res.data?.notes || []);
    } catch {
      /* ignore */
    }
  }, [currentLessonId, user]);

  useEffect(() => {
    if (currentLessonId) {
      fetchComments();
      fetchNotes();
    }
  }, [currentLessonId, fetchComments, fetchNotes]);

  const goToLesson = (cId, lId) => {
    navigate(`/courses/lesson?courseId=${cId}&lessonId=${lId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
        toast.info(`Bạn vừa nhận huy hiệu mới: ${formatBadgeNames(d.newBadges)}`);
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

  const handleSubmitCheckpoint = async (e) => {
    e.preventDefault();
    if (!currentLessonId || submittingCheckpoint) return;
    const qs = data?.checkpointQuestions || [];
    if (qs.length === 0) return;

    const unanswered = qs.filter((q) => !String(checkpointAnswers[q.id] || '').trim());
    if (unanswered.length > 0) {
      toast.warning(`Vui lòng trả lời đầy đủ tất cả ${qs.length} câu hỏi trước khi nộp bài kiểm tra cuối bài.`);
      return;
    }

    setSubmittingCheckpoint(true);
    try {
      const res = await api.post(`/api/web/lessons/${currentLessonId}/checkpoint/submit`, {
        answers: checkpointAnswers,
      });
      const d = res.data;
      setCheckpointResult(d);
      if (d?.passed) {
        toast.success(d.message || 'Đạt yêu cầu! Bài học tiếp theo đã được mở khóa.');
        if (d?.newBadges?.length > 0) {
          toast.info(`Bạn vừa nhận huy hiệu mới: ${d.newBadges.join(', ')}`);
        }
        setData((prev) =>
          prev
            ? {
                ...prev,
                isCompleted: true,
                completedLessonIds: d.completedLessonIds || prev.completedLessonIds,
                completedLessonsCount: d.completedLessonsCount ?? prev.completedLessonsCount,
                courseProgressPercent: d.courseProgressPercent ?? prev.courseProgressPercent,
                canClaimCertificate: Boolean(d.courseCompleted) || prev.canClaimCertificate,
              }
            : prev
        );
      } else {
        toast.warning(d?.message || 'Chưa đạt yêu cầu. Vui lòng xem lại bài giảng và làm lại!');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể chấm bài kiểm tra cuối bài.');
    } finally {
      setSubmittingCheckpoint(false);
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

  const lessonsList = data?.lessons || [];
  const filteredLessons = useMemo(() => {
    const kw = sidebarSearch.trim().toLowerCase();
    if (!kw) return lessonsList;
    return lessonsList.filter((l) => (l.title || '').toLowerCase().includes(kw));
  }, [lessonsList, sidebarSearch]);

  const chapterGroups = useMemo(() => groupLessonsByChapter(filteredLessons), [filteredLessons]);

  // Sequential unlock for students: must complete previous lessons before advancing
  const unlockedLessonIds = useMemo(() => {
    const allOrdered = groupLessonsByChapter(lessonsList).flatMap((g) => g.items);
    const unlocked = new Set();
    if (isStaff) {
      allOrdered.forEach((l) => unlocked.add(l.id));
      return unlocked;
    }
    const doneSet = new Set(data?.completedLessonIds || []);
    let foundFirstUncompleted = false;
    for (const item of allOrdered) {
      if (doneSet.has(item.id) || item.allowPreview) {
        unlocked.add(item.id);
      } else if (!foundFirstUncompleted) {
        unlocked.add(item.id);
        foundFirstUncompleted = true;
      }
    }
    return unlocked;
  }, [lessonsList, data?.completedLessonIds, isStaff]);

  const handleSelectSidebarLesson = (targetCourseId, targetItem) => {
    if (!targetItem) return;
    if (lesson && targetItem.id === lesson.id) return;
    if (!isStaff) {
      const doneSet = new Set(data?.completedLessonIds || []);
      const isCurrentDone = lesson ? doneSet.has(lesson.id) : true;
      const isTargetDone = doneSet.has(targetItem.id);
      const isTargetUnlocked = unlockedLessonIds.has(targetItem.id);
      if (!isTargetUnlocked || (!isCurrentDone && !isTargetDone)) {
        toast.warning('Bạn cần nhấn "Hoàn thành bài giảng" trước khi chuyển sang bài học tiếp theo!');
        return;
      }
    }
    goToLesson(targetCourseId, targetItem.id);
  };

  if (loading) {
    return (
      <MainLayout hideAi>
        <div style={{ padding: '80px 20px', textAlign: 'center', color: 'var(--muted)' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 30, color: '#4a9dec', marginBottom: 12 }} />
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
    hasCheckpoint,
    checkpointPassPercent = 70,
    checkpointQuestions = [],
    linkedQuestions = [],
    canClaimCertificate,
  } = data;

  const mustPassCheckpoint = Boolean(hasCheckpoint && checkpointQuestions.length > 0 && !isCompleted && !isStaff);

  const completedSet = new Set(completedLessonIds);
  const videoEmbed = getVideoEmbedInfo(lesson?.videoUrl);
  const hasDocuments = Boolean(lesson?.pdfUrl || lesson?.practiceFileUrl);

  const tabs = [
    { id: 'overview', label: 'Tổng quan' },
    { id: 'documents', label: 'Tài liệu', count: (lesson?.pdfUrl ? 1 : 0) + (lesson?.practiceFileUrl ? 1 : 0) },
    { id: 'notes', label: 'Ghi chú', count: notes.length },
    { id: 'qna', label: 'Hỏi đáp', count: commentsTotal },
  ];

  const handlePrimaryBottomAction = () => {
    if (!lesson) return;
    if (mustPassCheckpoint) {
      toast.warning(`Bạn cần vượt qua bài kiểm tra cuối bài (đạt tối thiểu ${checkpointPassPercent}%) mới được qua bài tiếp theo!`);
      return;
    }
    if (!isCompleted) {
      handleCompleteLesson(Boolean(nextLesson));
    } else if (nextLesson?.id) {
      goToLesson(course.id, nextLesson.id);
    }
  };

  return (
    <MainLayout hideAi>
      <style>{`
        .lp-shell {
          max-width: 1320px;
          margin: 0 auto;
          padding: 20px 20px 64px;
        }
        .lp-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 360px;
          gap: 24px;
          align-items: start;
        }
        .lp-tab-bar {
          display: flex;
          align-items: center;
          gap: 28px;
          border-bottom: 1.5px solid #e2e8f0;
          margin-bottom: 20px;
          overflow-x: auto;
        }
        .lp-tab-btn {
          position: relative;
          background: none;
          border: none;
          padding: 10px 2px 12px;
          font-size: 15px;
          font-weight: 600;
          color: #64748b;
          cursor: pointer;
          white-space: nowrap;
          transition: color 0.15s ease;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .lp-tab-btn:hover { color: #0f172a; }
        .lp-tab-btn.active {
          color: #4f46e5;
          font-weight: 700;
        }
        .lp-tab-btn.active::after {
          content: '';
          position: absolute;
          left: 0;
          right: 0;
          bottom: -1.5px;
          height: 2.5px;
          background: #4f46e5;
          border-radius: 999px;
        }
        .lp-tab-count {
          font-size: 11.5px;
          font-weight: 700;
          padding: 1px 7px;
          border-radius: 999px;
          background: #f1f5f9;
          color: #475569;
        }
        .lp-tab-btn.active .lp-tab-count {
          background: #e0effe;
          color: #4f46e5;
        }
        .lp-sidebar-card {
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);
          position: sticky;
          top: 84px;
        }
        .lp-lesson-row {
          width: 100%;
          border: none;
          background: #fff;
          padding: 12px 18px;
          display: flex;
          align-items: center;
          gap: 12px;
          text-align: left;
          cursor: pointer;
          border-bottom: 1px solid #f1f5f9;
          transition: background 0.15s ease;
          color: #334155;
          font-size: 14px;
        }
        .lp-lesson-row:hover { background: #f8fafc; }
        .lp-lesson-row.active {
          background: #e8f1ff;
          color: #0f172a;
          font-weight: 700;
        }
        @media (max-width: 980px) {
          .lp-grid { grid-template-columns: 1fr; }
          .lp-sidebar-card { position: static; }
        }
      `}</style>

      <div className="lp-shell">
        {/* Top breadcrumb & instructor controls */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: '#64748b', flexWrap: 'wrap' }}>
            <Link to="/courses" style={{ color: '#4a9dec', fontWeight: 700, textDecoration: 'none' }}>
              <i className="fa-solid fa-arrow-left" style={{ marginRight: 5 }} />
              Khóa học
            </Link>
            <span>/</span>
            <strong style={{ color: '#0f172a' }}>{course.title}</strong>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {canClaimCertificate && (
              <Link to="/certificates/my" className="btn btn-sm btn-primary" style={{ textDecoration: 'none' }}>
                <i className="fa-solid fa-award" style={{ marginRight: 5 }} />
                Nhận chứng chỉ
              </Link>
            )}
            {isStaff && canModifyCourse(user, course) && (
              <>
                <Link
                  to={`/lessons/create?courseId=${course.id}`}
                  className="btn btn-sm btn-outline"
                  style={{ textDecoration: 'none' }}
                >
                  <i className="fa-solid fa-plus" style={{ marginRight: 5 }} />
                  Thêm bài giảng
                </Link>
                {lesson && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditLessonPage(lesson)}
                      className="btn btn-sm btn-outline"
                      title="Chỉnh sửa bài học hiện tại"
                      style={{ color: '#1d6fb8', borderColor: '#bae0fd', background: '#f0f7ff' }}
                    >
                      <i className="fa-solid fa-pen" />
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteCurrentLesson}
                      className="btn btn-sm"
                      title="Xóa bài học hiện tại"
                      style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}
                    >
                      <i className="fa-solid fa-trash" />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Password Gate */}
        {requirePassword ? (
          <div
            style={{
              maxWidth: 460,
              margin: '48px auto',
              background: '#fff',
              borderRadius: 16,
              border: '1px solid #e5e7eb',
              padding: 28,
              textAlign: 'center',
              boxShadow: '0 10px 30px rgba(15,23,42,0.06)',
            }}
          >
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 14,
                background: '#eff6ff',
                color: '#4a9dec',
                display: 'grid',
                placeItems: 'center',
                fontSize: 22,
                margin: '0 auto 14px',
              }}
            >
              <i className="fa-solid fa-lock" />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 800, color: '#0f172a' }}>
              Khóa học yêu cầu mật khẩu
            </h2>
            <p style={{ margin: '0 0 18px', fontSize: 14, color: '#64748b' }}>
              Vui lòng nhập mật khẩu do giảng viên cung cấp để truy cập nội dung khóa học này.
            </p>
            <form onSubmit={handleUnlockCourse} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Nhập mật khẩu khóa học..."
                style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1.5px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
              />
              <button type="submit" className="btn btn-primary" disabled={unlocking} style={{ padding: '11px 18px', fontWeight: 700 }}>
                {unlocking ? 'Đang xác thực...' : 'Mở khóa khóa học'}
              </button>
            </form>
          </div>
        ) : (
          <div className="lp-grid">
            {/* LEFT COLUMN: Video + Title + Tabs + Bottom Navigation */}
            <div>
              {!lesson ? (
                <div
                  style={{
                    background: '#fff',
                    borderRadius: 16,
                    border: '1px solid #e2e8f0',
                    padding: '48px 24px',
                    textAlign: 'center',
                    color: '#64748b',
                  }}
                >
                  <i className="fa-regular fa-folder-open" style={{ fontSize: 36, color: '#94a3b8', marginBottom: 12 }} />
                  <h3 style={{ margin: '0 0 8px', color: '#0f172a' }}>Khóa học chưa có bài giảng nào</h3>
                  {isStaff && canModifyCourse(user, course) && (
                    <Link to={`/lessons/create?courseId=${course.id}`} className="btn btn-primary" style={{ marginTop: 10 }}>
                      <i className="fa-solid fa-plus" style={{ marginRight: 6 }} />
                      Thêm bài giảng đầu tiên
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  {/* Video Player */}
                  {videoEmbed && (
                    <div
                      style={{
                        borderRadius: 16,
                        overflow: 'hidden',
                        background: '#0f172a',
                        boxShadow: '0 14px 34px rgba(15, 23, 42, 0.16)',
                        marginBottom: 20,
                      }}
                    >
                      <div style={{ position: 'relative', paddingTop: '56.25%' }}>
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

                  {/* Lesson Title */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                      marginBottom: 14,
                    }}
                  >
                    <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                      {formatLessonHeading(lesson)}
                    </h1>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {lesson.duration > 0 && (
                        <span style={{ fontSize: 12.5, fontWeight: 600, color: '#64748b', background: '#f1f5f9', padding: '4px 10px', borderRadius: 999 }}>
                          <i className="fa-regular fa-clock" style={{ marginRight: 5 }} />
                          {lesson.duration} phút
                        </span>
                      )}
                      {isCompleted && (
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: '#15803d', background: '#dcfce7', padding: '4px 10px', borderRadius: 999 }}>
                          <i className="fa-solid fa-check" style={{ marginRight: 5 }} />
                          Đã hoàn thành
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Clean Horizontal Underline Tabs (Tổng quan | Tài liệu | Ghi chú | Hỏi đáp) */}
                  <div className="lp-tab-bar" role="tablist">
                    {tabs.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === t.id}
                        className={`lp-tab-btn${activeTab === t.id ? ' active' : ''}`}
                        onClick={() => setActiveTab(t.id)}
                      >
                        {t.label}
                        {typeof t.count === 'number' && t.count > 0 && (
                          <span className="lp-tab-count">{t.count}</span>
                        )}
                      </button>
                    ))}
                  </div>

                  {/* TAB 1: TỔNG QUAN */}
                  {activeTab === 'overview' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                      <div
                        style={{
                          background: '#fff',
                          borderRadius: 14,
                          border: '1px solid #e2e8f0',
                          padding: '22px 24px',
                        }}
                      >
                        {lesson.description && (
                          <p
                            style={{
                              margin: '0 0 16px',
                              fontSize: 14.5,
                              color: '#475569',
                              lineHeight: 1.65,
                              paddingBottom: 14,
                              borderBottom: '1px solid #f1f5f9',
                            }}
                          >
                            {lesson.description}
                          </p>
                        )}
                        <article
                          className="w3-article-content"
                          style={{ margin: 0 }}
                          onErrorCapture={handlePreviewImgError}
                        >
                          <div
                            dangerouslySetInnerHTML={{
                              __html:
                                sanitizeLessonHtml(lesson.content) ||
                                '<p style="color:#64748b">Xem video bài giảng phía trên và chuyển sang tab Tài liệu hoặc Ghi chú nếu cần hỗ trợ thêm.</p>',
                            }}
                          />
                        </article>
                      </div>

                      {/* Integrated Exercise & Practice */}
                      {hasExercise && (
                        <div className="w3-exercise-container" id="exerciseSection" style={{ marginTop: 4 }}>
                          <div className="w3-exercise-header">
                            <h3 className="w3-exercise-title">
                              <i className="fa-solid fa-laptop-code" /> Bài tập củng cố & Thực hành
                            </h3>
                            <span style={{ fontSize: 12, background: 'rgba(255,255,255,0.2)', padding: '3px 10px', borderRadius: 12, fontWeight: 700 }}>
                              Yêu cầu đạt: ≥ 70%
                            </span>
                          </div>

                          <div className="w3-exercise-body">
                            {hasQuiz && linkedQuestions.length > 0 && (
                              <form onSubmit={handleSubmitQuiz} style={{ marginBottom: hasPractice ? 28 : 0 }}>
                                <div style={{ fontWeight: 800, fontSize: 15, color: '#111111', marginBottom: 14 }}>
                                  <i className="fa-solid fa-list-check" style={{ color: '#4a9dec', marginRight: 8 }} />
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
                                    {quizResult.passed ? 'ĐẠT YÊU CẦU ✓' : 'CHƯA ĐẠT (cần ≥ 70%)'}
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
                                      <div style={{ marginTop: 8, fontSize: 13, color: '#2b84d8', background: '#f0f7ff', padding: '8px 12px', borderRadius: 8 }}>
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

                            {hasPractice && (
                              <div>
                                <div style={{ fontWeight: 800, fontSize: 15, color: '#111111', marginBottom: 12 }}>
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
                                      <div style={{ fontSize: 14, fontWeight: 700, color: '#2b84d8' }}>
                                        <i className="fa-solid fa-download" /> File đề bài & Dữ liệu mẫu
                                      </div>
                                      <div style={{ fontSize: 12.5, color: '#527a9a' }}>
                                        Tải file mẫu về máy → Làm bài → Nộp file kết quả bên dưới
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
                                      <div style={{ fontWeight: 800, color: '#111111', marginBottom: 6 }}>
                                        Điểm: {practiceResult.score ?? 0}/100 — {practiceResult.passed ? 'ĐẠT ✓' : 'CHƯA ĐẠT'}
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
                    </div>
                  )}

                  {/* TAB 2: TÀI LIỆU */}
                  {activeTab === 'documents' && (
                    <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0', padding: 22 }}>
                      {!hasDocuments ? (
                        <div style={{ textAlign: 'center', padding: '32px 16px', color: '#64748b' }}>
                          <i className="fa-regular fa-file-lines" style={{ fontSize: 32, color: '#94a3b8', marginBottom: 10 }} />
                          <p style={{ margin: 0 }}>Bài giảng này chưa có tài liệu đính kèm.</p>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                          {lesson.practiceFileUrl && (
                            <div className="w3-download-file-card">
                              <div>
                                <div style={{ fontSize: 14, fontWeight: 700, color: '#2b84d8' }}>
                                  <i className="fa-solid fa-file-excel" style={{ marginRight: 6 }} />
                                  Tệp dữ liệu thực hành mẫu
                                </div>
                                <div style={{ fontSize: 12.5, color: '#527a9a' }}>Tải về máy để thực hành cùng bài giảng</div>
                              </div>
                              <a
                                href={`/lessons/${lesson.id}/download-practice-file`}
                                download
                                className="btn btn-sm btn-primary"
                                style={{ textDecoration: 'none' }}
                              >
                                <i className="fa-solid fa-download" /> Tải xuống
                              </a>
                            </div>
                          )}

                          {lesson.pdfUrl && (
                            <div style={{ border: '1px solid #e5e7eb', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
                              <div style={{ padding: '10px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <strong style={{ color: '#0f172a', fontSize: 14 }}>
                                  <i className="fa-solid fa-file-pdf" style={{ color: '#ef4444', marginRight: 6 }} />
                                  Tài liệu bài giảng đính kèm
                                </strong>
                                <a href={lesson.pdfUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline">
                                  Mở tab mới <i className="fa-solid fa-arrow-up-right-from-square" style={{ marginLeft: 4 }} />
                                </a>
                              </div>
                              <iframe src={lesson.pdfUrl} title="PDF Viewer" style={{ width: '100%', height: 540, border: 'none' }} />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: GHI CHÚ */}
                  {activeTab === 'notes' && (
                    <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0', padding: 22 }}>
                      <form onSubmit={handleCreateNote} style={{ marginBottom: 20 }}>
                        <textarea
                          rows={3}
                          value={newNote}
                          onChange={(e) => setNewNote(e.target.value)}
                          placeholder="Ghi lại ý chính, công thức hoặc lưu ý quan trọng cho bài học này..."
                          style={{ width: '100%', padding: 12, borderRadius: 10, border: '1.5px solid #cbd5e1', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 14 }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                          <button type="submit" className="btn btn-primary" disabled={savingNote || !newNote.trim()}>
                            {savingNote ? 'Đang lưu...' : '+ Lưu ghi chú'}
                          </button>
                        </div>
                      </form>

                      {notes.length === 0 ? (
                        <p style={{ color: '#64748b', textAlign: 'center', padding: 20, margin: 0 }}>
                          Bạn chưa có ghi chú nào cho bài giảng này.
                        </p>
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
                                    style={{ background: 'none', border: 'none', color: '#4a9dec', cursor: 'pointer', fontWeight: 600 }}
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

                  {/* TAB 4: HỎI ĐÁP */}
                  {activeTab === 'qna' && (
                    <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0', padding: 22 }}>
                      <form onSubmit={(e) => handlePostComment(e, null)} style={{ marginBottom: 20 }}>
                        <textarea
                          rows={3}
                          value={newComment}
                          onChange={(e) => setNewComment(e.target.value)}
                          placeholder="Đặt câu hỏi hoặc thảo luận về nội dung bài giảng..."
                          style={{ width: '100%', padding: 12, borderRadius: 10, border: '1.5px solid #cbd5e1', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 14 }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                          <button type="submit" className="btn btn-primary" disabled={postingComment || !newComment.trim()}>
                            {postingComment ? 'Đang gửi...' : 'Gửi câu hỏi'}
                          </button>
                        </div>
                      </form>

                      {comments.length === 0 ? (
                        <p style={{ color: '#64748b', textAlign: 'center', padding: 20, margin: 0 }}>
                          Chưa có câu hỏi nào. Hãy là người đầu tiên thảo luận!
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                          {comments.map((c) => (
                            <div key={c.id} style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  <strong style={{ color: '#0f172a' }}>{c.authorName}</strong>
                                  {c.authorRole && c.authorRole !== 'STUDENT' && (
                                    <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#e0effe', color: '#2b84d8' }}>
                                      {c.authorRole}
                                    </span>
                                  )}
                                  <span style={{ fontSize: 12, color: '#64748b' }}>{c.timeAgo}</span>
                                </div>
                                {canDeleteComment(user, c) && (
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
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: c.isLiked ? '#4a9dec' : '#64748b', fontWeight: 600 }}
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
                                <div style={{ marginTop: 12, paddingLeft: 18, borderLeft: '2px solid #bae0fd', display: 'flex', flexDirection: 'column', gap: 10 }}>
                                  {c.replies.map((r) => (
                                    <div key={r.id} style={{ background: '#fff', padding: 10, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                                        <div>
                                          <strong style={{ color: '#0f172a' }}>{r.authorName}</strong>{' '}
                                          <span style={{ color: '#64748b' }}>{r.timeAgo}</span>
                                        </div>
                                        {canDeleteComment(user, r) && (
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

                  {/* Kiểm tra cuối bài (Bắt buộc đạt mới cho qua bài tiếp theo) */}
                  {hasCheckpoint && checkpointQuestions.length > 0 && (
                    <section
                      id="lesson-checkpoint-box"
                      style={{
                        marginTop: 22,
                        padding: 20,
                        borderRadius: 14,
                        border: isCompleted ? '1.5px solid #86efac' : '1.5px solid #93c5fd',
                        background: isCompleted ? '#f0fdf4' : '#f8fbff',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                        <div>
                          <div style={{ fontSize: 16, fontWeight: 800, color: isCompleted ? '#166534' : '#1e3a8a', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <i className={`fa-solid ${isCompleted ? 'fa-circle-check' : 'fa-clipboard-check'}`} />
                            Kiểm tra cuối bài
                          </div>
                          <div style={{ fontSize: 13, color: '#475569', marginTop: 3 }}>
                            {isCompleted
                              ? 'Bạn đã vượt qua bài kiểm tra cuối bài và mở khóa bài tiếp theo.'
                              : `Hoàn thành đạt tối thiểu ${checkpointPassPercent}% để mở khóa bài giảng tiếp theo.`}
                          </div>
                        </div>
                        <span
                          style={{
                            padding: '4px 12px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 700,
                            background: isCompleted ? '#dcfce7' : '#dbeafe',
                            color: isCompleted ? '#15803d' : '#1d4ed8',
                          }}
                        >
                          {isCompleted ? 'Đã đạt' : `Bắt buộc • Cần ≥ ${checkpointPassPercent}%`}
                        </span>
                      </div>

                      {checkpointResult && (
                        <div
                          style={{
                            padding: '11px 14px',
                            borderRadius: 10,
                            marginBottom: 14,
                            background: checkpointResult.passed ? '#dcfce7' : '#fef2f2',
                            border: `1px solid ${checkpointResult.passed ? '#86efac' : '#fecaca'}`,
                            color: checkpointResult.passed ? '#166534' : '#991b1b',
                            fontSize: 13.5,
                            fontWeight: 700,
                          }}
                        >
                          Kết quả: {checkpointResult.correct}/{checkpointResult.total} câu đúng ({checkpointResult.percent}%) —{' '}
                          {checkpointResult.passed
                            ? 'ĐẠT YÊU CẦU! Bạn đã có thể chuyển sang bài tiếp theo.'
                            : `CHƯA ĐẠT (cần ≥ ${checkpointResult.passPercent}%). Không thể qua bài tiếp theo — hãy ôn lại và làm lại!`}
                        </div>
                      )}

                      <form onSubmit={handleSubmitCheckpoint} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {checkpointQuestions.map((q, idx) => {
                          const qRes = (checkpointResult?.results || []).find((r) => String(r.id) === String(q.id));
                          return (
                            <div
                              key={q.id || idx}
                              style={{
                                background: '#ffffff',
                                border: qRes
                                  ? `1.5px solid ${qRes.correct ? '#86efac' : '#fca5a5'}`
                                  : '1px solid #dbeafe',
                                borderRadius: 10,
                                padding: 14,
                              }}
                            >
                              <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a', marginBottom: 10 }}>
                                Câu {idx + 1}: {q.questionText}
                              </div>

                              {q.type === 'MCQ' ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                  {['A', 'B', 'C', 'D'].map((opt) => {
                                    const text = q[`option${opt}`];
                                    if (!text) return null;
                                    const checked = String(checkpointAnswers[q.id] || '').toUpperCase() === opt;
                                    return (
                                      <label
                                        key={opt}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: 10,
                                          padding: '8px 12px',
                                          borderRadius: 8,
                                          border: checked ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                                          background: checked ? '#eff6ff' : '#fff',
                                          cursor: 'pointer',
                                          fontSize: 13.5,
                                        }}
                                      >
                                        <input
                                          type="radio"
                                          name={`cp_${q.id}`}
                                          value={opt}
                                          checked={checked}
                                          onChange={() => setCheckpointAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                        />
                                        <span>
                                          <strong>{opt}.</strong> {text}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  value={checkpointAnswers[q.id] || ''}
                                  onChange={(e) => setCheckpointAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                                  placeholder="Nhập câu trả lời của bạn..."
                                  style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    borderRadius: 8,
                                    border: '1.5px solid #cbd5e1',
                                    fontSize: 14,
                                    outline: 'none',
                                    boxSizing: 'border-box',
                                  }}
                                />
                              )}

                              {qRes && (
                                <div
                                  style={{
                                    marginTop: 8,
                                    fontSize: 12.5,
                                    fontWeight: 600,
                                    color: qRes.correct ? '#15803d' : '#b91c1c',
                                  }}
                                >
                                  {qRes.correct ? 'Chính xác!' : 'Chưa chính xác — hãy kiểm tra lại kiến thức trong bài học.'}
                                  {(qRes.correct || checkpointResult?.passed) && qRes.explanation && (
                                    <div style={{ marginTop: 4, color: '#1e40af', fontWeight: 500 }}>
                                      Giải thích: {qRes.explanation}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}

                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={submittingCheckpoint}
                            style={{ padding: '10px 20px', borderRadius: 10, fontWeight: 700 }}
                          >
                            <i className={`fa-solid ${submittingCheckpoint ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} style={{ marginRight: 6 }} />
                            {submittingCheckpoint ? 'Đang chấm...' : checkpointResult && !checkpointResult.passed ? 'Làm lại kiểm tra' : 'Nộp bài kiểm tra'}
                          </button>
                          {checkpointResult && !checkpointResult.passed && (
                            <button
                              type="button"
                              className="btn btn-outline"
                              onClick={() => {
                                setCheckpointAnswers({});
                                setCheckpointResult(null);
                              }}
                              style={{ padding: '10px 16px', borderRadius: 10, fontWeight: 600 }}
                            >
                              Xóa đáp án để làm lại
                            </button>
                          )}
                        </div>
                      </form>
                    </section>
                  )}

                  {/* Bottom Navigation Footer (Bài trước | Hoàn thành và tiếp tục) */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      marginTop: 24,
                      paddingTop: 18,
                      borderTop: '1px solid #e2e8f0',
                      flexWrap: 'wrap',
                    }}
                  >
                    <button
                      type="button"
                      disabled={!prevLesson}
                      onClick={() => prevLesson && goToLesson(course.id, prevLesson.id)}
                      style={{
                        minWidth: 150,
                        padding: '11px 22px',
                        borderRadius: 12,
                        border: '1.5px solid #cbd5e1',
                        background: '#fff',
                        color: prevLesson ? '#334155' : '#94a3b8',
                        fontSize: 14.5,
                        fontWeight: 700,
                        cursor: prevLesson ? 'pointer' : 'not-allowed',
                      }}
                    >
                      Bài trước
                    </button>

                    <button
                      type="button"
                      disabled={completing || mustPassCheckpoint || (isCompleted && !nextLesson)}
                      onClick={handlePrimaryBottomAction}
                      title={
                        mustPassCheckpoint
                          ? `Cần đạt bài kiểm tra cuối bài (≥ ${checkpointPassPercent}%) để mở khóa bài tiếp theo`
                          : undefined
                      }
                      style={{
                        minWidth: 210,
                        padding: '11px 26px',
                        borderRadius: 12,
                        border: 'none',
                        background: mustPassCheckpoint
                          ? '#94a3b8'
                          : isCompleted && !nextLesson
                            ? '#16a34a'
                            : 'linear-gradient(135deg, #4f46e5, #3b82f6)',
                        color: '#fff',
                        fontSize: 14.5,
                        fontWeight: 700,
                        cursor: completing || mustPassCheckpoint || (isCompleted && !nextLesson) ? 'not-allowed' : 'pointer',
                        boxShadow: mustPassCheckpoint ? 'none' : '0 8px 20px rgba(79, 70, 229, 0.28)',
                      }}
                    >
                      {completing
                        ? 'Đang lưu...'
                        : mustPassCheckpoint
                          ? 'Cần đạt kiểm tra cuối bài'
                          : isCompleted
                            ? nextLesson
                              ? 'Bài tiếp theo'
                              : 'Đã hoàn thành khóa học'
                            : isLastLesson || !nextLesson
                              ? 'Hoàn thành bài giảng'
                              : 'Hoàn thành và tiếp tục'}
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* RIGHT COLUMN: Nội dung khóa học */}
            <aside className="lp-sidebar-card" aria-label="Nội dung khóa học">
              <div style={{ padding: '18px 18px 14px', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
                    Nội dung khóa học
                  </h2>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#4f46e5' }}>
                    {completedLessonsCount}/{totalLessonsCount}
                  </span>
                </div>

                <div style={{ height: 6, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden', marginBottom: lessonsList.length > 5 ? 12 : 0 }}>
                  <div
                    style={{
                      width: `${Math.min(100, courseProgressPercent)}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #4f46e5, #4a9dec)',
                      borderRadius: 999,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>

                {lessonsList.length > 5 && (
                  <input
                    type="text"
                    value={sidebarSearch}
                    onChange={(e) => setSidebarSearch(e.target.value)}
                    placeholder="Tìm bài giảng..."
                    style={{
                      width: '100%',
                      padding: '8px 11px',
                      borderRadius: 9,
                      border: '1px solid #cbd5e1',
                      fontSize: 13,
                      boxSizing: 'border-box',
                      outline: 'none',
                    }}
                  />
                )}
              </div>

              <div style={{ maxHeight: 'calc(100vh - 220px)', overflowY: 'auto' }}>
                {chapterGroups.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13.5 }}>
                    Không tìm thấy bài giảng phù hợp.
                  </div>
                ) : (
                  chapterGroups.map((group) => {
                    const isCollapsed = !sidebarSearch.trim() && Boolean(collapsedChapters[group.title]);
                    const canDrag = isStaff && canModifyCourse(user, course) && !sidebarSearch.trim() && !reordering;
                    return (
                      <div key={group.title}>
                        <button
                          type="button"
                          onClick={() => toggleChapter(group.title)}
                          aria-expanded={!isCollapsed}
                          style={{
                            width: '100%',
                            padding: '11px 16px',
                            background: '#f1f5f9',
                            border: 'none',
                            borderBottom: '1px solid #e2e8f0',
                            fontSize: 14,
                            fontWeight: 800,
                            color: '#1e293b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            cursor: 'pointer',
                            textAlign: 'left',
                            fontFamily: 'inherit',
                          }}
                        >
                          <span style={{ flex: 1, lineHeight: 1.35 }}>{group.title}</span>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 8,
                              flexShrink: 0,
                              color: '#64748b',
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            <span>{group.items.length} bài</span>
                            <i
                              className="fa-solid fa-chevron-down"
                              style={{
                                fontSize: 12,
                                transition: 'transform 0.2s ease',
                                transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
                              }}
                            />
                          </span>
                        </button>

                        {!isCollapsed &&
                          group.items.map((item) => {
                            const isActive = lesson && item.id === lesson.id;
                            const isDone = completedSet.has(item.id);
                            const isLocked =
                              !isStaff &&
                              !isActive &&
                              (!unlockedLessonIds.has(item.id) || (!isCompleted && !isDone));
                            const isDragging = draggedLessonId === item.id;
                            const isDragOver = dragOverLessonId === item.id && draggedLessonId !== item.id;
                            return (
                              <div
                                key={item.id}
                                role="button"
                                tabIndex={0}
                                aria-disabled={isLocked}
                                draggable={canDrag}
                                onDragStart={(e) => {
                                  if (!canDrag) return;
                                  setDraggedLessonId(item.id);
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', String(item.id));
                                }}
                                onDragOver={(e) => {
                                  if (!canDrag || !draggedLessonId) return;
                                  e.preventDefault();
                                  e.dataTransfer.dropEffect = 'move';
                                  if (dragOverLessonId !== item.id) setDragOverLessonId(item.id);
                                }}
                                onDragLeave={() => {
                                  if (dragOverLessonId === item.id) setDragOverLessonId(null);
                                }}
                                onDrop={(e) => {
                                  if (!canDrag) return;
                                  e.preventDefault();
                                  handleDropLesson(item.id);
                                }}
                                onDragEnd={() => {
                                  setDraggedLessonId(null);
                                  setDragOverLessonId(null);
                                }}
                                className={`lp-lesson-row${isActive ? ' active' : ''}`}
                                onClick={() => handleSelectSidebarLesson(course.id, item)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleSelectSidebarLesson(course.id, item);
                                  }
                                }}
                                title={isLocked ? 'Hoàn thành bài học hiện tại để mở khóa bài này' : item.title}
                                style={{
                                  opacity: isDragging ? 0.45 : isLocked ? 0.56 : 1,
                                  borderTop: isDragOver ? '2.5px solid #4a9dec' : undefined,
                                  background: isDragOver ? '#f0f7ff' : undefined,
                                  cursor: canDrag ? 'grab' : isLocked ? 'not-allowed' : 'pointer',
                                  transition: 'background 0.15s ease, opacity 0.15s ease',
                                }}
                              >
                                {canDrag && (
                                  <span
                                    title="Kéo thả để sắp xếp thứ tự"
                                    style={{
                                      color: '#cbd5e1',
                                      fontSize: 12,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      flexShrink: 0,
                                      cursor: 'grab',
                                    }}
                                  >
                                    <i className="fa-solid fa-grip-vertical" />
                                  </span>
                                )}
                                <span style={{ width: 20, display: 'inline-flex', justifyContent: 'center', flexShrink: 0 }}>
                                  {isActive ? (
                                    <span
                                      style={{
                                        width: 20,
                                        height: 20,
                                        borderRadius: 5,
                                        background: '#4a9dec',
                                        color: '#111111',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: 9,
                                      }}
                                    >
                                      <i className="fa-solid fa-play" style={{ marginLeft: 1 }} />
                                    </span>
                                  ) : isDone ? (
                                    <i className="fa-solid fa-check" style={{ color: '#16a34a', fontSize: 15 }} />
                                  ) : isLocked ? (
                                    <i className="fa-solid fa-lock" style={{ color: '#94a3b8', fontSize: 13 }} />
                                  ) : (
                                    <i className="fa-regular fa-circle" style={{ color: '#94a3b8', fontSize: 15 }} />
                                  )}
                                </span>
                                <span style={{ flex: 1, lineHeight: 1.4 }}>{item.title}</span>
                                {isStaff && canModifyCourse(user, course) && (
                                  <button
                                    type="button"
                                    title="Chỉnh sửa bài học"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openEditLessonPage(item);
                                    }}
                                    style={{
                                      width: 28,
                                      height: 28,
                                      borderRadius: 8,
                                      border: '1px solid #bae0fd',
                                      background: '#f0f7ff',
                                      color: '#1d6fb8',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      flexShrink: 0,
                                      fontSize: 12,
                                    }}
                                  >
                                    <i className="fa-solid fa-pen" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    );
                  })
                )}
              </div>
            </aside>
          </div>
        )}
      </div>

      {/* Floating Clippy AI Assistant */}
      <AiChatWidget
        lessonId={lesson?.id || null}
        courseId={course?.id || null}
        contextTitle={lesson?.title || course?.title || ''}
      />
    </MainLayout>
  );
}
