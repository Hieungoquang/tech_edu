import React, { useEffect, useState, useCallback } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

const emptyQ = {
  questionText: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctAnswer: 'A',
  category: 'Microsoft Word',
  difficulty: 1,
  explanation: '',
};

export default function AdminQuestionBankPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [questions, setQuestions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState({ totalQuestions: 0, easyCount: 0, mediumCount: 0, hardCount: 0 });
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [addMode, setAddMode] = useState('single'); // single | batch | excel
  const [form, setForm] = useState(emptyQ);
  const [batchText, setBatchText] = useState('');
  const [excelFile, setExcelFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchBank = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (categoryFilter) params.category = categoryFilter;
      if (difficultyFilter) params.difficulty = difficultyFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/api/web/admin/question-bank', { params });
      setQuestions(res.data.questions || []);
      setCategories(res.data.categories || []);
      setStats({
        totalQuestions: res.data.totalQuestions || 0,
        easyCount: res.data.easyCount || 0,
        mediumCount: res.data.mediumCount || 0,
        hardCount: res.data.hardCount || 0,
      });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải Ngân hàng câu hỏi.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, difficultyFilter, search, toast]);

  useEffect(() => {
    const t = setTimeout(fetchBank, 150);
    return () => clearTimeout(t);
  }, [fetchBank]);

  const openCreate = () => {
    setEditingId(null);
    setAddMode('single');
    setForm(emptyQ);
    setModalOpen(true);
  };

  const openEdit = (q) => {
    setEditingId(q.id);
    setAddMode('single');
    setForm({
      questionText: q.questionText || '',
      optionA: q.optionA || '',
      optionB: q.optionB || '',
      optionC: q.optionC || '',
      optionD: q.optionD || '',
      correctAnswer: q.correctAnswer || 'A',
      category: q.category || 'Microsoft Word',
      difficulty: q.difficulty || 1,
      explanation: q.explanation || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (addMode === 'batch') {
        const res = await api.post('/api/web/admin/question-bank', { batchText, category: form.category });
        toast.success(res.data.message);
        setBatchText('');
      } else if (addMode === 'excel') {
        const fd = new FormData();
        fd.append('file', excelFile);
        fd.append('defaultCategory', form.category);
        fd.append('defaultDifficulty', String(form.difficulty));
        const res = await api.post('/api/web/admin/question-bank/import-excel', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(res.data.message);
        setExcelFile(null);
      } else if (editingId) {
        const res = await api.put(`/api/web/admin/question-bank/${editingId}`, form);
        toast.success(res.data.message);
      } else {
        const res = await api.post('/api/web/admin/question-bank', form);
        toast.success(res.data.message);
      }
      setModalOpen(false);
      fetchBank();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lưu câu hỏi thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (qId) => {
    const ok = await dialog.confirm('Xóa vĩnh viễn câu hỏi này khỏi Ngân hàng?', 'Xác nhận xóa');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/question-bank/${qId}`);
      toast.success(res.data.message);
      fetchBank();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa câu hỏi.');
    }
  };

  return (
    <AdminLayout title="Ngân hàng Câu hỏi (Question Bank)">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#111111' }}>Ngân hàng Câu hỏi Trắc nghiệm</h1>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.9rem' }}>
            Kho câu hỏi dùng chung cho các đề thi thử, luyện tập và sinh đề ma trận ngẫu nhiên.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <a href="/admin/question-bank/excel-template" className="btn btn-outline">
            <i className="fa-solid fa-file-excel" /> File Excel mẫu
          </a>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <i className="fa-solid fa-plus" /> Thêm Câu hỏi
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginBottom: 20 }}>
        {[
          { label: 'Tổng câu hỏi', value: stats.totalQuestions, color: '#fb923c' },
          { label: 'Mức độ Dễ', value: stats.easyCount, color: '#16a34a' },
          { label: 'Mức độ Trung bình', value: stats.mediumCount, color: '#d97706' },
          { label: 'Mức độ Khó', value: stats.hardCount, color: '#dc2626' },
        ].map((s, idx) => (
          <div key={idx} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters & List */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 18 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Tìm kiếm nội dung câu hỏi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 220, padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          >
            <option value="">Tất cả độ khó</option>
            <option value="1">Dễ</option>
            <option value="2">Trung bình</option>
            <option value="3">Khó</option>
          </select>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải câu hỏi...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {questions.map((q) => (
              <div key={q.id} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                      <span style={{ padding: '2px 8px', borderRadius: 999, background: '#ffedd5', color: '#f97316', fontSize: '0.72rem', fontWeight: 700 }}>
                        {q.category}
                      </span>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          background: q.difficulty === 3 ? '#fee2e2' : q.difficulty === 2 ? '#fef3c7' : '#dcfce7',
                          color: q.difficulty === 3 ? '#b91c1c' : q.difficulty === 2 ? '#b45309' : '#15803d',
                        }}
                      >
                        {q.difficultyLabel}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: '#64748b' }}>#{q.id}</span>
                    </div>
                    <div style={{ fontWeight: 700, color: '#111111', marginBottom: 8 }}>{q.questionText}</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 6, fontSize: '0.84rem' }}>
                      {['A', 'B', 'C', 'D'].map((opt) => {
                        const val = q[`option${opt}`];
                        if (!val) return null;
                        const isCorrect = q.correctAnswer === opt;
                        return (
                          <div
                            key={opt}
                            style={{
                              padding: '5px 10px',
                              borderRadius: 8,
                              background: isCorrect ? '#dcfce7' : '#f8fafc',
                              border: `1px solid ${isCorrect ? '#86efac' : '#e2e8f0'}`,
                              fontWeight: isCorrect ? 700 : 400,
                              color: isCorrect ? '#166534' : '#334155',
                            }}
                          >
                            <b>{opt}.</b> {val}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(q)} title="Chỉnh sửa">
                      <i className="fa-solid fa-pen" />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDelete(q.id)} title="Xóa" style={{ color: '#dc2626', borderColor: '#fecaca' }}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {questions.length === 0 && (
              <div style={{ textAlign: 'center', padding: 32, color: '#64748b' }}>Không tìm thấy câu hỏi nào.</div>
            )}
          </div>
        )}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={() => setModalOpen(false)}
        >
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 580, maxHeight: '90vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 14px', color: '#111111' }}>
              {editingId ? 'Chỉnh sửa Câu hỏi' : 'Thêm Câu hỏi vào Ngân hàng'}
            </h3>
            {!editingId && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                <button type="button" className={`btn btn-sm ${addMode === 'single' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setAddMode('single')}>
                  Từng câu
                </button>
                <button type="button" className={`btn btn-sm ${addMode === 'batch' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setAddMode('batch')}>
                  Dán văn bản
                </button>
                <button type="button" className={`btn btn-sm ${addMode === 'excel' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setAddMode('excel')}>
                  Import Excel
                </button>
              </div>
            )}
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                  {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  <option value="Microsoft Word">Microsoft Word</option>
                  <option value="Microsoft Excel">Microsoft Excel</option>
                  <option value="PowerPoint">PowerPoint</option>
                  <option value="Lập trình">Lập trình</option>
                </select>
                <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: Number(e.target.value) })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                  <option value={1}>Độ khó: Dễ</option>
                  <option value={2}>Độ khó: Trung bình</option>
                  <option value={3}>Độ khó: Khó</option>
                </select>
              </div>

              {addMode === 'single' && (
                <>
                  <textarea rows={2} required placeholder="Nội dung câu hỏi *" value={form.questionText} onChange={(e) => setForm({ ...form, questionText: e.target.value })} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <input required placeholder="Đáp án A *" value={form.optionA} onChange={(e) => setForm({ ...form, optionA: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                    <input required placeholder="Đáp án B *" value={form.optionB} onChange={(e) => setForm({ ...form, optionB: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                    <input placeholder="Đáp án C" value={form.optionC} onChange={(e) => setForm({ ...form, optionC: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                    <input placeholder="Đáp án D" value={form.optionD} onChange={(e) => setForm({ ...form, optionD: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                  </div>
                  <select value={form.correctAnswer} onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                    <option value="A">Đáp án đúng: A</option>
                    <option value="B">Đáp án đúng: B</option>
                    <option value="C">Đáp án đúng: C</option>
                    <option value="D">Đáp án đúng: D</option>
                  </select>
                  <textarea rows={2} placeholder="Giải thích đáp án (tùy chọn)" value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                </>
              )}

              {addMode === 'batch' && (
                <textarea
                  rows={7}
                  required
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  placeholder={'Câu 1: Nội dung?\nA. Đáp án A\nB. Đáp án B\nĐáp án: A'}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '0.84rem' }}
                />
              )}

              {addMode === 'excel' && (
                <input type="file" accept=".xlsx,.xls,.csv" required onChange={(e) => setExcelFile(e.target.files?.[0] || null)} />
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Đang lưu...' : 'Lưu câu hỏi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
