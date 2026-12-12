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

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Row action menu & detail modal
  const [openMenuId, setOpenMenuId] = useState(null);
  const [detailQuestion, setDetailQuestion] = useState(null);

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
  const [importNewSubjectName, setImportNewSubjectName] = useState('');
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
      setCurrentPage(1);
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

  useEffect(() => {
    if (openMenuId === null) return undefined;
    const handleOutside = () => setOpenMenuId(null);
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, [openMenuId]);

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

  const openDuplicate = (q) => {
    setEditingId(null);
    setForm({
      topicId: q.topicId ? String(q.topicId) : '',
      newTopicName: '',
      content: `${q.content || ''} (Bản sao)`,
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
    const isNewSubject = importTargetSubId === '__NEW__' || subjects.length === 0;
    const targetSubId = isNewSubject ? '' : (importTargetSubId || activeSubjectId);
    if (!isNewSubject && !targetSubId) {
      toast.warning('Vui lòng chọn Môn học đích trước khi phân tích tệp.');
      return;
    }
    if (isNewSubject && !importNewSubjectName.trim()) {
      toast.warning('Vui lòng nhập tên môn học mới trước khi phân tích tệp.');
      return;
    }
    if (!importFile) {
      toast.warning('Vui lòng chọn tệp để import.');
      return;
    }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      if (targetSubId) fd.append('subjectId', targetSubId);
      if (isNewSubject && importNewSubjectName.trim()) fd.append('newSubjectName', importNewSubjectName.trim());
      fd.append('directCommit', String(importDirect));
      const res = await api.post('/api/web/certbank/questions/import/preview', fd);
      if (res.data?.subjectId) {
        setImportTargetSubId(String(res.data.subjectId));
      }
      if (res.data.directCommitted) {
        toast.success(res.data.message || 'Import trực tiếp thành công!');
        setShowImport(false);
        setImportFile(null);
        setImportPreview(null);
        setImportNewSubjectName('');
        loadQuestions(res.data?.subjectId || targetSubId);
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
          <h2 style={{ margin: 0, fontSize: 22, color: '#111111' }}>
            <i className="fa-solid fa-layer-group" style={{ color: '#fb923c', marginRight: 8 }} />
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
                border: active ? '1.5px solid #fb923c' : '1px solid #cbd5e1',
                background: active ? '#ffedd5' : '#fff',
                color: active ? '#f97316' : '#334155',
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
        <div style={{ background: '#fff', padding: 14, borderRadius: 10, border: '1px solid #e5e7eb' }}>
          <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>TỔNG CÂU HỎI</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#111111' }}>{stats.totalSubjectCount}</div>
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
      <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820, textAlign: 'left', fontSize: 14 }}>
          <thead style={{ background: '#fff7ed', borderBottom: '1px solid #e5e7eb' }}>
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
              (() => {
                const startIdx = (Math.min(currentPage, Math.max(1, Math.ceil(questions.length / pageSize))) - 1) * pageSize;
                return questions.slice(startIdx, startIdx + pageSize);
              })().map((q) => (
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
                    <div style={{ fontWeight: 700, color: '#111111', marginBottom: 6 }}>{q.content}</div>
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
                  <td style={{ padding: '12px 14px', fontWeight: 800, color: '#fb923c' }}>{q.correctLetters}</td>
                  <td style={{ padding: '12px 14px', textAlign: 'right', whiteSpace: 'nowrap', position: 'relative' }}>
                    <div style={{ display: 'inline-block', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        title="Thao tác"
                        onClick={() => setOpenMenuId((prev) => (prev === q.id ? null : q.id))}
                        style={{ minWidth: 34, padding: '4px 9px' }}
                      >
                        <i className="fa-solid fa-ellipsis-vertical" />
                      </button>
                      {openMenuId === q.id && (
                        <div
                          style={{
                            position: 'absolute',
                            right: 0,
                            top: 'calc(100% + 4px)',
                            minWidth: 175,
                            background: '#fff',
                            border: '1px solid #e2e8f0',
                            borderRadius: 10,
                            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.12)',
                            zIndex: 50,
                            padding: 6,
                            textAlign: 'left',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => { setDetailQuestion(q); setOpenMenuId(null); }}
                            style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', border: 'none', background: 'transparent', borderRadius: 7, cursor: 'pointer', fontSize: 13, color: '#0f172a' }}
                          >
                            <i className="fa-regular fa-eye" style={{ width: 14, color: '#2563eb' }} /> Xem chi tiết
                          </button>
                          <button
                            type="button"
                            onClick={() => { openDuplicate(q); setOpenMenuId(null); }}
                            style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', border: 'none', background: 'transparent', borderRadius: 7, cursor: 'pointer', fontSize: 13, color: '#0f172a' }}
                          >
                            <i className="fa-regular fa-copy" style={{ width: 14, color: '#7c3aed' }} /> Nhân bản câu hỏi
                          </button>
                          {q.canModify && (
                            <>
                              <div style={{ height: 1, background: '#f1f5f9', margin: '4px 0' }} />
                              <button
                                type="button"
                                onClick={() => { openEdit(q); setOpenMenuId(null); }}
                                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', border: 'none', background: 'transparent', borderRadius: 7, cursor: 'pointer', fontSize: 13, color: '#0f172a' }}
                              >
                                <i className="fa-solid fa-pen" style={{ width: 14, color: '#ea580c' }} /> Chỉnh sửa
                              </button>
                              <button
                                type="button"
                                onClick={() => { setOpenMenuId(null); handleDelete(q); }}
                                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', border: 'none', background: 'transparent', borderRadius: 7, cursor: 'pointer', fontSize: 13, color: '#dc2626' }}
                              >
                                <i className="fa-solid fa-trash" style={{ width: 14 }} /> Xóa câu hỏi
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      {!loading && questions.length > 0 && (() => {
        const totalPages = Math.max(1, Math.ceil(questions.length / pageSize));
        const safePage = Math.min(currentPage, totalPages);
        const startItem = (safePage - 1) * pageSize + 1;
        const endItem = Math.min(safePage * pageSize, questions.length);

        const pageNumbers = [];
        for (let p = 1; p <= totalPages; p += 1) {
          if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 2) {
            pageNumbers.push(p);
          } else if (pageNumbers[pageNumbers.length - 1] !== '...') {
            pageNumbers.push('...');
          }
        }

        return (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: 14, padding: '10px 14px', background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', fontSize: 13.5 }}>
            <div style={{ color: '#475569' }}>
              Hiển thị <b>{startItem}–{endItem}</b> trong tổng số <b>{questions.length}</b> câu hỏi
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              >
                <option value={10}>10 / trang</option>
                <option value={15}>15 / trang</option>
                <option value={25}>25 / trang</option>
                <option value={50}>50 / trang</option>
              </select>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(safePage - 1)}
              >
                <i className="fa-solid fa-chevron-left" />
              </button>
              {pageNumbers.map((p, i) => (
                p === '...' ? (
                  <span key={`dots-${i}`} style={{ padding: '0 4px', color: '#64748b' }}>...</span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    className={`btn btn-sm ${p === safePage ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setCurrentPage(p)}
                  >
                    {p}
                  </button>
                )
              ))}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(safePage + 1)}
              >
                <i className="fa-solid fa-chevron-right" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Question Detail Modal */}
      {detailQuestion && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setDetailQuestion(null)}
        >
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 620, maxHeight: '88vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Chi tiết câu hỏi #{detailQuestion.id}</h3>
              <button type="button" onClick={() => setDetailQuestion(null)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, fontSize: 12.5 }}>
              <span style={{ padding: '3px 10px', borderRadius: 99, background: '#eff6ff', color: '#1d4ed8', fontWeight: 700 }}>{detailQuestion.topicName || 'Chung'}</span>
              <span style={{ padding: '3px 10px', borderRadius: 99, background: '#f1f5f9', color: '#475569', fontWeight: 700 }}>{detailQuestion.difficultyLabel}</span>
              <span style={{ padding: '3px 10px', borderRadius: 99, background: '#fff7ed', color: '#c2410c', fontWeight: 700 }}>{detailQuestion.typeLabel}</span>
            </div>
            <div style={{ fontWeight: 700, fontSize: 15.5, color: '#0f172a', marginBottom: 14, lineHeight: 1.5 }}>{detailQuestion.content}</div>
            <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
              {(detailQuestion.options || []).map((o) => (
                <div
                  key={o.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: o.isCorrect ? '1px solid #86efac' : '1px solid #e2e8f0',
                    background: o.isCorrect ? '#ecfdf5' : '#f8fafc',
                    color: o.isCorrect ? '#065f46' : '#334155',
                    fontWeight: o.isCorrect ? 700 : 400,
                    fontSize: 14,
                  }}
                >
                  {o.letter}. {o.content}
                </div>
              ))}
            </div>
            {detailQuestion.explanation && (
              <div style={{ padding: 12, borderRadius: 8, background: '#fffbeb', border: '1px solid #fde68a', fontSize: 13.5, color: '#92400e', marginBottom: 14 }}>
                <strong>Giải thích:</strong> {detailQuestion.explanation}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setDetailQuestion(null)}>Đóng</button>
              {detailQuestion.canModify && (
                <button type="button" className="btn btn-primary" onClick={() => { const q = detailQuestion; setDetailQuestion(null); openEdit(q); }}>
                  Chỉnh sửa
                </button>
              )}
            </div>
          </div>
        </div>
      )}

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
                <i className="fa-solid fa-file-import" style={{ color: '#fb923c', marginRight: 8 }} />
                {importPreview ? `Xem trước Import: ${importFileName}` : 'Import Câu hỏi từ File'}
              </h3>
              <button type="button" onClick={() => setShowImport(false)} style={{ border: 'none', background: 'none', fontSize: 22, cursor: 'pointer' }}>&times;</button>
            </div>

            {!importPreview ? (
              <form onSubmit={handleImportPreview}>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Môn học đích</label>
                  {subjects.length > 0 && (
                    <select
                      value={importTargetSubId || ''}
                      onChange={(e) => setImportTargetSubId(e.target.value)}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', marginBottom: importTargetSubId === '__NEW__' ? 8 : 0 }}
                    >
                      <option value="">-- Chọn môn học --</option>
                      {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      <option value="__NEW__">+ Nhập tên môn học mới...</option>
                    </select>
                  )}
                  {(subjects.length === 0 || importTargetSubId === '__NEW__') && (
                    <input
                      type="text"
                      value={importNewSubjectName}
                      onChange={(e) => setImportNewSubjectName(e.target.value)}
                      placeholder="Nhập tên môn học (VD: Tin học cơ bản)"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
                    />
                  )}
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
                      {(importPreview.rows || []).map((r) => {
                        const optList = [
                          { key: 'A', val: r.optionA },
                          { key: 'B', val: r.optionB },
                          { key: 'C', val: r.optionC },
                          { key: 'D', val: r.optionD },
                        ].filter((o) => o.val && o.val.trim());
                        const ansUpper = String(r.answer || '').toUpperCase();
                        const correctTexts = optList
                          .filter((o) => ansUpper.includes(o.key))
                          .map((o) => `${o.key}. ${o.val}`);
                        return (
                          <tr key={r.rowNum} style={{ borderBottom: '1px solid #f1f5f9', background: r.hasError ? '#fef2f2' : '#fff', verticalAlign: 'top' }}>
                            <td style={{ padding: 8 }}>{r.rowNum}</td>
                            <td style={{ padding: 8 }}>
                              <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: 4 }}>{r.content}</div>
                              {optList.length > 0 && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12, color: '#475569' }}>
                                  {optList.map((o) => {
                                    const isRight = ansUpper.includes(o.key);
                                    return (
                                      <div
                                        key={o.key}
                                        style={{
                                          color: isRight ? '#15803d' : '#475569',
                                          fontWeight: isRight ? 700 : 400,
                                        }}
                                      >
                                        {o.key}. {o.val} {isRight ? '✓' : ''}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: 8, minWidth: 160 }}>
                              <div style={{ fontWeight: 700, color: '#15803d', fontSize: 12.5 }}>
                                {correctTexts.length > 0 ? correctTexts.join(' | ') : (r.answer || '—')}
                              </div>
                            </td>
                            <td style={{ padding: 8 }}>{r.difficultyStr}</td>
                            <td style={{ padding: 8, color: r.hasError ? '#dc2626' : '#059669', fontWeight: 600 }}>
                              {r.hasError ? r.error : 'Hợp lệ'}
                            </td>
                          </tr>
                        );
                      })}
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
