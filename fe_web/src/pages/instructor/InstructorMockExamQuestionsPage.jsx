import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

const DIFF_BADGE = {
  1: { label: 'Dễ', bg: '#f0f9ff', color: '#0369a1' },
  2: { label: 'Trung bình', bg: '#fffbeb', color: '#b45309' },
  3: { label: 'Khó', bg: '#fee2e2', color: '#991b1b' },
};

const EMPTY_Q = {
  questionText: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctAnswer: 'A',
  difficulty: 1,
  explanation: '',
};

export default function InstructorMockExamQuestionsPage() {
  const { id } = useParams();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);

  const [search, setSearch] = useState('');
  const [diffFilter, setDiffFilter] = useState('');

  // Add Question Modal
  const [addOpen, setAddOpen] = useState(false);
  const [qForm, setQForm] = useState(EMPTY_Q);
  const [savingQ, setSavingQ] = useState(false);

  // Import Excel Modal
  const [importOpen, setImportOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [committing, setCommitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/web/instructor/mock-exams/${id}/questions`);
      setExam(res.data?.exam || null);
      setQuestions(res.data?.questions || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách câu hỏi của đề thi.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      if (diffFilter && String(item.difficulty || 1) !== diffFilter) return false;
      if (q) {
        const hay = `${item.questionText || ''} ${item.optionA || ''} ${item.optionB || ''} ${item.optionC || ''} ${item.optionD || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [questions, search, diffFilter]);

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (!qForm.questionText.trim() || !qForm.optionA.trim() || !qForm.optionB.trim()) {
      toast.warning('Vui lòng nhập nội dung câu hỏi, đáp án A và đáp án B.');
      return;
    }
    setSavingQ(true);
    try {
      const res = await api.post(`/api/web/instructor/mock-exams/${id}/questions`, {
        questionText: qForm.questionText.trim(),
        optionA: qForm.optionA.trim(),
        optionB: qForm.optionB.trim(),
        optionC: qForm.optionC.trim(),
        optionD: qForm.optionD.trim(),
        correctAnswer: qForm.correctAnswer,
        difficulty: Number(qForm.difficulty) || 1,
        explanation: qForm.explanation.trim(),
      });
      toast.success(res.data?.message || 'Đã thêm câu hỏi thành công!');
      setQForm(EMPTY_Q);
      setAddOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thêm câu hỏi.');
    } finally {
      setSavingQ(false);
    }
  };

  const handleDeleteQuestion = async (qItem, index) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa câu hỏi #${index + 1}?`,
      'Xóa câu hỏi'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/instructor/mock-exams/questions/${qItem.id}`);
      toast.success(res.data?.message || 'Đã xóa câu hỏi!');
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa câu hỏi.');
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get(`/api/web/instructor/mock-exams/${id}/questions/template`, { responseType: 'blob' });
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Mau_Import_Cau_Hoi_Thi_Thu.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Đã tải file mẫu Excel!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải file mẫu Excel.');
    }
  };

  const handlePreviewImport = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.warning('Vui lòng chọn file Excel (.xlsx) trước khi xem trước.');
      return;
    }
    setPreviewLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const res = await api.post(`/api/web/instructor/mock-exams/${id}/questions/import/preview`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreviewData(res.data?.preview || null);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể đọc file Excel. Vui lòng kiểm tra định dạng mẫu.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCommitImport = async () => {
    if (!previewData || !previewData.validRows) {
      toast.warning('Không có dòng hợp lệ nào để nhập.');
      return;
    }
    setCommitting(true);
    try {
      const res = await api.post(`/api/web/instructor/mock-exams/${id}/questions/import/commit`);
      toast.success(res.data?.message || `Đã nhập thành công ${res.data?.importedCount ?? 0} câu hỏi!`);
      setImportOpen(false);
      setSelectedFile(null);
      setPreviewData(null);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu câu hỏi từ Excel.');
    } finally {
      setCommitting(false);
    }
  };

  const openImportModal = () => {
    setSelectedFile(null);
    setPreviewData(null);
    setImportOpen(true);
  };

  return (
    <InstructorLayout title={exam ? `Câu hỏi: ${exam.title}` : 'Quản lý Câu hỏi Đề thi'}>
      <div className="page-title-wrap">
        <div>
          <div style={{ marginBottom: 6 }}>
            <Link to="/instructor/mock-exams" style={{ fontSize: '0.84rem', color: '#0284c7', textDecoration: 'none', fontWeight: 600 }}>
              <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} />
              Quay lại danh sách Đề thi thử
            </Link>
          </div>
          <h1>{exam ? exam.title : 'Đang tải đề thi...'}</h1>
          {exam && (
            <p>
              Phân loại: <b>{exam.type || 'Đề thi thử'}</b> • Danh mục: <b>{exam.category || '--'}</b> • Thời lượng:{' '}
              <b>{exam.durationMinutes ?? 60} phút</b> • Tổng câu hỏi: <b>{questions.length}</b>
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm btn-outline" onClick={handleDownloadTemplate}>
            <i className="fa-solid fa-file-arrow-down" /> Tải mẫu Excel
          </button>
          <button type="button" className="btn btn-sm btn-outline" onClick={openImportModal}>
            <i className="fa-solid fa-file-excel" /> Import Excel
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              setQForm(EMPTY_Q);
              setAddOpen(true);
            }}
          >
            <i className="fa-solid fa-plus" /> Thêm câu hỏi
          </button>
        </div>
      </div>

      {/* Filter */}
      <div className="filter-bar">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm kiếm nội dung câu hỏi, đáp án..."
          style={{ width: 320 }}
        />
        <select value={diffFilter} onChange={(e) => setDiffFilter(e.target.value)}>
          <option value="">Tất cả độ khó</option>
          <option value="1">Dễ</option>
          <option value="2">Trung bình</option>
          <option value="3">Khó</option>
        </select>
      </div>

      {/* Questions List */}
      {loading ? (
        <div className="admin-card">
          <div className="admin-card-body" style={{ textAlign: 'center', padding: 36, color: 'var(--muted)' }}>
            Đang tải danh sách câu hỏi...
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="admin-card">
          <div className="admin-card-body" style={{ textAlign: 'center', padding: 36, color: 'var(--muted)' }}>
            Chưa có câu hỏi nào trong đề thi này. Bấm <b>Thêm câu hỏi</b> hoặc <b>Import Excel</b> để bổ sung.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((q, idx) => {
            const diff = DIFF_BADGE[q.difficulty] || DIFF_BADGE[1];
            const options = [
              { key: 'A', val: q.optionA },
              { key: 'B', val: q.optionB },
              { key: 'C', val: q.optionC },
              { key: 'D', val: q.optionD },
            ].filter((o) => o.val !== null && o.val !== undefined && String(o.val).trim() !== '');

            return (
              <div key={q.id} className="admin-card">
                <div className="admin-card-body" style={{ padding: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0284c7', background: '#e0f2fe', padding: '2px 10px', borderRadius: 99 }}>
                        Câu #{idx + 1}
                      </span>
                      <span className="badge-status" style={{ background: diff.bg, color: diff.color }}>
                        {q.difficultyLabel || diff.label}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                        Đáp án đúng: <b style={{ color: '#059669' }}>{q.correctAnswer}</b>
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn-action danger"
                      title="Xóa câu hỏi"
                      onClick={() => handleDeleteQuestion(q, idx)}
                    >
                      <i className="fa-solid fa-trash" />
                    </button>
                  </div>

                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--ink)', marginBottom: 12, whiteSpace: 'pre-wrap' }}>
                    {q.questionText}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 }}>
                    {options.map((opt) => {
                      const isCorrect = String(q.correctAnswer || '').toUpperCase() === opt.key;
                      return (
                        <div
                          key={opt.key}
                          style={{
                            padding: '8px 12px',
                            borderRadius: 8,
                            border: isCorrect ? '1px solid #10b981' : '1px solid var(--line)',
                            background: isCorrect ? '#ecfdf5' : '#f8fafc',
                            color: isCorrect ? '#065f46' : '#334155',
                            fontSize: '0.86rem',
                            display: 'flex',
                            gap: 8,
                            alignItems: 'flex-start',
                          }}
                        >
                          <b style={{ flexShrink: 0 }}>{opt.key}.</b>
                          <span style={{ flex: 1 }}>{opt.val}</span>
                          {isCorrect && <i className="fa-solid fa-circle-check" style={{ color: '#10b981', marginTop: 2 }} />}
                        </div>
                      );
                    })}
                  </div>

                  {q.explanation && (
                    <div style={{ marginTop: 10, padding: '8px 12px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, fontSize: '0.82rem', color: '#92400e' }}>
                      <b><i className="fa-solid fa-lightbulb" style={{ marginRight: 6 }} />Giải thích:</b> {q.explanation}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Question Modal */}
      {addOpen && (
        <div className="admin-modal open" style={{ display: 'flex' }} onClick={() => setAddOpen(false)}>
          <div className="admin-modal-dialog" style={{ maxWidth: 680, width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h3>
                <i className="fa-solid fa-plus-circle" style={{ color: 'var(--primary)', marginRight: 8 }} />
                Thêm câu hỏi trắc nghiệm mới
              </h3>
              <button type="button" className="btn-action" onClick={() => setAddOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleAddQuestion}>
              <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '72vh', overflowY: 'auto' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Nội dung câu hỏi *</label>
                  <textarea
                    rows={3}
                    required
                    value={qForm.questionText}
                    onChange={(e) => setQForm({ ...qForm, questionText: e.target.value })}
                    placeholder="Nhập nội dung câu hỏi..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Đáp án A *</label>
                    <input
                      type="text"
                      required
                      value={qForm.optionA}
                      onChange={(e) => setQForm({ ...qForm, optionA: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Đáp án B *</label>
                    <input
                      type="text"
                      required
                      value={qForm.optionB}
                      onChange={(e) => setQForm({ ...qForm, optionB: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Đáp án C</label>
                    <input
                      type="text"
                      value={qForm.optionC}
                      onChange={(e) => setQForm({ ...qForm, optionC: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Đáp án D</label>
                    <input
                      type="text"
                      value={qForm.optionD}
                      onChange={(e) => setQForm({ ...qForm, optionD: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Đáp án đúng *</label>
                    <select
                      value={qForm.correctAnswer}
                      onChange={(e) => setQForm({ ...qForm, correctAnswer: e.target.value })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    >
                      <option value="A">Đáp án A</option>
                      <option value="B">Đáp án B</option>
                      <option value="C">Đáp án C</option>
                      <option value="D">Đáp án D</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Độ khó</label>
                    <select
                      value={qForm.difficulty}
                      onChange={(e) => setQForm({ ...qForm, difficulty: Number(e.target.value) })}
                      style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                    >
                      <option value={1}>Dễ</option>
                      <option value={2}>Trung bình</option>
                      <option value={3}>Khó</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>Giải thích đáp án (tùy chọn)</label>
                  <textarea
                    rows={2}
                    value={qForm.explanation}
                    onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
                    placeholder="Giải thích lý do chọn đáp án đúng..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ padding: '14px 22px', background: '#f0f7ff', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setAddOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={savingQ}>
                  {savingQ ? 'Đang lưu...' : 'Thêm câu hỏi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Excel Modal */}
      {importOpen && (
        <div className="admin-modal open" style={{ display: 'flex' }} onClick={() => setImportOpen(false)}>
          <div className="admin-modal-dialog" style={{ maxWidth: 920, width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h3>
                <i className="fa-solid fa-file-excel" style={{ color: '#059669', marginRight: 8 }} />
                Import câu hỏi từ file Excel (.xlsx)
              </h3>
              <button type="button" className="btn-action" onClick={() => setImportOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14, maxHeight: '75vh', overflowY: 'auto' }}>
              <form onSubmit={handlePreviewImport} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: 14, background: '#f8fafc', borderRadius: 10, border: '1px solid var(--line)' }}>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => {
                    setSelectedFile(e.target.files?.[0] || null);
                    setPreviewData(null);
                  }}
                  style={{ flex: 1, minWidth: 220 }}
                />
                <button type="button" className="btn btn-sm btn-outline" onClick={handleDownloadTemplate}>
                  <i className="fa-solid fa-download" /> Tải file mẫu
                </button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={previewLoading || !selectedFile}>
                  <i className="fa-solid fa-magnifying-glass" /> {previewLoading ? 'Đang phân tích...' : 'Xem trước dữ liệu'}
                </button>
              </form>

              {previewData && (
                <div>
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 12, fontSize: '0.86rem' }}>
                    <span>Tệp: <b>{previewData.fileName}</b></span>
                    <span>Tổng dòng: <b>{previewData.totalRows}</b></span>
                    <span style={{ color: '#059669' }}>Hợp lệ: <b>{previewData.validRows}</b></span>
                    <span style={{ color: '#dc2626' }}>Lỗi: <b>{previewData.errorRows}</b></span>
                  </div>

                  <div className="data-table-wrap" style={{ maxHeight: 360, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 8 }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Dòng</th>
                          <th>Nội dung câu hỏi</th>
                          <th>Đáp án đúng</th>
                          <th>Độ khó</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(previewData.rows || []).map((r, i) => (
                          <tr key={i} style={{ background: r.hasError ? '#fef2f2' : 'transparent' }}>
                            <td>{r.rowNum}</td>
                            <td style={{ maxWidth: 360 }}>
                              <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{r.content}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                                A: {r.optionA} | B: {r.optionB}
                                {r.optionC ? ` | C: ${r.optionC}` : ''}
                                {r.optionD ? ` | D: ${r.optionD}` : ''}
                              </div>
                            </td>
                            <td><b>{r.answer}</b></td>
                            <td>{r.difficultyStr || 'Dễ'}</td>
                            <td>
                              {r.hasError ? (
                                <span style={{ color: '#dc2626', fontSize: '0.8rem', fontWeight: 600 }}>{r.error}</span>
                              ) : (
                                <span className="badge-status active">Hợp lệ</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div style={{ padding: '14px 22px', background: '#f0f7ff', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-sm btn-outline" onClick={() => setImportOpen(false)}>Đóng</button>
              {previewData && previewData.validRows > 0 && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={committing}
                  onClick={handleCommitImport}
                >
                  <i className="fa-solid fa-file-import" />{' '}
                  {committing ? 'Đang nhập...' : `Xác nhận Import (${previewData.validRows} câu hợp lệ)`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </InstructorLayout>
  );
}
