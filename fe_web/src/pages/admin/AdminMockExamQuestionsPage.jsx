import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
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
  explanation: '',
  difficulty: 1,
};

export default function AdminMockExamQuestionsPage() {
  const { id } = useParams();
  const toast = useToast();
  const dialog = useDialog();

  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState('single'); // single | batch | excel
  const [form, setForm] = useState(emptyQ);
  const [batchText, setBatchText] = useState('');
  const [excelFile, setExcelFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/web/admin/mock-exams/${id}/questions`);
      setExam(res.data.exam);
      setQuestions(res.data.questions || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách câu hỏi.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const handleAddSingle = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post(`/api/web/admin/mock-exams/${id}/questions`, form);
      toast.success(res.data.message);
      setForm(emptyQ);
      fetchQuestions();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thêm câu hỏi.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post(`/api/web/admin/mock-exams/${id}/questions`, { batchText });
      toast.success(res.data.message);
      setBatchText('');
      fetchQuestions();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể phân tích văn bản.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportExcel = async (e) => {
    e.preventDefault();
    if (!excelFile) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('file', excelFile);
      const res = await api.post(`/api/web/admin/mock-exams/${id}/questions/import-excel`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data.message);
      setExcelFile(null);
      fetchQuestions();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi import Excel.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (qId) => {
    const ok = await dialog.confirm('Xóa câu hỏi này khỏi đề thi?', 'Xác nhận xóa');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/mock-exams/questions/${qId}`);
      toast.success(res.data.message);
      fetchQuestions();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa câu hỏi.');
    }
  };

  return (
    <AdminLayout title={`Câu hỏi Đề thi${exam ? ` - ${exam.title}` : ''}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Link to="/admin/mock-exams" style={{ fontSize: '0.85rem', color: '#0284c7', fontWeight: 600, textDecoration: 'none' }}>
            <i className="fa-solid fa-arrow-left" /> Quay lại danh sách Đề thi
          </Link>
          <h1 style={{ margin: '6px 0 0', fontSize: '1.4rem', color: '#0c4a6e' }}>
            {exam ? exam.title : 'Quản lý Câu hỏi Đề thi'}
          </h1>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.88rem' }}>
            Tổng cộng <b>{questions.length}</b> câu hỏi · Thời gian: <b>{exam?.durationMinutes || 60}</b> phút
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <a href={`/admin/mock-exams/${id}/questions/template`} className="btn btn-outline btn-sm">
            <i className="fa-solid fa-file-excel" /> Tải file Excel mẫu
          </a>
          <Link to={`/admin/mock-exams/${id}/leaderboard`} className="btn btn-primary btn-sm">
            <i className="fa-solid fa-trophy" /> Bảng xếp hạng
          </Link>
        </div>
      </div>

      {/* Add Question Panel */}
      <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 14, padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {[
            { key: 'single', label: 'Thêm từng câu', icon: 'fa-plus' },
            { key: 'batch', label: 'Dán văn bản hàng loạt', icon: 'fa-paste' },
            { key: 'excel', label: 'Import Excel (.xlsx)', icon: 'fa-file-excel' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMode(tab.key)}
              className={`btn btn-sm ${mode === tab.key ? 'btn-primary' : 'btn-outline'}`}
            >
              <i className={`fa-solid ${tab.icon}`} /> {tab.label}
            </button>
          ))}
        </div>

        {mode === 'single' && (
          <form onSubmit={handleAddSingle} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <textarea
              rows={2}
              required
              placeholder="Nội dung câu hỏi *"
              value={form.questionText}
              onChange={(e) => setForm({ ...form, questionText: e.target.value })}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input required placeholder="Đáp án A *" value={form.optionA} onChange={(e) => setForm({ ...form, optionA: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input required placeholder="Đáp án B *" value={form.optionB} onChange={(e) => setForm({ ...form, optionB: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input placeholder="Đáp án C" value={form.optionC} onChange={(e) => setForm({ ...form, optionC: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input placeholder="Đáp án D" value={form.optionD} onChange={(e) => setForm({ ...form, optionD: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: 10 }}>
              <select value={form.correctAnswer} onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                <option value="A">Đáp án đúng: A</option>
                <option value="B">Đáp án đúng: B</option>
                <option value="C">Đáp án đúng: C</option>
                <option value="D">Đáp án đúng: D</option>
              </select>
              <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: Number(e.target.value) })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                <option value={1}>Độ khó: Dễ</option>
                <option value={2}>Độ khó: Trung bình</option>
                <option value={3}>Độ khó: Khó</option>
              </select>
              <input placeholder="Giải thích đáp án (tùy chọn)" value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            </div>
            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                {saving ? 'Đang thêm...' : 'Thêm vào Đề thi'}
              </button>
            </div>
          </form>
        )}

        {mode === 'batch' && (
          <form onSubmit={handleAddBatch} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <textarea
              rows={6}
              required
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder={'Câu 1: Nội dung câu hỏi?\nA. Đáp án A\nB. Đáp án B\nC. Đáp án C\nD. Đáp án D\nĐáp án: A\nGiải thích: ...'}
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '0.84rem' }}
            />
            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                {saving ? 'Đang xử lý...' : 'Phân tích & Thêm hàng loạt'}
              </button>
            </div>
          </form>
        )}

        {mode === 'excel' && (
          <form onSubmit={handleImportExcel} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <input type="file" accept=".xlsx,.xls,.csv" required onChange={(e) => setExcelFile(e.target.files?.[0] || null)} />
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? 'Đang import...' : 'Import vào Đề thi'}
            </button>
          </form>
        )}
      </div>

      {/* Question List */}
      <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 14, padding: 20 }}>
        <h3 style={{ margin: '0 0 14px', color: '#0c4a6e' }}>Danh sách Câu hỏi ({questions.length})</h3>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 32, color: '#64748b' }}>Đang tải câu hỏi...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {questions.map((q, idx) => (
              <div key={q.id} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, color: '#0c4a6e', marginBottom: 8 }}>
                      Câu {idx + 1}: {q.questionText}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 6, fontSize: '0.86rem' }}>
                      {['A', 'B', 'C', 'D'].map((opt) => {
                        const val = q[`option${opt}`];
                        if (!val) return null;
                        const isCorrect = q.correctAnswer === opt;
                        return (
                          <div
                            key={opt}
                            style={{
                              padding: '6px 10px',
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
                    {q.explanation && (
                      <div style={{ marginTop: 8, fontSize: '0.8rem', color: '#0369a1', background: '#f0f9ff', padding: '6px 10px', borderRadius: 8 }}>
                        <b>Giải thích:</b> {q.explanation}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => handleDelete(q.id)}
                    style={{ color: '#dc2626', borderColor: '#fecaca' }}
                    title="Xóa câu hỏi"
                  >
                    <i className="fa-solid fa-trash" />
                  </button>
                </div>
              </div>
            ))}
            {questions.length === 0 && (
              <div style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>Đề thi này chưa có câu hỏi nào.</div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
