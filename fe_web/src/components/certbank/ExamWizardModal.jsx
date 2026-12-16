import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import { formatScore10, roundScore2, distributeScoreEvenly } from '../../utils/scoreFormat';
import './ExamWizard.css';

const STEPS = [
  { num: 1, title: 'Thông tin chung', sub: 'Loại đề, môn học, mô tả' },
  { num: 2, title: 'Cấu hình làm bài', sub: 'Thang điểm 10 & quy chế' },
  { num: 3, title: 'Thiết lập cấu trúc đề', sub: 'Câu hỏi, thực hành & điểm' },
  { num: 4, title: 'Xem trước & Xuất bản', sub: 'Kiểm tra & công bố' },
];

const DIFF_LABELS = {
  EASY: 'Dễ',
  MEDIUM: 'Trung bình',
  HARD: 'Khó',
  MIXED: 'Tổng hợp',
};

const TYPE_LABELS = {
  SINGLE_CHOICE: 'Một đáp án',
  MULTIPLE_CHOICE: 'Nhiều đáp án',
  TRUE_FALSE: 'Đúng / Sai',
};

function genCode() {
  const year = new Date().getFullYear();
  const rnd = String(Math.floor(1000 + Math.random() * 9000));
  return `THCB-${year}-${rnd}`;
}

function buildInitialForm(initialExam, subjects) {
  if (initialExam) {
    const isPractice = initialExam.examType === 'PRACTICE';
    const fmt = initialExam.examFormat || 'COMBINED';
    const mcq =
      fmt === 'THEORY_ONLY'
        ? 10
        : fmt === 'PRACTICE_ONLY'
          ? 0
          : roundScore2(initialExam.mcqTotalScore ?? 4);
    const prac =
      fmt === 'THEORY_ONLY'
        ? 0
        : fmt === 'PRACTICE_ONLY'
          ? 10
          : roundScore2(initialExam.practicalTotalScoreConfig ?? roundScore2(10 - mcq));

    return {
      examType: isPractice ? 'PRACTICE' : 'MOCK',
      title: initialExam.title || '',
      examCode: initialExam.examCode || genCode(),
      certificate: initialExam.certificate || 'Tin học cơ bản',
      knowledgeScope: initialExam.knowledgeScope || '',
      subjectIds:
        Array.isArray(initialExam.subjectIds) && initialExam.subjectIds.length > 0
          ? initialExam.subjectIds
          : initialExam.subjectId
            ? [initialExam.subjectId]
            : subjects[0]?.id
              ? [subjects[0].id]
              : [],
      topicNames: initialExam.topicNames || '',
      difficultyLevel: initialExam.difficultyLevel || 'MEDIUM',
      examFormat: fmt,
      targetAudience: initialExam.targetAudience || '',
      description: initialExam.description || '',
      instructions: initialExam.instructions || '',
      // Step 2
      enableTimeLimit: initialExam.enableTimeLimit ?? true,
      durationMinutes: initialExam.durationMinutes ?? 45,
      mcqTotalScore: mcq,
      practicalTotalScoreConfig: prac,
      passScore:
        initialExam.passScore !== null && initialExam.passScore !== undefined
          ? String(roundScore2(initialExam.passScore))
          : isPractice
            ? ''
            : '5',
      maxAttempts: initialExam.maxAttempts ?? (isPractice ? 0 : 1),
      allowRetake: initialExam.allowRetake ?? isPractice,
      showAnswers: initialExam.showAnswers ?? true,
      allowAiExplanation: initialExam.allowAiExplanation ?? isPractice,
      autoSubmitOnTimeout: initialExam.autoSubmitOnTimeout ?? true,
      resultVisibility: initialExam.resultVisibility || 'IMMEDIATE',
      shuffleQuestions: initialExam.shuffleQuestions ?? false,
      shuffleOptions: initialExam.shuffleOptions ?? false,
      // Step 3
      questionMode: initialExam.questionMode || 'MANUAL',
      randomCount: initialExam.randomCount ?? 20,
      easyPercent: initialExam.easyPercent ?? 30,
      mediumPercent: initialExam.mediumPercent ?? 50,
      hardPercent: initialExam.hardPercent ?? 20,
      autoDistributeScores: initialExam.autoDistributeScores ?? true,
    };
  }

  return {
    examType: 'MOCK',
    title: '',
    examCode: genCode(),
    certificate: 'Tin học cơ bản',
    knowledgeScope: 'Kiến thức nền tảng Tin học văn phòng',
    subjectIds: subjects[0]?.id ? [subjects[0].id] : [],
    topicNames: '',
    difficultyLevel: 'MEDIUM',
    examFormat: 'COMBINED',
    targetAudience: 'Học viên chương trình Tin học cơ bản',
    description: '',
    instructions: 'Đọc kỹ yêu cầu từng phần và nộp bài trước khi hết giờ.',
    enableTimeLimit: true,
    durationMinutes: 45,
    mcqTotalScore: 4,
    practicalTotalScoreConfig: 6,
    passScore: '5',
    maxAttempts: 1,
    allowRetake: false,
    showAnswers: true,
    allowAiExplanation: false,
    autoSubmitOnTimeout: true,
    resultVisibility: 'IMMEDIATE',
    shuffleQuestions: false,
    shuffleOptions: false,
    questionMode: 'MANUAL',
    randomCount: 20,
    easyPercent: 30,
    mediumPercent: 50,
    hardPercent: 20,
    autoDistributeScores: true,
  };
}

export default function ExamWizardModal({
  open,
  initialExam,
  subjects = [],
  isAdmin = false,
  onClose,
  onSaved,
}) {
  const toast = useToast();
  const dialog = useDialog();

  const [step, setStep] = useState(1);
  const [examId, setExamId] = useState(initialExam?.id || null);
  const [form, setForm] = useState(() => buildInitialForm(initialExam, subjects));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Step 3 state
  const [builderLoading, setBuilderLoading] = useState(false);
  const [availableQuestions, setAvailableQuestions] = useState([]);
  const [availableTasks, setAvailableTasks] = useState([]);
  const [allTopics, setAllTopics] = useState([]);
  const [sections, setSections] = useState([
    { id: 'sec-1', name: 'Phần 1: Trắc nghiệm kiến thức' },
    { id: 'sec-2', name: 'Phần 2: Thực hành ứng dụng' },
  ]);
  const [newSectionName, setNewSectionName] = useState('');
  const [selectedQuestions, setSelectedQuestions] = useState([]); // [{ question, questionScore, sectionName }]
  const [selectedTasks, setSelectedTasks] = useState([]); // [{ task, examScore, sectionName }]
  const [structureTab, setStructureTab] = useState('THEORY');
  const [importingFile, setImportingFile] = useState(false);

  // Filters in Step 3
  const [qFilterSub, setQFilterSub] = useState('');
  const [qFilterTopic, setQFilterTopic] = useState('');
  const [qFilterType, setQFilterType] = useState('');
  const [qFilterDiff, setQFilterDiff] = useState('');
  const [qSearch, setQSearch] = useState('');
  const [dragIdx, setDragIdx] = useState(null);

  // Step 4 preview tab
  const [previewTab, setPreviewTab] = useState('OVERVIEW');

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setExamId(initialExam?.id || null);
    setForm(buildInitialForm(initialExam, subjects));
    setDirty(false);
    setSelectedQuestions([]);
    setSelectedTasks([]);
    setPreviewTab('OVERVIEW');
    if (initialExam?.sectionsJson) {
      try {
        const parsed = JSON.parse(initialExam.sectionsJson);
        if (Array.isArray(parsed) && parsed.length > 0) setSections(parsed);
      } catch {
        // ignore
      }
    }
  }, [open, initialExam, subjects]);

  const updateField = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  // Khi chuyển loại đề Luyện tập <-> Thi thử, tự động cập nhật cấu hình mặc định phù hợp
  const handleSelectExamType = (type) => {
    if (type === form.examType) return;
    if (type === 'PRACTICE') {
      updateField({
        examType: 'PRACTICE',
        allowRetake: true,
        maxAttempts: 0,
        showAnswers: true,
        allowAiExplanation: true,
        enableTimeLimit: false,
        autoSubmitOnTimeout: false,
        resultVisibility: 'IMMEDIATE',
        passScore: '',
      });
    } else {
      updateField({
        examType: 'MOCK',
        allowRetake: false,
        maxAttempts: 1,
        showAnswers: true,
        allowAiExplanation: false,
        enableTimeLimit: true,
        autoSubmitOnTimeout: true,
        resultVisibility: 'IMMEDIATE',
        passScore: form.passScore !== '' ? form.passScore : '5',
      });
    }
  };

  // Khi chuyển hình thức đề -> tự đồng bộ thang điểm 10
  const handleSelectFormat = (fmt) => {
    if (fmt === 'THEORY_ONLY') {
      updateField({ examFormat: fmt, mcqTotalScore: 10, practicalTotalScoreConfig: 0 });
      setStructureTab('THEORY');
    } else if (fmt === 'PRACTICE_ONLY') {
      updateField({ examFormat: fmt, mcqTotalScore: 0, practicalTotalScoreConfig: 10 });
      setStructureTab('PRACTICAL');
    } else {
      const mcq = form.mcqTotalScore > 0 && form.mcqTotalScore < 10 ? form.mcqTotalScore : 4;
      updateField({
        examFormat: fmt,
        mcqTotalScore: mcq,
        practicalTotalScoreConfig: roundScore2(10 - mcq),
      });
      setStructureTab('THEORY');
    }
  };

  const handleTheoryScoreChange = (rawVal) => {
    const num = Math.max(0, Math.min(10, roundScore2(rawVal)));
    updateField({
      mcqTotalScore: num,
      practicalTotalScoreConfig: roundScore2(10 - num),
    });
  };

  const handlePracticalScoreChange = (rawVal) => {
    const num = Math.max(0, Math.min(10, roundScore2(rawVal)));
    updateField({
      practicalTotalScoreConfig: num,
      mcqTotalScore: roundScore2(10 - num),
    });
  };

  const toggleSubject = (subId) => {
    const exists = form.subjectIds.includes(subId);
    let next;
    if (exists) {
      if (form.subjectIds.length === 1) {
        toast.warning('Đề phải có ít nhất 1 môn học.');
        return;
      }
      next = form.subjectIds.filter((id) => id !== subId);
    } else {
      next = [...form.subjectIds, subId];
    }
    updateField({ subjectIds: next });
  };

  // Load builder data from backend when examId is available
  const loadBuilderData = useCallback(
    async (targetId) => {
      if (!targetId) return;
      setBuilderLoading(true);
      try {
        const res = await api.get(`/api/web/certbank/exams/${targetId}/builder`);
        setAvailableQuestions(res.data.availableQuestions || []);
        setAvailableTasks(res.data.availableTasks || []);
        setAllTopics(res.data.topics || []);

        const eqs = (res.data.examQuestions || []).map((eq) => ({
          question: eq.question,
          questionScore: eq.questionScore !== null && eq.questionScore !== undefined ? roundScore2(eq.questionScore) : null,
          sectionName: eq.sectionName || sections[0]?.name || 'Phần 1',
        }));
        setSelectedQuestions(eqs);

        const ets = (res.data.examTasks || []).map((et) => ({
          task: et.task,
          examScore: roundScore2(et.examScore ?? 0),
          sectionName: et.sectionName || sections[1]?.name || 'Phần 2',
        }));
        setSelectedTasks(ets);
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải ngân hàng câu hỏi & bài thực hành.');
      } finally {
        setBuilderLoading(false);
      }
    },
    [toast, sections]
  );

  // Validation cho từng bước
  const step1Errors = useMemo(() => {
    const errs = [];
    if (!form.title.trim()) errs.push('Vui lòng nhập tên đề.');
    if (!form.subjectIds || form.subjectIds.length === 0) errs.push('Vui lòng chọn ít nhất 1 môn học.');
    return errs;
  }, [form.title, form.subjectIds]);

  const step2Errors = useMemo(() => {
    const errs = [];
    const total = roundScore2(Number(form.mcqTotalScore || 0) + Number(form.practicalTotalScoreConfig || 0));
    if (form.mcqTotalScore < 0 || form.practicalTotalScoreConfig < 0) {
      errs.push('Điểm lý thuyết và điểm thực hành không được âm.');
    }
    if (total !== 10) {
      errs.push(`Tổng điểm lý thuyết + thực hành hiện là ${formatScore10(total)}, phải đúng bằng 10.`);
    }
    if (form.examType === 'MOCK') {
      if (form.passScore === '' || form.passScore === null || form.passScore === undefined) {
        errs.push('Đề Thi thử bắt buộc phải thiết lập Điểm đạt (0 - 10).');
      } else {
        const ps = Number(form.passScore);
        if (!Number.isFinite(ps) || ps < 0 || ps > 10) {
          errs.push('Điểm đạt phải nằm trong khoảng từ 0 đến 10.');
        }
      }
    } else if (form.passScore !== '' && form.passScore !== null) {
      const ps = Number(form.passScore);
      if (!Number.isFinite(ps) || ps < 0 || ps > 10) {
        errs.push('Điểm đạt (nếu nhập) phải nằm trong khoảng từ 0 đến 10.');
      }
    }
    if (form.enableTimeLimit && (!form.durationMinutes || Number(form.durationMinutes) <= 0)) {
      errs.push('Thời lượng làm bài phải lớn hơn 0 phút.');
    }
    if (Number(form.maxAttempts) < 0) {
      errs.push('Số lần làm bài tối đa không được âm.');
    }
    return errs;
  }, [form]);

  const manualQuestionScoreSum = useMemo(() => {
    return roundScore2(selectedQuestions.reduce((acc, item) => acc + Number(item.questionScore || 0), 0));
  }, [selectedQuestions]);

  const practicalTaskScoreSum = useMemo(() => {
    return roundScore2(selectedTasks.reduce((acc, item) => acc + Number(item.examScore || 0), 0));
  }, [selectedTasks]);

  const step3Errors = useMemo(() => {
    const errs = [];
    if (form.examFormat !== 'PRACTICE_ONLY') {
      if (form.questionMode === 'RANDOM') {
        if (!form.randomCount || Number(form.randomCount) <= 0) {
          errs.push('Số câu hỏi ngẫu nhiên phải lớn hơn 0.');
        }
        const sumPct = Number(form.easyPercent || 0) + Number(form.mediumPercent || 0) + Number(form.hardPercent || 0);
        if (sumPct !== 100) {
          errs.push(`Tổng tỷ lệ ma trận độ khó đang là ${sumPct}%, phải đúng bằng 100%.`);
        }
      } else {
        if (selectedQuestions.length === 0) {
          errs.push('Chưa chọn câu hỏi trắc nghiệm nào cho phần Lý thuyết.');
        }
        const missingAns = selectedQuestions.filter((item) => !item.question?.correctLetters);
        if (missingAns.length > 0) {
          errs.push(`Có ${missingAns.length} câu hỏi bị thiếu đáp án đúng.`);
        }
        if (!form.autoDistributeScores && selectedQuestions.length > 0) {
          if (manualQuestionScoreSum !== roundScore2(form.mcqTotalScore)) {
            errs.push(
              `Tổng điểm các câu lý thuyết (${formatScore10(manualQuestionScoreSum)}) phải bằng điểm phần lý thuyết (${formatScore10(form.mcqTotalScore)}).`
            );
          }
        }
      }
    }
    if (form.examFormat !== 'THEORY_ONLY') {
      if (selectedTasks.length === 0) {
        errs.push('Chưa chọn bài thực hành nào cho phần Thực hành.');
      } else if (practicalTaskScoreSum !== roundScore2(form.practicalTotalScoreConfig)) {
        errs.push(
          `Tổng điểm các bài thực hành (${formatScore10(practicalTaskScoreSum)}) phải bằng điểm phần thực hành (${formatScore10(form.practicalTotalScoreConfig)}).`
        );
      }
    }
    return errs;
  }, [form, selectedQuestions, selectedTasks, manualQuestionScoreSum, practicalTaskScoreSum]);

  const allErrors = [...step1Errors, ...step2Errors, ...step3Errors];

  const buildExamPayload = () => ({
    title: form.title.trim(),
    examCode: form.examCode.trim(),
    examType: form.examType,
    certificate: form.certificate.trim() || 'Tin học cơ bản',
    knowledgeScope: form.knowledgeScope.trim(),
    subjectId: form.subjectIds[0],
    subjectIds: form.subjectIds,
    topicNames: form.topicNames.trim(),
    difficultyLevel: form.difficultyLevel,
    examFormat: form.examFormat,
    targetAudience: form.targetAudience.trim(),
    description: form.description.trim(),
    instructions: form.instructions.trim(),
    sectionsJson: JSON.stringify(sections),
    enableTimeLimit: form.enableTimeLimit,
    durationMinutes: Number(form.durationMinutes) || 45,
    mcqTotalScore: roundScore2(form.mcqTotalScore),
    practicalTotalScoreConfig: roundScore2(form.practicalTotalScoreConfig),
    passScore: form.passScore === '' ? null : roundScore2(form.passScore),
    maxAttempts: Number(form.maxAttempts) || 0,
    allowRetake: form.allowRetake,
    showAnswers: form.showAnswers,
    allowAiExplanation: form.allowAiExplanation,
    autoSubmitOnTimeout: form.autoSubmitOnTimeout,
    resultVisibility: form.resultVisibility,
    shuffleQuestions: form.shuffleQuestions,
    shuffleOptions: form.shuffleOptions,
    questionMode: form.questionMode,
    randomCount: Number(form.randomCount) || 20,
    easyPercent: Number(form.easyPercent) || 0,
    mediumPercent: Number(form.mediumPercent) || 0,
    hardPercent: Number(form.hardPercent) || 0,
    autoDistributeScores: form.autoDistributeScores,
  });

  // Lưu thông tin bước 1 & 2 (tạo draft nếu chưa có id)
  const persistMeta = async () => {
    const payload = buildExamPayload();
    if (examId) {
      await api.put(`/api/web/certbank/exams/${examId}`, payload);
      return examId;
    } else {
      const res = await api.post('/api/web/certbank/exams', payload);
      const newId = res.data.exam?.id;
      setExamId(newId);
      return newId;
    }
  };

  // Lưu cấu trúc đề (bước 3)
  const persistStructure = async (targetId) => {
    const body = {
      sections,
      questionMode: form.questionMode,
      autoDistributeScores: form.autoDistributeScores,
      randomCount: Number(form.randomCount) || 20,
      easyPercent: Number(form.easyPercent) || 0,
      mediumPercent: Number(form.mediumPercent) || 0,
      hardPercent: Number(form.hardPercent) || 0,
    };
    if (form.examFormat !== 'PRACTICE_ONLY' && form.questionMode === 'MANUAL') {
      body.questions = selectedQuestions.map((item) => ({
        questionId: item.question.id,
        questionScore: form.autoDistributeScores ? null : roundScore2(item.questionScore || 0),
        sectionName: item.sectionName || sections[0]?.name || 'Phần 1',
      }));
    }
    if (form.examFormat !== 'THEORY_ONLY') {
      body.tasks = selectedTasks.map((item) => ({
        taskId: item.task.id,
        examScore: roundScore2(item.examScore || 0),
        sectionName: item.sectionName || sections[1]?.name || 'Phần 2',
      }));
    }
    await api.put(`/api/web/certbank/exams/${targetId}/structure`, body);
  };

  const goToStep = async (nextStep) => {
    if (nextStep > 1 && step1Errors.length > 0) {
      toast.error(step1Errors[0]);
      return;
    }
    if (nextStep > 2 && step2Errors.length > 0) {
      toast.error(step2Errors[0]);
      return;
    }

    // Khi bước vào bước 3 lần đầu -> tự lưu bản nháp để lấy examId & tải ngân hàng câu hỏi
    if (nextStep === 3) {
      setSaving(true);
      try {
        const id = await persistMeta();
        setStep(3);
        setStructureTab(form.examFormat === 'PRACTICE_ONLY' ? 'PRACTICAL' : 'THEORY');
        await loadBuilderData(id);
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể lưu thông tin đề.');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Khi từ bước 3 sang bước 4 -> lưu cấu trúc
    if (step === 3 && nextStep === 4 && examId) {
      if (step3Errors.length > 0) {
        toast.warning('Cấu trúc đề vẫn còn mục chưa hợp lệ — bạn có thể xem chi tiết cảnh báo ở Bước 4.');
      } else {
        setSaving(true);
        try {
          await persistMeta();
          await persistStructure(examId);
        } catch (err) {
          toast.error(err.response?.data?.error || 'Lỗi lưu cấu trúc đề.');
          setSaving(false);
          return;
        } finally {
          setSaving(false);
        }
      }
    }

    setStep(nextStep);
  };

  const handleSaveDraft = async () => {
    if (step1Errors.length > 0) {
      toast.error(step1Errors[0]);
      return;
    }
    if (step2Errors.length > 0) {
      toast.error(step2Errors[0]);
      return;
    }
    setSaving(true);
    try {
      const id = await persistMeta();
      if (step >= 3 && step3Errors.length === 0) {
        await persistStructure(id);
      }
      setDirty(false);
      toast.success('Đã lưu bản nháp đề thành công!');
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu bản nháp.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (allErrors.length > 0) {
      toast.error(allErrors[0]);
      return;
    }
    setSaving(true);
    try {
      const id = await persistMeta();
      await persistStructure(id);
      const res = await api.patch(`/api/web/certbank/exams/${id}/status`, { status: 'PUBLISHED' });
      setDirty(false);
      toast.success(res.data.message || 'Đã xuất bản đề thành công!');
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xuất bản đề.');
    } finally {
      setSaving(false);
    }
  };

  const handleAttemptClose = async () => {
    if (dirty) {
      const ok = await dialog.confirm(
        'Bạn có thay đổi chưa được lưu. Bạn có chắc chắn muốn thoát không?',
        'Cảnh báo chưa lưu'
      );
      if (!ok) return;
    }
    onClose();
  };

  // Step 3: Question bank actions
  const selectedQIds = useMemo(() => new Set(selectedQuestions.map((x) => x.question.id)), [selectedQuestions]);
  const selectedTIds = useMemo(() => new Set(selectedTasks.map((x) => x.task.id)), [selectedTasks]);

  const filteredBankQuestions = useMemo(() => {
    return availableQuestions.filter((q) => {
      if (selectedQIds.has(q.id)) return false;
      if (qFilterSub && String(q.subjectId) !== String(qFilterSub)) return false;
      if (qFilterTopic && String(q.topicId) !== String(qFilterTopic)) return false;
      if (qFilterType && q.type !== qFilterType) return false;
      if (qFilterDiff && q.difficulty !== qFilterDiff) return false;
      if (qSearch.trim()) {
        const kw = qSearch.trim().toLowerCase();
        return (
          (q.content || '').toLowerCase().includes(kw) ||
          (q.topicName || '').toLowerCase().includes(kw)
        );
      }
      return true;
    });
  }, [availableQuestions, selectedQIds, qFilterSub, qFilterTopic, qFilterType, qFilterDiff, qSearch]);

  const addQuestionToSelected = (q) => {
    if (selectedQIds.has(q.id)) return;
    const next = [
      ...selectedQuestions,
      { question: q, questionScore: 0, sectionName: sections[0]?.name || 'Phần 1' },
    ];
    if (!form.autoDistributeScores) {
      const scores = distributeScoreEvenly(form.mcqTotalScore, next.length);
      next.forEach((it, idx) => {
        it.questionScore = scores[idx];
      });
    }
    setSelectedQuestions(next);
    setDirty(true);
  };

  const removeSelectedQuestion = (qId) => {
    const next = selectedQuestions.filter((item) => item.question.id !== qId);
    if (!form.autoDistributeScores && next.length > 0) {
      const scores = distributeScoreEvenly(form.mcqTotalScore, next.length);
      next.forEach((it, idx) => {
        it.questionScore = scores[idx];
      });
    }
    setSelectedQuestions(next);
    setDirty(true);
  };

  const handleAutoDistributeQuestions = () => {
    if (selectedQuestions.length === 0) return;
    const scores = distributeScoreEvenly(form.mcqTotalScore, selectedQuestions.length);
    setSelectedQuestions((prev) => prev.map((it, idx) => ({ ...it, questionScore: scores[idx] })));
    setDirty(true);
  };

  const handleImportMcqFile = async (file) => {
    if (!file || !examId) return;
    setImportingFile(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post(`/api/web/certbank/exams/${examId}/import-mcq`, fd);
      const imported = res.data.questions || [];
      toast.success(res.data.message || `Đã nhập ${imported.length} câu hỏi!`);
      if (imported.length > 0) {
        setAvailableQuestions((prev) => [...imported, ...prev]);
        setSelectedQuestions((prev) => [
          ...prev,
          ...imported.map((q) => ({
            question: q,
            questionScore: 0,
            sectionName: sections[0]?.name || 'Phần 1',
          })),
        ]);
        setDirty(true);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi nhập câu hỏi từ tệp.');
    } finally {
      setImportingFile(false);
    }
  };

  const addTaskToSelected = (task) => {
    if (selectedTIds.has(task.id)) return;
    const next = [
      ...selectedTasks,
      { task, examScore: 0, sectionName: sections[1]?.name || sections[0]?.name || 'Phần 2' },
    ];
    const scores = distributeScoreEvenly(form.practicalTotalScoreConfig, next.length);
    next.forEach((it, idx) => {
      it.examScore = scores[idx];
    });
    setSelectedTasks(next);
    setDirty(true);
  };

  const removeSelectedTask = (taskId) => {
    const next = selectedTasks.filter((item) => item.task.id !== taskId);
    if (next.length > 0) {
      const scores = distributeScoreEvenly(form.practicalTotalScoreConfig, next.length);
      next.forEach((it, idx) => {
        it.examScore = scores[idx];
      });
    }
    setSelectedTasks(next);
    setDirty(true);
  };

  const handleDistributeTasks = () => {
    if (selectedTasks.length === 0) return;
    const scores = distributeScoreEvenly(form.practicalTotalScoreConfig, selectedTasks.length);
    setSelectedTasks((prev) => prev.map((it, idx) => ({ ...it, examScore: scores[idx] })));
    setDirty(true);
  };

  // Drag & Drop reorder for selected questions
  const handleDropQuestion = (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      return;
    }
    const copy = [...selectedQuestions];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(targetIdx, 0, moved);
    setSelectedQuestions(copy);
    setDragIdx(null);
    setDirty(true);
  };

  const moveQuestion = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= selectedQuestions.length) return;
    const copy = [...selectedQuestions];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setSelectedQuestions(copy);
    setDirty(true);
  };

  if (!open) return null;

  const theoryPct = Math.round((Number(form.mcqTotalScore || 0) / 10) * 100);
  const pracPct = 100 - theoryPct;
  const passPct =
    form.passScore !== '' && Number.isFinite(Number(form.passScore))
      ? Math.round((Number(form.passScore) / 10) * 100)
      : null;

  const selectedSubjectNames = subjects
    .filter((s) => form.subjectIds.includes(s.id))
    .map((s) => s.name)
    .join(', ');

  const evenScorePerQ =
    selectedQuestions.length > 0
      ? formatScore10(Number(form.mcqTotalScore) / selectedQuestions.length)
      : '0';

  return (
    <div className="ew-overlay" onClick={handleAttemptClose}>
      <div className="ew-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="ew-header">
          <h3 className="ew-header-title">
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: '#f0f7ff',
                border: '1px solid #bae0fd',
                color: '#2b84d8',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <i className="fa-solid fa-file-pen" />
            </span>
            <span>{initialExam ? 'Chỉnh sửa Đề Luyện tập / Thi thử' : 'Tạo Đề Luyện tập / Thi thử mới'}</span>
            {form.examCode && (
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: '#f1f5f9',
                  color: '#475569',
                }}
              >
                {form.examCode}
              </span>
            )}
          </h3>
          <button type="button" className="ew-close-btn" onClick={handleAttemptClose} title="Đóng">
            &times;
          </button>
        </div>

        {/* 4-Step Stepper */}
        <div className="ew-stepper">
          {STEPS.map((s) => {
            const isActive = step === s.num;
            const isDone = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                className={`ew-step ${isActive ? 'active' : isDone ? 'done' : ''}`}
                onClick={() => goToStep(s.num)}
              >
                <span className="ew-step-num">
                  {isDone ? <i className="fa-solid fa-check" /> : s.num}
                </span>
                <div>
                  <div className="ew-step-label">{s.title}</div>
                  <div className="ew-step-sub">{s.sub}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="ew-body">
          {/* ===================== STEP 1: THÔNG TIN CHUNG ===================== */}
          {step === 1 && (
            <>
              <div className="ew-card">
                <h4 className="ew-section-title">
                  <i className="fa-solid fa-layer-group" style={{ color: '#2b84d8' }} />
                  1. Chọn loại đề
                </h4>
                <div className="ew-type-grid">
                  <button
                    type="button"
                    className={`ew-select-card ${form.examType === 'PRACTICE' ? 'selected' : ''}`}
                    onClick={() => handleSelectExamType('PRACTICE')}
                  >
                    <span className="ew-select-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                      <i className="fa-solid fa-book-open-reader" />
                    </span>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>Đề Luyện tập</div>
                      <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 4, lineHeight: 1.45 }}>
                        Cho phép làm lại nhiều lần, xem đáp án chi tiết, giải thích bằng AI, tùy chọn giới hạn thời gian và điểm đạt.
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`ew-select-card ${form.examType === 'MOCK' ? 'selected' : ''}`}
                    onClick={() => handleSelectExamType('MOCK')}
                  >
                    <span className="ew-select-icon" style={{ background: '#f0f7ff', color: '#2b84d8' }}>
                      <i className="fa-solid fa-stopwatch" />
                    </span>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>Đề Thi thử</div>
                      <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 4, lineHeight: 1.45 }}>
                        Giới hạn thời gian chặt chẽ, bắt buộc điểm đạt trên thang 10, giới hạn số lần thi và tự động nộp khi hết giờ.
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="ew-card">
                <h4 className="ew-section-title">
                  <i className="fa-solid fa-circle-info" style={{ color: '#2b84d8' }} />
                  2. Thông tin cơ bản (Chương trình Tin học cơ bản)
                </h4>
                <div className="ew-grid-2">
                  <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Tên đề *</label>
                    <input
                      className="ew-input"
                      value={form.title}
                      onChange={(e) => updateField({ title: e.target.value })}
                      placeholder="VD: Tin học cơ bản - Đề thi thử tổng hợp Word & Excel số 01"
                    />
                  </div>
                  <div className="ew-field">
                    <label>Mã đề (tự sinh)</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="ew-input"
                        value={form.examCode}
                        onChange={(e) => updateField({ examCode: e.target.value })}
                      />
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => updateField({ examCode: genCode() })}
                        title="Tạo mã mới"
                      >
                        <i className="fa-solid fa-rotate" />
                      </button>
                    </div>
                  </div>
                  <div className="ew-field">
                    <label>Chương trình học</label>
                    <input
                      className="ew-input"
                      value={form.certificate}
                      onChange={(e) => updateField({ certificate: e.target.value })}
                      placeholder="Tin học cơ bản"
                    />
                  </div>
                  <div className="ew-field">
                    <label>Phạm vi kiến thức</label>
                    <input
                      className="ew-input"
                      value={form.knowledgeScope}
                      onChange={(e) => updateField({ knowledgeScope: e.target.value })}
                      placeholder="VD: Kiến thức nền tảng, Soạn thảo văn bản & Bảng tính"
                    />
                  </div>
                  <div className="ew-field">
                    <label>Chủ đề trọng tâm</label>
                    <input
                      className="ew-input"
                      value={form.topicNames}
                      onChange={(e) => updateField({ topicNames: e.target.value })}
                      placeholder="VD: Định dạng văn bản, Hàm SUM/IF/VLOOKUP, Trình chiếu"
                    />
                  </div>
                  <div className="ew-field">
                    <label>Mức độ</label>
                    <select
                      className="ew-select"
                      value={form.difficultyLevel}
                      onChange={(e) => updateField({ difficultyLevel: e.target.value })}
                    >
                      <option value="EASY">Cơ bản (Dễ)</option>
                      <option value="MEDIUM">Tiêu chuẩn (Trung bình)</option>
                      <option value="HARD">Nâng cao (Khó)</option>
                      <option value="MIXED">Tổng hợp nhiều mức độ</option>
                    </select>
                  </div>
                  <div className="ew-field">
                    <label>Đối tượng áp dụng</label>
                    <input
                      className="ew-input"
                      value={form.targetAudience}
                      onChange={(e) => updateField({ targetAudience: e.target.value })}
                      placeholder="VD: Học viên mới bắt đầu, Sinh viên không chuyên CNTT"
                    />
                  </div>

                  {/* Multi-subject selector */}
                  <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Môn học áp dụng * (có thể chọn nhiều môn trong cùng một đề)</label>
                    <div className="ew-pill-list">
                      {subjects.map((sub) => {
                        const active = form.subjectIds.includes(sub.id);
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            className={`ew-pill ${active ? 'active' : ''}`}
                            onClick={() => toggleSubject(sub.id)}
                          >
                            <i className={`fa-solid ${active ? 'fa-square-check' : 'fa-regular fa-square'}`} />
                            {sub.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Exam Format */}
                  <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Hình thức đề *</label>
                    <div className="ew-format-grid">
                      {[
                        {
                          code: 'THEORY_ONLY',
                          title: 'Chỉ Trắc nghiệm',
                          desc: 'Lý thuyết 10 điểm',
                          icon: 'fa-list-check',
                          color: '#2563eb',
                        },
                        {
                          code: 'PRACTICE_ONLY',
                          title: 'Chỉ Thực hành',
                          desc: 'Thực hành 10 điểm',
                          icon: 'fa-laptop-code',
                          color: '#7c3aed',
                        },
                        {
                          code: 'COMBINED',
                          title: 'Kết hợp',
                          desc: 'Lý thuyết + Thực hành = 10 điểm',
                          icon: 'fa-layer-group',
                          color: '#2b84d8',
                        },
                      ].map((f) => (
                        <button
                          key={f.code}
                          type="button"
                          className={`ew-select-card ${form.examFormat === f.code ? 'selected' : ''}`}
                          style={{ padding: 12 }}
                          onClick={() => handleSelectFormat(f.code)}
                        >
                          <i className={`fa-solid ${f.icon}`} style={{ color: f.color, fontSize: 18, marginTop: 2 }} />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>{f.title}</div>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{f.desc}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Mô tả đề</label>
                    <textarea
                      rows={2}
                      className="ew-textarea"
                      value={form.description}
                      onChange={(e) => updateField({ description: e.target.value })}
                      placeholder="Giới thiệu ngắn gọn mục tiêu và nội dung của đề..."
                    />
                  </div>
                  <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Hướng dẫn làm bài cho học viên</label>
                    <textarea
                      rows={2}
                      className="ew-textarea"
                      value={form.instructions}
                      onChange={(e) => updateField({ instructions: e.target.value })}
                      placeholder="Các lưu ý quan trọng khi làm bài..."
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ===================== STEP 2: CẤU HÌNH LÀM BÀI & THANG ĐIỂM 10 ===================== */}
          {step === 2 && (
            <>
              {step2Errors.length > 0 && (
                <div className="ew-alert error">
                  <i className="fa-solid fa-triangle-exclamation" style={{ marginTop: 2 }} />
                  <div>{step2Errors.join(' ')}</div>
                </div>
              )}

              <div className="ew-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <h4 className="ew-section-title" style={{ margin: 0 }}>
                    <i className="fa-solid fa-scale-balanced" style={{ color: '#2b84d8' }} />
                    1. Cấu hình thang điểm chuẩn 10
                  </h4>
                  <span
                    style={{
                      padding: '4px 12px',
                      borderRadius: 999,
                      background: '#f0f7ff',
                      border: '1px solid #bae0fd',
                      color: '#165996',
                      fontWeight: 800,
                      fontSize: 13,
                    }}
                  >
                    Tổng điểm toàn bài: 10 điểm
                  </span>
                </div>

                {form.examFormat === 'THEORY_ONLY' && (
                  <div className="ew-alert info">
                    <i className="fa-solid fa-circle-info" />
                    <span>
                      Đề <b>Chỉ Trắc nghiệm</b>: Điểm phần Lý thuyết tự động cố định là <b>10 điểm</b> (ẩn phần Thực hành).
                    </span>
                  </div>
                )}

                {form.examFormat === 'PRACTICE_ONLY' && (
                  <div className="ew-alert info">
                    <i className="fa-solid fa-circle-info" />
                    <span>
                      Đề <b>Chỉ Thực hành</b>: Điểm phần Thực hành tự động cố định là <b>10 điểm</b> (ẩn phần Lý thuyết).
                    </span>
                  </div>
                )}

                {form.examFormat === 'COMBINED' && (
                  <div style={{ marginBottom: 16 }}>
                    <div className="ew-grid-2">
                      <div className="ew-field">
                        <label>Điểm phần Lý thuyết (0 – 10)</label>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step="0.25"
                          className="ew-input"
                          value={form.mcqTotalScore}
                          onChange={(e) => handleTheoryScoreChange(e.target.value)}
                        />
                      </div>
                      <div className="ew-field">
                        <label>Điểm phần Thực hành (tự động bù đủ 10)</label>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step="0.25"
                          className="ew-input"
                          value={form.practicalTotalScoreConfig}
                          onChange={(e) => handlePracticalScoreChange(e.target.value)}
                        />
                      </div>
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#475569' }}>
                        Kéo thanh trượt để phân bổ tỷ trọng Lý thuyết / Thực hành:
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        step={0.5}
                        value={form.mcqTotalScore}
                        onChange={(e) => handleTheoryScoreChange(e.target.value)}
                        style={{ width: '100%', accentColor: '#2b84d8', marginTop: 6 }}
                      />
                    </div>

                    <div className="ew-weight-bar">
                      <div className="ew-weight-theory" style={{ width: `${theoryPct}%` }} />
                      <div className="ew-weight-practical" style={{ width: `${pracPct}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700 }}>
                      <span style={{ color: '#2563eb' }}>
                        Lý thuyết: {formatScore10(form.mcqTotalScore)} đ ({theoryPct}%)
                      </span>
                      <span style={{ color: '#7c3aed' }}>
                        Thực hành: {formatScore10(form.practicalTotalScoreConfig)} đ ({pracPct}%)
                      </span>
                    </div>
                  </div>
                )}

                <div className="ew-grid-2" style={{ marginTop: 12 }}>
                  <div className="ew-field">
                    <label>
                      Điểm đạt (0 – 10) {form.examType === 'MOCK' ? '*' : '(tùy chọn)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step="0.25"
                      className="ew-input"
                      value={form.passScore}
                      onChange={(e) => updateField({ passScore: e.target.value })}
                      placeholder={form.examType === 'PRACTICE' ? 'Để trống nếu không yêu cầu điểm đạt' : 'VD: 5'}
                    />
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                      {passPct !== null
                        ? `Tỷ lệ điểm đạt: ${passPct}% tổng điểm (${formatScore10(form.passScore)} / 10 điểm)`
                        : 'Chế độ Luyện tập: không bắt buộc mức điểm đạt.'}
                    </div>
                  </div>

                  <div className="ew-field">
                    <label>Hiển thị kết quả sau khi nộp bài</label>
                    <select
                      className="ew-select"
                      value={form.resultVisibility}
                      onChange={(e) => updateField({ resultVisibility: e.target.value })}
                    >
                      <option value="IMMEDIATE">Xem điểm và đáp án ngay sau khi nộp</option>
                      <option value="SCORE_ONLY">Chỉ xem điểm tổng, ẩn đáp án chi tiết</option>
                      <option value="AFTER_CLOSE">Chỉ xem đáp án khi đóng đề</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="ew-card">
                <h4 className="ew-section-title">
                  <i className="fa-solid fa-sliders" style={{ color: '#2b84d8' }} />
                  2. Thời gian & Quy chế làm bài
                </h4>
                <div className="ew-grid-2" style={{ marginBottom: 14 }}>
                  <div className="ew-field">
                    <label>
                      Thời lượng làm bài (phút){' '}
                      {form.examType === 'PRACTICE' && !form.enableTimeLimit ? '(đang tắt giới hạn)' : '*'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      className="ew-input"
                      disabled={form.examType === 'PRACTICE' && !form.enableTimeLimit}
                      value={form.durationMinutes}
                      onChange={(e) => updateField({ durationMinutes: Number(e.target.value) })}
                    />
                  </div>
                  <div className="ew-field">
                    <label>Số lần làm bài tối đa (0 = không giới hạn)</label>
                    <input
                      type="number"
                      min={0}
                      className="ew-input"
                      value={form.maxAttempts}
                      onChange={(e) => updateField({ maxAttempts: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="ew-toggle-grid">
                  {form.examType === 'PRACTICE' && (
                    <label className="ew-toggle-item">
                      <span>Giới hạn thời gian làm bài</span>
                      <input
                        type="checkbox"
                        checked={form.enableTimeLimit}
                        onChange={(e) => updateField({ enableTimeLimit: e.target.checked })}
                      />
                    </label>
                  )}
                  <label className="ew-toggle-item">
                    <span>Cho phép làm lại nhiều lần</span>
                    <input
                      type="checkbox"
                      checked={form.allowRetake}
                      onChange={(e) =>
                        updateField({
                          allowRetake: e.target.checked,
                          maxAttempts: e.target.checked ? 0 : Math.max(1, form.maxAttempts || 1),
                        })
                      }
                    />
                  </label>
                  <label className="ew-toggle-item">
                    <span>Tự động nộp bài khi hết giờ</span>
                    <input
                      type="checkbox"
                      checked={form.autoSubmitOnTimeout}
                      onChange={(e) => updateField({ autoSubmitOnTimeout: e.target.checked })}
                    />
                  </label>
                  <label className="ew-toggle-item">
                    <span>Cho phép xem đáp án chi tiết</span>
                    <input
                      type="checkbox"
                      checked={form.showAnswers}
                      onChange={(e) => updateField({ showAnswers: e.target.checked })}
                    />
                  </label>
                  <label className="ew-toggle-item">
                    <span>Giải thích đáp án bằng AI</span>
                    <input
                      type="checkbox"
                      checked={form.allowAiExplanation}
                      onChange={(e) => updateField({ allowAiExplanation: e.target.checked })}
                    />
                  </label>
                  <label className="ew-toggle-item">
                    <span>Xáo trộn thứ tự câu hỏi</span>
                    <input
                      type="checkbox"
                      checked={form.shuffleQuestions}
                      onChange={(e) => updateField({ shuffleQuestions: e.target.checked })}
                    />
                  </label>
                  <label className="ew-toggle-item">
                    <span>Xáo trộn thứ tự phương án trả lời</span>
                    <input
                      type="checkbox"
                      checked={form.shuffleOptions}
                      onChange={(e) => updateField({ shuffleOptions: e.target.checked })}
                    />
                  </label>
                </div>
              </div>
            </>
          )}

          {/* ===================== STEP 3: THIẾT LẬP CẤU TRÚC ĐỀ ===================== */}
          {step === 3 && (
            <>
              {builderLoading ? (
                <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>
                  <i className="fa-solid fa-spinner fa-spin" /> Đang tải ngân hàng câu hỏi & bài thực hành...
                </div>
              ) : (
                <>
                  {/* Quản lý các phần thi */}
                  <div className="ew-card" style={{ padding: '14px 18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>
                        <i className="fa-solid fa-folder-tree" style={{ color: '#2b84d8', marginRight: 6 }} />
                        Các phần trong đề ({sections.length})
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          className="ew-input"
                          style={{ width: 220, padding: '6px 10px', fontSize: 13 }}
                          placeholder="Tên phần mới..."
                          value={newSectionName}
                          onChange={(e) => setNewSectionName(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            if (!newSectionName.trim()) return;
                            setSections((prev) => [...prev, { id: `sec-${Date.now()}`, name: newSectionName.trim() }]);
                            setNewSectionName('');
                            setDirty(true);
                          }}
                        >
                          + Thêm phần
                        </button>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                      {sections.map((sec, idx) => (
                        <span
                          key={sec.id}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '4px 10px',
                            borderRadius: 999,
                            background: '#f1f5f9',
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: '#334155',
                          }}
                        >
                          {sec.name}
                          {sections.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setSections((prev) => prev.filter((_, i) => i !== idx));
                                setDirty(true);
                              }}
                              style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer', padding: 0 }}
                            >
                              &times;
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Tabs Theory / Practical if COMBINED */}
                  {form.examFormat === 'COMBINED' && (
                    <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${structureTab === 'THEORY' ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => setStructureTab('THEORY')}
                      >
                        <i className="fa-solid fa-list-check" /> Phần Lý thuyết ({formatScore10(form.mcqTotalScore)} đ)
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${structureTab === 'PRACTICAL' ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => setStructureTab('PRACTICAL')}
                      >
                        <i className="fa-solid fa-laptop-code" /> Phần Thực hành ({formatScore10(form.practicalTotalScoreConfig)} đ)
                      </button>
                    </div>
                  )}

                  {/* THEORY STRUCTURE */}
                  {form.examFormat !== 'PRACTICE_ONLY' && (form.examFormat === 'THEORY_ONLY' || structureTab === 'THEORY') && (
                    <div className="ew-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${form.questionMode === 'MANUAL' ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => updateField({ questionMode: 'MANUAL' })}
                          >
                            Chọn thủ công từ ngân hàng
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${form.questionMode === 'RANDOM' ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => updateField({ questionMode: 'RANDOM' })}
                          >
                            Ngẫu nhiên theo ma trận
                          </button>
                        </div>

                        {form.questionMode === 'MANUAL' && (
                          <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                            <i className="fa-solid fa-file-import" />{' '}
                            {importingFile ? 'Đang nhập...' : 'Nhập từ Word / Excel / PDF'}
                            <input
                              type="file"
                              accept=".xlsx,.xls,.csv,.docx,.pdf,.txt"
                              style={{ display: 'none' }}
                              disabled={importingFile}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleImportMcqFile(f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )}
                      </div>

                      {form.questionMode === 'RANDOM' ? (
                        <div className="ew-grid-2">
                          <div className="ew-field">
                            <label>Tổng số câu hỏi bốc ngẫu nhiên</label>
                            <input
                              type="number"
                              min={1}
                              className="ew-input"
                              value={form.randomCount}
                              onChange={(e) => updateField({ randomCount: Number(e.target.value) })}
                            />
                          </div>
                          <div className="ew-grid-3">
                            <div className="ew-field">
                              <label>Dễ (%)</label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                className="ew-input"
                                value={form.easyPercent}
                                onChange={(e) => updateField({ easyPercent: Number(e.target.value) })}
                              />
                            </div>
                            <div className="ew-field">
                              <label>Trung bình (%)</label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                className="ew-input"
                                value={form.mediumPercent}
                                onChange={(e) => updateField({ mediumPercent: Number(e.target.value) })}
                              />
                            </div>
                            <div className="ew-field">
                              <label>Khó (%)</label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                className="ew-input"
                                value={form.hardPercent}
                                onChange={(e) => updateField({ hardPercent: Number(e.target.value) })}
                              />
                            </div>
                          </div>
                          <div style={{ gridColumn: '1 / -1', fontSize: 13, color: '#475569' }}>
                            Tổng tỷ lệ hiện tại:{' '}
                            <b
                              style={{
                                color:
                                  Number(form.easyPercent) + Number(form.mediumPercent) + Number(form.hardPercent) === 100
                                    ? '#16a34a'
                                    : '#dc2626',
                              }}
                            >
                              {Number(form.easyPercent) + Number(form.mediumPercent) + Number(form.hardPercent)}%
                            </b>{' '}
                            (yêu cầu đúng 100%). Điểm mỗi câu được chia đều chính xác theo tổng điểm phần lý thuyết ({formatScore10(form.mcqTotalScore)} đ).
                          </div>
                        </div>
                      ) : (
                        <div className="ew-split">
                          {/* Left: Question Bank */}
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8, color: '#0f172a' }}>
                              Ngân hàng câu hỏi ({filteredBankQuestions.length} câu khả dụng)
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
                              <input
                                className="ew-input"
                                style={{ gridColumn: '1 / -1', padding: '7px 10px', fontSize: 13 }}
                                placeholder="Tìm nội dung câu hỏi..."
                                value={qSearch}
                                onChange={(e) => setQSearch(e.target.value)}
                              />
                              <select
                                className="ew-select"
                                style={{ padding: '6px 8px', fontSize: 12.5 }}
                                value={qFilterSub}
                                onChange={(e) => setQFilterSub(e.target.value)}
                              >
                                <option value="">Tất cả môn</option>
                                {subjects
                                  .filter((s) => form.subjectIds.includes(s.id))
                                  .map((s) => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                  ))}
                              </select>
                              <select
                                className="ew-select"
                                style={{ padding: '6px 8px', fontSize: 12.5 }}
                                value={qFilterTopic}
                                onChange={(e) => setQFilterTopic(e.target.value)}
                              >
                                <option value="">Tất cả chủ đề</option>
                                {allTopics.map((t) => (
                                  <option key={t.id} value={t.id}>{t.name}</option>
                                ))}
                              </select>
                              <select
                                className="ew-select"
                                style={{ padding: '6px 8px', fontSize: 12.5 }}
                                value={qFilterType}
                                onChange={(e) => setQFilterType(e.target.value)}
                              >
                                <option value="">Tất cả loại câu</option>
                                <option value="SINGLE_CHOICE">Một đáp án</option>
                                <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
                                <option value="TRUE_FALSE">Đúng / Sai</option>
                              </select>
                              <select
                                className="ew-select"
                                style={{ padding: '6px 8px', fontSize: 12.5 }}
                                value={qFilterDiff}
                                onChange={(e) => setQFilterDiff(e.target.value)}
                              >
                                <option value="">Tất cả độ khó</option>
                                <option value="EASY">Dễ</option>
                                <option value="MEDIUM">Trung bình</option>
                                <option value="HARD">Khó</option>
                              </select>
                            </div>

                            <div className="ew-bank-list">
                              {filteredBankQuestions.length === 0 ? (
                                <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                                  Không có câu hỏi phù hợp.
                                </div>
                              ) : (
                                filteredBankQuestions.slice(0, 60).map((q) => (
                                  <div key={q.id} className="ew-q-item">
                                    <div style={{ flex: 1 }}>
                                      <div style={{ fontWeight: 600, color: '#0f172a', lineHeight: 1.35 }}>{q.content}</div>
                                      <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                                        {q.subjectName} • {DIFF_LABELS[q.difficulty] || q.difficulty} • {TYPE_LABELS[q.type] || q.type}
                                        {q.topicName ? ` • ${q.topicName}` : ''}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      className="btn btn-outline btn-sm"
                                      onClick={() => addQuestionToSelected(q)}
                                      title="Thêm vào đề"
                                    >
                                      <i className="fa-solid fa-plus" />
                                    </button>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>

                          {/* Right: Selected Questions (Drag & Drop) */}
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                              <span style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>
                                Đã chọn ({selectedQuestions.length} câu) • Kéo thả để sắp xếp
                              </span>
                              <label style={{ fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={form.autoDistributeScores}
                                  onChange={(e) => {
                                    const auto = e.target.checked;
                                    updateField({ autoDistributeScores: auto });
                                    if (!auto && selectedQuestions.length > 0) {
                                      handleAutoDistributeQuestions();
                                    }
                                  }}
                                />
                                Tự chia đều ({evenScorePerQ} đ/câu)
                              </label>
                            </div>

                            {!form.autoDistributeScores && selectedQuestions.length > 0 && (
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  padding: '6px 10px',
                                  borderRadius: 8,
                                  background:
                                    manualQuestionScoreSum === roundScore2(form.mcqTotalScore) ? '#f0fdf4' : '#fef2f2',
                                  fontSize: 12.5,
                                  marginBottom: 8,
                                }}
                              >
                                <span>
                                  Tổng điểm câu hỏi: <b>{formatScore10(manualQuestionScoreSum)}</b> / {formatScore10(form.mcqTotalScore)} đ
                                </span>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  style={{ padding: '3px 8px', fontSize: 12 }}
                                  onClick={handleAutoDistributeQuestions}
                                >
                                  Chia đều lại
                                </button>
                              </div>
                            )}

                            <div className="ew-selected-list">
                              {selectedQuestions.length === 0 ? (
                                <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8', fontSize: 13, border: '1px dashed #cbd5e1', borderRadius: 10 }}>
                                  Chọn câu hỏi từ cột bên trái hoặc nhập từ tệp Word/Excel/PDF.
                                </div>
                              ) : (
                                selectedQuestions.map((item, idx) => (
                                  <div
                                    key={item.question.id}
                                    draggable
                                    onDragStart={() => setDragIdx(idx)}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={() => handleDropQuestion(idx)}
                                    className={`ew-q-item draggable ${dragIdx === idx ? 'dragging' : ''}`}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8', paddingTop: 2 }}>
                                      <i className="fa-solid fa-grip-vertical" />
                                      <b style={{ color: '#0f172a', minWidth: 22 }}>#{idx + 1}</b>
                                    </div>
                                    <div style={{ flex: 1 }}>
                                      <div style={{ fontWeight: 600, color: '#0f172a', lineHeight: 1.35 }}>{item.question.content}</div>
                                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                                        <select
                                          className="ew-select"
                                          style={{ width: 'auto', padding: '3px 8px', fontSize: 11.5 }}
                                          value={item.sectionName}
                                          onChange={(e) => {
                                            const copy = [...selectedQuestions];
                                            copy[idx] = { ...copy[idx], sectionName: e.target.value };
                                            setSelectedQuestions(copy);
                                            setDirty(true);
                                          }}
                                        >
                                          {sections.map((s) => (
                                            <option key={s.id} value={s.name}>{s.name}</option>
                                          ))}
                                        </select>

                                        {!form.autoDistributeScores && (
                                          <input
                                            type="number"
                                            min={0}
                                            max={10}
                                            step="0.05"
                                            className="ew-input"
                                            style={{ width: 74, padding: '3px 6px', fontSize: 12 }}
                                            value={item.questionScore ?? 0}
                                            onChange={(e) => {
                                              const copy = [...selectedQuestions];
                                              copy[idx] = { ...copy[idx], questionScore: roundScore2(e.target.value) };
                                              setSelectedQuestions(copy);
                                              setDirty(true);
                                            }}
                                          />
                                        )}
                                        {!item.question.correctLetters && (
                                          <span style={{ color: '#dc2626', fontSize: 11.5, fontWeight: 700 }}>
                                            Thiếu đáp án đúng!
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                      <button
                                        type="button"
                                        onClick={() => moveQuestion(idx, -1)}
                                        disabled={idx === 0}
                                        style={{ border: '1px solid #e2e8f0', background: '#fff', borderRadius: 4, cursor: 'pointer', fontSize: 10, padding: '2px 5px' }}
                                      >
                                        ▲
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => moveQuestion(idx, 1)}
                                        disabled={idx === selectedQuestions.length - 1}
                                        style={{ border: '1px solid #e2e8f0', background: '#fff', borderRadius: 4, cursor: 'pointer', fontSize: 10, padding: '2px 5px' }}
                                      >
                                        ▼
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => removeSelectedQuestion(item.question.id)}
                                        style={{ border: '1px solid #fecaca', background: '#fff', color: '#dc2626', borderRadius: 4, cursor: 'pointer', fontSize: 11, padding: '2px 5px' }}
                                      >
                                        &times;
                                      </button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* PRACTICAL STRUCTURE */}
                  {form.examFormat !== 'THEORY_ONLY' && (form.examFormat === 'PRACTICE_ONLY' || structureTab === 'PRACTICAL') && (
                    <div className="ew-card">
                      <div className="ew-split">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8, color: '#0f172a' }}>
                            Ngân hàng bài thực hành ({availableTasks.filter((t) => !selectedTIds.has(t.id)).length} bài khả dụng)
                          </div>
                          <div className="ew-bank-list">
                            {availableTasks.filter((t) => !selectedTIds.has(t.id)).length === 0 ? (
                              <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                                Chưa có bài thực hành khả dụng cho môn đã chọn.
                              </div>
                            ) : (
                              availableTasks
                                .filter((t) => !selectedTIds.has(t.id))
                                .map((t) => (
                                  <div key={t.id} className="ew-q-item">
                                    <div style={{ flex: 1 }}>
                                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{t.title}</div>
                                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>
                                        {t.subjectName} • {t.criteriaCount || 0} tiêu chí chấm tự động
                                      </div>
                                    </div>
                                    <button type="button" className="btn btn-outline btn-sm" onClick={() => addTaskToSelected(t)}>
                                      <i className="fa-solid fa-plus" />
                                    </button>
                                  </div>
                                ))
                            )}
                          </div>
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <span style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>
                              Bài thực hành trong đề ({selectedTasks.length})
                            </span>
                            <button type="button" className="btn btn-outline btn-sm" onClick={handleDistributeTasks}>
                              Chia đều {formatScore10(form.practicalTotalScoreConfig)} đ
                            </button>
                          </div>

                          <div
                            style={{
                              padding: '6px 10px',
                              borderRadius: 8,
                              background:
                                practicalTaskScoreSum === roundScore2(form.practicalTotalScoreConfig) ? '#f0fdf4' : '#fef2f2',
                              fontSize: 12.5,
                              marginBottom: 8,
                            }}
                          >
                            Tổng điểm thực hành: <b>{formatScore10(practicalTaskScoreSum)}</b> / {formatScore10(form.practicalTotalScoreConfig)} đ
                          </div>

                          <div className="ew-selected-list">
                            {selectedTasks.length === 0 ? (
                              <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8', fontSize: 13, border: '1px dashed #cbd5e1', borderRadius: 10 }}>
                                Chọn bài thực hành từ cột bên trái.
                              </div>
                            ) : (
                              selectedTasks.map((item, idx) => (
                                <div key={item.task.id} className="ew-q-item">
                                  <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 700, color: '#0f172a' }}>
                                      #{idx + 1}. {item.task.title}
                                    </div>
                                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
                                      <label style={{ fontSize: 12, color: '#475569' }}>Điểm trong đề:</label>
                                      <input
                                        type="number"
                                        min={0}
                                        max={10}
                                        step="0.25"
                                        className="ew-input"
                                        style={{ width: 84, padding: '4px 8px', fontSize: 13 }}
                                        value={item.examScore}
                                        onChange={(e) => {
                                          const copy = [...selectedTasks];
                                          copy[idx] = { ...copy[idx], examScore: roundScore2(e.target.value) };
                                          setSelectedTasks(copy);
                                          setDirty(true);
                                        }}
                                      />
                                      <span style={{ fontSize: 12, color: '#64748b' }}>/ 10 đ</span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => removeSelectedTask(item.task.id)}
                                    style={{ border: '1px solid #fecaca', background: '#fff', color: '#dc2626', borderRadius: 6, cursor: 'pointer', padding: '4px 8px' }}
                                  >
                                    &times;
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* ===================== STEP 4: XEM TRƯỚC & XUẤT BẢN ===================== */}
          {step === 4 && (
            <>
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${previewTab === 'OVERVIEW' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setPreviewTab('OVERVIEW')}
                >
                  <i className="fa-solid fa-clipboard-check" /> Tổng quan & Kiểm tra
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${previewTab === 'STUDENT' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setPreviewTab('STUDENT')}
                >
                  <i className="fa-solid fa-eye" /> Xem trước góc nhìn học viên
                </button>
              </div>

              {allErrors.length > 0 ? (
                <div className="ew-alert error">
                  <i className="fa-solid fa-circle-xmark" style={{ marginTop: 2 }} />
                  <div>
                    <b>Chưa thể xuất bản đề vì còn {allErrors.length} lỗi:</b>
                    <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                      {allErrors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="ew-alert success">
                  <i className="fa-solid fa-circle-check" style={{ marginTop: 2 }} />
                  <span>Đề đã đầy đủ thông tin, cấu trúc hợp lệ và đạt chuẩn thang điểm 10. Bạn có thể Lưu nháp hoặc Xuất bản ngay!</span>
                </div>
              )}

              {previewTab === 'OVERVIEW' ? (
                <div className="ew-card">
                  <h4 className="ew-section-title">
                    <i className="fa-solid fa-file-lines" style={{ color: '#2b84d8' }} />
                    {form.title || '(Chưa đặt tên đề)'}
                  </h4>
                  <div className="ew-grid-3" style={{ marginBottom: 16 }}>
                    <div style={{ padding: 12, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 700 }}>LOẠI ĐỀ / MÃ ĐỀ</div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>
                        {form.examType === 'PRACTICE' ? 'Luyện tập' : 'Thi thử'} • {form.examCode}
                      </div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 700 }}>THỜI LƯỢNG</div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>
                        {form.enableTimeLimit ? `${form.durationMinutes} phút` : 'Không giới hạn'}
                      </div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 10, background: '#f0f7ff', border: '1px solid #bae0fd' }}>
                      <div style={{ fontSize: 11.5, color: '#165996', fontWeight: 700 }}>THANG ĐIỂM / ĐIỂM ĐẠT</div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#165996', marginTop: 4 }}>
                        Tổng: 10 đ • Điểm đạt: {form.passScore !== '' ? `${formatScore10(form.passScore)} / 10 đ` : 'Không bắt buộc'}
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.7 }}>
                    <div><b>Chương trình học:</b> {form.certificate || 'Tin học cơ bản'}</div>
                    <div><b>Môn học:</b> {selectedSubjectNames || '—'}</div>
                    <div>
                      <b>Phân bổ điểm:</b>{' '}
                      {form.examFormat !== 'PRACTICE_ONLY' && `Lý thuyết ${formatScore10(form.mcqTotalScore)} đ (${form.questionMode === 'RANDOM' ? `${form.randomCount} câu ngẫu nhiên` : `${selectedQuestions.length} câu`})`}
                      {form.examFormat === 'COMBINED' && ' + '}
                      {form.examFormat !== 'THEORY_ONLY' && `Thực hành ${formatScore10(form.practicalTotalScoreConfig)} đ (${selectedTasks.length} bài)`}
                    </div>
                    <div><b>Số lần làm tối đa:</b> {form.maxAttempts > 0 ? `${form.maxAttempts} lần` : 'Không giới hạn'}</div>
                    {form.description && <div><b>Mô tả:</b> {form.description}</div>}
                  </div>
                </div>
              ) : (
                <div className="ew-preview-box">
                  <div className="ew-preview-banner">
                    <div>
                      <div style={{ fontSize: 11, opacity: 0.8, textTransform: 'uppercase' }}>
                        {form.examType === 'PRACTICE' ? 'Chế độ Luyện tập' : 'Phòng Thi thử'} • {form.certificate}
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>{form.title}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      <span style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.12)', fontWeight: 700, fontSize: 13 }}>
                        <i className="fa-regular fa-clock" /> {form.enableTimeLimit ? `${form.durationMinutes}:00` : 'Không giới hạn'}
                      </span>
                      <span style={{ padding: '6px 12px', borderRadius: 8, background: '#2b84d8', fontWeight: 700, fontSize: 13 }}>
                        Thang điểm 10
                      </span>
                    </div>
                  </div>
                  <div style={{ padding: 20 }}>
                    {form.instructions && (
                      <div className="ew-alert info" style={{ marginBottom: 16 }}>
                        <i className="fa-solid fa-circle-info" />
                        <span><b>Hướng dẫn:</b> {form.instructions}</span>
                      </div>
                    )}
                    {form.examFormat !== 'PRACTICE_ONLY' && (
                      <div style={{ marginBottom: 16 }}>
                        <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: 10 }}>
                          Phần Trắc nghiệm ({formatScore10(form.mcqTotalScore)} điểm)
                        </div>
                        {form.questionMode === 'RANDOM' ? (
                          <div style={{ fontSize: 13, color: '#64748b' }}>
                            Hệ thống sẽ tự động sinh ngẫu nhiên {form.randomCount} câu hỏi (Dễ {form.easyPercent}%, TB {form.mediumPercent}%, Khó {form.hardPercent}%) khi học viên bắt đầu làm bài.
                          </div>
                        ) : (
                          selectedQuestions.slice(0, 3).map((item, idx) => (
                            <div key={item.question.id} style={{ padding: 12, border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 10 }}>
                              <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>
                                Câu {idx + 1}: {item.question.content}
                              </div>
                              <div style={{ display: 'grid', gap: 6 }}>
                                {(item.question.options || []).map((opt) => (
                                  <div key={opt.id} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13, background: '#f8fafc' }}>
                                    <b>{opt.letter}.</b> {opt.content}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                    {form.examFormat !== 'THEORY_ONLY' && (
                      <div>
                        <div style={{ fontWeight: 800, color: '#7c3aed', marginBottom: 8 }}>
                          Phần Thực hành ({formatScore10(form.practicalTotalScoreConfig)} điểm)
                        </div>
                        {selectedTasks.map((it, idx) => (
                          <div key={it.task.id} style={{ padding: 12, border: '1px solid #e9d5ff', borderRadius: 10, background: '#faf5ff', marginBottom: 8 }}>
                            <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                              Bài {idx + 1}: {it.task.title} ({formatScore10(it.examScore)} điểm)
                            </div>
                            {it.task.description && <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>{it.task.description}</div>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="ew-footer">
          <div>
            {step > 1 ? (
              <button type="button" className="btn btn-outline" onClick={() => setStep(step - 1)} disabled={saving}>
                <i className="fa-solid fa-arrow-left" /> Quay lại
              </button>
            ) : (
              <button type="button" className="btn btn-outline" onClick={handleAttemptClose} disabled={saving}>
                Hủy
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-outline" onClick={handleSaveDraft} disabled={saving}>
              <i className="fa-regular fa-floppy-disk" /> {saving ? 'Đang lưu...' : 'Lưu nháp'}
            </button>
            {step < 4 ? (
              <button type="button" className="btn btn-primary" onClick={() => goToStep(step + 1)} disabled={saving}>
                {saving ? 'Đang xử lý...' : 'Tiếp theo'} <i className="fa-solid fa-arrow-right" />
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handlePublish}
                disabled={saving || allErrors.length > 0}
                title={allErrors.length > 0 ? 'Vui lòng khắc phục các lỗi trước khi xuất bản' : 'Xuất bản đề'}
              >
                <i className="fa-solid fa-globe" /> {saving ? 'Đang xuất bản...' : isAdmin ? 'Xuất bản ngay' : 'Xuất bản đề'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
