import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';
import ExamWizardModal from '../../components/certbank/ExamWizardModal';
import { formatScore10 } from '../../utils/scoreFormat';

const STATUS_BADGE = {
  DRAFT: { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
  REVIEW: { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  PUBLISHED: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  CLOSED: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
};

const TYPE_BADGE = {
  PRACTICE: { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', label: 'Luyện tập' },
  MOCK: { bg: '#f0f7ff', color: '#165996', border: '#bae0fd', label: 'Thi thử' },
};

export default function CertExamsManagePage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  // 4-Step Exam Wizard Modal (Create / Edit)
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingExam, setEditingExam] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/certbank/exams');
      setExams(res.data.exams || []);
      setSubjects(res.data.subjects || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách đề.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingExam(null);
    setWizardOpen(true);
  };

  const openEdit = (exam) => {
    setEditingExam(exam);
    setWizardOpen(true);
  };

  const handleDelete = async (exam) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa đề "${exam.title}"? Toàn bộ lượt làm bài liên quan cũng sẽ bị xóa.`,
      'Xóa đề'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/certbank/exams/${exam.id}`);
      toast.success(res.data.message || 'Đã xóa đề thành công!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa đề.');
    }
  };

  const handleQuickStatus = async (exam, status) => {
    try {
      const res = await api.patch(`/api/web/certbank/exams/${exam.id}/status`, { status });
      toast.success(res.data.message || 'Đã cập nhật trạng thái!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật trạng thái.');
    }
  };

  const filtered = exams.filter((e) => {
    if (statusFilter && e.status !== statusFilter) return false;
    const eType = e.examType === 'PRACTICE' ? 'PRACTICE' : 'MOCK';
    if (typeFilter && eType !== typeFilter) return false;
    if (search.trim()) {
      const kw = search.trim().toLowerCase();
      return (
        (e.title || '').toLowerCase().includes(kw) ||
        (e.examCode || '').toLowerCase().includes(kw) ||
        (e.certificate || '').toLowerCase().includes(kw) ||
        (e.subjectName || '').toLowerCase().includes(kw)
      );
    }
    return true;
  });

  const Layout = isAdmin ? AdminLayout : InstructorLayout;

  return (
    <Layout title="Quản lý Đề Luyện tập & Thi thử">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, color: '#111111' }}>
            <i className="fa-solid fa-file-signature" style={{ color: '#2b84d8', marginRight: 8 }} />
            Quản lý Đề Luyện tập & Thi thử
          </h2>
          <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 14 }}>
            Thiết lập đề chương trình Tin học cơ bản trên thang điểm 10 chuẩn (Lý thuyết & Thực hành chấm tự động).
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/certbank/questions" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
            <i className="fa-solid fa-layer-group" /> Ngân hàng Câu hỏi
          </Link>
          <Link to="/certbank/practical-tasks" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
            <i className="fa-solid fa-laptop-code" /> Ngân hàng Thực hành
          </Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <i className="fa-solid fa-plus" /> Tạo đề mới
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên đề, mã đề, chương trình học, môn học..."
          style={{ flex: '1 1 260px', padding: '9px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          style={{ padding: '9px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14, minWidth: 160 }}
        >
          <option value="">Tất cả loại đề</option>
          <option value="PRACTICE">Luyện tập</option>
          <option value="MOCK">Thi thử</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '9px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14, minWidth: 170 }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="DRAFT">Bản nháp</option>
          <option value="REVIEW">Chờ duyệt</option>
          <option value="PUBLISHED">Đã xuất bản</option>
          <option value="CLOSED">Đã đóng</option>
        </select>
      </div>

      {/* Table */}
      <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 920, textAlign: 'left', fontSize: 14 }}>
          <thead style={{ background: '#f0f7ff', borderBottom: '1px solid #e5e7eb' }}>
            <tr>
              <th style={{ padding: '12px 16px' }}>Đề & Chương trình học</th>
              <th style={{ padding: '12px 14px' }}>Loại / Hình thức</th>
              <th style={{ padding: '12px 14px' }}>Cấu trúc (Thang 10)</th>
              <th style={{ padding: '12px 14px' }}>Thời lượng / Điểm đạt</th>
              <th style={{ padding: '12px 14px' }}>Lượt làm</th>
              <th style={{ padding: '12px 14px' }}>Trạng thái</th>
              <th style={{ padding: '12px 16px', textAlign: 'right' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ padding: 36, textAlign: 'center', color: '#64748b' }}>
                  <i className="fa-solid fa-spinner fa-spin" /> Đang tải dữ liệu...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: 36, textAlign: 'center', color: '#64748b' }}>
                  Chưa có đề nào phù hợp. Hãy bấm &ldquo;Tạo đề mới&rdquo; để bắt đầu.
                </td>
              </tr>
            ) : (
              filtered.map((exam) => {
                const badge = STATUS_BADGE[exam.status] || STATUS_BADGE.DRAFT;
                const typeBadge = TYPE_BADGE[exam.examType === 'PRACTICE' ? 'PRACTICE' : 'MOCK'];
                return (
                  <tr key={exam.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{exam.title}</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>
                        {exam.examCode && <span style={{ fontWeight: 700, marginRight: 6 }}>[{exam.examCode}]</span>}
                        {exam.certificate || 'Tin học cơ bản'}
                        {exam.subjectName ? ` • ${exam.subjectName}` : ''}
                        {exam.createdByName ? ` • GV: ${exam.createdByName}` : ''}
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 9px',
                          borderRadius: 999,
                          fontSize: 11.5,
                          fontWeight: 700,
                          background: typeBadge.bg,
                          color: typeBadge.color,
                          border: `1px solid ${typeBadge.border}`,
                        }}
                      >
                        {typeBadge.label}
                      </span>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{exam.formatLabel}</div>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      {!exam.practiceOnly && (
                        <div>
                          <i className="fa-solid fa-list-check" style={{ color: '#2563eb', marginRight: 5 }} />
                          {exam.questionCount} câu ({formatScore10(exam.effectiveMcqTotal)} đ)
                        </div>
                      )}
                      {!exam.theoryOnly && (
                        <div>
                          <i className="fa-solid fa-laptop-code" style={{ color: '#7c3aed', marginRight: 5 }} />
                          {exam.taskCount} bài TH ({formatScore10(exam.practicalTotalScore)} đ)
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <div>
                        {exam.enableTimeLimit === false ? (
                          <span style={{ color: '#64748b' }}>Không giới hạn</span>
                        ) : (
                          <><b>{exam.durationMinutes}</b> phút</>
                        )}
                      </div>
                      <div style={{ color: '#1d6fb8', fontWeight: 600, marginTop: 2 }}>
                        {exam.passScore !== null && exam.passScore !== undefined
                          ? `Điểm đạt: ${formatScore10(exam.passScore)} / 10 đ`
                          : 'Không yêu cầu điểm đạt'}
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <Link
                        to={`/certbank/exams/${exam.id}/results`}
                        style={{ color: '#2b84d8', fontWeight: 700, textDecoration: 'none' }}
                      >
                        {exam.attemptCount || 0} lượt
                      </Link>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '4px 10px',
                          borderRadius: 20,
                          fontSize: 12,
                          fontWeight: 700,
                          background: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                        }}
                      >
                        {exam.statusLabel}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <Link
                          to={`/certbank/exams/${exam.id}/builder`}
                          className="btn btn-outline btn-sm"
                          style={{ textDecoration: 'none' }}
                          title="Cấu trúc đề"
                        >
                          <i className="fa-solid fa-sliders" /> Cấu trúc
                        </Link>
                        <Link
                          to={`/certbank/exams/${exam.id}/results`}
                          className="btn btn-outline btn-sm"
                          style={{ textDecoration: 'none' }}
                          title="Xem kết quả"
                        >
                          <i className="fa-solid fa-chart-bar" />
                        </Link>
                        {exam.canModify && (
                          <>
                            {exam.status !== 'PUBLISHED' && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => handleQuickStatus(exam, 'PUBLISHED')}
                                title="Xuất bản ngay"
                              >
                                <i className="fa-solid fa-globe" />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => openEdit(exam)}
                              title="Chỉnh sửa (Wizard 4 bước)"
                            >
                              <i className="fa-solid fa-pen" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: '#ef4444', borderColor: '#fecaca' }}
                              onClick={() => handleDelete(exam)}
                              title="Xóa"
                            >
                              <i className="fa-solid fa-trash" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 4-Step Exam Wizard Modal */}
      <ExamWizardModal
        open={wizardOpen}
        initialExam={editingExam}
        subjects={subjects}
        isAdmin={isAdmin}
        onClose={() => setWizardOpen(false)}
        onSaved={loadData}
      />
    </Layout>
  );
}
