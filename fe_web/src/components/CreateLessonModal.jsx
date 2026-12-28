import React, { useEffect, useMemo, useRef, useState } from 'react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  FALLBACK_IMAGE_SVG,
  applyAutoLineBreak,
  buildLessonFigureHtml,
  extractImagesFromHtml,
  findRelativeImageSources,
  handlePreviewImgError,
  removeImageFromHtml,
  replaceRelativeImageSrcs,
  sanitizeLessonHtml,
  updateImageInHtml,
} from '../utils/lessonHtmlUtils';

const LESSON_TYPES = [
  { id: 'VIDEO', label: 'Video bài giảng', icon: 'fa-circle-play', desc: 'YouTube, MP4, WebM' },
  { id: 'THEORY', label: 'Bài giảng lý thuyết', icon: 'fa-book-open', desc: 'Văn bản, HTML, Word' },
  { id: 'DOCUMENT', label: 'Tài liệu học tập', icon: 'fa-file-pdf', desc: 'PDF, Slide, giáo trình' },
  { id: 'PRACTICE', label: 'Bài thực hành', icon: 'fa-laptop-code', desc: 'Word, Excel, PowerPoint' },
  { id: 'QUIZ', label: 'Bài kiểm tra trắc nghiệm', icon: 'fa-list-check', desc: 'Import câu hỏi tự động' },
];

const DEFAULT_CHAPTERS = [
  'Chương 1: Tổng quan và làm quen',
  'Chương 2: Hàm và công thức',
  'Chương 3: Xử lý dữ liệu và trình bày',
  'Chương 4: Thực hành tổng hợp và ôn thi',
];

const ALLOWED_IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp', '.svg'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_WIDTH_PRESETS = ['100%', '75%', '50%', '35%'];

export default function CreateLessonModal({
  mode = 'modal', // 'modal' | 'page'
  isOpen = true,
  fixedCourseId = '',
  fixedCourseTitle = '',
  defaultOrderIndex = 1,
  existingChapters = [],
  initialLesson = null,
  onClose,
  onCreated,
}) {
  const isEditMode = Boolean(initialLesson && initialLesson.id);
  const toast = useToast();
  const videoInputRef = useRef(null);
  const docInputRef = useRef(null);
  const contentInputRef = useRef(null);
  const quizInputRef = useRef(null);
  const practiceInputRef = useRef(null);
  const imageUploadInputRef = useRef(null);
  const relativeImagesInputRef = useRef(null);
  const contentTextareaRef = useRef(null);

  const [courses, setCourses] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(!fixedCourseId);

  const [courseId, setCourseId] = useState(fixedCourseId ? String(fixedCourseId) : '');
  const [title, setTitle] = useState('');
  const [chapterTitle, setChapterTitle] = useState(existingChapters[0] || DEFAULT_CHAPTERS[1]);
  const [customChapter, setCustomChapter] = useState('');
  const [lessonType, setLessonType] = useState('VIDEO');

  const [videoUrl, setVideoUrl] = useState('');
  const [videoFile, setVideoFile] = useState(null);

  const [content, setContent] = useState('');
  const [rawContentBeforeBreak, setRawContentBeforeBreak] = useState('');
  const [contentFile, setContentFile] = useState(null);
  const [parsingContentFile, setParsingContentFile] = useState(false);
  const [contentViewMode, setContentViewMode] = useState('edit'); // 'edit' | 'preview'
  const [autoLineBreak, setAutoLineBreak] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [imageDialog, setImageDialog] = useState(null); // { mode: 'url' | 'edit', index?: number, src, alt, caption, width, align }

  const lessonImages = useMemo(() => extractImagesFromHtml(content), [content]);
  const relativeImages = useMemo(() => findRelativeImageSources(content), [content]);

  const [pdfUrl, setPdfUrl] = useState('');
  const [documentFile, setDocumentFile] = useState(null);

  const [practiceCompiler, setPracticeCompiler] = useState('excel');
  const [practiceInstructions, setPracticeInstructions] = useState('');
  const [practiceFile, setPracticeFile] = useState(null);
  const [selectedDocumentUrl, setSelectedDocumentUrl] = useState('');

  const [quizFile, setQuizFile] = useState(null);

  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState(15);
  const [orderIndex, setOrderIndex] = useState(defaultOrderIndex || 1);

  const [allowPreview, setAllowPreview] = useState(false);
  const [isRequired, setIsRequired] = useState(true);
  const [allowNotesComments, setAllowNotesComments] = useState(true);
  const [useForRag, setUseForRag] = useState(true);

  const [requireCheckpoint, setRequireCheckpoint] = useState(false);
  const [checkpointPassPercent, setCheckpointPassPercent] = useState(70);
  const [checkpointQuestions, setCheckpointQuestions] = useState([]);

  const [submitting, setSubmitting] = useState(false);

  const createEmptyCheckpointQuestion = (idx = 1) => ({
    id: `cp_${Date.now()}_${idx}`,
    type: 'SHORT_ANSWER',
    questionText: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctAnswer: '',
    explanation: '',
  });

  const handleToggleCheckpoint = (checked) => {
    setRequireCheckpoint(checked);
    if (checked && checkpointQuestions.length === 0) {
      setCheckpointQuestions([createEmptyCheckpointQuestion(1)]);
    }
  };

  const handleAddCheckpointQuestion = () => {
    setCheckpointQuestions((prev) => [...prev, createEmptyCheckpointQuestion(prev.length + 1)]);
  };

  const handleUpdateCheckpointQuestion = (index, field, value) => {
    setCheckpointQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== index) return q;
        const next = { ...q, [field]: value };
        if (field === 'type' && value === 'MCQ' && !['A', 'B', 'C', 'D'].includes(String(next.correctAnswer || '').toUpperCase())) {
          next.correctAnswer = 'A';
        }
        return next;
      })
    );
  };

  const handleRemoveCheckpointQuestion = (index) => {
    setCheckpointQuestions((prev) => prev.filter((_, idx) => idx !== index));
  };

  useEffect(() => {
    if (fixedCourseId) setCourseId(String(fixedCourseId));
  }, [fixedCourseId]);

  useEffect(() => {
    setOrderIndex(defaultOrderIndex || 1);
  }, [defaultOrderIndex]);

  useEffect(() => {
    if (!initialLesson) return;
    if (initialLesson.courseId) setCourseId(String(initialLesson.courseId));
    setTitle(initialLesson.title || '');
    setChapterTitle(initialLesson.chapterTitle || existingChapters[0] || DEFAULT_CHAPTERS[0]);
    const inferredType =
      initialLesson.lessonType ||
      (initialLesson.videoUrl
        ? 'VIDEO'
        : initialLesson.pdfUrl
          ? 'DOCUMENT'
          : initialLesson.practiceCompiler
            ? 'PRACTICE'
            : initialLesson.examId
              ? 'QUIZ'
              : 'THEORY');
    setLessonType(inferredType.toUpperCase());
    setVideoUrl(initialLesson.videoUrl || '');
    setContent(initialLesson.content || '');
    setPdfUrl(initialLesson.pdfUrl || '');
    setPracticeCompiler(initialLesson.practiceCompiler || 'excel');
    setPracticeInstructions(initialLesson.practiceInstructions || '');
    setSelectedDocumentUrl(initialLesson.practiceFileUrl || '');
    setDescription(initialLesson.description || '');
    setDuration(initialLesson.duration || 15);
    setOrderIndex(initialLesson.orderIndex || 1);
    setAllowPreview(Boolean(initialLesson.allowPreview));
    setIsRequired(initialLesson.isRequired !== false);
    setAllowNotesComments(initialLesson.allowNotesComments !== false);
    setUseForRag(initialLesson.useForRag !== false);
    setRequireCheckpoint(Boolean(initialLesson.requireCheckpoint));
    setCheckpointPassPercent(Number(initialLesson.checkpointPassPercent) || 70);
    try {
      const parsed = initialLesson.checkpointQuestionsJson
        ? JSON.parse(initialLesson.checkpointQuestionsJson)
        : [];
      setCheckpointQuestions(Array.isArray(parsed) ? parsed : []);
    } catch {
      setCheckpointQuestions([]);
    }
  }, [initialLesson]);

  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        const res = await api.get('/api/web/lessons/create-meta');
        const list = res.data?.courses || [];
        setCourses(list);
        setDocuments(res.data?.documents || []);
        if (!fixedCourseId && !courseId && list.length > 0) {
          setCourseId(String(list[0].id));
        }
      } catch {
        /* ignore */
      } finally {
        setLoadingMeta(false);
      }
    })();
  }, [isOpen, fixedCourseId]);

  useEffect(() => {
    if (mode !== 'modal' || !isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, isOpen, onClose]);

  if (mode === 'modal' && !isOpen) return null;

  const chapterOptions = Array.from(
    new Set([
      ...(initialLesson?.chapterTitle ? [initialLesson.chapterTitle] : []),
      ...existingChapters.filter(Boolean),
      ...DEFAULT_CHAPTERS,
    ])
  );

  const handleVideoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.mp4') && !lower.endsWith('.webm')) {
      toast.error('Chỉ hỗ trợ định dạng video MP4 hoặc WebM.');
      return;
    }
    setVideoFile(file);
  };

  const handleContentFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setContentFile(file);
    const lower = file.name.toLowerCase();

    const applyExtracted = (extractedHtml, suggestedTitle) => {
      const clean = sanitizeLessonHtml(extractedHtml || '');
      setRawContentBeforeBreak(clean);
      const formatted = autoLineBreak ? applyAutoLineBreak(clean) : clean;
      setContent(formatted);
      setContentViewMode('preview');
      if (!title.trim() && suggestedTitle) {
        setTitle(suggestedTitle);
      }
    };

    // Instant client-side preview for HTML/TXT/MD, or backend parser for DOCX/DOC/PDF
    if (lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.txt') || lower.endsWith('.md')) {
      setParsingContentFile(true);
      try {
        const text = await file.text();
        const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || text.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
        const suggested = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : file.name.replace(/\.[^.]+$/, '');
        applyExtracted(text, suggested);
        toast.success(`Đã trích xuất nội dung từ "${file.name}". Bạn có thể xem trước hoặc chỉnh sửa ngay!`);
      } catch {
        toast.error('Không thể đọc nội dung tệp đã chọn.');
      } finally {
        setParsingContentFile(false);
      }
      return;
    }

    setParsingContentFile(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/api/web/lessons/parse-document', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        applyExtracted(res.data.htmlContent || res.data.plainText || '', res.data.suggestedTitle);
        toast.success(res.data.message || `Đã trích xuất nội dung từ "${file.name}"!`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể trích xuất xem trước tệp này (sẽ xử lý khi lưu).');
    } finally {
      setParsingContentFile(false);
    }
  };

  const handleToggleAutoLineBreak = (checked) => {
    setAutoLineBreak(checked);
    if (checked) {
      if (!rawContentBeforeBreak && content) setRawContentBeforeBreak(content);
      setContent((prev) => applyAutoLineBreak(prev));
    } else if (rawContentBeforeBreak) {
      setContent(rawContentBeforeBreak);
    }
  };

  const insertHtmlAtCursor = (snippet) => {
    const textarea = contentTextareaRef.current;
    setContent((prev) => {
      const current = prev || '';
      if (textarea && contentViewMode === 'edit') {
        const start = textarea.selectionStart ?? current.length;
        const end = textarea.selectionEnd ?? current.length;
        const prefix = start > 0 && !current.slice(0, start).endsWith('\n') ? '\n' : '';
        const suffix = end < current.length && !current.slice(end).startsWith('\n') ? '\n' : '';
        const nextVal = current.slice(0, start) + prefix + snippet + suffix + current.slice(end);
        setRawContentBeforeBreak(nextVal);
        return nextVal;
      }
      const nextVal = current.trim() ? `${current.trim()}\n\n${snippet}` : snippet;
      setRawContentBeforeBreak(nextVal);
      return nextVal;
    });
  };

  const uploadSingleImageFile = async (file) => {
    const lower = (file.name || '').toLowerCase();
    const hasValidExt = ALLOWED_IMAGE_EXTS.some((ext) => lower.endsWith(ext));
    const isImageMime = (file.type || '').startsWith('image/');
    if (!hasValidExt && !isImageMime) {
      throw new Error(`Tệp "${file.name}" không phải hình ảnh hợp lệ (PNG, JPG, JPEG, WebP, SVG).`);
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error(`Ảnh "${file.name}" vượt quá dung lượng tối đa 10MB.`);
    }
    const fd = new FormData();
    const uploadName = hasValidExt ? file.name : `pasted_${Date.now()}.png`;
    fd.append('file', file, uploadName);
    const res = await api.post('/api/web/lessons/upload-image', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    if (!res.data?.success || !res.data?.url) {
      throw new Error(res.data?.error || 'Tải ảnh thất bại.');
    }
    return res.data;
  };

  const handleUploadAndInsertImages = async (fileList) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (files.length === 0) return;
    setUploadingImage(true);
    let inserted = 0;
    try {
      for (const file of files) {
        const data = await uploadSingleImageFile(file);
        const defaultAlt = (file.name || 'Hình minh họa').replace(/\.[^.]+$/, '');
        const figureHtml = buildLessonFigureHtml({
          src: data.url,
          alt: defaultAlt,
          caption: '',
          width: '100%',
          align: 'center',
        });
        insertHtmlAtCursor(figureHtml);
        inserted += 1;
      }
      if (inserted > 0) {
        toast.success(`Đã tải lên và chèn ${inserted} hình ảnh vào bài giảng!`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Không thể tải ảnh lên máy chủ.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleEditorPaste = async (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageFiles = items
      .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
      .map((it) => it.getAsFile())
      .filter(Boolean);
    if (imageFiles.length === 0) return;
    e.preventDefault();
    await handleUploadAndInsertImages(imageFiles);
  };

  const handleEditorDrop = async (e) => {
    e.preventDefault();
    setIsDraggingImage(false);
    const files = Array.from(e.dataTransfer?.files || []).filter(
      (f) => f.type.startsWith('image/') || ALLOWED_IMAGE_EXTS.some((ext) => f.name.toLowerCase().endsWith(ext))
    );
    if (files.length === 0) return;
    await handleUploadAndInsertImages(files);
  };

  const handleUploadRelativeImages = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadingImage(true);
    try {
      const basenameToUrl = {};
      for (const file of files) {
        const data = await uploadSingleImageFile(file);
        basenameToUrl[file.name.toLowerCase()] = data.url;
      }
      const { html: rewritten, replacedCount } = replaceRelativeImageSrcs(content, basenameToUrl);
      if (replacedCount > 0) {
        setContent(rewritten);
        setRawContentBeforeBreak(rewritten);
        toast.success(`Đã tải lên và cập nhật ${replacedCount} ảnh đính kèm trong bài HTML!`);
      } else {
        toast.warning('Đã tải ảnh lên nhưng tên tệp không khớp với đường dẫn ảnh tương đối trong HTML.');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Lỗi khi tải ảnh đính kèm.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveImageDialog = () => {
    if (!imageDialog) return;
    const src = (imageDialog.src || '').trim();
    if (!src) {
      toast.warning('Vui lòng nhập đường dẫn URL hình ảnh.');
      return;
    }
    if (/^(javascript:|vbscript:)/i.test(src)) {
      toast.error('Đường dẫn hình ảnh không hợp lệ.');
      return;
    }
    if (imageDialog.mode === 'edit' && typeof imageDialog.index === 'number') {
      const updated = updateImageInHtml(content, imageDialog.index, {
        src,
        alt: imageDialog.alt || '',
        caption: imageDialog.caption || '',
        width: imageDialog.width || '100%',
        align: imageDialog.align || 'center',
      });
      setContent(updated);
      setRawContentBeforeBreak(updated);
      toast.success('Đã cập nhật thuộc tính hình ảnh!');
    } else {
      const figureHtml = buildLessonFigureHtml({
        src,
        alt: imageDialog.alt || '',
        caption: imageDialog.caption || '',
        width: imageDialog.width || '100%',
        align: imageDialog.align || 'center',
      });
      insertHtmlAtCursor(figureHtml);
      toast.success('Đã chèn hình ảnh vào bài giảng!');
    }
    setImageDialog(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const targetCourseId = fixedCourseId || courseId;
    if (!targetCourseId) {
      toast.error('Vui lòng chọn khóa học!');
      return;
    }
    if (!title.trim()) {
      toast.error('Vui lòng nhập tiêu đề bài giảng!');
      return;
    }

    const finalChapter = chapterTitle === '__CUSTOM__' ? customChapter.trim() : chapterTitle;
    if (!finalChapter) {
      toast.error('Vui lòng chọn hoặc nhập chương học!');
      return;
    }

    const validCheckpointQuestions = checkpointQuestions
      .map((q, i) => ({
        id: q.id || `cp_${i + 1}`,
        type: q.type === 'MCQ' ? 'MCQ' : 'SHORT_ANSWER',
        questionText: String(q.questionText || '').trim(),
        optionA: String(q.optionA || '').trim(),
        optionB: String(q.optionB || '').trim(),
        optionC: String(q.optionC || '').trim(),
        optionD: String(q.optionD || '').trim(),
        correctAnswer: String(q.correctAnswer || '').trim(),
        explanation: String(q.explanation || '').trim(),
      }))
      .filter((q) => q.questionText && q.correctAnswer);

    if (requireCheckpoint && validCheckpointQuestions.length === 0) {
      toast.error('Vui lòng thêm ít nhất 1 câu hỏi kiểm tra cuối bài (đủ nội dung và đáp án đúng)!');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('courseId', String(targetCourseId));
      fd.append('title', title.trim());
      fd.append('chapterTitle', finalChapter);
      fd.append('lessonType', lessonType);
      fd.append('description', description.trim());
      const finalContent =
        lessonType === 'THEORY' && autoLineBreak
          ? applyAutoLineBreak(content)
          : sanitizeLessonHtml(content);
      fd.append('content', finalContent);
      fd.append('duration', String(Number(duration) || 15));
      fd.append('orderIndex', String(Number(orderIndex) || 1));
      fd.append('isPublished', 'true');
      fd.append('allowPreview', String(allowPreview));
      fd.append('isRequired', String(isRequired));
      fd.append('allowNotesComments', String(allowNotesComments));
      fd.append('useForRag', String(useForRag));
      fd.append('requireCheckpoint', String(requireCheckpoint && validCheckpointQuestions.length > 0));
      fd.append('checkpointPassPercent', String(Math.max(1, Math.min(100, Number(checkpointPassPercent) || 70))));
      fd.append('checkpointQuestionsJson', JSON.stringify(validCheckpointQuestions));

      if (lessonType === 'VIDEO') {
        if (videoUrl.trim()) fd.append('videoUrl', videoUrl.trim());
        if (videoFile) fd.append('videoFile', videoFile);
      } else if (lessonType === 'THEORY') {
        if (contentFile && !content.trim()) fd.append('contentFile', contentFile);
      } else if (lessonType === 'DOCUMENT') {
        if (pdfUrl.trim()) fd.append('pdfUrl', pdfUrl.trim());
        if (documentFile) fd.append('documentFile', documentFile);
      } else if (lessonType === 'PRACTICE') {
        fd.append('practiceCompiler', practiceCompiler);
        if (practiceInstructions.trim()) fd.append('practiceInstructions', practiceInstructions.trim());
        if (practiceFile) fd.append('practiceFile', practiceFile);
        else if (selectedDocumentUrl) fd.append('selectedDocumentUrl', selectedDocumentUrl);
      } else if (lessonType === 'QUIZ') {
        if (quizFile) fd.append('quizFile', quizFile);
      }

      const endpoint = isEditMode
        ? `/api/web/lessons/${initialLesson.id}/update`
        : '/api/web/lessons/create';
      const res = await api.post(endpoint, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || (isEditMode ? 'Đã cập nhật bài giảng thành công!' : 'Đã lưu bài giảng thành công!'));
      if (onCreated) onCreated(res.data?.lesson);
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        (err.response?.status
          ? `Lỗi khi lưu bài giảng (HTTP ${err.response.status}).`
          : 'Lỗi khi lưu bài giảng.');
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const labelStyle = {
    display: 'block',
    fontSize: 13.5,
    fontWeight: 700,
    color: '#0f172a',
    marginBottom: 6,
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 13px',
    borderRadius: 10,
    border: '1.5px solid #cbd5e1',
    fontSize: 14,
    color: '#0f172a',
    background: '#fff',
    boxSizing: 'border-box',
    outline: 'none',
    fontFamily: 'inherit',
  };

  const dialogCard = (
    <div
      style={{
        background: '#fff',
        borderRadius: 18,
        width: '100%',
        maxWidth: 740,
        boxShadow: mode === 'modal' ? '0 24px 60px rgba(15, 23, 42, 0.25)' : '0 8px 28px rgba(15, 23, 42, 0.06)',
        border: '1px solid #e5e7eb',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        maxHeight: mode === 'modal' ? '92vh' : 'none',
        margin: mode === 'page' ? '0 auto' : 0,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div
        style={{
          padding: '18px 24px',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          background: 'linear-gradient(135deg, #f8fafc 0%, #f0f7ff 100%)',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#111111' }}>
            {isEditMode ? 'Chỉnh sửa bài giảng' : 'Thêm bài giảng'}
          </h2>
          {fixedCourseTitle && (
            <p style={{ margin: '3px 0 0', fontSize: 13, color: '#64748b' }}>
              Khóa học: <strong style={{ color: '#4a9dec' }}>{fixedCourseTitle}</strong>
            </p>
          )}
        </div>
        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              border: '1px solid #e2e8f0',
              background: '#fff',
              color: '#475569',
              cursor: 'pointer',
              fontSize: 16,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <i className="fa-solid fa-xmark" />
          </button>
        )}
      </div>

      {/* Body */}
      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
      >
        <div
          style={{
            padding: '20px 24px',
            overflowY: mode === 'modal' ? 'auto' : 'visible',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          {!fixedCourseId && (
            <div>
              <label htmlFor="ls-course" style={labelStyle}>
                Khóa học <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <select
                id="ls-course"
                required
                disabled={loadingMeta}
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                style={inputStyle}
              >
                <option value="">{loadingMeta ? 'Đang tải khóa học...' : 'Chọn khóa học'}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Tiêu đề bài giảng */}
          <div>
            <label htmlFor="ls-title" style={labelStyle}>
              Tiêu đề bài giảng <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              id="ls-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Bài 1: Sử dụng hàm VLOOKUP và XLOOKUP cơ bản"
              style={inputStyle}
            />
          </div>

          {/* Chương học */}
          <div>
            <label htmlFor="ls-chapter" style={labelStyle}>
              Chương học <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <select
              id="ls-chapter"
              required
              value={chapterTitle}
              onChange={(e) => setChapterTitle(e.target.value)}
              style={inputStyle}
            >
              {chapterOptions.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
              <option value="__CUSTOM__">+ Nhập tên chương mới...</option>
            </select>
            {chapterTitle === '__CUSTOM__' && (
              <input
                type="text"
                required
                value={customChapter}
                onChange={(e) => setCustomChapter(e.target.value)}
                placeholder="VD: Chương 5: Trình chiếu nâng cao"
                style={{ ...inputStyle, marginTop: 8 }}
              />
            )}
          </div>

          {/* Loại bài giảng */}
          <div>
            <label style={labelStyle}>
              Loại bài giảng <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                gap: 10,
              }}
            >
              {LESSON_TYPES.map((t) => {
                const active = lessonType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLessonType(t.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '11px 13px',
                      borderRadius: 12,
                      border: active ? '1.5px solid #4a9dec' : '1.5px solid #e2e8f0',
                      background: active ? '#f0f7ff' : '#fff',
                      color: active ? '#111111' : '#334155',
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 9,
                        background: active ? '#4a9dec' : '#f1f5f9',
                        color: active ? '#fff' : '#475569',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 15,
                        flexShrink: 0,
                      }}
                    >
                      <i className={`fa-solid ${t.icon}`} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.25 }}>{t.label}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{t.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic section by lessonType */}
          {lessonType === 'VIDEO' && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                padding: 16,
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <div>
                <label htmlFor="ls-video-url" style={labelStyle}>Đường dẫn video</label>
                <input
                  id="ls-video-url"
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... hoặc đường dẫn MP4"
                  style={inputStyle}
                />
              </div>

              <div>
                <input
                  ref={videoInputRef}
                  type="file"
                  accept=".mp4,.webm,video/mp4,video/webm"
                  onChange={handleVideoFileChange}
                  style={{ display: 'none' }}
                />
                <div
                  onClick={() => videoInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') videoInputRef.current?.click();
                  }}
                  style={{
                    border: '1.5px dashed #93c5fd',
                    borderRadius: 12,
                    padding: '16px',
                    background: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    cursor: 'pointer',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 10,
                        background: '#e0effe',
                        color: '#4a9dec',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 17,
                      }}
                    >
                      <i className="fa-solid fa-film" />
                    </div>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#111111' }}>
                        {videoFile ? videoFile.name : 'Hoặc tải video bài giảng'}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>MP4, WebM</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <span
                      style={{
                        padding: '6px 13px',
                        borderRadius: 8,
                        border: '1px solid #bae0fd',
                        background: '#f0f7ff',
                        color: '#4a9dec',
                        fontSize: 12.5,
                        fontWeight: 700,
                      }}
                    >
                      <i className="fa-solid fa-upload" style={{ marginRight: 5 }} />
                      {videoFile ? 'Đổi video' : 'Chọn video'}
                    </span>
                    {videoFile && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setVideoFile(null);
                          if (videoInputRef.current) videoInputRef.current.value = '';
                        }}
                        style={{
                          border: 'none',
                          background: '#fee2e2',
                          color: '#dc2626',
                          borderRadius: 8,
                          padding: '6px 10px',
                          cursor: 'pointer',
                        }}
                      >
                        <i className="fa-solid fa-trash" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {lessonType === 'THEORY' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isDraggingImage) setIsDraggingImage(true);
              }}
              onDragLeave={() => setIsDraggingImage(false)}
              onDrop={handleEditorDrop}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                padding: 16,
                borderRadius: 12,
                background: isDraggingImage ? '#f0f7ff' : '#f8fafc',
                border: isDraggingImage ? '2px dashed #4a9dec' : '1px solid #e2e8f0',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <label htmlFor="ls-content" style={{ ...labelStyle, marginBottom: 0 }}>
                  Nội dung bài giảng lý thuyết
                </label>
                <div style={{ display: 'inline-flex', background: '#e2e8f0', padding: 3, borderRadius: 9, gap: 3 }}>
                  <button
                    type="button"
                    onClick={() => setContentViewMode('edit')}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 7,
                      border: 'none',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: contentViewMode === 'edit' ? '#111111' : 'transparent',
                      color: contentViewMode === 'edit' ? '#ffffff' : '#475569',
                    }}
                  >
                    <i className="fa-solid fa-code" style={{ marginRight: 5 }} />
                    Soạn thảo
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentViewMode('preview')}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 7,
                      border: 'none',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: contentViewMode === 'preview' ? '#4a9dec' : 'transparent',
                      color: contentViewMode === 'preview' ? '#111111' : '#475569',
                    }}
                  >
                    <i className="fa-solid fa-eye" style={{ marginRight: 5 }} />
                    Xem trước
                  </button>
                </div>
              </div>

              {/* Image Upload / URL / Paste / Drag-Drop Toolbar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    ref={imageUploadInputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                    multiple
                    onChange={(e) => {
                      handleUploadAndInsertImages(e.target.files);
                      e.target.value = '';
                    }}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={uploadingImage}
                    onClick={() => imageUploadInputRef.current?.click()}
                    style={{
                      background: '#111111',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: 12.5,
                      padding: '6px 12px',
                    }}
                  >
                    <i className={`fa-solid ${uploadingImage ? 'fa-spinner fa-spin' : 'fa-image'}`} style={{ marginRight: 6, color: '#4a9dec' }} />
                    {uploadingImage ? 'Đang tải ảnh...' : 'Tải ảnh lên'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      setImageDialog({
                        mode: 'url',
                        src: '',
                        alt: '',
                        caption: '',
                        width: '100%',
                        align: 'center',
                      })
                    }
                    style={{ fontSize: 12.5, padding: '6px 12px' }}
                  >
                    <i className="fa-solid fa-link" style={{ marginRight: 6 }} />
                    Chèn ảnh từ URL
                  </button>
                </div>
                <span style={{ fontSize: 11.5, color: '#64748b' }}>
                  <i className="fa-solid fa-paste" style={{ marginRight: 5, color: '#4a9dec' }} />
                  Kéo thả hoặc dán (Ctrl+V) ảnh PNG, JPG, WebP, SVG
                </span>
              </div>

              {/* Relative Images Detected in Imported HTML */}
              {relativeImages.length > 0 && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#fffbeb',
                    border: '1px solid #fcd34d',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#92400e' }}>
                      <i className="fa-solid fa-triangle-exclamation" style={{ marginRight: 6 }} />
                      Phát hiện {relativeImages.length} đường dẫn ảnh tương đối trong HTML
                    </div>
                    <div style={{ fontSize: 11.5, color: '#b45309', marginTop: 2 }}>
                      {relativeImages.map((r) => r.basename).join(', ')}
                    </div>
                  </div>
                  <div>
                    <input
                      ref={relativeImagesInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                      multiple
                      onChange={handleUploadRelativeImages}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={uploadingImage}
                      onClick={() => relativeImagesInputRef.current?.click()}
                      style={{ background: '#4a9dec', color: '#111111', border: 'none', fontWeight: 700, fontSize: 12 }}
                    >
                      <i className="fa-solid fa-cloud-arrow-up" style={{ marginRight: 5 }} />
                      Tải ảnh đính kèm lên máy chủ
                    </button>
                  </div>
                </div>
              )}

              {contentViewMode === 'edit' ? (
                <textarea
                  ref={contentTextareaRef}
                  id="ls-content"
                  rows={8}
                  value={content}
                  onPaste={handleEditorPaste}
                  onChange={(e) => {
                    setContent(e.target.value);
                    setRawContentBeforeBreak(e.target.value);
                  }}
                  placeholder="Nhập nội dung chi tiết bài học (hỗ trợ văn bản/HTML, kéo thả hoặc dán ảnh trực tiếp)..."
                  style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
                />
              ) : (
                <div
                  onErrorCapture={handlePreviewImgError}
                  style={{
                    minHeight: 180,
                    maxHeight: 380,
                    overflowY: 'auto',
                    padding: '14px 16px',
                    borderRadius: 10,
                    border: '1.5px solid #bae0fd',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: 14,
                    lineHeight: 1.7,
                  }}
                >
                  {content.trim() ? (
                    <div
                      className="w3-article-content"
                      style={{ margin: 0 }}
                      dangerouslySetInnerHTML={{
                        __html: autoLineBreak ? applyAutoLineBreak(content) : sanitizeLessonHtml(content),
                      }}
                    />
                  ) : (
                    <div style={{ color: '#94a3b8', textAlign: 'center', padding: '42px 12px' }}>
                      Chưa có nội dung để xem trước. Hãy nhập nội dung, dán ảnh hoặc tải tệp bài giảng bên dưới.
                    </div>
                  )}
                </div>
              )}

              {/* Embedded Images Strip (Edit size, alignment, caption, alt text) */}
              {lessonImages.length > 0 && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 8 }}>
                    <i className="fa-solid fa-images" style={{ marginRight: 6, color: '#4a9dec' }} />
                    Hình ảnh trong bài giảng ({lessonImages.length}) — bấm bút để chỉnh kích thước, căn lề, chú thích &amp; alt
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {lessonImages.map((img) => (
                      <div
                        key={`img-${img.index}-${img.src}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '6px 8px',
                          borderRadius: 8,
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                        }}
                      >
                        <img
                          src={img.src || FALLBACK_IMAGE_SVG}
                          alt={img.alt || 'preview'}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_IMAGE_SVG;
                          }}
                          style={{
                            width: 48,
                            height: 36,
                            objectFit: 'cover',
                            borderRadius: 6,
                            border: '1px solid #cbd5e1',
                            background: '#fff',
                            flexShrink: 0,
                          }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 700, color: '#111111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {img.caption || img.alt || img.src}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b' }}>
                            Rộng: <b>{img.width}</b> · Căn: <b>{img.align === 'left' ? 'Trái' : img.align === 'right' ? 'Phải' : 'Giữa'}</b>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Chỉnh sửa hình ảnh"
                          onClick={() =>
                            setImageDialog({
                              mode: 'edit',
                              index: img.index,
                              src: img.src,
                              alt: img.alt,
                              caption: img.caption,
                              width: img.width || '100%',
                              align: img.align || 'center',
                            })
                          }
                          style={{ padding: '4px 8px', fontSize: 12, color: '#1d6fb8', borderColor: '#bae0fd' }}
                        >
                          <i className="fa-solid fa-pen" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Xóa hình ảnh khỏi bài"
                          onClick={() => {
                            const updated = removeImageFromHtml(content, img.index);
                            setContent(updated);
                            setRawContentBeforeBreak(updated);
                          }}
                          style={{ padding: '4px 8px', fontSize: 12, color: '#dc2626', borderColor: '#fecaca' }}
                        >
                          <i className="fa-solid fa-trash" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <input
                    ref={contentInputRef}
                    type="file"
                    accept=".docx,.doc,.pdf,.html,.htm,.txt,.md"
                    onChange={handleContentFileChange}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    onClick={() => contentInputRef.current?.click()}
                    className="btn btn-outline btn-sm"
                    disabled={parsingContentFile}
                  >
                    <i className={`fa-solid ${parsingContentFile ? 'fa-spinner fa-spin' : 'fa-file-import'}`} style={{ marginRight: 6 }} />
                    {parsingContentFile
                      ? 'Đang trích xuất nội dung...'
                      : contentFile
                        ? `Đã chọn: ${contentFile.name} (đổi tệp)`
                        : 'Hoặc tải tệp (.docx, .pdf, .html, .txt) để trích xuất & xem trước'}
                  </button>
                </div>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#1e293b',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={autoLineBreak}
                    onChange={(e) => handleToggleAutoLineBreak(e.target.checked)}
                    style={{ accentColor: '#4a9dec', width: 16, height: 16, cursor: 'pointer' }}
                  />
                  Tự động xuống dòng &amp; tách đoạn
                </label>
              </div>
            </div>
          )}

          {lessonType === 'DOCUMENT' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div>
                <label htmlFor="ls-pdf-url" style={labelStyle}>Đường dẫn tài liệu (PDF / Google Drive)</label>
                <input
                  id="ls-pdf-url"
                  type="url"
                  value={pdfUrl}
                  onChange={(e) => setPdfUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/... hoặc link PDF"
                  style={inputStyle}
                />
              </div>
              <div>
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,.docx,.doc,.pptx,.xlsx"
                  onChange={(e) => setDocumentFile(e.target.files?.[0] || null)}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  className="btn btn-outline btn-sm"
                >
                  <i className="fa-solid fa-file-arrow-up" style={{ marginRight: 6 }} />
                  {documentFile ? `Đã chọn: ${documentFile.name}` : 'Hoặc tải tệp tài liệu (PDF, DOCX, PPTX)'}
                </button>
              </div>
            </div>
          )}

          {lessonType === 'PRACTICE' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div>
                <label htmlFor="ls-compiler" style={labelStyle}>Ứng dụng thực hành</label>
                <select
                  id="ls-compiler"
                  value={practiceCompiler}
                  onChange={(e) => setPracticeCompiler(e.target.value)}
                  style={inputStyle}
                >
                  <option value="excel">Microsoft Excel (.xlsx)</option>
                  <option value="word">Microsoft Word (.docx)</option>
                  <option value="powerpoint">Microsoft PowerPoint (.pptx)</option>
                </select>
              </div>
              <div>
                <label htmlFor="ls-practice-ins" style={labelStyle}>Đề bài & hướng dẫn thực hành</label>
                <textarea
                  id="ls-practice-ins"
                  rows={4}
                  value={practiceInstructions}
                  onChange={(e) => setPracticeInstructions(e.target.value)}
                  placeholder="Mô tả các yêu cầu cần thực hiện trong bài thực hành..."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  ref={practiceInputRef}
                  type="file"
                  accept=".xlsx,.xls,.docx,.doc,.pptx,.zip"
                  onChange={(e) => setPracticeFile(e.target.files?.[0] || null)}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  onClick={() => practiceInputRef.current?.click()}
                  className="btn btn-outline btn-sm"
                >
                  <i className="fa-solid fa-upload" style={{ marginRight: 6 }} />
                  {practiceFile ? `Tệp mẫu: ${practiceFile.name}` : 'Tải tệp dữ liệu mẫu (.xlsx, .docx, .pptx)'}
                </button>
                {documents.length > 0 && (
                  <select
                    value={selectedDocumentUrl}
                    onChange={(e) => setSelectedDocumentUrl(e.target.value)}
                    style={{ ...inputStyle, width: 'auto', flex: 1, minWidth: 200 }}
                  >
                    <option value="">-- Hoặc chọn từ thư viện tài liệu --</option>
                    {documents.map((d) => (
                      <option key={d.id} value={d.filePath}>
                        {d.title || d.fileName}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

          {lessonType === 'QUIZ' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <label style={labelStyle}>Tải bộ câu hỏi trắc nghiệm</label>
              <input
                ref={quizInputRef}
                type="file"
                accept=".xlsx,.xls,.docx,.doc,.pdf,.csv,.txt,.json"
                onChange={(e) => setQuizFile(e.target.files?.[0] || null)}
                style={{ display: 'none' }}
              />
              <div
                onClick={() => quizInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') quizInputRef.current?.click();
                }}
                style={{
                  border: '1.5px dashed #93c5fd',
                  borderRadius: 12,
                  padding: 16,
                  background: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  cursor: 'pointer',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#111111' }}>
                    {quizFile ? quizFile.name : 'Tải tệp câu hỏi trắc nghiệm'}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Hỗ trợ Excel (.xlsx), Word (.docx), PDF, CSV, TXT</div>
                </div>
                <span style={{ padding: '6px 13px', borderRadius: 8, border: '1px solid #bae0fd', background: '#f0f7ff', color: '#4a9dec', fontSize: 12.5, fontWeight: 700 }}>
                  <i className="fa-solid fa-upload" style={{ marginRight: 5 }} /> Chọn tệp
                </span>
              </div>
            </div>
          )}

          {/* Mô tả bài giảng */}
          <div>
            <label htmlFor="ls-desc" style={labelStyle}>Mô tả bài giảng</label>
            <textarea
              id="ls-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tóm tắt nội dung và mục tiêu cần đạt sau khi học bài này..."
              style={{ ...inputStyle, resize: 'vertical' }}
            />
          </div>

          {/* Thời lượng & Thứ tự hiển thị */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div>
              <label htmlFor="ls-duration" style={labelStyle}>Thời lượng (phút)</label>
              <input
                id="ls-duration"
                type="number"
                min={1}
                max={600}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="ls-order" style={labelStyle}>Thứ tự hiển thị</label>
              <input
                id="ls-order"
                type="number"
                min={1}
                value={orderIndex}
                onChange={(e) => setOrderIndex(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {/* Cấu hình bài giảng */}
          <div>
            <label style={labelStyle}>Cấu hình bài giảng</label>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                padding: '13px 15px',
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={allowPreview}
                  onChange={(e) => setAllowPreview(e.target.checked)}
                  style={{ width: 17, height: 17, accentColor: '#4a9dec' }}
                />
                Cho phép xem trước khi đăng ký khóa học
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={isRequired}
                  onChange={(e) => setIsRequired(e.target.checked)}
                  style={{ width: 17, height: 17, accentColor: '#4a9dec' }}
                />
                Bắt buộc hoàn thành bài giảng
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={allowNotesComments}
                  onChange={(e) => setAllowNotesComments(e.target.checked)}
                  style={{ width: 17, height: 17, accentColor: '#4a9dec' }}
                />
                Cho phép ghi chú và bình luận
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={useForRag}
                  onChange={(e) => setUseForRag(e.target.checked)}
                  style={{ width: 17, height: 17, accentColor: '#4a9dec' }}
                />
                Sử dụng nội dung làm nguồn tri thức RAG
              </label>
            </div>
          </div>

          {/* Kiểm tra cuối bài (Điều kiện mở khóa bài tiếp theo) */}
          <div
            style={{
              marginTop: 18,
              padding: 16,
              borderRadius: 12,
              border: requireCheckpoint ? '1.5px solid #4a9dec' : '1px solid #e2e8f0',
              background: requireCheckpoint ? '#f0f7ff' : '#f8fafc',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 700, color: '#0f172a', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={requireCheckpoint}
                  onChange={(e) => handleToggleCheckpoint(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: '#2563eb' }}
                />
                <span>
                  <i className="fa-solid fa-shield-halved" style={{ color: '#2563eb', marginRight: 6 }} />
                  Kiểm tra cuối bài (Bắt buộc đạt mới cho qua bài tiếp theo)
                </span>
              </label>

              {requireCheckpoint && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>Ngưỡng đạt (%):</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={checkpointPassPercent}
                    onChange={(e) => setCheckpointPassPercent(e.target.value)}
                    style={{
                      width: 74,
                      padding: '5px 8px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      fontSize: 13,
                      fontWeight: 700,
                      textAlign: 'center',
                      background: '#fff',
                    }}
                  />
                </div>
              )}
            </div>

            {requireCheckpoint && (
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: 12.5, color: '#475569' }}>
                  Học viên phải trả lời đạt tối thiểu <strong>{checkpointPassPercent || 70}%</strong> các câu hỏi bên dưới thì hệ thống mới mở khóa bài giảng tiếp theo.
                </div>

                {checkpointQuestions.map((q, idx) => (
                  <div
                    key={q.id || idx}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: 10,
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 13, color: '#1e3a8a' }}>Câu hỏi #{idx + 1}</strong>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <select
                          value={q.type || 'SHORT_ANSWER'}
                          onChange={(e) => handleUpdateCheckpointQuestion(idx, 'type', e.target.value)}
                          style={{
                            padding: '5px 8px',
                            borderRadius: 7,
                            border: '1px solid #cbd5e1',
                            fontSize: 12.5,
                            fontWeight: 600,
                            background: '#f8fafc',
                          }}
                        >
                          <option value="SHORT_ANSWER">Điền đáp án ngắn</option>
                          <option value="MCQ">Trắc nghiệm (A/B/C/D)</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveCheckpointQuestion(idx)}
                          style={{
                            padding: '4px 9px',
                            borderRadius: 7,
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#dc2626',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <i className="fa-solid fa-trash-can" /> Xóa
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={q.questionText}
                      onChange={(e) => handleUpdateCheckpointQuestion(idx, 'questionText', e.target.value)}
                      placeholder="VD: Phím tắt nào giúp mở nhanh hộp thoại định dạng Font nâng cao trong Word?"
                      style={{ ...inputStyle, padding: '8px 10px', fontSize: 13 }}
                    />

                    {q.type === 'MCQ' ? (
                      <>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                          {['A', 'B', 'C', 'D'].map((opt) => (
                            <input
                              key={opt}
                              type="text"
                              value={q[`option${opt}`] || ''}
                              onChange={(e) => handleUpdateCheckpointQuestion(idx, `option${opt}`, e.target.value)}
                              placeholder={`Đáp án ${opt}...`}
                              style={{ ...inputStyle, padding: '7px 10px', fontSize: 12.5 }}
                            />
                          ))}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>Đáp án đúng:</span>
                          {['A', 'B', 'C', 'D'].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleUpdateCheckpointQuestion(idx, 'correctAnswer', opt)}
                              style={{
                                padding: '4px 12px',
                                borderRadius: 7,
                                fontSize: 12.5,
                                fontWeight: 700,
                                cursor: 'pointer',
                                border: String(q.correctAnswer).toUpperCase() === opt ? '1.5px solid #16a34a' : '1px solid #cbd5e1',
                                background: String(q.correctAnswer).toUpperCase() === opt ? '#dcfce7' : '#fff',
                                color: String(q.correctAnswer).toUpperCase() === opt ? '#15803d' : '#475569',
                              }}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div>
                        <input
                          type="text"
                          value={q.correctAnswer}
                          onChange={(e) => handleUpdateCheckpointQuestion(idx, 'correctAnswer', e.target.value)}
                          placeholder="Đáp án đúng (VD: Ctrl + D — nhiều đáp án cách nhau bằng dấu |)"
                          style={{ ...inputStyle, padding: '8px 10px', fontSize: 13 }}
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={q.explanation || ''}
                      onChange={(e) => handleUpdateCheckpointQuestion(idx, 'explanation', e.target.value)}
                      placeholder="Giải thích ngắn gọn sau khi học viên nộp (tùy chọn)..."
                      style={{ ...inputStyle, padding: '7px 10px', fontSize: 12.5 }}
                    />
                  </div>
                ))}

                <div>
                  <button
                    type="button"
                    onClick={handleAddCheckpointQuestion}
                    style={{
                      padding: '7px 14px',
                      borderRadius: 8,
                      border: '1.5px dashed #3b82f6',
                      background: '#ffffff',
                      color: '#2563eb',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <i className="fa-solid fa-plus" style={{ marginRight: 6 }} />
                    Thêm câu hỏi kiểm tra cuối bài
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid #e2e8f0',
            background: '#f8fafc',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
          }}
        >
          <button
            type="button"
            className="btn btn-outline"
            onClick={onClose}
            disabled={submitting}
            style={{ padding: '10px 18px', fontWeight: 700 }}
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ padding: '10px 22px', fontWeight: 700 }}
          >
            {submitting ? 'Đang lưu...' : isEditMode ? 'Cập nhật bài giảng' : 'Lưu bài giảng'}
          </button>
        </div>
      </form>
    </div>
  );

  const imageModal = imageDialog ? (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10010,
        background: 'rgba(17, 17, 17, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={() => setImageDialog(null)}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: 16,
          width: '100%',
          maxWidth: 500,
          padding: 22,
          boxShadow: '0 24px 60px rgba(17, 17, 17, 0.25)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#111111' }}>
            <i className="fa-solid fa-image" style={{ color: '#4a9dec', marginRight: 8 }} />
            {imageDialog.mode === 'edit' ? 'Chỉnh sửa hình ảnh' : 'Chèn hình ảnh từ URL'}
          </h3>
          <button
            type="button"
            onClick={() => setImageDialog(null)}
            style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer' }}
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={labelStyle}>Đường dẫn hình ảnh (URL) *</label>
            <input
              type="text"
              value={imageDialog.src}
              onChange={(e) => setImageDialog({ ...imageDialog, src: e.target.value })}
              placeholder="https://... hoặc /uploads/lesson-images/..."
              style={inputStyle}
            />
          </div>

          {imageDialog.src?.trim() && (
            <div style={{ textAlign: imageDialog.align || 'center', padding: 10, borderRadius: 10, background: '#f0f7ff', border: '1px solid #bae0fd' }}>
              <img
                src={imageDialog.src}
                alt={imageDialog.alt || 'preview'}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_IMAGE_SVG;
                }}
                style={{
                  width: imageDialog.width || '100%',
                  maxWidth: '100%',
                  maxHeight: 160,
                  objectFit: 'contain',
                  borderRadius: 8,
                }}
              />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>Kích thước chiều rộng</label>
              <div style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                {IMAGE_WIDTH_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setImageDialog({ ...imageDialog, width: preset })}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 7,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: imageDialog.width === preset ? '1px solid #111111' : '1px solid #cbd5e1',
                      background: imageDialog.width === preset ? '#111111' : '#fff',
                      color: imageDialog.width === preset ? '#fff' : '#334155',
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={imageDialog.width}
                onChange={(e) => setImageDialog({ ...imageDialog, width: e.target.value })}
                placeholder="VD: 80% hoặc 480px"
                style={{ ...inputStyle, padding: '7px 10px', fontSize: 13 }}
              />
            </div>

            <div>
              <label style={labelStyle}>Căn lề hình ảnh</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                {[
                  { id: 'left', label: 'Trái', icon: 'fa-align-left' },
                  { id: 'center', label: 'Giữa', icon: 'fa-align-center' },
                  { id: 'right', label: 'Phải', icon: 'fa-align-right' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setImageDialog({ ...imageDialog, align: opt.id })}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: imageDialog.align === opt.id ? '1.5px solid #4a9dec' : '1px solid #cbd5e1',
                      background: imageDialog.align === opt.id ? '#f0f7ff' : '#fff',
                      color: '#111111',
                    }}
                  >
                    <i className={`fa-solid ${opt.icon}`} style={{ display: 'block', marginBottom: 3 }} />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label style={labelStyle}>Chú thích dưới ảnh (Caption)</label>
            <input
              type="text"
              value={imageDialog.caption}
              onChange={(e) => setImageDialog({ ...imageDialog, caption: e.target.value })}
              placeholder="VD: Hình 1.1: Nhóm lệnh Clipboard trong Microsoft Word"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Văn bản thay thế (Alt text - hỗ trợ SEO &amp; trợ năng)</label>
            <input
              type="text"
              value={imageDialog.alt}
              onChange={(e) => setImageDialog({ ...imageDialog, alt: e.target.value })}
              placeholder="Mô tả ngắn gọn nội dung hình ảnh..."
              style={inputStyle}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-outline" onClick={() => setImageDialog(null)}>
              Hủy
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSaveImageDialog}>
              {imageDialog.mode === 'edit' ? 'Lưu hình ảnh' : 'Chèn hình ảnh'}
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  if (mode === 'page') {
    return (
      <>
        {dialogCard}
        {imageModal}
      </>
    );
  }

  return (
    <>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9995,
          background: 'rgba(15, 23, 42, 0.55)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
        }}
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Thêm bài giảng"
      >
        {dialogCard}
      </div>
      {imageModal}
    </>
  );
}
