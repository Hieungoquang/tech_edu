import React, { useEffect, useState, useCallback, useMemo } from 'react';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

const LANG_NAMES = { PYTHON: 'Python 3', JAVA: 'Java', JAVASCRIPT: 'JavaScript', CPP: 'C++' };
const ALL_LANGS = ['PYTHON', 'JAVA', 'JAVASCRIPT', 'CPP'];

const DIFF_STYLE = {
  EASY: { bg: '#f0f7ff', color: '#2b84d8', label: 'Easy' },
  MEDIUM: { bg: '#fffbeb', color: '#b45309', label: 'Medium' },
  HARD: { bg: '#fee2e2', color: '#991b1b', label: 'Hard' },
};

const STATUS_STYLE = {
  ACCEPTED: { color: '#4a9dec', label: 'Accepted' },
  WRONG_ANSWER: { color: '#dc2626', label: 'Wrong Answer' },
  COMPILE_ERROR: { color: '#b45309', label: 'Compile Error' },
  RUNTIME_ERROR: { color: '#7c3aed', label: 'Runtime Error' },
  TIME_LIMIT_EXCEEDED: { color: '#2b84d8', label: 'Time Limit' },
  SYSTEM_ERROR: { color: '#2b5b7c', label: 'System Error' },
};

const DEFAULT_STARTERS = {
  PYTHON: 'a, b = map(int, input().split())\nprint(a + b)\n',
  JAVA: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Viết code của bạn ở đây\n    }\n}\n',
  JAVASCRIPT: "const lines = require('fs').readFileSync(0, 'utf8').split('\\n');\n// Viết code của bạn ở đây\n",
  CPP: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // Viết code của bạn ở đây\n    return 0;\n}\n',
};

const EMPTY_FORM = {
  id: null,
  title: '',
  difficulty: 'EASY',
  tags: '',
  courseId: '',
  lessonId: '',
  timeLimitMs: 2000,
  points: 100,
  allowedLanguages: [...ALL_LANGS],
  description: '',
  inputFormat: '',
  outputFormat: '',
  constraintsText: '',
  starterCodes: { ...DEFAULT_STARTERS },
  testCases: [
    { input: '1 2', expectedOutput: '3', hidden: false },
    { input: '-5 10', expectedOutput: '5', hidden: true },
  ],
};

export default function InstructorChallengesPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [challenges, setChallenges] = useState([]);
  const [courses, setCourses] = useState([]);
  const [languages, setLanguages] = useState({});

  const [search, setSearch] = useState('');
  const [langFilter, setLangFilter] = useState('');
  const [diffFilter, setDiffFilter] = useState('');

  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [courseLessons, setCourseLessons] = useState([]);
  const [activeStarterLang, setActiveStarterLang] = useState('PYTHON');
  const [saving, setSaving] = useState(false);

  const [subsModal, setSubsModal] = useState(null); // { title, loading, items, selectedSub }

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/instructor/challenges');
      setChallenges(res.data?.challenges || []);
      setCourses(res.data?.courses || []);
      setLanguages(res.data?.languages || {});
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách Coding Challenges.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadLessonsForCourse = async (courseId) => {
    if (!courseId) {
      setCourseLessons([]);
      return;
    }
    try {
      const res = await api.get(`/api/web/instructor/courses/curriculum/${courseId}`);
      setCourseLessons(res.data?.lessons || []);
    } catch {
      setCourseLessons([]);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return challenges.filter((x) => {
      const c = x.challenge || {};
      if (q && !(c.title || '').toLowerCase().includes(q)) return false;
      if (langFilter && !(x.allowedLanguages || []).includes(langFilter)) return false;
      if (diffFilter && c.difficulty !== diffFilter) return false;
      return true;
    });
  }, [challenges, search, langFilter, diffFilter]);

  const openEditor = async (challengeId = null) => {
    if (!challengeId) {
      setForm({
        ...EMPTY_FORM,
        allowedLanguages: [...ALL_LANGS],
        starterCodes: { ...DEFAULT_STARTERS },
        testCases: [
          { input: '1 2', expectedOutput: '3', hidden: false },
          { input: '-5 10', expectedOutput: '5', hidden: true },
        ],
      });
      setCourseLessons([]);
      setActiveStarterLang('PYTHON');
      setEditorOpen(true);
      return;
    }

    try {
      const res = await api.get(`/api/web/instructor/challenges/${challengeId}`);
      const c = res.data.challenge;
      const langs = res.data.allowedLanguages || ALL_LANGS;
      setForm({
        id: c.id,
        title: c.title || '',
        difficulty: c.difficulty || 'EASY',
        tags: c.tags || '',
        courseId: c.courseId ? String(c.courseId) : '',
        lessonId: c.lessonId ? String(c.lessonId) : '',
        timeLimitMs: c.timeLimitMs || 2000,
        points: c.points || 100,
        allowedLanguages: langs,
        description: c.description || '',
        inputFormat: c.inputFormat || '',
        outputFormat: c.outputFormat || '',
        constraintsText: c.constraintsText || '',
        starterCodes: { ...DEFAULT_STARTERS, ...(res.data.starterCodes || {}) },
        testCases: (res.data.testCases || []).map((tc) => ({
          input: tc.input || '',
          expectedOutput: tc.expectedOutput || '',
          hidden: Boolean(tc.hidden),
        })),
      });
      setActiveStarterLang(langs[0] || 'PYTHON');
      if (c.courseId) await loadLessonsForCourse(c.courseId);
      else setCourseLessons([]);
      setEditorOpen(true);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải chi tiết bài tập.');
    }
  };

  const toggleLang = (lang) => {
    setForm((prev) => {
      const exists = prev.allowedLanguages.includes(lang);
      const next = exists ? prev.allowedLanguages.filter((l) => l !== lang) : [...prev.allowedLanguages, lang];
      if (!next.includes(activeStarterLang) && next.length > 0) {
        setActiveStarterLang(next[0]);
      }
      return { ...prev, allowedLanguages: next };
    });
  };

  const addTestCase = () => {
    setForm((prev) => ({
      ...prev,
      testCases: [...prev.testCases, { input: '', expectedOutput: '', hidden: false }],
    }));
  };

  const updateTestCase = (idx, field, val) => {
    setForm((prev) => ({
      ...prev,
      testCases: prev.testCases.map((tc, i) => (i === idx ? { ...tc, [field]: val } : tc)),
    }));
  };

  const removeTestCase = (idx) => {
    setForm((prev) => ({
      ...prev,
      testCases: prev.testCases.filter((_, i) => i !== idx),
    }));
  };

  const saveChallenge = async (publish) => {
    if (!form.title.trim()) {
      toast.warning('Vui lòng nhập tiêu đề bài tập.');
      return;
    }
    if (!form.allowedLanguages.length) {
      toast.warning('Chọn ít nhất 1 ngôn ngữ lập trình.');
      return;
    }
    if (publish && !form.testCases.length) {
      toast.warning('Cần ít nhất 1 test case để xuất bản.');
      return;
    }
    setSaving(true);
    const starterCodes = {};
    form.allowedLanguages.forEach((l) => {
      if (form.starterCodes[l] !== undefined) starterCodes[l] = form.starterCodes[l];
    });
    const body = {
      title: form.title.trim(),
      description: form.description,
      inputFormat: form.inputFormat,
      outputFormat: form.outputFormat,
      constraintsText: form.constraintsText,
      difficulty: form.difficulty,
      tags: form.tags,
      allowedLanguages: form.allowedLanguages,
      starterCodes,
      courseId: form.courseId ? Number(form.courseId) : null,
      lessonId: form.lessonId ? Number(form.lessonId) : null,
      timeLimitMs: Number(form.timeLimitMs) || 2000,
      points: Number(form.points) || 100,
      isPublished: publish ? true : (form.id ? null : false),
      testCases: form.testCases,
    };
    try {
      if (form.id) {
        const res = await api.put(`/api/web/instructor/challenges/${form.id}`, body);
        toast.success(res.data?.message || 'Đã cập nhật bài tập!');
      } else {
        const res = await api.post('/api/web/instructor/challenges', body);
        toast.success(res.data?.message || 'Đã tạo bài tập!');
      }
      setEditorOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu bài tập.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (id) => {
    try {
      await api.post(`/api/web/instructor/challenges/${id}/toggle-publish`);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thay đổi trạng thái.');
    }
  };

  const handleDelete = async (c) => {
    const ok = await dialog.confirm(`Xóa bài tập "${c.title}" cùng toàn bộ test case và bài nộp?`, 'Xóa Coding Challenge');
    if (!ok) return;
    try {
      await api.delete(`/api/web/instructor/challenges/${c.id}`);
      toast.success('Đã xóa bài tập!');
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bài tập.');
    }
  };

  const openSubmissions = async (c) => {
    setSubsModal({ title: c.title, loading: true, items: [], selectedSub: null });
    try {
      const res = await api.get(`/api/web/instructor/challenges/${c.id}/submissions`);
      setSubsModal({ title: c.title, loading: false, items: res.data?.submissions || [], selectedSub: null });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách bài nộp.');
      setSubsModal(null);
    }
  };

  return (
    <InstructorLayout title="Coding Challenges & Test Cases">
      <div className="page-title-wrap">
        <div>
          <h1>Bài tập Thực hành Lập trình (Coding Challenges)</h1>
          <p>Thiết lập đề bài, mã khởi đầu (Boilerplate) và cấu hình Test Cases tự động chấm điểm.</p>
        </div>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => openEditor(null)}>
          <i className="fa-solid fa-plus" /> Tạo Challenge mới
        </button>
      </div>

      {Object.keys(languages).length > 0 && (
        <div style={{ marginBottom: 12, fontSize: '0.82rem', color: 'var(--muted)' }}>
          <i className="fa-solid fa-server" /> Trình chấm trên máy chủ:{' '}
          {Object.entries(languages).map(([k, v]) => (
            <span key={k} style={{ marginRight: 10, color: v.available ? '#4a9dec' : '#dc2626', fontWeight: 600 }}>
              <i className={v.available ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'} style={{ marginRight: 4 }} />{v.name}
            </span>
          ))}
        </div>
      )}

      {/* Filter */}
      <div className="filter-bar">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm kiếm bài tập..."
          style={{ width: 280 }}
        />
        <select value={langFilter} onChange={(e) => setLangFilter(e.target.value)}>
          <option value="">Tất cả ngôn ngữ</option>
          {ALL_LANGS.map((l) => (
            <option key={l} value={l}>{LANG_NAMES[l]}</option>
          ))}
        </select>
        <select value={diffFilter} onChange={(e) => setDiffFilter(e.target.value)}>
          <option value="">Độ khó</option>
          <option value="EASY">Dễ (Easy)</option>
          <option value="MEDIUM">Trung bình (Medium)</option>
          <option value="HARD">Khó (Hard)</option>
        </select>
      </div>

      {/* Table */}
      <div className="admin-card">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên thử thách</th>
                <th>Ngôn ngữ</th>
                <th>Độ khó</th>
                <th>Số Test Cases</th>
                <th>Số bài nộp</th>
                <th>Tỷ lệ Pass (AC)</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>Đang tải...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                    Chưa có bài tập nào. Bấm <b>Tạo Challenge mới</b> để bắt đầu.
                  </td>
                </tr>
              ) : (
                filtered.map((x) => {
                  const c = x.challenge;
                  const s = x.stats || {};
                  const d = DIFF_STYLE[c.difficulty] || DIFF_STYLE.EASY;
                  const subText = [s.courseTitle && `Khóa: ${s.courseTitle}`, s.lessonTitle && `Bài: ${s.lessonTitle}`]
                    .filter(Boolean)
                    .join(' • ') || 'Bài tập tự do';
                  return (
                    <tr key={c.id}>
                      <td>
                        <b style={{ fontSize: '0.92rem', color: 'var(--ink)' }}>{c.title}</b>
                        <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{subText}</div>
                      </td>
                      <td>
                        {(x.allowedLanguages || []).map((l) => (
                          <span
                            key={l}
                            style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 6, background: '#edf6ff', fontSize: '0.72rem', margin: 1 }}
                          >
                            {LANG_NAMES[l] || l}
                          </span>
                        ))}
                      </td>
                      <td>
                        <span className="badge-status" style={{ background: d.bg, color: d.color }}>{d.label}</span>
                      </td>
                      <td><b>{s.testCount ?? 0}</b> ({s.publicCount ?? 0} công khai, {s.hiddenCount ?? 0} ẩn)</td>
                      <td>{s.submissionCount ?? 0} lượt</td>
                      <td><span style={{ color: '#4a9dec', fontWeight: 700 }}>{s.acRate ?? 0}%</span></td>
                      <td>
                        {c.isPublished ? (
                          <span className="badge-status" style={{ background: '#f0f7ff', color: '#2b84d8' }}>Đã xuất bản</span>
                        ) : (
                          <span className="badge-status" style={{ background: '#edf6ff', color: '#2b5b7c' }}>Nháp</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-action edit" title="Chỉnh sửa & Cấu hình Test Cases" onClick={() => openEditor(c.id)}>
                            <i className="fa-solid fa-vial-circle-check" />
                          </button>
                          <button type="button" className="btn-action" title={c.isPublished ? 'Ẩn bài tập' : 'Xuất bản'} onClick={() => handleTogglePublish(c.id)}>
                            <i className={`fa-solid ${c.isPublished ? 'fa-eye-slash' : 'fa-eye'}`} />
                          </button>
                          <a className="btn-action" title="Làm thử" href={`/challenges/${c.id}`} target="_blank" rel="noreferrer">
                            <i className="fa-solid fa-play" />
                          </a>
                          <button type="button" className="btn-action" title="Xem danh sách bài nộp" onClick={() => openSubmissions(c)}>
                            <i className="fa-solid fa-users-viewfinder" />
                          </button>
                          <button type="button" className="btn-action danger" title="Xóa" onClick={() => handleDelete(c)}>
                            <i className="fa-solid fa-trash" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editor Modal */}
      {editorOpen && (
        <div className="admin-modal open" style={{ display: 'flex' }} onClick={() => setEditorOpen(false)}>
          <div className="admin-modal-dialog" style={{ maxWidth: 900, width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h3>
                <i className="fa-solid fa-code" style={{ color: 'var(--primary)', marginRight: 6 }} />
                {form.id ? 'Chỉnh sửa Challenge & Test Cases' : 'Thiết lập Coding Challenge & Test Cases'}
              </h3>
              <button type="button" className="btn-action" onClick={() => setEditorOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14, maxHeight: '75vh', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Tiêu đề bài tập *</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="VD: Tính tổng hai số (A + B)"
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Độ khó</label>
                  <select
                    value={form.difficulty}
                    onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Tags</label>
                  <input
                    type="text"
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    placeholder="array, string, loop"
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Khóa học</label>
                  <select
                    value={form.courseId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm({ ...form, courseId: val, lessonId: '' });
                      loadLessonsForCourse(val);
                    }}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  >
                    <option value="">-- Không gắn --</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Bài học</label>
                  <select
                    value={form.lessonId}
                    onChange={(e) => setForm({ ...form, lessonId: e.target.value })}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  >
                    <option value="">-- Không gắn --</option>
                    {courseLessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Time limit (ms)</label>
                  <input
                    type="number"
                    min={200}
                    max={10000}
                    step={100}
                    value={form.timeLimitMs}
                    onChange={(e) => setForm({ ...form, timeLimitMs: e.target.value })}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Điểm tối đa</label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={form.points}
                    onChange={(e) => setForm({ ...form, points: e.target.value })}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Ngôn ngữ cho phép</label>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.85rem' }}>
                  {ALL_LANGS.map((l) => (
                    <label key={l} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                      <input type="checkbox" checked={form.allowedLanguages.includes(l)} onChange={() => toggleLang(l)} />
                      {LANG_NAMES[l]}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Mô tả yêu cầu bài toán</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Định dạng Input</label>
                  <textarea
                    rows={2}
                    value={form.inputFormat}
                    onChange={(e) => setForm({ ...form, inputFormat: e.target.value })}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Định dạng Output</label>
                  <textarea
                    rows={2}
                    value={form.outputFormat}
                    onChange={(e) => setForm({ ...form, outputFormat: e.target.value })}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Ràng buộc (Constraints)</label>
                <textarea
                  rows={2}
                  value={form.constraintsText}
                  onChange={(e) => setForm({ ...form, constraintsText: e.target.value })}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
                  Mã nguồn khung khởi tạo (Starter Code) — Java bắt buộc dùng <code>public class Main</code>
                </label>
                <div style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                  {form.allowedLanguages.map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setActiveStarterLang(l)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        border: '1px solid var(--line)',
                        background: activeStarterLang === l ? '#4a9dec' : '#fff',
                        color: activeStarterLang === l ? '#fff' : '#0f172a',
                        cursor: 'pointer',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                      }}
                    >
                      {LANG_NAMES[l]}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={6}
                  value={activeStarterLang ? (form.starterCodes[activeStarterLang] ?? '') : ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      starterCodes: { ...prev.starterCodes, [activeStarterLang]: e.target.value },
                    }))
                  }
                  style={{
                    width: '100%',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--line)',
                    fontFamily: "Consolas, 'Courier New', monospace",
                    fontSize: '0.82rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Test Cases */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <label style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--ink)' }}>
                    Thiết lập Bộ Test Cases tự động chấm ({form.testCases.length})
                  </label>
                  <button type="button" className="btn btn-sm btn-outline" onClick={addTestCase}>
                    <i className="fa-solid fa-plus" /> Thêm Test Case
                  </button>
                </div>
                {form.testCases.map((tc, idx) => (
                  <div key={idx} className="testcase-item" style={{ marginBottom: 10, padding: 12, border: '1px solid var(--line)', borderRadius: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.82rem', color: tc.hidden ? '#b45309' : '#111111' }}>
                        Test Case #{idx + 1} {tc.hidden ? '(Hidden)' : '(Public)'}
                      </span>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <label style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={tc.hidden}
                            onChange={(e) => updateTestCase(idx, 'hidden', e.target.checked)}
                          />
                          Test ẩn
                        </label>
                        <button type="button" className="btn-action danger" onClick={() => removeTestCase(idx)}>
                          <i className="fa-solid fa-trash" />
                        </button>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div>
                        <small style={{ fontWeight: 600 }}>Input (stdin):</small>
                        <textarea
                          rows={2}
                          value={tc.input}
                          onChange={(e) => updateTestCase(idx, 'input', e.target.value)}
                          style={{ width: '100%', padding: '6px 10px', borderRadius: 6, border: '1px solid var(--line)', fontFamily: 'Consolas, monospace', fontSize: '0.82rem', boxSizing: 'border-box' }}
                        />
                      </div>
                      <div>
                        <small style={{ fontWeight: 600 }}>Expected Output (stdout):</small>
                        <textarea
                          rows={2}
                          value={tc.expectedOutput}
                          onChange={(e) => updateTestCase(idx, 'expectedOutput', e.target.value)}
                          style={{ width: '100%', padding: '6px 10px', borderRadius: 6, border: '1px solid var(--line)', fontFamily: 'Consolas, monospace', fontSize: '0.82rem', boxSizing: 'border-box' }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ padding: '14px 22px', background: '#f0f7ff', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-sm btn-outline" onClick={() => setEditorOpen(false)}>Đóng</button>
              <button type="button" className="btn btn-sm btn-outline" disabled={saving} onClick={() => saveChallenge(false)}>Lưu nháp</button>
              <button type="button" className="btn btn-sm btn-primary" disabled={saving} onClick={() => saveChallenge(true)}>
                {saving ? 'Đang lưu...' : 'Lưu & Xuất bản'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submissions Modal */}
      {subsModal && (
        <div className="admin-modal open" style={{ display: 'flex' }} onClick={() => setSubsModal(null)}>
          <div className="admin-modal-dialog" style={{ maxWidth: 900, width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h3>
                <i className="fa-solid fa-users-viewfinder" style={{ color: 'var(--primary)', marginRight: 6 }} />
                Bài nộp: {subsModal.title}
              </h3>
              <button type="button" className="btn-action" onClick={() => setSubsModal(null)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="admin-card-body" style={{ maxHeight: '75vh', overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Học viên</th>
                    <th>Ngôn ngữ</th>
                    <th>Kết quả</th>
                    <th>Test</th>
                    <th>Điểm</th>
                    <th>Thời gian</th>
                    <th>Nộp lúc</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {subsModal.loading ? (
                    <tr><td colSpan={9} style={{ textAlign: 'center', padding: 24 }}>Đang tải...</td></tr>
                  ) : subsModal.items.length === 0 ? (
                    <tr><td colSpan={9} style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>Chưa có bài nộp.</td></tr>
                  ) : (
                    subsModal.items.map((s) => {
                      const st = STATUS_STYLE[s.status] || { color: '#2b5b7c', label: s.status };
                      return (
                        <tr key={s.id}>
                          <td>{s.id}</td>
                          <td>{s.userName || `#${s.userId}`}</td>
                          <td>{LANG_NAMES[s.language] || s.language}</td>
                          <td><b style={{ color: st.color }}>{st.label}</b></td>
                          <td>{s.passedCount}/{s.totalCount}</td>
                          <td>{s.score}</td>
                          <td>{s.maxRuntimeMs} ms</td>
                          <td>{String(s.createdAt || '').replace('T', ' ').substring(0, 19)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn-action"
                              title="Xem code"
                              onClick={() => setSubsModal((prev) => ({ ...prev, selectedSub: s }))}
                            >
                              <i className="fa-solid fa-code" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              {subsModal.selectedSub && (
                <div style={{ marginTop: 14 }}>
                  <h4 style={{ margin: '0 0 8px' }}>
                    Bài nộp #{subsModal.selectedSub.id} — {subsModal.selectedSub.userName || ''}
                  </h4>
                  <pre style={{ background: '#111111', color: '#e5e7eb', padding: 12, borderRadius: 8, maxHeight: 320, overflow: 'auto', fontSize: '0.8rem' }}>
                    {subsModal.selectedSub.sourceCode}
                  </pre>
                  {subsModal.selectedSub.compileOutput && (
                    <pre style={{ background: '#111111', color: '#fca5a5', padding: 12, borderRadius: 8, maxHeight: 200, overflow: 'auto', fontSize: '0.8rem', marginTop: 8 }}>
                      {subsModal.selectedSub.compileOutput}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </InstructorLayout>
  );
}
