import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import InstructorLayout from '../../layouts/InstructorLayout';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import './AssessmentStyles.css';

const STEPS = [
  { num: 1, title: 'Thông tin & Cấp độ', sub: 'Cơ bản / Nâng cao, mô đun' },
  { num: 2, title: 'Phần 1: Lý thuyết', sub: 'Câu hỏi trắc nghiệm & thời gian' },
  { num: 3, title: 'Phần 2: Thực hành', sub: 'Gắn đề Word / Excel / PowerPoint' },
  { num: 4, title: 'Tiêu chí chấm điểm', sub: 'Phân tích AI & xác nhận 10đ' },
  { num: 5, title: 'Cấu hình & Xuất bản', sub: 'Ngưỡng đạt, công bố & xem trước' },
];

const QUESTION_TYPES = [
  { value: 'SINGLE_CHOICE', label: 'Trắc nghiệm một đáp án' },
  { value: 'MULTIPLE_CHOICE', label: 'Trắc nghiệm nhiều đáp án' },
  { value: 'TRUE_FALSE', label: 'Đúng / Sai' },
  { value: 'FILL_IN_BLANK', label: 'Điền vào chỗ trống' },
  { value: 'MATCHING', label: 'Ghép cặp' },
];

export default function AssessmentWizardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { confirm } = useDialog();

  const [assessmentId, setAssessmentId] = useState(id ? Number(id) : null);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [meta, setMeta] = useState({ subjects: [], topics: [], courses: [], lessons: [] });

  // Step 1 & Step 3 form state
  const [form, setForm] = useState({
    title: '',
    description: '',
    thumbnailUrl: '',
    subjectId: '',
    courseId: '',
    topicNames: '',
    difficultyLevel: 'MEDIUM',
    assessmentLevel: 'BASIC',
    moduleCode: '',
    requireBasicPassed: false,
    examFormat: 'COMBINED',
    durationMinutes: 45,
    theoryDurationMinutes: 45,
    practicalDurationMinutes: 45,
    passScore: 5,
    theoryPassScore: 5,
    practicalPassScore: 5,
    resultVisibility: 'IMMEDIATE',
    instructions: 'Đọc kỹ từng câu hỏi và hoàn thành bài đánh giá trước khi hết thời gian.',
    enableTimeLimit: true,
    maxAttempts: 0,
    shuffleQuestions: false,
    shuffleOptions: false,
    allowBackNavigation: true,
    allowFlagQuestions: true,
    autoSaveAnswers: true,
    autoSubmitOnTimeout: true,
    showAnswers: true,
    showDetailedExplanation: true,
    allowAiExplanation: true,
    allowRetake: true,
    autoDistributeScores: true,
    openAt: '',
    closeAt: '',
  });

  // Step 2 questions state
  const [questions, setQuestions] = useState([]);
  const [bankQuestions, setBankQuestions] = useState([]);
  const [qTab, setQTab] = useState('manual'); // manual | bank | random | import | ai
  const [selectedBankIds, setSelectedBankIds] = useState([]);
  const [randomCfg, setRandomCfg] = useState({ count: 10, topicId: '', difficulty: '' });
  const [importFile, setImportFile] = useState(null);
  const [aiCfg, setAiCfg] = useState({ topic: '', lessonId: '', numQuestions: 5, difficulty: 'MEDIUM' });
  const [aiDrafts, setAiDrafts] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);

  // Step 3 practical tasks state
  const [availableTasks, setAvailableTasks] = useState([]);
  const [selectedTasks, setSelectedTasks] = useState([]); // [{ taskId, examScore, title, subjectName, criteriaConfirmed, criteriaTotal, criteriaCount }]
  const [savingPractical, setSavingPractical] = useState(false);
  const [showCreatePracticalModal, setShowCreatePracticalModal] = useState(false);
  const [editingPracticalTask, setEditingPracticalTask] = useState(null);
  const [creatingPractical, setCreatingPractical] = useState(false);
  const [newTaskForm, setNewTaskForm] = useState({
    subjectId: '',
    title: '',
    description: '',
    instructionText: '',
    duration: 30,
    gradingMethod: 'HYBRID',
  });
  const [newTaskFiles, setNewTaskFiles] = useState({ instructionFile: null, templateFile: null, referenceFile: null });

  // Step 4 inline criteria state (analyze AI, view/edit/add/delete, confirm directly without leaving wizard)
  const [taskCriteriaMap, setTaskCriteriaMap] = useState({});
  const [critModal, setCritModal] = useState({
    open: false,
    taskId: null,
    saving: false,
    form: {
      id: null,
      name: '',
      criterionType: '',
      expectedValue: '',
      score: 1.0,
      gradingMode: 'AUTO',
    },
  });

  // Manual question form
  const [manualQ, setManualQ] = useState({
    content: '',
    type: 'SINGLE_CHOICE',
    difficulty: 'MEDIUM',
    topicId: '',
    score: 1,
    explanation: '',
    options: [
      { content: '', isCorrect: true },
      { content: '', isCorrect: false },
      { content: '', isCorrect: false },
      { content: '', isCorrect: false },
    ],
    correctTextAnswer: '',
    matchingPairs: [
      { left: '', right: '' },
      { left: '', right: '' },
    ],
  });

  const loadAssessment = useCallback(async (targetId) => {
    if (!targetId) return;
    try {
      const res = await api.get(`/api/assessments/instructor/${targetId}`);
      if (res.data?.success) {
        const a = res.data.assessment;
        setForm({
          title: a.title || '',
          description: a.description || '',
          thumbnailUrl: a.thumbnailUrl || '',
          subjectId: a.subjectId ? String(a.subjectId) : '',
          courseId: a.courseId ? String(a.courseId) : '',
          topicNames: a.topicNames || '',
          difficultyLevel: a.difficultyLevel || 'MEDIUM',
          assessmentLevel: a.assessmentLevel || 'BASIC',
          moduleCode: a.moduleCode || '',
          requireBasicPassed: a.requireBasicPassed ?? false,
          examFormat: a.examFormat || 'COMBINED',
          durationMinutes: a.durationMinutes ?? 45,
          theoryDurationMinutes: a.theoryDurationMinutes ?? a.durationMinutes ?? 45,
          practicalDurationMinutes: a.practicalDurationMinutes ?? a.durationMinutes ?? 45,
          passScore: a.passScore ?? 5,
          theoryPassScore: a.theoryPassScore ?? 5,
          practicalPassScore: a.practicalPassScore ?? 5,
          resultVisibility: a.resultVisibility || 'IMMEDIATE',
          instructions: a.instructions || '',
          enableTimeLimit: a.enableTimeLimit ?? true,
          maxAttempts: a.maxAttempts ?? 0,
          shuffleQuestions: a.shuffleQuestions ?? false,
          shuffleOptions: a.shuffleOptions ?? false,
          allowBackNavigation: a.allowBackNavigation ?? true,
          allowFlagQuestions: a.allowFlagQuestions ?? true,
          autoSaveAnswers: a.autoSaveAnswers ?? true,
          autoSubmitOnTimeout: a.autoSubmitOnTimeout ?? true,
          showAnswers: a.showAnswers ?? true,
          showDetailedExplanation: a.showDetailedExplanation ?? true,
          allowAiExplanation: a.allowAiExplanation ?? true,
          allowRetake: a.allowRetake ?? true,
          autoDistributeScores: a.autoDistributeScores ?? true,
          openAt: a.openAt ? String(a.openAt).slice(0, 16) : '',
          closeAt: a.closeAt ? String(a.closeAt).slice(0, 16) : '',
        });
        setQuestions(a.questions || []);
        setBankQuestions(res.data.bankQuestions || []);
        if (Array.isArray(a.practicalTasks) && a.practicalTasks.length > 0) {
          setSelectedTasks(
            a.practicalTasks.map((pt) => ({
              taskId: pt.taskId || pt.id,
              examScore: pt.examScore ?? 10,
              title: pt.title,
              subjectName: pt.subjectName,
              criteriaConfirmed: Boolean(pt.criteriaConfirmed),
              criteriaTotal: pt.criteriaTotal || 0,
              criteriaCount: pt.criteriaCount || 0,
            }))
          );
          setAvailableTasks((prev) => {
            const existingIds = new Set(prev.map((x) => x.id));
            const extras = a.practicalTasks
              .filter((pt) => !existingIds.has(pt.taskId || pt.id))
              .map((pt) => ({
                id: pt.taskId || pt.id,
                title: pt.title,
                subjectName: pt.subjectName,
                criteriaConfirmed: Boolean(pt.criteriaConfirmed),
                criteriaTotal: pt.criteriaTotal || 0,
                criteriaCount: pt.criteriaCount || 0,
              }));
            return extras.length > 0 ? [...extras, ...prev] : prev;
          });
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải thông tin bài đánh giá.');
    }
  }, [toast]);

  useEffect(() => {
    const init = async () => {
      try {
        const mRes = await api.get('/api/assessments/meta');
        if (mRes.data?.success) {
          setMeta(mRes.data);
          if (!id && mRes.data.subjects?.length) {
            setForm((f) => ({ ...f, subjectId: String(mRes.data.subjects[0].id) }));
          }
        }
        try {
          const tRes = await api.get('/api/web/certbank/tasks', { params: { scope: 'ASSESSMENT' } });
          if (tRes.data?.success) setAvailableTasks(tRes.data.tasks || []);
        } catch {
          // ignore if unavailable
        }
        if (id) {
          await loadAssessment(Number(id));
        }
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [id, loadAssessment]);

  const openCreatePracticalModal = () => {
    setEditingPracticalTask(null);
    setNewTaskForm({
      subjectId: form.subjectId || String(meta.subjects?.[0]?.id || ''),
      title: '',
      description: '',
      instructionText: '',
      duration: Number(form.practicalDurationMinutes || form.durationMinutes || 30),
      gradingMethod: 'HYBRID',
    });
    setNewTaskFiles({ instructionFile: null, templateFile: null, referenceFile: null });
    setShowCreatePracticalModal(true);
  };

  const openEditPracticalModal = async (task) => {
    let full = task;
    try {
      const res = await api.get(`/api/web/certbank/tasks/${task.id}`);
      if (res.data?.success && res.data.task) full = res.data.task;
    } catch {
      // fallback to list item
    }
    setEditingPracticalTask(full);
    setNewTaskForm({
      subjectId: String(full.subjectId || form.subjectId || meta.subjects?.[0]?.id || ''),
      title: full.title || '',
      description: full.description || '',
      instructionText: full.instructionText || '',
      duration: Number(form.practicalDurationMinutes || form.durationMinutes || full.duration || 30),
      gradingMethod: full.gradingMethod || 'HYBRID',
    });
    setNewTaskFiles({ instructionFile: null, templateFile: null, referenceFile: null });
    setShowCreatePracticalModal(true);
  };

  const handleDeleteAssessmentPracticalTask = async (task) => {
    const ok = await confirm({
      title: 'Xóa đề thực hành',
      message: `Bạn có chắc chắn muốn xóa đề thực hành "${task.title}"? Các file đính kèm và tiêu chí của đề này cũng sẽ bị xóa.`,
      confirmText: 'Xóa đề',
      cancelText: 'Hủy',
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/certbank/tasks/${task.id}`);
      toast.success(res.data?.message || 'Đã xóa đề thực hành!');
      setAvailableTasks((prev) => prev.filter((x) => x.id !== task.id));
      setSelectedTasks((prev) => prev.filter((x) => x.taskId !== task.id));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa đề thực hành.');
    }
  };

  const handleCreateAssessmentPracticalTask = async (e) => {
    e.preventDefault();
    if (!newTaskForm.title.trim()) {
      toast.error('Vui lòng nhập tiêu đề đề thực hành.');
      return;
    }
    const targetSubId = newTaskForm.subjectId || form.subjectId || String(meta.subjects?.[0]?.id || '');
    if (!editingPracticalTask && !targetSubId) {
      toast.error('Vui lòng chọn môn học.');
      return;
    }
    setCreatingPractical(true);
    try {
      const fd = new FormData();
      if (!editingPracticalTask) {
        fd.append('subjectId', targetSubId);
        fd.append('status', 'ACTIVE');
        fd.append('usageScope', 'ASSESSMENT');
      }
      fd.append('title', newTaskForm.title.trim());
      fd.append('description', newTaskForm.description || '');
      fd.append('instructionText', newTaskForm.instructionText || '');
      fd.append('duration', String(Number(form.practicalDurationMinutes || form.durationMinutes || 30)));
      fd.append('maxScore', '10');
      fd.append('gradingMethod', newTaskForm.gradingMethod || 'HYBRID');
      if (newTaskFiles.instructionFile) fd.append('instructionFile', newTaskFiles.instructionFile);
      if (newTaskFiles.templateFile) fd.append('templateFile', newTaskFiles.templateFile);
      if (newTaskFiles.referenceFile) fd.append('referenceFile', newTaskFiles.referenceFile);

      const url = editingPracticalTask
        ? `/api/web/certbank/tasks/${editingPracticalTask.id}`
        : '/api/web/certbank/tasks';
      const res = await api.post(url, fd);
      const saved = res.data?.task;
      toast.success(
        res.data?.message || (editingPracticalTask ? 'Đã cập nhật đề thực hành!' : 'Đã tạo đề thực hành cho Đánh giá năng lực!')
      );
      setShowCreatePracticalModal(false);
      setEditingPracticalTask(null);

      const tRes = await api.get('/api/web/certbank/tasks', { params: { scope: 'ASSESSMENT' } });
      const fetchedTasks = tRes.data?.success ? (tRes.data.tasks || []) : [];
      if (saved?.id && !fetchedTasks.some((x) => x.id === saved.id)) {
        setAvailableTasks([saved, ...fetchedTasks]);
      } else {
        setAvailableTasks(fetchedTasks);
      }
      if (saved?.id) {
        setSelectedTasks((prev) => {
          const exists = prev.some((x) => x.taskId === saved.id);
          if (exists) {
            return prev.map((x) =>
              x.taskId === saved.id
                ? {
                    ...x,
                    title: saved.title,
                    subjectName: saved.subjectName,
                    criteriaConfirmed: Boolean(saved.criteriaConfirmed),
                    criteriaTotal: saved.criteriaTotal || 0,
                    criteriaCount: saved.criteriaCount || 0,
                  }
                : x
            );
          }
          if (editingPracticalTask) return prev;
          return [
            ...prev,
            {
              taskId: saved.id,
              examScore: prev.length === 0 ? 10 : 5,
              title: saved.title,
              subjectName: saved.subjectName,
              criteriaConfirmed: Boolean(saved.criteriaConfirmed),
              criteriaTotal: saved.criteriaTotal || 0,
              criteriaCount: saved.criteriaCount || 0,
            },
          ];
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.error || (editingPracticalTask ? 'Không thể cập nhật đề thực hành.' : 'Không thể tạo đề thực hành.'));
    } finally {
      setCreatingPractical(false);
    }
  };

  // --- Step 4 Inline Criteria Handlers ---
  const syncTaskSummary = useCallback((taskId, taskDto, list) => {
    const total = Math.round((list || []).reduce((acc, c) => acc + (Number(c.score) || 0), 0) * 100) / 100;
    const count = (list || []).length;
    const confirmed = Boolean(taskDto?.criteriaConfirmed);
    setSelectedTasks((prev) =>
      prev.map((x) => (x.taskId === taskId ? { ...x, criteriaCount: count, criteriaTotal: total, criteriaConfirmed: confirmed } : x))
    );
    setAvailableTasks((prev) =>
      prev.map((x) => (x.id === taskId ? { ...x, criteriaCount: count, criteriaTotal: total, criteriaConfirmed: confirmed } : x))
    );
  }, []);

  const loadTaskCriteria = useCallback(async (taskId) => {
    setTaskCriteriaMap((prev) => ({
      ...prev,
      [taskId]: { ...(prev[taskId] || {}), loading: true },
    }));
    try {
      const res = await api.get(`/api/web/certbank/tasks/${taskId}/criteria`);
      const list = res.data?.criteriaList || [];
      const types = res.data?.criterionTypes || [];
      const taskDto = res.data?.task || null;
      setTaskCriteriaMap((prev) => ({
        ...prev,
        [taskId]: {
          ...(prev[taskId] || {}),
          loading: false,
          task: taskDto,
          criteriaList: list,
          criterionTypes: types,
        },
      }));
      syncTaskSummary(taskId, taskDto, list);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải tiêu chí chấm điểm.');
      setTaskCriteriaMap((prev) => ({
        ...prev,
        [taskId]: { ...(prev[taskId] || {}), loading: false },
      }));
    }
  }, [syncTaskSummary, toast]);

  useEffect(() => {
    if (step !== 4 || selectedTasks.length === 0) return;
    selectedTasks.forEach((t) => {
      loadTaskCriteria(t.taskId);
    });
  }, [step, selectedTasks.length, loadTaskCriteria]);

  const handleAnalyzeTaskAi = async (taskId) => {
    setTaskCriteriaMap((prev) => ({
      ...prev,
      [taskId]: { ...(prev[taskId] || {}), analyzing: true },
    }));
    try {
      const fd = new FormData();
      const res = await api.post(`/api/web/certbank/tasks/${taskId}/analyze-ai`, fd);
      const aiCriteria = res.data?.criteria || [];
      if (aiCriteria.length === 0) {
        toast.warning('AI không trích xuất được tiêu chí nào từ đề bài.');
        return;
      }
      const bulkRes = await api.put(`/api/web/certbank/tasks/${taskId}/criteria/bulk`, {
        criteria: aiCriteria,
      });
      toast.success(
        `AI đã phân tích ${aiCriteria.length} tiêu chí${res.data.ocrUsed ? ' (có OCR)' : ''}! ${bulkRes.data?.message || ''}`
      );
      await loadTaskCriteria(taskId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi phân tích đề bằng AI.');
    } finally {
      setTaskCriteriaMap((prev) => ({
        ...prev,
        [taskId]: { ...(prev[taskId] || {}), analyzing: false },
      }));
    }
  };

  const handleConfirmTaskCriteria = async (taskId) => {
    setTaskCriteriaMap((prev) => ({
      ...prev,
      [taskId]: { ...(prev[taskId] || {}), confirming: true },
    }));
    try {
      const res = await api.post(`/api/web/certbank/tasks/${taskId}/criteria/confirm`);
      toast.success(res.data?.message || 'Đã xác nhận bộ tiêu chí!');
      await loadTaskCriteria(taskId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xác nhận bộ tiêu chí.');
    } finally {
      setTaskCriteriaMap((prev) => ({
        ...prev,
        [taskId]: { ...(prev[taskId] || {}), confirming: false },
      }));
    }
  };

  const handleDeleteTaskCriterion = async (taskId, critId) => {
    const ok = await confirm({
      title: 'Xóa tiêu chí',
      message: 'Bạn có chắc chắn muốn xóa tiêu chí chấm điểm này?',
      confirmText: 'Xóa',
      cancelText: 'Hủy',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/web/certbank/tasks/criteria/${critId}`);
      toast.success('Đã xóa tiêu chí.');
      await loadTaskCriteria(taskId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa tiêu chí.');
    }
  };

  const openAddCriterionModal = (taskId) => {
    const types = taskCriteriaMap[taskId]?.criterionTypes || [];
    setCritModal({
      open: true,
      taskId,
      saving: false,
      form: {
        id: null,
        name: '',
        criterionType: types[0]?.code || 'CONTAINS_TEXT',
        expectedValue: '',
        score: 1.0,
        gradingMode: 'AUTO',
      },
    });
  };

  const openEditCriterionModal = (taskId, c) => {
    const types = taskCriteriaMap[taskId]?.criterionTypes || [];
    setCritModal({
      open: true,
      taskId,
      saving: false,
      form: {
        id: c.id,
        name: c.name || '',
        criterionType: c.criterionType || types[0]?.code || 'CONTAINS_TEXT',
        expectedValue: c.expectedValue || '',
        score: c.score ?? 1.0,
        gradingMode: c.gradingMode || 'AUTO',
      },
    });
  };

  const handleSaveCriterionModal = async (e) => {
    e.preventDefault();
    const { taskId, form: f } = critModal;
    if (!f.name.trim()) {
      toast.error('Vui lòng nhập tên tiêu chí.');
      return;
    }
    setCritModal((prev) => ({ ...prev, saving: true }));
    try {
      const payload = {
        name: f.name.trim(),
        criterionType: f.criterionType,
        expectedValue: f.expectedValue,
        score: Number(f.score) || 0,
        gradingMode: f.gradingMode || 'AUTO',
        conditionType: 'EQUALS',
        verificationStatus: 'VERIFIED',
      };
      if (f.id) {
        await api.put(`/api/web/certbank/tasks/criteria/${f.id}`, payload);
        toast.success('Đã cập nhật tiêu chí!');
      } else {
        await api.post(`/api/web/certbank/tasks/${taskId}/criteria`, payload);
        toast.success('Đã thêm tiêu chí!');
      }
      setCritModal((prev) => ({ ...prev, open: false, saving: false }));
      await loadTaskCriteria(taskId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu tiêu chí.');
      setCritModal((prev) => ({ ...prev, saving: false }));
    }
  };

  const saveBasicOrConfig = async (silent = false) => {
    if (!form.title.trim()) {
      toast.error('Vui lòng nhập tên bài đánh giá.');
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        subjectId: form.subjectId ? Number(form.subjectId) : null,
        courseId: form.courseId ? Number(form.courseId) : null,
        durationMinutes: Number(form.durationMinutes) || 30,
        passScore: Number(form.passScore),
        maxAttempts: Number(form.maxAttempts) || 0,
        openAt: form.openAt || null,
        closeAt: form.closeAt || null,
      };
      if (!assessmentId) {
        const res = await api.post('/api/assessments/instructor', payload);
        if (res.data?.success) {
          const newId = res.data.id;
          setAssessmentId(newId);
          if (!silent) toast.success('Đã tạo bản nháp bài đánh giá!');
          await loadAssessment(newId);
          return newId;
        }
      } else {
        const res = await api.put(`/api/assessments/instructor/${assessmentId}`, payload);
        if (res.data?.success) {
          if (!silent) toast.success('Đã lưu thay đổi bài đánh giá!');
          return assessmentId;
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu bài đánh giá.');
    } finally {
      setSaving(false);
    }
    return null;
  };

  const goStep = async (nextStep) => {
    if (nextStep > 1 && !assessmentId) {
      const created = await saveBasicOrConfig(true);
      if (!created) return;
    } else if (step === 1 || step === 5) {
      await saveBasicOrConfig(true);
    } else if (step === 3 && nextStep !== 3 && assessmentId) {
      const ok = await savePracticalTasks(true);
      if (!ok && nextStep > 3) return;
    }
    setStep(nextStep);
  };

  const togglePracticalTask = (task) => {
    setSelectedTasks((prev) => {
      const exists = prev.some((t) => t.taskId === task.id);
      if (exists) return prev.filter((t) => t.taskId !== task.id);
      return [
        ...prev,
        {
          taskId: task.id,
          title: task.title,
          subjectName: task.subjectName,
          criteriaConfirmed: task.criteriaConfirmed,
          criteriaTotal: task.criteriaTotal,
          criteriaCount: task.criteriaCount,
          examScore: prev.length === 0 ? 10 : 3,
        },
      ];
    });
  };

  const savePracticalTasks = async (silent = false) => {
    if (!assessmentId) return false;
    setSavingPractical(true);
    try {
      const res = await api.post(`/api/assessments/instructor/${assessmentId}/practical-tasks`, {
        tasks: selectedTasks.map((t) => ({ taskId: t.taskId, examScore: Number(t.examScore) || 0 })),
      });
      if (res.data?.examFormat) {
        setForm((prev) => ({ ...prev, examFormat: res.data.examFormat }));
      }
      if (!silent) {
        toast.success(res.data?.message || 'Đã lưu danh sách bài thực hành!');
      }
      return true;
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu phần thực hành.');
      return false;
    } finally {
      setSavingPractical(false);
    }
  };

  const handleAddManualQuestion = async () => {
    if (!assessmentId) {
      toast.error('Vui lòng lưu thông tin chung trước.');
      return;
    }
    if (!manualQ.content.trim()) {
      toast.error('Vui lòng nhập nội dung câu hỏi.');
      return;
    }
    try {
      const payload = {
        content: manualQ.content.trim(),
        type: manualQ.type,
        difficulty: manualQ.difficulty,
        topicId: manualQ.topicId ? Number(manualQ.topicId) : null,
        score: Number(manualQ.score) || 1,
        explanation: manualQ.explanation,
        options: manualQ.type === 'TRUE_FALSE'
          ? [
              { content: 'Đúng', isCorrect: manualQ.options[0]?.isCorrect ?? true },
              { content: 'Sai', isCorrect: !(manualQ.options[0]?.isCorrect ?? true) },
            ]
          : manualQ.options.filter((o) => o.content.trim()),
        correctTextAnswer: manualQ.correctTextAnswer,
        matchingPairs: manualQ.matchingPairs.filter((p) => p.left.trim() && p.right.trim()),
      };
      const res = await api.post(`/api/assessments/instructor/${assessmentId}/questions/manual`, payload);
      if (res.data?.success) {
        toast.success('Đã thêm câu hỏi!');
        setManualQ({
          ...manualQ,
          content: '',
          explanation: '',
          correctTextAnswer: '',
          options: [
            { content: '', isCorrect: true },
            { content: '', isCorrect: false },
            { content: '', isCorrect: false },
            { content: '', isCorrect: false },
          ],
          matchingPairs: [
            { left: '', right: '' },
            { left: '', right: '' },
          ],
        });
        await loadAssessment(assessmentId);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thêm câu hỏi.');
    }
  };

  const handleAttachBank = async () => {
    if (selectedBankIds.length === 0) return toast.error('Vui lòng chọn ít nhất 1 câu hỏi từ ngân hàng.');
    try {
      const res = await api.post(`/api/assessments/instructor/${assessmentId}/questions/from-bank`, {
        questionIds: selectedBankIds,
      });
      toast.success(res.data?.message || 'Đã thêm câu hỏi từ ngân hàng.');
      setSelectedBankIds([]);
      await loadAssessment(assessmentId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi thêm câu hỏi từ ngân hàng.');
    }
  };

  const handleAttachRandom = async () => {
    try {
      const res = await api.post(`/api/assessments/instructor/${assessmentId}/questions/random`, {
        count: Number(randomCfg.count) || 10,
        topicId: randomCfg.topicId ? Number(randomCfg.topicId) : null,
        difficulty: randomCfg.difficulty || null,
      });
      toast.success(res.data?.message || 'Đã chọn câu hỏi ngẫu nhiên.');
      await loadAssessment(assessmentId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi chọn ngẫu nhiên.');
    }
  };

  const handleImportFile = async () => {
    if (!importFile) return toast.error('Vui lòng chọn tệp tài liệu (.xlsx, .docx, .csv, .pdf).');
    const fd = new FormData();
    fd.append('file', importFile);
    try {
      const res = await api.post(`/api/assessments/instructor/${assessmentId}/questions/import`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || 'Import câu hỏi thành công!');
      setImportFile(null);
      await loadAssessment(assessmentId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi import câu hỏi.');
    }
  };

  const handleAiGenerate = async () => {
    setAiLoading(true);
    try {
      const res = await api.post(`/api/assessments/instructor/${assessmentId}/questions/ai-generate`, {
        topic: aiCfg.topic || form.title,
        lessonId: aiCfg.lessonId ? Number(aiCfg.lessonId) : null,
        numQuestions: Number(aiCfg.numQuestions) || 5,
        difficulty: aiCfg.difficulty,
      });
      setAiDrafts(res.data?.questions || []);
      toast.success(res.data?.message || 'Đã sinh câu hỏi nháp bằng AI.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể sinh câu hỏi bằng AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAcceptAiDraft = async (draft, idx) => {
    try {
      await api.post(`/api/assessments/instructor/${assessmentId}/questions/manual`, {
        ...draft,
        aiGenerated: true,
        aiVerified: true, // Giảng viên đã kiểm tra và xác nhận
      });
      setAiDrafts((prev) => prev.filter((_, i) => i !== idx));
      toast.success('Đã xác nhận và thêm câu hỏi AI vào bài đánh giá!');
      await loadAssessment(assessmentId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi thêm câu hỏi AI.');
    }
  };

  const handleVerifyExistingAi = async (qId) => {
    try {
      await api.post(`/api/assessments/instructor/${assessmentId}/questions/${qId}/verify`);
      toast.success('Đã xác nhận câu hỏi AI hợp lệ.');
      await loadAssessment(assessmentId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xác nhận.');
    }
  };

  const handleRemoveQuestion = async (qId) => {
    try {
      await api.delete(`/api/assessments/instructor/${assessmentId}/questions/${qId}`);
      toast.success('Đã gỡ câu hỏi.');
      await loadAssessment(assessmentId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi gỡ câu hỏi.');
    }
  };

  const handlePublish = async () => {
    await saveBasicOrConfig(true);
    if (selectedTasks.length > 0) {
      const ok = await savePracticalTasks(true);
      if (!ok) return;
    }
    try {
      const res = await api.post(`/api/assessments/instructor/${assessmentId}/publish`);
      toast.success(res.data?.message || 'Đã xuất bản bài đánh giá!');
      navigate('/instructor/assessments');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Bài đánh giá chưa đủ điều kiện xuất bản.');
    }
  };

  const unverifiedAiCount = questions.filter((q) => q.aiGenerated && !q.aiVerified).length;
  const validationChecks = [
    { ok: Boolean(form.title.trim()), label: 'Tên bài đánh giá hợp lệ' },
    { ok: questions.length > 0, label: `Có ít nhất 1 câu hỏi (hiện tại: ${questions.length} câu)` },
    { ok: unverifiedAiCount === 0, label: unverifiedAiCount === 0 ? 'Tất cả câu hỏi AI đã được kiểm tra và xác nhận' : `Còn ${unverifiedAiCount} câu hỏi AI chưa được xác nhận` },
    { ok: Number(form.durationMinutes) > 0, label: `Thời gian làm bài hợp lệ (${form.durationMinutes} phút)` },
    { ok: Number(form.passScore) >= 0 && Number(form.passScore) <= 10, label: `Thang điểm 10 cố định — Điểm đạt: ${form.passScore}/10` },
  ];

  const subjectTopics = (meta.topics || []).filter((t) => !form.subjectId || String(t.subjectId) === String(form.subjectId));

  return (
    <InstructorLayout title={assessmentId ? 'Chỉnh sửa bài đánh giá' : 'Tạo bài đánh giá năng lực'}>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <Link to="/instructor/assessments" style={{ color: '#2b84d8', fontWeight: 600, textDecoration: 'none', fontSize: 13.5 }}>
          &larr; Quay lại Quản lý bài đánh giá
        </Link>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={() => saveBasicOrConfig(false)}>
            <i className="fa-regular fa-floppy-disk" /> {saving ? 'Đang lưu...' : 'Lưu bản nháp'}
          </button>
        </div>
      </div>

      {/* 4-Step Indicator */}
      <div className="ca-wizard-steps">
        {STEPS.map((s) => (
          <div
            key={s.num}
            className={`ca-wizard-step ${step === s.num ? 'active' : step > s.num ? 'done' : ''}`}
            onClick={() => goStep(s.num)}
          >
            <div className="ca-step-num">{step > s.num ? <i className="fa-solid fa-check" /> : s.num}</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>{s.title}</div>
              <div style={{ fontSize: 11.5, color: '#64748b' }}>{s.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="ca-skeleton" style={{ height: 320 }} />
      ) : (
        <>
          {/* STEP 1: Thông tin chung */}
          {step === 1 && (
            <div className="ca-panel">
              <h3 style={{ margin: '0 0 18px', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Bước 1: Thông tin chung bài đánh giá</h3>
              <div className="ca-form-grid-2">
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Tên bài đánh giá *</label>
                  <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="VD: Đánh giá năng lực Tin học văn phòng - Excel nâng cao" />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Mô tả</label>
                  <textarea rows={3} className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Mô tả mục tiêu đánh giá năng lực và phạm vi kiến thức..." />
                </div>
                <div>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Cấp độ Đánh giá năng lực *</label>
                  <select
                    className="form-control"
                    value={form.assessmentLevel}
                    onChange={(e) => {
                      const nextLevel = e.target.value;
                      const targetCode = nextLevel === 'ADVANCED' ? 'TIN_HOC_NANG_CAO' : 'TIN_HOC_CO_BAN';
                      const matchedSub = (meta.subjects || []).find((s) => s.code === targetCode);
                      setForm({
                        ...form,
                        assessmentLevel: nextLevel,
                        moduleCode: '',
                        subjectId: matchedSub ? String(matchedSub.id) : form.subjectId,
                      });
                    }}
                  >
                    <option value="BASIC">Tin học cơ bản (6 nhóm kiến thức)</option>
                    <option value="ADVANCED">Tin học nâng cao (3 mô đun)</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Nhóm kiến thức / Mô đun</label>
                  <select className="form-control" value={form.moduleCode} onChange={(e) => setForm({ ...form, moduleCode: e.target.value })}>
                    <option value="">-- Tổng hợp toàn cấp độ --</option>
                    {Object.entries(form.assessmentLevel === 'ADVANCED' ? (meta.advancedModules || {}) : (meta.basicModules || {})).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Chủ đề / Môn học *</label>
                  <select className="form-control" value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                    {(meta.subjects || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Khóa học liên quan</label>
                  <select className="form-control" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
                    <option value="">-- Không gắn khóa học cụ thể --</option>
                    {(meta.courses || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Thời gian Lý thuyết (phút)</label>
                  <input type="number" min={5} max={300} className="form-control" value={form.theoryDurationMinutes} onChange={(e) => setForm({ ...form, theoryDurationMinutes: e.target.value })} />
                </div>
                <div>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Thời gian Thực hành (phút)</label>
                  <input type="number" min={5} max={300} className="form-control" value={form.practicalDurationMinutes} onChange={(e) => setForm({ ...form, practicalDurationMinutes: e.target.value })} />
                </div>
                {form.assessmentLevel === 'ADVANCED' && (
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12, border: '1px solid #bfdbfe', background: '#eff6ff', borderRadius: 10, cursor: 'pointer' }}>
                      <input type="checkbox" checked={Boolean(form.requireBasicPassed)} onChange={(e) => setForm({ ...form, requireBasicPassed: e.target.checked })} />
                      <span style={{ fontWeight: 700, fontSize: 13.5, color: '#1e40af' }}>
                        Yêu cầu học viên hoàn thành và đạt cấp độ Tin học cơ bản trước khi thi bộ đề Nâng cao này
                      </span>
                    </label>
                  </div>
                )}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Ảnh đại diện (URL tùy chọn)</label>
                  <input className="form-control" value={form.thumbnailUrl} onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })} placeholder="https://... hoặc để trống dùng ảnh mặc định" />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontWeight: 700, fontSize: 13.5, display: 'block', marginBottom: 6 }}>Hướng dẫn làm bài</label>
                  <textarea rows={3} className="form-control" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
                <button type="button" className="btn btn-primary" onClick={() => goStep(2)}>
                  Tiếp theo: Thiết lập câu hỏi <i className="fa-solid fa-arrow-right" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Thiết lập câu hỏi */}
          {step === 2 && (
            <div style={{ display: 'grid', gap: 18 }}>
              <div className="ca-panel" style={{ marginBottom: 0 }}>
                <h3 style={{ margin: '0 0 12px' }}>Bước 2: Thiết lập câu hỏi ({questions.length} câu đã thêm)</h3>
                <div className="ca-tabs">
                  {[
                    { key: 'manual', label: 'Thêm thủ công', icon: 'fa-plus' },
                    { key: 'bank', label: 'Chọn từ ngân hàng', icon: 'fa-layer-group' },
                    { key: 'random', label: 'Chọn ngẫu nhiên', icon: 'fa-shuffle' },
                    { key: 'import', label: 'Import từ tài liệu', icon: 'fa-file-import' },
                    { key: 'ai', label: 'Tạo câu hỏi bằng AI', icon: 'fa-wand-magic-sparkles' },
                  ].map((t) => (
                    <button key={t.key} type="button" className={`ca-tab ${qTab === t.key ? 'active' : ''}`} onClick={() => setQTab(t.key)}>
                      <i className={`fa-solid ${t.icon}`} style={{ marginRight: 6 }} /> {t.label}
                    </button>
                  ))}
                </div>

                {/* Manual Add */}
                {qTab === 'manual' && (
                  <div style={{ display: 'grid', gap: 12 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                      <div>
                        <label style={{ fontSize: 12.5, fontWeight: 700 }}>Loại câu hỏi</label>
                        <select className="form-control" value={manualQ.type} onChange={(e) => setManualQ({ ...manualQ, type: e.target.value })}>
                          {QUESTION_TYPES.map((qt) => <option key={qt.value} value={qt.value}>{qt.label}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: 12.5, fontWeight: 700 }}>Độ khó</label>
                        <select className="form-control" value={manualQ.difficulty} onChange={(e) => setManualQ({ ...manualQ, difficulty: e.target.value })}>
                          <option value="EASY">Cơ bản</option>
                          <option value="MEDIUM">Trung bình</option>
                          <option value="HARD">Nâng cao</option>
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: 12.5, fontWeight: 700 }}>Chủ đề</label>
                        <select className="form-control" value={manualQ.topicId} onChange={(e) => setManualQ({ ...manualQ, topicId: e.target.value })}>
                          <option value="">-- Mặc định --</option>
                          {subjectTopics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: 12.5, fontWeight: 700 }}>Trọng số điểm</label>
                        <input type="number" step="0.5" min={0.5} className="form-control" value={manualQ.score} onChange={(e) => setManualQ({ ...manualQ, score: e.target.value })} />
                      </div>
                    </div>

                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 700 }}>Nội dung câu hỏi *</label>
                      <textarea rows={2} className="form-control" value={manualQ.content} onChange={(e) => setManualQ({ ...manualQ, content: e.target.value })} placeholder="Nhập nội dung câu hỏi..." />
                    </div>

                    {(manualQ.type === 'SINGLE_CHOICE' || manualQ.type === 'MULTIPLE_CHOICE') && (
                      <div style={{ display: 'grid', gap: 8 }}>
                        <label style={{ fontSize: 12.5, fontWeight: 700 }}>Các phương án (tích chọn đáp án đúng)</label>
                        {manualQ.options.map((opt, idx) => (
                          <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <input
                              type={manualQ.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'}
                              name="correctOpt"
                              checked={opt.isCorrect}
                              onChange={() => {
                                setManualQ((prev) => ({
                                  ...prev,
                                  options: prev.options.map((o, i) =>
                                    prev.type === 'MULTIPLE_CHOICE'
                                      ? (i === idx ? { ...o, isCorrect: !o.isCorrect } : o)
                                      : { ...o, isCorrect: i === idx }
                                  ),
                                }));
                              }}
                            />
                            <input
                              className="form-control"
                              placeholder={`Phương án ${String.fromCharCode(65 + idx)}`}
                              value={opt.content}
                              onChange={(e) => {
                                const val = e.target.value;
                                setManualQ((prev) => ({
                                  ...prev,
                                  options: prev.options.map((o, i) => (i === idx ? { ...o, content: val } : o)),
                                }));
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {manualQ.type === 'TRUE_FALSE' && (
                      <div style={{ display: 'flex', gap: 16 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                          <input type="radio" checked={manualQ.options[0]?.isCorrect} onChange={() => setManualQ({ ...manualQ, options: [{ content: 'Đúng', isCorrect: true }, { content: 'Sai', isCorrect: false }] })} />
                          Đáp án đúng là: Đúng
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                          <input type="radio" checked={!manualQ.options[0]?.isCorrect} onChange={() => setManualQ({ ...manualQ, options: [{ content: 'Đúng', isCorrect: false }, { content: 'Sai', isCorrect: true }] })} />
                          Đáp án đúng là: Sai
                        </label>
                      </div>
                    )}

                    {manualQ.type === 'FILL_IN_BLANK' && (
                      <div>
                        <label style={{ fontSize: 12.5, fontWeight: 700 }}>Đáp án đúng (nhiều đáp án chấp nhận cách nhau bằng dấu |)</label>
                        <input className="form-control" value={manualQ.correctTextAnswer} onChange={(e) => setManualQ({ ...manualQ, correctTextAnswer: e.target.value })} placeholder="VD: VLOOKUP|vlookup" />
                      </div>
                    )}

                    {manualQ.type === 'MATCHING' && (
                      <div style={{ display: 'grid', gap: 8 }}>
                        <label style={{ fontSize: 12.5, fontWeight: 700 }}>Các cặp ghép đúng (Cột trái ↔ Cột phải)</label>
                        {manualQ.matchingPairs.map((p, idx) => (
                          <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                            <input className="form-control" placeholder={`Vế trái ${idx + 1}`} value={p.left} onChange={(e) => setManualQ((prev) => ({ ...prev, matchingPairs: prev.matchingPairs.map((x, i) => (i === idx ? { ...x, left: e.target.value } : x)) }))} />
                            <input className="form-control" placeholder={`Vế phải ${idx + 1}`} value={p.right} onChange={(e) => setManualQ((prev) => ({ ...prev, matchingPairs: prev.matchingPairs.map((x, i) => (i === idx ? { ...x, right: e.target.value } : x)) }))} />
                          </div>
                        ))}
                        <button type="button" className="btn btn-outline btn-sm" style={{ width: 'fit-content' }} onClick={() => setManualQ((prev) => ({ ...prev, matchingPairs: [...prev.matchingPairs, { left: '', right: '' }] }))}>
                          + Thêm cặp ghép
                        </button>
                      </div>
                    )}

                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 700 }}>Giải thích đáp án</label>
                      <input className="form-control" value={manualQ.explanation} onChange={(e) => setManualQ({ ...manualQ, explanation: e.target.value })} placeholder="Lời giải chi tiết hiển thị sau khi học viên nộp bài..." />
                    </div>
                    <div>
                      <button type="button" className="btn btn-primary btn-sm" onClick={handleAddManualQuestion}>
                        <i className="fa-solid fa-plus" /> Thêm câu hỏi vào bài đánh giá
                      </button>
                    </div>
                  </div>
                )}

                {/* From Bank */}
                {qTab === 'bank' && (
                  <div>
                    <div style={{ maxHeight: 280, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 10, padding: 10, marginBottom: 12 }}>
                      {bankQuestions.length === 0 ? (
                        <div style={{ padding: 20, textAlign: 'center', color: '#64748b' }}>Chưa có câu hỏi trong ngân hàng cho chủ đề này.</div>
                      ) : bankQuestions.map((bq) => (
                        <label key={bq.id} style={{ display: 'flex', gap: 10, padding: '8px 6px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={selectedBankIds.includes(bq.id)}
                            onChange={(e) => setSelectedBankIds((prev) => (e.target.checked ? [...prev, bq.id] : prev.filter((x) => x !== bq.id)))}
                          />
                          <div>
                            <div style={{ fontSize: 13.5, fontWeight: 600 }}>{bq.content}</div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>{bq.typeLabel} · {bq.difficultyLabel} · {bq.topicName}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleAttachBank}>
                      Thêm {selectedBankIds.length} câu đã chọn
                    </button>
                  </div>
                )}

                {/* Random */}
                {qTab === 'random' && (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block' }}>Số câu cần lấy</label>
                      <input type="number" min={1} max={100} className="form-control" value={randomCfg.count} onChange={(e) => setRandomCfg({ ...randomCfg, count: e.target.value })} />
                    </div>
                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block' }}>Chủ đề</label>
                      <select className="form-control" value={randomCfg.topicId} onChange={(e) => setRandomCfg({ ...randomCfg, topicId: e.target.value })}>
                        <option value="">Tất cả chủ đề</option>
                        {subjectTopics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block' }}>Độ khó</label>
                      <select className="form-control" value={randomCfg.difficulty} onChange={(e) => setRandomCfg({ ...randomCfg, difficulty: e.target.value })}>
                        <option value="">Tất cả độ khó</option>
                        <option value="EASY">Cơ bản</option>
                        <option value="MEDIUM">Trung bình</option>
                        <option value="HARD">Nâng cao</option>
                      </select>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleAttachRandom}>
                      <i className="fa-solid fa-shuffle" /> Chọn ngẫu nhiên
                    </button>
                  </div>
                )}

                {/* Import */}
                {qTab === 'import' && (
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <input type="file" accept=".xlsx,.xls,.csv,.docx,.doc,.pdf,.txt" onChange={(e) => setImportFile(e.target.files?.[0] || null)} />
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleImportFile}>
                      <i className="fa-solid fa-upload" /> Import câu hỏi
                    </button>
                  </div>
                )}

                {/* AI Generate */}
                {qTab === 'ai' && (
                  <div style={{ display: 'grid', gap: 12 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                      <input className="form-control" placeholder="Chủ đề cần tạo câu hỏi..." value={aiCfg.topic} onChange={(e) => setAiCfg({ ...aiCfg, topic: e.target.value })} />
                      <select className="form-control" value={aiCfg.lessonId} onChange={(e) => setAiCfg({ ...aiCfg, lessonId: e.target.value })}>
                        <option value="">-- Hoặc chọn bài giảng hệ thống --</option>
                        {(meta.lessons || []).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
                      </select>
                      <input type="number" min={1} max={15} className="form-control" value={aiCfg.numQuestions} onChange={(e) => setAiCfg({ ...aiCfg, numQuestions: e.target.value })} />
                      <select className="form-control" value={aiCfg.difficulty} onChange={(e) => setAiCfg({ ...aiCfg, difficulty: e.target.value })}>
                        <option value="EASY">Cơ bản</option>
                        <option value="MEDIUM">Trung bình</option>
                        <option value="HARD">Nâng cao</option>
                      </select>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" style={{ width: 'fit-content' }} disabled={aiLoading} onClick={handleAiGenerate}>
                      <i className={`fa-solid ${aiLoading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} /> {aiLoading ? 'AI đang sinh câu hỏi...' : 'Tạo câu hỏi bằng AI'}
                    </button>
                    {aiDrafts.length > 0 && (
                      <div style={{ display: 'grid', gap: 10 }}>
                        <div style={{ fontSize: 13, color: '#b45309', background: '#fef3c7', padding: 10, borderRadius: 8 }}>
                          Giảng viên vui lòng kiểm tra nội dung và đáp án từng câu hỏi AI trước khi bấm xác nhận thêm vào bài đánh giá.
                        </div>
                        {aiDrafts.map((d, idx) => (
                          <div key={idx} style={{ padding: 12, border: '1px solid #bae0fd', borderRadius: 10, background: '#f0f7ff' }}>
                            <div style={{ fontWeight: 700, marginBottom: 6 }}>{d.content}</div>
                            <div style={{ fontSize: 12.5, color: '#475569', marginBottom: 8 }}>
                              Loại: {d.type} · Giải thích: {d.explanation || 'Chưa có'}
                            </div>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleAcceptAiDraft(d, idx)}>
                              <i className="fa-solid fa-check" /> Xác nhận &amp; Thêm vào bài đánh giá
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Attached Questions List */}
              <div className="ca-panel" style={{ marginBottom: 0 }}>
                <h4 style={{ margin: '0 0 12px' }}>Danh sách câu hỏi trong bài đánh giá ({questions.length})</h4>
                {questions.length === 0 ? (
                  <div style={{ color: '#64748b', padding: 20, textAlign: 'center' }}>Chưa có câu hỏi nào.</div>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {questions.map((q, idx) => (
                      <div key={q.id} style={{ padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 14 }}>
                            Câu {idx + 1}: {q.content}
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                            <span className="ca-badge ca-badge-blue">{q.typeLabel}</span>
                            <span className="ca-badge ca-badge-slate">{q.difficultyLabel}</span>
                            <span className="ca-badge ca-badge-orange">{q.topicName}</span>
                            {q.aiGenerated && (
                              <span className={`ca-badge ${q.aiVerified ? 'ca-badge-green' : 'ca-badge-amber'}`}>
                                {q.aiVerified ? 'AI đã xác nhận' : 'AI chưa xác nhận'}
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                          {q.aiGenerated && !q.aiVerified && (
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleVerifyExistingAi(q.id)}>
                              Xác nhận AI
                            </button>
                          )}
                          <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => handleRemoveQuestion(q.id)}>
                            <i className="fa-solid fa-trash" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18 }}>
                  <button type="button" className="btn btn-outline" onClick={() => goStep(1)}>Quay lại</button>
                  <button type="button" className="btn btn-primary" onClick={() => goStep(3)}>Tiếp theo: Cấu hình bài đánh giá</button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Cấu hình bài đánh giá */}
          {/* STEP 3: Thiết lập đề thi thực hành */}
          {step === 3 && (
            <div className="ca-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <div>
                  <h3 style={{ margin: 0 }}>Bước 3: Thiết lập Phần 2 — Đề thi Thực hành Office</h3>
                  <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#64748b' }}>
                    Tạo mới hoặc chọn đề thực hành <b>riêng cho Đánh giá năng lực</b> (tách biệt hoàn toàn với Luyện tập thực hành). Tổng điểm phần thực hành phải bằng <b>10.00</b>.
                  </p>
                </div>
                <button type="button" onClick={openCreatePracticalModal} className="btn btn-primary btn-sm">
                  <i className="fa-solid fa-plus" /> Tạo đề thực hành mới
                </button>
              </div>

              <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
                {availableTasks.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: 10, border: '1px dashed #cbd5e1' }}>
                    Chưa có đề thực hành nào cho phần Đánh giá năng lực. Bấm <b>+ Tạo đề thực hành mới</b> ở góc phải để tạo ngay tại đây.
                  </div>
                ) : (
                  availableTasks.map((t) => {
                    const picked = selectedTasks.find((s) => s.taskId === t.id);
                    return (
                      <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 12, borderRadius: 10, border: picked ? '1.5px solid #2b84d8' : '1px solid #e2e8f0', background: picked ? '#f0f7ff' : '#fff' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', flex: 1 }}>
                          <input type="checkbox" checked={Boolean(picked)} onChange={() => togglePracticalTask(t)} />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 14 }}>{t.title}</div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              {t.subjectName} · {t.criteriaCount || 0} tiêu chí ({t.criteriaTotal || 0}/10đ) · {t.criteriaConfirmed ? '✓ Đã xác nhận' : 'Chưa xác nhận'}
                            </div>
                          </div>
                        </label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          {picked && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span style={{ fontSize: 12.5, fontWeight: 600 }}>Điểm:</span>
                              <input
                                type="number"
                                step="0.5"
                                min={0.5}
                                max={10}
                                className="form-control"
                                style={{ width: 76 }}
                                value={picked.examScore}
                                onChange={(e) =>
                                  setSelectedTasks((prev) =>
                                    prev.map((s) => (s.taskId === t.id ? { ...s, examScore: e.target.value } : s))
                                  )
                                }
                              />
                            </div>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            title="Sửa đề & thay file đính kèm"
                            onClick={() => openEditPracticalModal(t)}
                          >
                            <i className="fa-solid fa-pen-to-square" /> Sửa
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: '#dc2626', borderColor: '#fecaca' }}
                            title="Xóa đề thực hành"
                            onClick={() => handleDeleteAssessmentPracticalTask(t)}
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => goStep(2)}>Quay lại</button>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, fontSize: 13.5, color: '#2b84d8' }}>
                    Tổng điểm thực hành: {selectedTasks.reduce((a, b) => a + (Number(b.examScore) || 0), 0).toFixed(2)} / 10.00 đ
                  </span>
                  <button type="button" className="btn btn-outline" disabled={savingPractical || selectedTasks.length === 0} onClick={() => savePracticalTasks(false)}>
                    {savingPractical ? 'Đang lưu...' : 'Lưu phần thực hành'}
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => goStep(4)}>
                    Tiếp theo: Tiêu chí chấm điểm <i className="fa-solid fa-arrow-right" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Phân tích đề & xác nhận tiêu chí */}
          {step === 4 && (
            <div className="ca-panel">
              <h3 style={{ margin: '0 0 6px' }}>Bước 4: Phân tích đề &amp; Xác nhận tiêu chí chấm điểm</h3>
              <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#64748b' }}>
                Phân tích đề thực hành trực tiếp bằng AI, chỉnh sửa và xác nhận bộ tiêu chí (tổng = <b>10 điểm</b>) ngay tại đây trước khi xuất bản.
              </p>
              {selectedTasks.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: 10, marginBottom: 18 }}>
                  Bộ đề hiện chưa gắn bài thực hành nào (chỉ thi Lý thuyết hoặc bạn có thể quay lại Bước 3 để chọn bài thực hành).
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 16, marginBottom: 18 }}>
                  {selectedTasks.map((t) => {
                    const st = taskCriteriaMap[t.taskId] || {};
                    const list = st.criteriaList || [];
                    const total = Math.round(list.reduce((acc, c) => acc + (Number(c.score) || 0), 0) * 100) / 100;
                    const isTotal10 = Math.abs(total - 10.0) <= 0.05;
                    const confirmed = Boolean(st.task?.criteriaConfirmed ?? t.criteriaConfirmed);
                    return (
                      <div key={t.taskId} style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: '14px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 15 }}>{t.title}</div>
                            <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                              {t.subjectName} · {list.length} tiêu chí · Tổng{' '}
                              <b style={{ color: isTotal10 ? '#16a34a' : '#1d6fb8' }}>{total}/10 đ</b> ·{' '}
                              <b style={{ color: confirmed ? '#16a34a' : '#dc2626' }}>
                                {confirmed ? '✓ Đã xác nhận' : 'Cần xác nhận'}
                              </b>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ borderColor: '#8b5cf6', color: '#7c3aed' }}
                              disabled={st.analyzing}
                              onClick={() => handleAnalyzeTaskAi(t.taskId)}
                            >
                              {st.analyzing ? (
                                <><i className="fa-solid fa-spinner fa-spin" /> Đang phân tích AI...</>
                              ) : (
                                <><i className="fa-solid fa-wand-magic-sparkles" /> {list.length > 0 ? 'Phân tích lại bằng AI' : 'Phân tích đề bằng AI'}</>
                              )}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => openAddCriterionModal(t.taskId)}
                            >
                              <i className="fa-solid fa-plus" /> Thêm tiêu chí
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={st.confirming || !isTotal10 || list.length === 0}
                              title={!isTotal10 ? 'Tổng điểm các tiêu chí phải đúng bằng 10 điểm trước khi xác nhận' : 'Xác nhận bộ tiêu chí 10 điểm'}
                              onClick={() => handleConfirmTaskCriteria(t.taskId)}
                            >
                              {st.confirming ? (
                                <><i className="fa-solid fa-spinner fa-spin" /> Đang xác nhận...</>
                              ) : (
                                <><i className="fa-solid fa-circle-check" /> {confirmed ? 'Đã xác nhận' : 'Xác nhận bộ tiêu chí'}</>
                              )}
                            </button>
                          </div>
                        </div>

                        <div style={{ padding: 14 }}>
                          {st.loading ? (
                            <div style={{ padding: 20, textAlign: 'center', color: '#64748b', fontSize: 13.5 }}>
                              <i className="fa-solid fa-spinner fa-spin" /> Đang tải bộ tiêu chí...
                            </div>
                          ) : list.length === 0 ? (
                            <div style={{ padding: 20, textAlign: 'center', color: '#64748b', fontSize: 13.5, background: '#fafafa', borderRadius: 8, border: '1px dashed #cbd5e1' }}>
                              Chưa có tiêu chí chấm điểm. Bấm <b>Phân tích đề bằng AI</b> để tự động trích xuất tiêu chí từ file đề bài hoặc bấm <b>+ Thêm tiêu chí</b>.
                            </div>
                          ) : (
                            <div style={{ overflowX: 'auto' }}>
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                                <thead>
                                  <tr style={{ background: '#f0f7ff', color: '#334155', textAlign: 'left' }}>
                                    <th style={{ padding: '8px 10px', width: 36 }}>#</th>
                                    <th style={{ padding: '8px 10px' }}>Tên tiêu chí</th>
                                    <th style={{ padding: '8px 10px' }}>Loại</th>
                                    <th style={{ padding: '8px 10px' }}>Giá trị yêu cầu</th>
                                    <th style={{ padding: '8px 10px', width: 70 }}>Điểm</th>
                                    <th style={{ padding: '8px 10px', width: 90 }}>Chấm</th>
                                    <th style={{ padding: '8px 10px', width: 96, textAlign: 'right' }}>Thao tác</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {list.map((c, idx) => (
                                    <tr key={c.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                                      <td style={{ padding: '8px 10px', color: '#64748b' }}>{idx + 1}</td>
                                      <td style={{ padding: '8px 10px', fontWeight: 600 }}>{c.name}</td>
                                      <td style={{ padding: '8px 10px', color: '#475569' }}>{c.criterionTypeLabel || c.criterionType}</td>
                                      <td style={{ padding: '8px 10px', fontFamily: 'monospace', fontSize: 12, color: '#0f172a', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c.expectedValue || ''}>
                                        {c.expectedValue || '—'}
                                      </td>
                                      <td style={{ padding: '8px 10px', fontWeight: 700, color: '#1d6fb8' }}>{c.score} đ</td>
                                      <td style={{ padding: '8px 10px' }}>
                                        <span style={{ fontSize: 11.5, padding: '2px 8px', borderRadius: 999, background: c.gradingMode === 'MANUAL' ? '#fef3c7' : '#eff6ff', color: c.gradingMode === 'MANUAL' ? '#b45309' : '#2563eb', fontWeight: 600 }}>
                                          {c.gradingMode === 'MANUAL' ? 'Thủ công' : 'Tự động'}
                                        </span>
                                      </td>
                                      <td style={{ padding: '8px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                        <button type="button" className="btn btn-outline btn-sm" style={{ padding: '4px 8px', marginRight: 4 }} title="Sửa tiêu chí" onClick={() => openEditCriterionModal(t.taskId, c)}>
                                          <i className="fa-solid fa-pen" />
                                        </button>
                                        <button type="button" className="btn btn-outline btn-sm" style={{ padding: '4px 8px', color: '#dc2626', borderColor: '#fecaca' }} title="Xóa tiêu chí" onClick={() => handleDeleteTaskCriterion(t.taskId, c.id)}>
                                          <i className="fa-solid fa-trash" />
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18 }}>
                <button type="button" className="btn btn-outline" onClick={() => goStep(3)}>Quay lại</button>
                <button type="button" className="btn btn-primary" onClick={() => goStep(5)}>
                  Tiếp theo: Cấu hình &amp; Xuất bản <i className="fa-solid fa-arrow-right" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: Cấu hình điều kiện đạt, công bố & Xuất bản */}
          {step === 5 && (
            <div style={{ display: 'grid', gap: 18 }}>
              <div className="ca-panel" style={{ marginBottom: 0 }}>
                <h3 style={{ margin: '0 0 16px' }}>Bước 5: Cấu hình điều kiện đạt, Công bố &amp; Xuất bản</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 18 }}>
                  <div>
                    <label style={{ fontWeight: 700, fontSize: 13, display: 'block', marginBottom: 6 }}>Ngưỡng đạt Lý thuyết (0-10)</label>
                    <input type="number" step="0.5" min={0} max={10} className="form-control" value={form.theoryPassScore} onChange={(e) => setForm({ ...form, theoryPassScore: e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontWeight: 700, fontSize: 13, display: 'block', marginBottom: 6 }}>Ngưỡng đạt Thực hành (0-10)</label>
                    <input type="number" step="0.5" min={0} max={10} className="form-control" value={form.practicalPassScore} onChange={(e) => setForm({ ...form, practicalPassScore: e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontWeight: 700, fontSize: 13, display: 'block', marginBottom: 6 }}>Công bố đáp án &amp; nhận xét</label>
                    <select className="form-control" value={form.resultVisibility} onChange={(e) => setForm({ ...form, resultVisibility: e.target.value })}>
                      <option value="IMMEDIATE">Xem ngay sau khi nộp</option>
                      <option value="SCORE_ONLY">Chỉ xem điểm tổng, ẩn đáp án</option>
                      <option value="AFTER_CLOSE">Chỉ xem sau khi đóng đợt thi</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontWeight: 700, fontSize: 13, display: 'block', marginBottom: 6 }}>Giới hạn số lượt (0 = không giới hạn)</label>
                    <input type="number" min={0} className="form-control" value={form.maxAttempts} onChange={(e) => setForm({ ...form, maxAttempts: e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontWeight: 700, fontSize: 13, display: 'block', marginBottom: 6 }}>Thời gian mở (tùy chọn)</label>
                    <input type="datetime-local" className="form-control" value={form.openAt} onChange={(e) => setForm({ ...form, openAt: e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontWeight: 700, fontSize: 13, display: 'block', marginBottom: 6 }}>Thời gian đóng (tùy chọn)</label>
                    <input type="datetime-local" className="form-control" value={form.closeAt} onChange={(e) => setForm({ ...form, closeAt: e.target.value })} />
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 8, marginBottom: 18 }}>
                  {validationChecks.map((c, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 10, background: c.ok ? '#f0fdf4' : '#fef2f2', color: c.ok ? '#15803d' : '#b91c1c', fontWeight: 600, fontSize: 13.5 }}>
                      <i className={`fa-solid ${c.ok ? 'fa-circle-check' : 'fa-circle-xmark'}`} />
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <button type="button" className="btn btn-outline" onClick={() => goStep(4)}>Quay lại</button>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn btn-outline" onClick={() => saveBasicOrConfig(false)}>
                      <i className="fa-regular fa-floppy-disk" /> Lưu bản nháp
                    </button>
                    <button type="button" className="btn btn-primary" disabled={validationChecks.some((c) => !c.ok)} onClick={handlePublish}>
                      <i className="fa-solid fa-rocket" /> Xuất bản bài đánh giá
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
      {/* Inline Modal: Tạo Đề thực hành riêng cho Đánh giá năng lực */}
      {showCreatePracticalModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setShowCreatePracticalModal(false)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 16,
              width: '100%',
              maxWidth: 640,
              maxHeight: '90vh',
              overflowY: 'auto',
              overflowX: 'hidden',
              boxSizing: 'border-box',
              padding: 24,
              boxShadow: '0 24px 48px rgba(15, 23, 42, 0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {editingPracticalTask ? 'Sửa đề thực hành (Đánh giá năng lực)' : 'Tạo đề thực hành (Đánh giá năng lực)'}
              </h3>
              <button type="button" onClick={() => { setShowCreatePracticalModal(false); setEditingPracticalTask(null); }} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#64748b', flexShrink: 0 }}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <form
              onSubmit={handleCreateAssessmentPracticalTask}
              style={{ display: 'flex', flexDirection: 'column', gap: 14, width: '100%', minWidth: 0, boxSizing: 'border-box' }}
            >
              <div style={{ minWidth: 0 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Môn học *</label>
                <select
                  className="form-control"
                  style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}
                  value={newTaskForm.subjectId}
                  onChange={(e) => setNewTaskForm((f) => ({ ...f, subjectId: e.target.value }))}
                  disabled={Boolean(editingPracticalTask)}
                  required
                >
                  {(meta.subjects || []).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ minWidth: 0 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Tiêu đề đề thực hành *</label>
                <input
                  type="text"
                  className="form-control"
                  style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}
                  placeholder="VD: Đề thực hành Microsoft Word - Chuẩn đầu ra"
                  value={newTaskForm.title}
                  onChange={(e) => setNewTaskForm((f) => ({ ...f, title: e.target.value }))}
                  required
                />
              </div>

              <div style={{ minWidth: 0 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Hướng dẫn / Yêu cầu đề bài</label>
                <textarea
                  rows={3}
                  className="form-control"
                  style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box', resize: 'vertical' }}
                  value={newTaskForm.instructionText}
                  onChange={(e) => setNewTaskForm((f) => ({ ...f, instructionText: e.target.value }))}
                  placeholder="Nhập yêu cầu hoặc tải file đề bài bên dưới..."
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, width: '100%' }}>
                <div style={{ minWidth: 0 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>File đề bài (.pdf/.docx)</label>
                  {editingPracticalTask?.instructionFileName && (
                    <div style={{ fontSize: 12, color: '#0369a1', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={editingPracticalTask.instructionFileName}>
                      Hiện tại: {editingPracticalTask.instructionFileName}
                    </div>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box', fontSize: 13 }}
                    onChange={(e) => setNewTaskFiles((p) => ({ ...p, instructionFile: e.target.files?.[0] || null }))}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>File dữ liệu mẫu (.docx/.xlsx/.pptx/.pdf)</label>
                  {editingPracticalTask?.templateFileName && (
                    <div style={{ fontSize: 12, color: '#0369a1', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={editingPracticalTask.templateFileName}>
                      Hiện tại: {editingPracticalTask.templateFileName}
                    </div>
                  )}
                  <input
                    type="file"
                    accept=".docx,.xlsx,.pptx,.pdf"
                    style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box', fontSize: 13 }}
                    onChange={(e) => setNewTaskFiles((p) => ({ ...p, templateFile: e.target.files?.[0] || null }))}
                  />
                </div>
              </div>

              <div style={{ minWidth: 0 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>File bài làm mẫu đối chiếu (không bắt buộc, ẩn với học viên)</label>
                {editingPracticalTask?.referenceFileName && (
                  <div style={{ fontSize: 12, color: '#0369a1', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={editingPracticalTask.referenceFileName}>
                    Hiện tại: {editingPracticalTask.referenceFileName}
                  </div>
                )}
                <input
                  type="file"
                  accept=".docx,.xlsx,.pptx,.pdf"
                  style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box', fontSize: 13 }}
                  onChange={(e) => setNewTaskFiles((p) => ({ ...p, referenceFile: e.target.files?.[0] || null }))}
                />
                {editingPracticalTask && (
                  <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                    Để trống nếu muốn giữ nguyên file hiện tại; chọn file mới để ghi đè thay thế.
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline" onClick={() => { setShowCreatePracticalModal(false); setEditingPracticalTask(null); }}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={creatingPractical}>
                  {creatingPractical ? 'Đang lưu...' : (editingPracticalTask ? 'Cập nhật đề thực hành' : 'Lưu đề thực hành')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inline Modal: Thêm / Sửa tiêu chí chấm điểm ngay tại Bước 4 */}
      {critModal.open && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setCritModal((prev) => ({ ...prev, open: false }))}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 16,
              width: '100%',
              maxWidth: 540,
              maxHeight: '90vh',
              overflowY: 'auto',
              overflowX: 'hidden',
              boxSizing: 'border-box',
              padding: 24,
              boxShadow: '0 24px 48px rgba(15, 23, 42, 0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
                {critModal.form.id ? 'Chỉnh sửa tiêu chí chấm điểm' : 'Thêm tiêu chí chấm điểm'}
              </h3>
              <button type="button" onClick={() => setCritModal((prev) => ({ ...prev, open: false }))} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#64748b' }}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleSaveCriterionModal} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Tên tiêu chí *</label>
                <input
                  type="text"
                  className="form-control"
                  style={{ width: '100%', boxSizing: 'border-box' }}
                  value={critModal.form.name}
                  onChange={(e) => setCritModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))}
                  placeholder="VD: In đậm dòng tiêu đề"
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Loại tiêu chí</label>
                <select
                  className="form-control"
                  style={{ width: '100%', boxSizing: 'border-box' }}
                  value={critModal.form.criterionType}
                  onChange={(e) => setCritModal((p) => ({ ...p, form: { ...p.form, criterionType: e.target.value } }))}
                >
                  {(taskCriteriaMap[critModal.taskId]?.criterionTypes || []).map((ct) => (
                    <option key={ct.code} value={ct.code}>{ct.label || ct.code}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Giá trị yêu cầu</label>
                <input
                  type="text"
                  className="form-control"
                  style={{ width: '100%', boxSizing: 'border-box' }}
                  value={critModal.form.expectedValue}
                  onChange={(e) => setCritModal((p) => ({ ...p, form: { ...p.form, expectedValue: e.target.value } }))}
                  placeholder="VD: Times New Roman hoặc Nội dung|#FF0000"
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Điểm *</label>
                  <input
                    type="number"
                    step="0.25"
                    min={0.25}
                    max={10}
                    className="form-control"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    value={critModal.form.score}
                    onChange={(e) => setCritModal((p) => ({ ...p, form: { ...p.form, score: e.target.value } }))}
                    required
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Phương thức chấm</label>
                  <select
                    className="form-control"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    value={critModal.form.gradingMode}
                    onChange={(e) => setCritModal((p) => ({ ...p, form: { ...p.form, gradingMode: e.target.value } }))}
                  >
                    <option value="AUTO">Tự động</option>
                    <option value="MANUAL">Thủ công</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setCritModal((p) => ({ ...p, open: false }))}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={critModal.saving}>
                  {critModal.saving ? 'Đang lưu...' : 'Lưu tiêu chí'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InstructorLayout>
  );
}
