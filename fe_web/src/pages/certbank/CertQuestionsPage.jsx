import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';

const DEFAULT_OPTIONS = [
  { content: '', isCorrect: true },
  { content: '', isCorrect: false },
  { content: '', isCorrect: false },
  { content: '', isCorrect: false },
];

export default function CertQuestionsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState([]);
  const [activeSubjectId, setActiveSubjectId] = useState('');
  const [topics, setTopics] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [stats, setStats] = useState({ totalSubjectCount: 0, easyCount: 0, mediumCount: 0, hardCount: 0 });

  // Filters
  const [topicId, setTopicId] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [type, setType] = useState('');
  const [keyword, setKeyword] = useState('');

  // Bulk select
  const [selectedIds, setSelectedIds] = useState([]);

  // Create / Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    topicId: '',
    newTopicName: '',
    content: '',
    type: 'SINGLE_CHOICE',
    difficulty: 'EASY',
    score: 10,
    explanation: '',
    options: DEFAULT_OPTIONS,
  });
  const [saving, setSaving] = useState(false);

  // Import modal & preview
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importDirect, setImportDirect] = useState(false);
  const [importPreview, setImportPreview] = useState(null);
  const [importFileName, setImportFileName] = useState('');
  const [importTargetSubId, setImportTargetSubId] = useState('');
  const [importing, setImporting] = useState(false);

  const loadQuestions = useCallback(async (overrideSubId) => {
    setLoading(true);
    try {
      const params = {};
      const sub = overrideSubId !== undefined ? overrideSubId : activeSubjectId;
      if (sub) params.subjectId = sub;
      if (topicId) params.topicId = topicId;
      if (difficulty) params.difficulty = difficulty;
      if (type) params.type = type;
      if (keyword.trim()) params.keyword = keyword.trim();

      const res = await api.get('/api/web/certbank/questions', { params });
      setSubjects(res.data.subjects || []);
      if (res.data.activeSubjectId) {
        setActiveSubjectId(String(res.data.activeSubjectId));
        setImportTargetSubId(String(res.data.activeSubjectId));
      }
      setTopics(res.data.topics || []);
      setQuestions(res.data.questions || []);
      setStats(res.data.stats || { totalSubjectCount: 0, easyCount: 0, mediumCount: 0, hardCount: 0 });
      setSelectedIds([]);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải ngân hàng câu hỏi.');
    } finally {
      setLoading(false);
    }
  }, [activeSubjectId, topicId, difficulty, type, keyword, toast]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const handleSubjectTab = (subId) => {
    setActiveSubjectId(String(subId));
    setTopicId('');
    setDifficulty('');
    setType('');
    setKeyword('');
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({
      topicId: '',
      newTopicName: '',
      content: '',
      type: 'SINGLE_CHOICE',
      difficulty: 'EASY',
      score: 10,
      explanation: '',
      options: DEFAULT_OPTIONS.map((o) => ({ ...o })),
    });
    setShowModal(true);
  };

  const openEdit = (q) => {
    setEditingId(q.id);
    setForm({
      topicId: q.topicId ? String(q.topicId) : '',
      newTopicName: '',
      content: q.content || '',
      type: q.type || 'SINGLE_CHOICE',
      difficulty: q.difficulty || 'EASY',
      score: q.score ?? 10,
      explanation: q.explanation || '',
      options: (q.options && q.options.length >= 2)
        ? q.options.map((o) => ({ content: o.content || '', isCorrect: !!o.isCorrect }))
        : DEFAULT_OPTIONS.map((o) => ({ ...o })),
    });
    setShowModal(true);
  };

  const handleOptionChange = (idx, field, val) => {
    setForm((prev) => {
      const next = prev.options.map((o, i) => {
        if (field === 'isCorrect') {
          if (prev.type === 'SINGLE_CHOICE' || prev.type === 'TRUE_FALSE') {
            return { ...o, isCorrect: i === idx };
          }
          return i === idx ? { ...o, isCorrect: val } : o;
        }
        return i === idx ? { ...o, [field]: val } : o;
      });
      return { ...prev, options: next };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        subjectId: Number(activeSubjectId),
        topicId: form.topicId ? Number(form.topicId) : null,
        newTopicName: form.newTopicName,
        content: form.content,
        type: form.type,
        difficulty: form.difficulty,
        score: Number(form.score) || 10,
        explanation: form.explanation,
        options: form.options,
      };
      if (editingId) {
        const res = await api.put(`/api/web/certbank/questions/${editingId}`, payload);
        toast.success(res.data.message || 'Đã cập nhật câu hỏi!');
      } else {
        const res = await api.post('/api/web/certbank/questions', payload);
        toast.success(res.data.message || 'Đã thêm câu hỏi!');
      }
      setShowModal(false);
      loadQuestions();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu câu hỏi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (q) => {
    const ok = await dialog.confirm('Xóa câu hỏi này khỏi ngân hàng và các đề thi liên quan?', 'Xóa câu hỏi');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/certbank/questions/${q.id}`);
      toast.success(res.data.message || 'Đã xóa câu hỏi!');
      loadQuestions();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa câu hỏi.');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const ok = await dialog.confirm(`Xóa ${selectedIds.length} câu hỏi đã chọn?`, 'Xóa hàng loạt');
    if (!ok) return;
    try {
      const res = await api.post('/api/web/certbank/questions/bulk-delete', { questionIds: selectedIds });
      toast.success(res.data.message || 'Đã xóa thành công!');
      loadQuestions();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa hàng loạt.');
    }
  };

  const handleImportPreview = async (e) => {
    e.preventDefault();
    if (!importFile) {
      toast.warning('Vui lòng chọn tệp để import.');
      return;
    }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      fd.append('subjectId', importTargetSubId || activeSubjectId);
      fd.append('directCommit', String(importDirect));
      const res = await api.post('/api/web/certbank/questions/import/preview', fd);
      if (res.data.directCommitted) {
        toast.success(res.data.message || 'Import trực tiếp thành công!');
        setShowImport(false);
        setImportFile(null);
        setImportPreview(null);
        loadQuestions();
      } else {
        setImportPreview(res.data.preview);
        setImportFileName(res.data.fileName || importFile.name);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi phân tích tệp import.');
    } finally {
      setImporting(false);
    }
  };

  const handleCommitImport = async () => {
    setImporting(true);
    try {
      const res = await api.post('/api/web/certbank/questions/import/commit', {
        targetSubjectId: Number(importTargetSubId || activeSubjectId),
      });
      toast.success(res.data.message || 'Import câu hỏi thành công!');
      setShowImport(false);
      setImportFile(null);
      setImportPreview(null);
      loadQuestions(importTargetSubId || activeSubjectId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xác nhận import.');
    } finally {
      setImporting(false);
    }
  };

  const toggleSelectAll = () => {
    const modifiable = questions.filter((q) => q.canModify).map((q) => q.id);
    if (selectedIds.length === modifiable.length && modifiable.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(modifiable);
    }
  };

  const Layout = isAdmin ? AdminLayout : InstructorLayout;

  return (
    <Layout title="Ngân hàng Câu hỏi Trắc nghiệm">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, color: '#0c4a6e' }}>
            <i className="fa-solid fa-layer-group" style={{ color: '#0ea5e9', marginRight: 8 }} />
            Ngân hàng Câu hỏi Trắc nghiệm
          </h2>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: 14 }}>
            Quản lý câu hỏi theo môn học, chủ đề, độ khó và hỗ trợ Import/Export Excel, Word, PDF.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a href="/api/web/certbank/questions/import/template" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
            <i className="fa-solid fa-file-excel" /> Tải mẫu Excel
          </a>
          <a href={`/api/web/certbank/questions/export-excel?subjectId=${activeSubjectId}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
            <i className="fa-solid fa-download" /> Export Excel
          </a>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setImportPreview(null);
              setImportFile(null);
              setShowImport(true);
            }}
          >
            <i className="fa-solid fa-file-import" /> Import File
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <i className="fa-solid fa-plus" /> Thêm câu hỏi
          </button>
        </div>
      </div>

      {/* Subject Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {subjects.map((s) => {
          const active = String(s.id) === String(activeSubjectId);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSubjectTab(s.id)}
              style={{
                padding: '9px 18px',
                borderRadius: 10,
                border: active ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                background: active ? '#e0f2fe' : '#fff',
                color: active ? '#0369a1' : '#334155',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {s.name}
            </button>
          );
        })}
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 16 }}>
        <div style={{ background: '#fff', padding: 14, borderRadius: 10, border: '1px solid #dbeafe' }}>
          <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>TỔNG CÂU HỎI</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0c4a6e' }}>{stats.totalSubjectCount}</div>
        </div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 10, border: '1px solid #bbf7d0' }}>
          <div style={{ fontSize: 12, color: '#15803d', fontWeight: 700 }}>DỄ</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#16a34a' }}>{stats.easyCount}</div>
        </div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 10, border: '1px solid #fde68a' }}>
          <div style={{ fontSize: 12, color: '#b45309', fontWeight: 700 }}>TRUNG BÌNH</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#d97706' }}>{stats.mediumCount}</div>
        </div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 10, border: '1px solid #fecaca' }}>
          <div style={{ fontSize: 12, color: '#b91c1c', fontWeight: 700 }}>KHÓ</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#dc2626' }}>{stats.hardCount}</div>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14, alignItems: 'center' }}>
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tìm nội dung câu hỏi, đáp án, chủ đề..."
          style={{ flex: '1 1 220px', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
        />
        <select value={topicId} onChange={(e) => setTopicId(e.target.value)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
          <option value="">Tất cả chủ đề</option>
          {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
          <option value="">Tất cả độ khó</option>
          <option value="EASY">Dễ</option>
          <option value="MEDIUM">Trung bình</option>
          <option value="HARD">Khó</option>
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
          <option value="">Tất cả loại</option>
          <option value="SINGLE_CHOICE">Một đáp án</option>
          <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
          <option value="TRUE_FALSE">Đúng / Sai</option>
        </select>
        {selectedIds.length > 0 && (
          <button type="button" className="btn btn-sm" style={{ background: '#ef4444', color: '#fff', border: 'none' }} onClick={handleBulkDelete}>
            <i className="fa-solid fa-trash" /> Xóa {selectedIds.length} câu đã chọn
          </button>
        )}
      </div>

      {/* Questions Table */}
      <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #dbeafe', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820, textAlign: 'left', fontSize: 14 }}>
          <thead style={{ background: '#f0f7ff', borderBottom: '1px solid #dbeafe' }}>
            <tr>
              <th style={{ padding: '10px 14px', width: 40 }}>
                <input type="checkbox" checked={selectedIds.length > 0 && selectedIds.length === questions.filter((q) => q.canModify).length} onChange={toggleSelectAll} />
              </th>
              <th style={{ padding: '10px 14px' }}>Câu hỏi & Phương án</th>
              <th style={{ padding: '10px 14px', width: 140 }}>Chủ đề</th>
              <th style={{ padding: '10px 14px', width: 100 }}>Độ khó</th>
              <th style={{ padding: '10px 14px', width: 90 }}>Đáp án</th>
              <th style={{ padding: '10px 14px', width: 110, textAlign: 'right' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ padding: 32, textAlign: 'center', color: '#64748b' }}><i className="fa-solid fa-spinner fa-spin" /> Đang tải...</td></tr>
            ) : questions.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: 32, textAlign: 'center', color: '#64748b' }}>Chưa có câu hỏi nào.</td></tr>
            ) : (
              questions.map((q) => (
                <tr key={q.id} style={{ borderBottom: '1px solid #edf6ff', verticalAlign: 'top' }}>
                  <td style={{ padding: '12px 14px' }}>
                    {q.canModify && (
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(q.id)}
                        onChange={() => setSelectedIds((prev) => (prev.includes(q.id) ? prev.filter((x) => x !== q.id) : [...prev, q.id]))}
                      />
                    )}
                  </td>
                  <td style={{ padding: '12px 14px' }}>
                    <div style={{ fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>{q.content}</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 4, fontSize: 13 }}>
                      {(q.options || []).map((o) => (
                        <div key={o.id} style={{ color: o.isCorrect ? '#047857' : '#475569', fontWeight: o.isCorrect ? 700 : 400 }}>
                          {o.letter}. {o.content}
                        </div>
                      ))}
                    </div>
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 13 }}>{q.topicName || 'Chung'}</td>
                  <td style={{ padding: '12px 14px', fontSize: 13 }}>
                    <span style={{ fontWeight: 700, color: q.difficulty === 'HARD' ? '#dc2626' : q.difficulty === 'MEDIUM' ? '#d97706' : '#16a34a' }}>
                      {q.difficultyLabel}
                    </span>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{q.typeLabel}</div>
                  </td>
                  <td style={{ padding: '12px 14px', fontWeight: 800, color: '#0284c7' }}>{q.correctLetters}</td>
                  <td style={{ padding: '12px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {q.canModify && (
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(q)} title="Sửa">
                          <i className="fa-solid fa-pen" />
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" style={{ color: '#ef4444', borderColor: '#fecaca' }} onClick={() => handleDelete(q)} title="Xóa">
                          <i className="fa-solid fa-trash" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Question Modal */}
      {showModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setShowModal(false)}
        >
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 660, maxHeight: '90vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editingId ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi trắc nghiệm'}</h3>
              <button type="button" onClick={() => setShowModal(false)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>
            <form onSubmit={handleSave}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Nội dung câu hỏi *</label>
                <textarea required rows={3} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Loại câu hỏi</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
                    <option value="SINGLE_CHOICE">Một đáp án</option>
                    <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
                    <option value="TRUE_FALSE">Đúng / Sai</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Độ khó</label>
                  <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
                    <option value="EASY">Dễ</option>
                    <option value="MEDIUM">Trung bình</option>
                    <option value="HARD">Khó</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Điểm gốc</label>
                  <input type="number" step="0.5" value={form.score} onChange={(e) => setForm({ ...form, score: Number(e.target.value) })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Chủ đề có sẵn</label>
                  <select value={form.topicId} onChange={(e) => setForm({ ...form, topicId: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
                    <option value="">-- Không chọn --</option>
                    {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Hoặc tạo chủ đề mới</label>
                  <input value={form.newTopicName} onChange={(e) => setForm({ ...form, newTopicName: e.target.value })} placeholder="Nhập tên chủ đề mới..." style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Các phương án trả lời (tích chọn đáp án đúng)</label>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setForm((p) => ({ ...p, options: [...p.options, { content: '', isCorrect: false }] }))}
                  >
                    + Thêm phương án
                  </button>
                </div>
                {form.options.map((opt, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <input
                      type={form.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'}
                      name="correctOpt"
                      checked={opt.isCorrect}
                      onChange={(e) => handleOptionChange(idx, 'isCorrect', e.target.checked)}
                    />
                    <span style={{ fontWeight: 700, width: 20 }}>{String.fromCharCode(65 + idx)}.</span>
                    <input
                      value={opt.content}
                      onChange={(e) => handleOptionChange(idx, 'content', e.target.value)}
                      placeholder={`Nội dung đáp án ${String.fromCharCode(65 + idx)}`}
                      style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}
                    />
                    {form.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, options: p.options.filter((_, i) => i !== idx) }))}
                        style={{ border: '1px solid #fecaca', background: '#fff', color: '#ef4444', borderRadius: 6, padding: '4px 9px', cursor: 'pointer' }}
                      >
                        &times;
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Giải thích đáp án (tùy chọn)</label>
                <textarea rows={2} value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu câu hỏi'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Modal + Preview */}
      {showImport && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setShowImport(false)}
        >
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: importPreview ? 900 : 520, maxHeight: '90vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>
                <i className="fa-solid fa-file-import" style={{ color: '#0ea5e9', marginRight: 8 }} />
                {importPreview ? `Xem trước Import: ${importFileName}` : 'Import Câu hỏi từ File'}
              </h3>
              <button type="button" onClick={() => setShowImport(false)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>

            {!importPreview ? (
              <form onSubmit={handleImportPreview}>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Môn học đích</label>
                  <select value={importTargetSubId} onChange={(e) => setImportTargetSubId(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Chọn tệp (.xlsx, .xls, .csv, .docx, .pdf, .txt)</label>
                  <input type="file" accept=".xlsx,.xls,.csv,.docx,.doc,.pdf,.txt" onChange={(e) => setImportFile(e.target.files?.[0] || null)} required />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 16, cursor: 'pointer' }}>
                  <input type="checkbox" checked={importDirect} onChange={(e) => setImportDirect(e.target.checked)} />
                  Import thẳng vào ngân hàng (bỏ qua bước xem trước nếu hợp lệ)
                </label>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setShowImport(false)}>Hủy</button>
                  <button type="submit" className="btn btn-primary" disabled={importing}>
                    {importing ? 'Đang phân tích...' : 'Phân tích & Xem trước'}
                  </button>
                </div>
              </form>
            ) : (
              <div>
                {importPreview.globalError && (
                  <div style={{ padding: 12, background: '#fef2f2', color: '#b91c1c', borderRadius: 8, marginBottom: 12 }}>
                    {importPreview.globalError}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 16, marginBottom: 14, flexWrap: 'wrap', fontSize: 14 }}>
                  <span>Tổng số dòng: <b>{importPreview.totalRows}</b></span>
                  <span style={{ color: '#059669' }}>Hợp lệ: <b>{importPreview.validRows}</b></span>
                  <span style={{ color: '#dc2626' }}>Lỗi: <b>{importPreview.errorRows}</b></span>
                </div>
                <div style={{ maxHeight: 380, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 16 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, textAlign: 'left' }}>
                    <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                      <tr>
                        <th style={{ padding: 8 }}>#</th>
                        <th style={{ padding: 8 }}>Nội dung</th>
                        <th style={{ padding: 8 }}>Đáp án</th>
                        <th style={{ padding: 8 }}>Độ khó</th>
                        <th style={{ padding: 8 }}>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(importPreview.rows || []).map((r) => (
                        <tr key={r.rowNum} style={{ borderBottom: '1px solid #f1f5f9', background: r.hasError ? '#fef2f2' : '#fff' }}>
                          <td style={{ padding: 8 }}>{r.rowNum}</td>
                          <td style={{ padding: 8 }}>{r.content}</td>
                          <td style={{ padding: 8, fontWeight: 700 }}>{r.answer}</td>
                          <td style={{ padding: 8 }}>{r.difficultyStr}</td>
                          <td style={{ padding: 8, color: r.hasError ? '#dc2626' : '#059669', fontWeight: 600 }}>
                            {r.hasError ? r.error : 'Hợp lệ'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setImportPreview(null)}>Chọn tệp khác</button>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn btn-outline" onClick={() => setShowImport(false)}>Đóng</button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={importing || importPreview.validRows === 0}
                      onClick={handleCommitImport}
                    >
                      {importing ? 'Đang nhập...' : `Xác nhận nhập ${importPreview.validRows} câu hỏi`}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
