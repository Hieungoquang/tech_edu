import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';
import { formatScore10, roundScore2, distributeScoreEvenly } from '../../utils/scoreFormat';
import '../../components/certbank/ExamWizard.css';
import './CodingPractice.css';

const WIZARD_STEPS = [
  { num: 1, title: 'Thông tin chung', sub: 'Tên, mã, ngôn ngữ, giới hạn' },
  { num: 2, title: 'Nội dung đề bài', sub: 'Mô tả, ví dụ, ràng buộc' },
  { num: 3, title: 'Cấu hình chấm bài', sub: 'Code mẫu, test case & kiểm chứng' },
  { num: 4, title: 'Xem trước & Xuất bản', sub: 'Kiểm tra & công bố' },
];

const DEFAULT_TEMPLATES = {
  python: {
    starterCode: '# Viết lời giải Python tại đây\n',
    testHarnessCode: '',
    referenceSolution: '',
  },
  java: {
    starterCode: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}\n',
    testHarnessCode: '',
    referenceSolution: '',
  },
};

function makeEmptyForm(topics) {
  return {
    title: '',
    code: '',
    topicId: topics[0]?.id || '',
    difficulty: 'EASY',
    gradingMode: 'STDIN_STDOUT',
    timeLimitMs: 2000,
    memoryLimitKb: 262144,
    enabledLangs: ['python', 'java'],
    description: '',
    inputFormat: '',
    outputFormat: '',
    constraintsText: '',
    examples: [{ input: '', output: '', explanation: '' }],
    hints: [''],
    langTemplates: {
      python: { ...DEFAULT_TEMPLATES.python },
      java: { ...DEFAULT_TEMPLATES.java },
    },
    testCases: [
      { name: 'Test công khai 1', inputData: '', expectedOutput: '', isPublic: true, isRequired: true, scoreWeight: 5 },
      { name: 'Test ẩn 1', inputData: '', expectedOutput: '', isPublic: false, isRequired: true, scoreWeight: 5 },
    ],
  };
}

export default function CodingPracticeManagePage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [tab, setTab] = useState('PROBLEMS'); // PROBLEMS | TOPICS | LANGUAGES
  const [loading, setLoading] = useState(true);
  const [problems, setProblems] = useState([]);
  const [topics, setTopics] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [judge0Healthy, setJudge0Healthy] = useState(null);
  const [search, setSearch] = useState('');

  // Topic quick create
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicDesc, setNewTopicDesc] = useState('');
  const [newTopicLang, setNewTopicLang] = useState('');

  // 4-step Wizard Modal
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(() => makeEmptyForm([]));
  const [activeLangTab, setActiveLangTab] = useState('python');
  const [saving, setSaving] = useState(false);
  const [referenceVerified, setReferenceVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const verifyTimerRef = useRef(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/coding-practice/manage/problems');
      setProblems(res.data.problems || []);
      setTopics(res.data.topics || []);
      setLanguages(res.data.languages || []);
      setJudge0Healthy(Boolean(res.data.judge0Healthy));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải dữ liệu quản lý bài tập lập trình.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
    return () => {
      if (verifyTimerRef.current) clearInterval(verifyTimerRef.current);
    };
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setForm(makeEmptyForm(topics));
    setWizardStep(1);
    setActiveLangTab('python');
    setReferenceVerified(false);
    setVerifyResult(null);
    setWizardOpen(true);
  };

  const openEdit = async (problemId) => {
    try {
      const res = await api.get(`/api/coding-practice/manage/problems/${problemId}`);
      const p = res.data.problem;
      const langTemplates = {
        python: { ...DEFAULT_TEMPLATES.python },
        java: { ...DEFAULT_TEMPLATES.java },
      };
      const enabledLangs = [];
      (p.languageConfigs || []).forEach((lc) => {
        enabledLangs.push(lc.languageCode);
        langTemplates[lc.languageCode] = {
          starterCode: lc.starterCode || '',
          testHarnessCode: lc.testHarnessCode || '',
          referenceSolution: lc.referenceSolution || '',
        };
      });

      let examples = [{ input: '', output: '', explanation: '' }];
      try {
        const parsed = JSON.parse(p.examplesJson || '[]');
        if (Array.isArray(parsed) && parsed.length > 0) examples = parsed;
      } catch {}

      let hints = [''];
      try {
        const parsed = JSON.parse(p.hintsJson || '[]');
        if (Array.isArray(parsed) && parsed.length > 0) hints = parsed;
      } catch {}

      setEditingId(p.id);
      setForm({
        title: p.title || '',
        code: p.code || '',
        topicId: p.topicId || topics[0]?.id || '',
        difficulty: p.difficulty || 'EASY',
        gradingMode: p.gradingMode || 'STDIN_STDOUT',
        timeLimitMs: p.timeLimitMs || 2000,
        memoryLimitKb: p.memoryLimitKb || 262144,
        enabledLangs: enabledLangs.length > 0 ? enabledLangs : ['python'],
        description: p.description || '',
        inputFormat: p.inputFormat || '',
        outputFormat: p.outputFormat || '',
        constraintsText: p.constraintsText || '',
        examples,
        hints,
        langTemplates,
        testCases: (p.testCases || []).map((tc) => ({
          name: tc.name || '',
          inputData: tc.inputData || '',
          expectedOutput: tc.expectedOutput || '',
          isPublic: tc.isPublic !== false,
          isRequired: tc.isRequired !== false,
          scoreWeight: roundScore2(tc.scoreWeight ?? 0),
        })),
      });
      setReferenceVerified(Boolean(p.referenceVerified));
      setVerifyResult(null);
      setActiveLangTab(enabledLangs[0] || 'python');
      setWizardStep(1);
      setWizardOpen(true);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải chi tiết bài tập.');
    }
  };

  const requiredScoreSum = roundScore2(
    form.testCases
      .filter((tc) => tc.isRequired)
      .reduce((acc, tc) => acc + Number(tc.scoreWeight || 0), 0)
  );

  const buildPayload = () => ({
    title: form.title.trim(),
    code: form.code.trim(),
    topicId: form.topicId ? Number(form.topicId) : null,
    difficulty: form.difficulty,
    gradingMode: form.gradingMode,
    timeLimitMs: Number(form.timeLimitMs) || 2000,
    memoryLimitKb: Number(form.memoryLimitKb) || 262144,
    description: form.description.trim(),
    inputFormat: form.inputFormat.trim(),
    outputFormat: form.outputFormat.trim(),
    constraintsText: form.constraintsText.trim(),
    examples: form.examples.filter((e) => e.input.trim() || e.output.trim()),
    hints: form.hints.map((h) => h.trim()).filter(Boolean),
    languages: form.enabledLangs.map((lc) => ({
      languageCode: lc,
      starterCode: form.langTemplates[lc]?.starterCode || '',
      testHarnessCode: form.langTemplates[lc]?.testHarnessCode || '',
      referenceSolution: form.langTemplates[lc]?.referenceSolution || '',
    })),
    testCases: form.testCases.map((tc, idx) => ({
      name: tc.name.trim() || `Test #${idx + 1}`,
      inputData: tc.inputData,
      expectedOutput: tc.expectedOutput,
      isPublic: Boolean(tc.isPublic),
      isRequired: Boolean(tc.isRequired),
      scoreWeight: roundScore2(tc.scoreWeight),
    })),
  });

  const saveProblem = async (silent = false) => {
    if (!form.title.trim()) {
      toast.error('Vui lòng nhập tên bài tập.');
      return null;
    }
    if (!form.description.trim()) {
      toast.error('Vui lòng nhập mô tả đề bài.');
      return null;
    }
    if (requiredScoreSum !== 10) {
      toast.error(`Tổng điểm các test case bắt buộc (${formatScore10(requiredScoreSum)}) phải đúng bằng 10.`);
      return null;
    }
    setSaving(true);
    try {
      const payload = buildPayload();
      let savedId = editingId;
      if (editingId) {
        const res = await api.put(`/api/coding-practice/manage/problems/${editingId}`, payload);
        setReferenceVerified(Boolean(res.data.problem?.referenceVerified));
      } else {
        const res = await api.post('/api/coding-practice/manage/problems', payload);
        savedId = res.data.problem?.id;
        setEditingId(savedId);
        setReferenceVerified(false);
      }
      if (!silent) toast.success('Đã lưu bài tập thành công!');
      loadData();
      return savedId;
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Lỗi lưu bài tập.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyReference = async () => {
    const savedId = await saveProblem(true);
    if (!savedId) return;

    const refCode = form.langTemplates[activeLangTab]?.referenceSolution || '';
    if (!refCode.trim()) {
      toast.warning(`Vui lòng nhập lời giải tham chiếu cho ngôn ngữ ${activeLangTab.toUpperCase()}.`);
      return;
    }
    setVerifying(true);
    setVerifyResult({ status: 'QUEUED' });
    try {
      const res = await api.post(`/api/coding-practice/manage/problems/${savedId}/verify-reference`, {
        languageCode: activeLangTab,
        referenceSolution: refCode,
      });
      const subId = res.data.submissionId;
      if (verifyTimerRef.current) clearInterval(verifyTimerRef.current);
      verifyTimerRef.current = setInterval(async () => {
        try {
          const poll = await api.get(`/api/coding-practice/submissions/${subId}`);
          const sub = poll.data.submission;
          setVerifyResult(sub);
          if (sub.terminal) {
            clearInterval(verifyTimerRef.current);
            verifyTimerRef.current = null;
            setVerifying(false);
            if (sub.status === 'ACCEPTED') {
              setReferenceVerified(true);
              toast.success('Lời giải tham chiếu vượt qua 100% test case (10/10 điểm)!');
              loadData();
            } else {
              setReferenceVerified(false);
              toast.error(`Kiểm chứng thất bại: ${sub.status} (${sub.passedTests}/${sub.totalTests} tests).`);
            }
          }
        } catch {
          clearInterval(verifyTimerRef.current);
          verifyTimerRef.current = null;
          setVerifying(false);
        }
      }, 800);
    } catch (err) {
      setVerifying(false);
      setVerifyResult(null);
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Lỗi chạy kiểm chứng lời giải tham chiếu.');
    }
  };

  const handlePublish = async () => {
    const savedId = editingId || (await saveProblem(true));
    if (!savedId) return;
    setSaving(true);
    try {
      const res = await api.patch(`/api/coding-practice/manage/problems/${savedId}/status`, { status: 'PUBLISHED' });
      toast.success(res.data.message || 'Đã xuất bản bài tập!');
      setWizardOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Không thể xuất bản bài tập.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProblem = async (p) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa bài tập "${p.code} - ${p.title}"? Toàn bộ lịch sử nộp bài liên quan cũng sẽ bị xóa.`,
      'Xóa bài tập lập trình'
    );
    if (!ok) return;
    try {
      await api.delete(`/api/coding-practice/manage/problems/${p.id}`);
      toast.success('Đã xóa bài tập thành công!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa bài tập.');
    }
  };

  const handleAddTopic = async (e) => {
    e.preventDefault();
    if (!newTopicName.trim()) return;
    try {
      await api.post('/api/coding-practice/manage/topics', {
        name: newTopicName.trim(),
        description: newTopicDesc.trim(),
        languageCode: newTopicLang || null,
      });
      setNewTopicName('');
      setNewTopicDesc('');
      setNewTopicLang('');
      toast.success('Đã thêm chủ đề mới!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi thêm chủ đề.');
    }
  };

  const handleUpdateTopicLang = async (topic, languageCode) => {
    try {
      await api.patch(`/api/coding-practice/manage/topics/${topic.id}`, {
        languageCode: languageCode || null,
      });
      toast.success(`Đã cập nhật lộ trình cho "${topic.name}"!`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật chủ đề.');
    }
  };

  const handleToggleLanguage = async (lang) => {
    try {
      await api.patch(`/api/coding-practice/manage/languages/${lang.id}`, { isActive: !lang.isActive });
      toast.success('Đã cập nhật trạng thái ngôn ngữ!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật ngôn ngữ.');
    }
  };

  const distributeTestWeights = () => {
    const reqIndices = form.testCases.map((tc, i) => (tc.isRequired ? i : -1)).filter((i) => i >= 0);
    if (reqIndices.length === 0) return;
    const weights = distributeScoreEvenly(10, reqIndices.length);
    const copy = [...form.testCases];
    reqIndices.forEach((tcIdx, i) => {
      copy[tcIdx] = { ...copy[tcIdx], scoreWeight: weights[i] };
    });
    setForm({ ...form, testCases: copy });
  };

  const filteredProblems = problems.filter((p) => {
    if (!search.trim()) return true;
    const kw = search.trim().toLowerCase();
    return (p.title || '').toLowerCase().includes(kw) || (p.code || '').toLowerCase().includes(kw);
  });

  const Layout = isAdmin ? AdminLayout : InstructorLayout;

  return (
    <Layout title="Quản lý Luyện tập Lập trình">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, color: '#0f172a' }}>
            <i className="fa-solid fa-code" style={{ color: '#f97316', marginRight: 8 }} />
            Quản lý Luyện tập Lập trình (Python &amp; Java)
          </h2>
          <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 14 }}>
            Quản lý bài tập, test case thang điểm 10, lời giải tham chiếu và chấm tự động qua Judge0 CE.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {judge0Healthy !== null && (
            <span
              className="cp-badge"
              style={{
                background: judge0Healthy ? '#ecfdf5' : '#fef2f2',
                color: judge0Healthy ? '#047857' : '#b91c1c',
                border: `1px solid ${judge0Healthy ? '#a7f3d0' : '#fecaca'}`,
              }}
            >
              {judge0Healthy ? 'Judge0 CE Online' : 'Judge0 CE Offline'}
            </span>
          )}
          <Link to="/coding-practice" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
            <i className="fa-solid fa-eye" /> Trang học viên
          </Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <i className="fa-solid fa-plus" /> Tạo bài tập mới (4 bước)
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button type="button" className={`btn btn-sm ${tab === 'PROBLEMS' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('PROBLEMS')}>
          Bài tập ({problems.length})
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'TOPICS' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('TOPICS')}>
          Chủ đề ({topics.length})
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'LANGUAGES' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('LANGUAGES')}>
          Ngôn ngữ ({languages.length})
        </button>
      </div>

      {tab === 'PROBLEMS' && (
        <>
          <div style={{ marginBottom: 14 }}>
            <input
              className="cp-input"
              style={{ width: '100%', maxWidth: 420 }}
              placeholder="Tìm theo mã bài, tên bài tập..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="cp-table-card">
            <table className="cp-table">
              <thead>
                <tr>
                  <th>Bài tập</th>
                  <th>Chủ đề / Chế độ</th>
                  <th>Ngôn ngữ</th>
                  <th>Test case / Kiểm chứng</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} style={{ padding: 36, textAlign: 'center', color: '#64748b' }}>
                      <i className="fa-solid fa-spinner fa-spin" /> Đang tải...
                    </td>
                  </tr>
                ) : filteredProblems.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: 36, textAlign: 'center', color: '#64748b' }}>
                      Chưa có bài tập nào. Bấm &ldquo;Tạo bài tập mới&rdquo; để bắt đầu.
                    </td>
                  </tr>
                ) : (
                  filteredProblems.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          <span style={{ color: '#f97316', marginRight: 6 }}>{p.code}</span>
                          {p.title}
                        </div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                          {p.difficultyLabel} · GV: {p.createdByName || 'Hệ thống'} · {p.submissionCount || 0} lượt nộp
                        </div>
                      </td>
                      <td style={{ fontSize: 13 }}>
                        <div>{p.topicName || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>
                          {p.gradingMode === 'FUNCTION_BASED' ? 'Function-based' : 'STDIN / STDOUT'}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {(p.languages || []).map((lc) => (
                            <span key={lc} className="cp-badge cp-badge-lang">{lc}</span>
                          ))}
                        </div>
                      </td>
                      <td style={{ fontSize: 13 }}>
                        <div><b>{p.testCaseCount || 0}</b> test case (10 đ)</div>
                        <div style={{ fontSize: 12, color: p.referenceVerified ? '#059669' : '#d97706', fontWeight: 600 }}>
                          {p.referenceVerified ? '✓ Đã kiểm chứng lời giải' : '⚠ Chưa kiểm chứng'}
                        </div>
                      </td>
                      <td>
                        <span
                          className="cp-badge"
                          style={{
                            background: p.status === 'PUBLISHED' ? '#ecfdf5' : '#f1f5f9',
                            color: p.status === 'PUBLISHED' ? '#047857' : '#475569',
                          }}
                        >
                          {p.status === 'PUBLISHED' ? 'Đã xuất bản' : p.status === 'ARCHIVED' ? 'Lưu trữ' : 'Bản nháp'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <Link to={`/coding-practice/${p.id}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }} title="Xem thử">
                            <i className="fa-solid fa-play" />
                          </Link>
                          {p.canModify && (
                            <>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(p.id)} title="Chỉnh sửa">
                                <i className="fa-solid fa-pen" />
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                style={{ color: '#ef4444', borderColor: '#fecaca' }}
                                onClick={() => handleDeleteProblem(p)}
                                title="Xóa"
                              >
                                <i className="fa-solid fa-trash" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'TOPICS' && (
        <div className="ew-card">
          <form onSubmit={handleAddTopic} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
            <input className="cp-input" style={{ flex: '1 1 200px' }} placeholder="Tên chủ đề mới..." value={newTopicName} onChange={(e) => setNewTopicName(e.target.value)} />
            <input className="cp-input" style={{ flex: '2 1 240px' }} placeholder="Mô tả ngắn..." value={newTopicDesc} onChange={(e) => setNewTopicDesc(e.target.value)} />
            <select className="cp-select" style={{ flex: '0 0 190px' }} value={newTopicLang} onChange={(e) => setNewTopicLang(e.target.value)}>
              <option value="">Dùng chung (Python & Java)</option>
              <option value="python">Chỉ Python</option>
              <option value="java">Chỉ Java</option>
            </select>
            <button type="submit" className="btn btn-primary btn-sm">+ Thêm chủ đề</button>
          </form>
          <div style={{ display: 'grid', gap: 8 }}>
            {topics.map((t) => {
              const langLabel = t.languageCode === 'python' ? 'Python' : t.languageCode === 'java' ? 'Java' : 'Dùng chung';
              const langBadgeStyle = t.languageCode === 'python'
                ? { background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }
                : t.languageCode === 'java'
                  ? { background: '#fff7ed', color: '#c2410c', borderColor: '#fed7aa' }
                  : { background: '#f1f5f9', color: '#475569', borderColor: '#cbd5e1' };
              return (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 14px', border: '1px solid #e2e8f0', borderRadius: 10 }}>
                  <div style={{ flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <b>{t.name}</b>
                      <span style={{ fontSize: 12, color: '#64748b' }}>({t.slug})</span>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, border: '1px solid', ...langBadgeStyle }}>
                        {langLabel}
                      </span>
                    </div>
                    {t.description && <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>{t.description}</div>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <select
                      className="cp-select"
                      style={{ minWidth: 160, fontSize: 12.5, padding: '5px 8px' }}
                      value={t.languageCode || ''}
                      onChange={(e) => handleUpdateTopicLang(t, e.target.value)}
                      title="Chọn lộ trình ngôn ngữ cho chủ đề"
                    >
                      <option value="">Dùng chung</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                    </select>
                    {isAdmin && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ color: '#ef4444', borderColor: '#fecaca' }}
                        onClick={async () => {
                          const ok = await dialog.confirm(`Xóa chủ đề "${t.name}"?`, 'Xác nhận');
                          if (!ok) return;
                          await api.delete(`/api/coding-practice/manage/topics/${t.id}`);
                          loadData();
                        }}
                      >
                        Xóa
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'LANGUAGES' && (
        <div className="ew-card">
          <div style={{ display: 'grid', gap: 10 }}>
            {languages.map((l) => (
              <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', border: '1px solid #e2e8f0', borderRadius: 10 }}>
                <div>
                  <b>{l.name}</b> ({l.code}) · <span style={{ fontSize: 13, color: '#64748b' }}>{l.versionLabel}</span>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    className={`btn btn-sm ${l.isActive ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => handleToggleLanguage(l)}
                  >
                    {l.isActive ? 'Đang bật' : 'Đã tắt'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4-STEP PROBLEM WIZARD MODAL */}
      {wizardOpen && (
        <div className="ew-overlay" onClick={() => setWizardOpen(false)}>
          <div className="ew-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ew-header">
              <h3 className="ew-header-title">
                <i className="fa-solid fa-code" style={{ color: '#f97316' }} />
                {editingId ? 'Chỉnh sửa bài tập lập trình' : 'Tạo bài tập lập trình mới'}
              </h3>
              <button type="button" className="ew-close-btn" onClick={() => setWizardOpen(false)}>&times;</button>
            </div>

            <div className="ew-stepper">
              {WIZARD_STEPS.map((s) => (
                <button
                  key={s.num}
                  type="button"
                  className={`ew-step ${wizardStep === s.num ? 'active' : wizardStep > s.num ? 'done' : ''}`}
                  onClick={() => setWizardStep(s.num)}
                >
                  <span className="ew-step-num">{wizardStep > s.num ? '✓' : s.num}</span>
                  <div>
                    <div className="ew-step-label">{s.title}</div>
                    <div className="ew-step-sub">{s.sub}</div>
                  </div>
                </button>
              ))}
            </div>

            <div className="ew-body">
              {/* STEP 1 */}
              {wizardStep === 1 && (
                <div className="ew-card">
                  <div className="ew-grid-2">
                    <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Tên bài tập *</label>
                      <input className="ew-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="VD: Tổng hai số nguyên A + B" />
                    </div>
                    <div className="ew-field">
                      <label>Mã bài tập (để trống để tự sinh)</label>
                      <input className="ew-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="VD: CP-005" />
                    </div>
                    <div className="ew-field">
                      <label>Chủ đề</label>
                      <select className="ew-select" value={form.topicId} onChange={(e) => setForm({ ...form, topicId: e.target.value })}>
                        <option value="">-- Chọn chủ đề --</option>
                        {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </div>
                    <div className="ew-field">
                      <label>Độ khó</label>
                      <select className="ew-select" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                        <option value="EASY">Dễ</option>
                        <option value="MEDIUM">Trung bình</option>
                        <option value="HARD">Khó</option>
                      </select>
                    </div>
                    <div className="ew-field">
                      <label>Chế độ chấm bài</label>
                      <select className="ew-select" value={form.gradingMode} onChange={(e) => setForm({ ...form, gradingMode: e.target.value })}>
                        <option value="STDIN_STDOUT">STDIN / STDOUT (Chương trình hoàn chỉnh)</option>
                        <option value="FUNCTION_BASED">Function-based (Hoàn thiện hàm + Test Harness)</option>
                      </select>
                    </div>
                    <div className="ew-field">
                      <label>Giới hạn thời gian (ms)</label>
                      <input type="number" min={200} max={10000} className="ew-input" value={form.timeLimitMs} onChange={(e) => setForm({ ...form, timeLimitMs: Number(e.target.value) })} />
                    </div>
                    <div className="ew-field">
                      <label>Giới hạn bộ nhớ (KB)</label>
                      <input type="number" min={32768} max={512000} className="ew-input" value={form.memoryLimitKb} onChange={(e) => setForm({ ...form, memoryLimitKb: Number(e.target.value) })} />
                    </div>
                    <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Ngôn ngữ hỗ trợ *</label>
                      <div className="ew-pill-list">
                        {languages.filter((l) => l.isActive).map((l) => {
                          const active = form.enabledLangs.includes(l.code);
                          return (
                            <button
                              key={l.code}
                              type="button"
                              className={`ew-pill ${active ? 'active' : ''}`}
                              onClick={() => {
                                const next = active
                                  ? form.enabledLangs.length > 1
                                    ? form.enabledLangs.filter((x) => x !== l.code)
                                    : form.enabledLangs
                                  : [...form.enabledLangs, l.code];
                                setForm({ ...form, enabledLangs: next });
                                if (!next.includes(activeLangTab)) setActiveLangTab(next[0]);
                              }}
                            >
                              {active ? '✓ ' : ''}{l.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2 */}
              {wizardStep === 2 && (
                <div className="ew-card">
                  <div className="ew-grid-2">
                    <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Mô tả đề bài *</label>
                      <textarea rows={4} className="ew-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                    </div>
                    <div className="ew-field">
                      <label>Định dạng đầu vào (Input)</label>
                      <textarea rows={2} className="ew-textarea" value={form.inputFormat} onChange={(e) => setForm({ ...form, inputFormat: e.target.value })} />
                    </div>
                    <div className="ew-field">
                      <label>Định dạng đầu ra (Output)</label>
                      <textarea rows={2} className="ew-textarea" value={form.outputFormat} onChange={(e) => setForm({ ...form, outputFormat: e.target.value })} />
                    </div>
                    <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Ràng buộc (Constraints)</label>
                      <input className="ew-input" value={form.constraintsText} onChange={(e) => setForm({ ...form, constraintsText: e.target.value })} placeholder="VD: 1 <= n <= 10^5" />
                    </div>
                  </div>

                  <div style={{ marginTop: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <b style={{ fontSize: 13.5 }}>Ví dụ minh họa</b>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm({ ...form, examples: [...form.examples, { input: '', output: '', explanation: '' }] })}>
                        + Thêm ví dụ
                      </button>
                    </div>
                    {form.examples.map((ex, idx) => (
                      <div key={idx} className="ew-grid-3" style={{ marginBottom: 8 }}>
                        <input className="ew-input" placeholder="Input" value={ex.input} onChange={(e) => { const c = [...form.examples]; c[idx].input = e.target.value; setForm({ ...form, examples: c }); }} />
                        <input className="ew-input" placeholder="Output" value={ex.output} onChange={(e) => { const c = [...form.examples]; c[idx].output = e.target.value; setForm({ ...form, examples: c }); }} />
                        <input className="ew-input" placeholder="Giải thích" value={ex.explanation} onChange={(e) => { const c = [...form.examples]; c[idx].explanation = e.target.value; setForm({ ...form, examples: c }); }} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 3 */}
              {wizardStep === 3 && (
                <>
                  <div className="ew-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {form.enabledLangs.map((lc) => (
                          <button
                            key={lc}
                            type="button"
                            className={`btn btn-sm ${activeLangTab === lc ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => setActiveLangTab(lc)}
                          >
                            {lc.toUpperCase()}
                          </button>
                        ))}
                      </div>
                      <button type="button" className="btn btn-primary btn-sm" onClick={handleVerifyReference} disabled={verifying}>
                        <i className={`fa-solid ${verifying ? 'fa-spinner fa-spin' : 'fa-circle-check'}`} />{' '}
                        {verifying ? 'Đang kiểm chứng qua Judge0...' : 'Kiểm tra lời giải tham chiếu'}
                      </button>
                    </div>

                    {verifyResult && (
                      <div className={`ew-alert ${verifyResult.status === 'ACCEPTED' ? 'success' : verifyResult.terminal ? 'error' : 'info'}`}>
                        <span>
                          Kết quả kiểm chứng ({activeLangTab}): <b>{verifyResult.status}</b>
                          {verifyResult.terminal && ` (${verifyResult.passedTests}/${verifyResult.totalTests} tests · ${formatScore10(verifyResult.score)}/10 đ)`}
                          {verifyResult.errorMessage && ` — ${verifyResult.errorMessage}`}
                        </span>
                      </div>
                    )}

                    <div className="ew-grid-2">
                      <div className="ew-field">
                        <label>Code mẫu hiển thị cho học viên ({activeLangTab})</label>
                        <textarea
                          rows={6}
                          className="ew-textarea"
                          style={{ fontFamily: 'monospace', fontSize: 12.5 }}
                          value={form.langTemplates[activeLangTab]?.starterCode || ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              langTemplates: {
                                ...form.langTemplates,
                                [activeLangTab]: { ...form.langTemplates[activeLangTab], starterCode: e.target.value },
                              },
                            })
                          }
                        />
                      </div>
                      <div className="ew-field">
                        <label>Lời giải tham chiếu ({activeLangTab}) — Ẩn với học viên</label>
                        <textarea
                          rows={6}
                          className="ew-textarea"
                          style={{ fontFamily: 'monospace', fontSize: 12.5 }}
                          value={form.langTemplates[activeLangTab]?.referenceSolution || ''}
                          onChange={(e) => {
                            setReferenceVerified(false);
                            setForm({
                              ...form,
                              langTemplates: {
                                ...form.langTemplates,
                                [activeLangTab]: { ...form.langTemplates[activeLangTab], referenceSolution: e.target.value },
                              },
                            });
                          }}
                        />
                      </div>
                      {form.gradingMode === 'FUNCTION_BASED' && (
                        <div className="ew-field" style={{ gridColumn: '1 / -1' }}>
                          <label>Test Harness / Driver Code (dùng placeholder {'{{STUDENT_CODE}}'})</label>
                          <textarea
                            rows={5}
                            className="ew-textarea"
                            style={{ fontFamily: 'monospace', fontSize: 12.5 }}
                            value={form.langTemplates[activeLangTab]?.testHarnessCode || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                langTemplates: {
                                  ...form.langTemplates,
                                  [activeLangTab]: { ...form.langTemplates[activeLangTab], testHarnessCode: e.target.value },
                                },
                              })
                            }
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="ew-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                      <div>
                        <b style={{ fontSize: 14 }}>Test cases ({form.testCases.length})</b>{' '}
                        <span style={{ fontSize: 13, fontWeight: 700, color: requiredScoreSum === 10 ? '#059669' : '#dc2626', marginLeft: 8 }}>
                          Tổng điểm bắt buộc: {formatScore10(requiredScoreSum)} / 10 đ
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={distributeTestWeights}>
                          Chia đều 10 điểm
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() =>
                            setForm({
                              ...form,
                              testCases: [
                                ...form.testCases,
                                { name: `Test #${form.testCases.length + 1}`, inputData: '', expectedOutput: '', isPublic: false, isRequired: true, scoreWeight: 0 },
                              ],
                            })
                          }
                        >
                          + Thêm Test case
                        </button>
                      </div>
                    </div>

                    {form.testCases.map((tc, idx) => (
                      <div key={idx} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 10, marginBottom: 8, background: '#f8fafc' }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                          <input
                            className="ew-input"
                            style={{ width: 180, padding: '5px 8px', fontSize: 13 }}
                            value={tc.name}
                            onChange={(e) => { const c = [...form.testCases]; c[idx].name = e.target.value; setForm({ ...form, testCases: c }); }}
                          />
                          <label style={{ fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <input type="checkbox" checked={tc.isPublic} onChange={(e) => { const c = [...form.testCases]; c[idx].isPublic = e.target.checked; setForm({ ...form, testCases: c }); }} />
                            Công khai
                          </label>
                          <label style={{ fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <input type="checkbox" checked={tc.isRequired} onChange={(e) => { const c = [...form.testCases]; c[idx].isRequired = e.target.checked; setForm({ ...form, testCases: c }); }} />
                            Bắt buộc
                          </label>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <span style={{ fontSize: 12 }}>Điểm:</span>
                            <input
                              type="number"
                              min={0}
                              max={10}
                              step="0.25"
                              className="ew-input"
                              style={{ width: 72, padding: '4px 6px', fontSize: 13 }}
                              value={tc.scoreWeight}
                              onChange={(e) => { const c = [...form.testCases]; c[idx].scoreWeight = roundScore2(e.target.value); setForm({ ...form, testCases: c }); }}
                            />
                          </div>
                          {form.testCases.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setForm({ ...form, testCases: form.testCases.filter((_, i) => i !== idx) })}
                              style={{ marginLeft: 'auto', border: '1px solid #fecaca', background: '#fff', color: '#dc2626', borderRadius: 6, padding: '3px 8px', cursor: 'pointer' }}
                            >
                              Xóa
                            </button>
                          )}
                        </div>
                        <div className="ew-grid-2">
                          <textarea
                            rows={2}
                            className="ew-textarea"
                            style={{ fontFamily: 'monospace', fontSize: 12 }}
                            placeholder="Input (STDIN)"
                            value={tc.inputData}
                            onChange={(e) => { const c = [...form.testCases]; c[idx].inputData = e.target.value; setForm({ ...form, testCases: c }); }}
                          />
                          <textarea
                            rows={2}
                            className="ew-textarea"
                            style={{ fontFamily: 'monospace', fontSize: 12 }}
                            placeholder="Expected Output (STDOUT)"
                            value={tc.expectedOutput}
                            onChange={(e) => { const c = [...form.testCases]; c[idx].expectedOutput = e.target.value; setForm({ ...form, testCases: c }); }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* STEP 4 */}
              {wizardStep === 4 && (
                <div className="ew-card">
                  <h4 className="ew-section-title">Kiểm tra điều kiện xuất bản</h4>
                  <ul style={{ lineHeight: 1.9, fontSize: 14, paddingLeft: 18 }}>
                    <li style={{ color: form.title.trim() ? '#059669' : '#dc2626' }}>
                      Tên bài tập: <b>{form.title || '(Chưa nhập)'}</b>
                    </li>
                    <li style={{ color: form.enabledLangs.length > 0 ? '#059669' : '#dc2626' }}>
                      Ngôn ngữ hỗ trợ: <b>{form.enabledLangs.join(', ').toUpperCase()}</b>
                    </li>
                    <li style={{ color: requiredScoreSum === 10 ? '#059669' : '#dc2626' }}>
                      Tổng điểm test case bắt buộc: <b>{formatScore10(requiredScoreSum)} / 10 điểm</b> ({form.testCases.length} test case)
                    </li>
                    <li style={{ color: referenceVerified ? '#059669' : '#dc2626' }}>
                      Kiểm chứng lời giải tham chiếu qua Judge0 CE: <b>{referenceVerified ? 'Đạt 10/10 ✓' : 'Chưa kiểm chứng (quay lại Bước 3 để chạy kiểm chứng)'}</b>
                    </li>
                  </ul>
                </div>
              )}
            </div>

            <div className="ew-footer">
              <div>
                {wizardStep > 1 ? (
                  <button type="button" className="btn btn-outline" onClick={() => setWizardStep(wizardStep - 1)}>
                    &larr; Quay lại
                  </button>
                ) : (
                  <button type="button" className="btn btn-outline" onClick={() => setWizardOpen(false)}>Hủy</button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => saveProblem(false)} disabled={saving}>
                  {saving ? 'Đang lưu...' : 'Lưu nháp'}
                </button>
                {wizardStep < 4 ? (
                  <button type="button" className="btn btn-primary" onClick={() => setWizardStep(wizardStep + 1)}>
                    Tiếp theo &rarr;
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={handlePublish} disabled={saving || !referenceVerified || requiredScoreSum !== 10}>
                    <i className="fa-solid fa-globe" /> Xuất bản bài tập
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
