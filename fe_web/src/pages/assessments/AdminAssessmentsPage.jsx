import React, { useEffect, useState, useCallback } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import api from '../../api/client';
import AdminLayout from '../../layouts/AdminLayout';
import { useToast } from '../../context/ToastContext';
import './AssessmentStyles.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function AdminAssessmentsPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ subjects: [] });
  const [data, setData] = useState({
    kpis: {},
    assessments: [],
    instructors: [],
    statsBySubject: [],
    statsByCourse: [],
    statsByInstructor: [],
  });
  const [filters, setFilters] = useState({
    instructorId: '',
    subjectId: '',
    difficulty: '',
    status: '',
    keyword: '',
  });
  const [statsTab, setStatsTab] = useState('subject');
  const [detailModal, setDetailModal] = useState(null);
  const [hideTarget, setHideTarget] = useState(null);
  const [hideReason, setHideReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.instructorId) params.instructorId = filters.instructorId;
      if (filters.subjectId) params.subjectId = filters.subjectId;
      if (filters.difficulty) params.difficulty = filters.difficulty;
      if (filters.status) params.status = filters.status;
      if (filters.keyword.trim()) params.keyword = filters.keyword.trim();

      const [ovRes, metaRes] = await Promise.all([
        api.get('/api/assessments/admin/overview', { params }),
        api.get('/api/assessments/meta'),
      ]);
      if (ovRes.data?.success) setData(ovRes.data);
      if (metaRes.data?.success) setMeta(metaRes.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải dữ liệu quản trị đánh giá năng lực.');
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/api/assessments/admin/${id}`);
      if (res.data?.success) setDetailModal(res.data.assessment);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải chi tiết bài đánh giá.');
    }
  };

  const handleVisibility = async (id, action, reason = '') => {
    try {
      const res = await api.post(`/api/assessments/admin/${id}/visibility`, { action, reason });
      toast.success(res.data?.message || 'Đã cập nhật trạng thái.');
      setHideTarget(null);
      setHideReason('');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Thao tác thất bại.');
    }
  };

  const handleExport = () => {
    window.open('/api/assessments/admin/export', '_blank');
  };

  const currentStatsList =
    statsTab === 'subject'
      ? data.statsBySubject
      : statsTab === 'course'
        ? data.statsByCourse
        : data.statsByInstructor;

  const chartData = {
    labels: (currentStatsList || []).slice(0, 8).map((s) => s.name),
    datasets: [
      {
        label: 'Điểm TB (Thang 10)',
        data: (currentStatsList || []).slice(0, 8).map((s) => s.avgScore),
        backgroundColor: 'rgba(43, 132, 216, 0.78)',
        borderRadius: 6,
      },
      {
        label: 'Lượt làm bài',
        data: (currentStatsList || []).slice(0, 8).map((s) => s.attempts),
        backgroundColor: 'rgba(37, 99, 235, 0.72)',
        borderRadius: 6,
      },
    ],
  };

  const kpis = data.kpis || {};

  return (
    <AdminLayout title="Quản lý Đánh giá năng lực toàn hệ thống">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
            Quản lý Đánh giá năng lực
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#64748b' }}>
            Giám sát toàn bộ bài đánh giá của giảng viên, thống kê kết quả và kiểm duyệt hiển thị (Admin không chỉnh sửa trực tiếp nội dung bài của giảng viên).
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleExport} style={{ borderRadius: 10 }}>
          <i className="fa-solid fa-file-excel" /> Xuất báo cáo Excel
        </button>
      </div>

      {/* 6 KPI Cards */}
      <div className="ca-kpi-grid">
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-clipboard-check" style={{ color: '#2b84d8' }} /> Tổng số bài đánh giá</span>
          <span className="ca-kpi-value">{kpis.totalAssessments ?? 0}</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-list-ol" style={{ color: '#2563eb' }} /> Tổng số lượt làm bài</span>
          <span className="ca-kpi-value">{kpis.totalAttempts ?? 0}</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-user-graduate" style={{ color: '#0d9488' }} /> Học viên tham gia</span>
          <span className="ca-kpi-value">{kpis.totalStudents ?? 0}</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-star" style={{ color: '#eab308' }} /> Điểm TB toàn hệ thống</span>
          <span className="ca-kpi-value">{Number(kpis.averageScore || 0).toFixed(2)} / 10</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-circle-check" style={{ color: '#16a34a' }} /> Tỷ lệ đạt</span>
          <span className="ca-kpi-value" style={{ color: '#16a34a' }}>{kpis.passRate ?? 0}%</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-circle-xmark" style={{ color: '#dc2626' }} /> Tỷ lệ chưa đạt</span>
          <span className="ca-kpi-value" style={{ color: '#dc2626' }}>{kpis.failRate ?? 0}%</span>
        </div>
      </div>

      {/* Filters */}
      <div className="ca-panel">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
          <input
            type="text"
            className="form-control"
            placeholder="Tìm tên bài đánh giá, giảng viên..."
            value={filters.keyword}
            onChange={(e) => setFilters((f) => ({ ...f, keyword: e.target.value }))}
          />
          <select
            className="form-control"
            value={filters.instructorId}
            onChange={(e) => setFilters((f) => ({ ...f, instructorId: e.target.value }))}
          >
            <option value="">Tất cả giảng viên</option>
            {(data.instructors || []).map((ins) => (
              <option key={ins.id} value={ins.id}>{ins.name}</option>
            ))}
          </select>
          <select
            className="form-control"
            value={filters.subjectId}
            onChange={(e) => setFilters((f) => ({ ...f, subjectId: e.target.value }))}
          >
            <option value="">Tất cả chủ đề</option>
            {(meta.subjects || []).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            className="form-control"
            value={filters.difficulty}
            onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}
          >
            <option value="">Tất cả độ khó</option>
            <option value="EASY">Cơ bản</option>
            <option value="MEDIUM">Trung bình</option>
            <option value="HARD">Nâng cao</option>
          </select>
          <select
            className="form-control"
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="PUBLISHED">Đang xuất bản</option>
            <option value="DRAFT">Bản nháp</option>
            <option value="CLOSED">Đã đóng</option>
            <option value="HIDDEN">Đã ẩn (vi phạm)</option>
          </select>
        </div>
      </div>

      {/* Assessments Table */}
      <div className="ca-panel">
        <h3 style={{ margin: '0 0 14px', fontSize: '1.05rem', fontWeight: 700 }}>
          Danh sách bài đánh giá ({(data.assessments || []).length})
        </h3>
        {loading ? (
          <div style={{ display: 'grid', gap: 10 }}>
            {[1, 2, 3].map((i) => <div key={i} className="ca-skeleton" style={{ height: 48 }} />)}
          </div>
        ) : (data.assessments || []).length === 0 ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
            Không có bài đánh giá nào phù hợp bộ lọc.
          </div>
        ) : (
          <div className="ca-table-wrap">
            <table className="ca-table">
              <thead>
                <tr>
                  <th>Tên bài đánh giá</th>
                  <th>Giảng viên</th>
                  <th>Chủ đề</th>
                  <th>Độ khó</th>
                  <th>Câu hỏi / Thời gian</th>
                  <th>Lượt làm / TB</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {data.assessments.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{a.title}</div>
                      {a.courseTitle && <div style={{ fontSize: 12, color: '#64748b' }}>Khóa học: {a.courseTitle}</div>}
                      {a.hiddenByAdmin && a.adminHiddenReason && (
                        <div style={{ fontSize: 12, color: '#dc2626', marginTop: 2 }}>
                          Lý do ẩn: {a.adminHiddenReason}
                        </div>
                      )}
                    </td>
                    <td>{a.createdByName || 'Hệ thống'}</td>
                    <td><span className="ca-badge ca-badge-orange">{a.subjectName}</span></td>
                    <td><span className="ca-badge ca-badge-slate">{a.difficultyLabel}</span></td>
                    <td>{a.questionCount} câu · {a.durationMinutes} phút</td>
                    <td>
                      <strong>{a.attemptCount}</strong> lượt · <strong>{Number(a.avgScore || 0).toFixed(2)}</strong>/10
                      <div style={{ fontSize: 11.5, color: '#16a34a' }}>Đạt: {a.passRate}%</div>
                    </td>
                    <td>
                      <span className={`ca-badge ${
                        a.hiddenByAdmin || a.status === 'HIDDEN'
                          ? 'ca-badge-red'
                          : a.status === 'PUBLISHED'
                            ? 'ca-badge-green'
                            : 'ca-badge-slate'
                      }`}>
                        {a.statusLabel}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openDetail(a.id)} style={{ marginRight: 6 }}>
                        <i className="fa-regular fa-eye" /> Chi tiết
                      </button>
                      {a.hiddenByAdmin || a.status === 'HIDDEN' ? (
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handleVisibility(a.id, 'RESTORE')}>
                          <i className="fa-solid fa-rotate-left" /> Khôi phục
                        </button>
                      ) : (
                        <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626', borderColor: '#fecaca' }} onClick={() => setHideTarget(a)}>
                          <i className="fa-solid fa-eye-slash" /> Ẩn vi phạm
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* System Statistics Panel */}
      <div className="ca-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Thống kê kết quả đánh giá</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            {[
              { key: 'subject', label: 'Theo chủ đề' },
              { key: 'course', label: 'Theo khóa học' },
              { key: 'instructor', label: 'Theo giảng viên' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                className={`ca-tab ${statsTab === t.key ? 'active' : ''}`}
                onClick={() => setStatsTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        {(currentStatsList || []).length === 0 ? (
          <div style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>Chưa có dữ liệu lượt làm bài để thống kê.</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, alignItems: 'center' }}>
            <div style={{ maxHeight: 280 }}>
              <Bar data={chartData} options={{ responsive: true, maintainAspectRatio: false }} />
            </div>
            <div className="ca-table-wrap">
              <table className="ca-table">
                <thead>
                  <tr>
                    <th>Nhóm thống kê</th>
                    <th>Lượt làm</th>
                    <th>Điểm TB</th>
                    <th>Tỷ lệ đạt</th>
                  </tr>
                </thead>
                <tbody>
                  {currentStatsList.map((s) => (
                    <tr key={s.name}>
                      <td style={{ fontWeight: 600 }}>{s.name}</td>
                      <td>{s.attempts}</td>
                      <td><strong>{Number(s.avgScore || 0).toFixed(2)}</strong> / 10</td>
                      <td><span className="ca-badge ca-badge-green">{s.passRate}%</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Read-Only Detail Modal */}
      {detailModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setDetailModal(null)}>
          <div style={{ background: '#fff', borderRadius: 16, maxWidth: 700, width: '100%', maxHeight: '85vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{detailModal.title}</h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setDetailModal(null)}>Đóng</button>
            </div>
            <p style={{ color: '#475569', fontSize: 14 }}>{detailModal.description || 'Không có mô tả.'}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, margin: '14px 0' }}>
              <div className="ca-kpi-card"><span className="ca-kpi-label">Giảng viên</span><strong>{detailModal.createdByName}</strong></div>
              <div className="ca-kpi-card"><span className="ca-kpi-label">Thời gian / Điểm đạt</span><strong>{detailModal.durationMinutes} phút · ≥ {detailModal.passScore}/10</strong></div>
              <div className="ca-kpi-card"><span className="ca-kpi-label">Số câu hỏi</span><strong>{(detailModal.questions || []).length} câu</strong></div>
            </div>
            <div style={{ fontSize: 13, color: '#64748b', background: '#f0f7ff', padding: 12, borderRadius: 10, marginBottom: 12 }}>
              <i className="fa-solid fa-shield-halved" style={{ color: '#2b84d8', marginRight: 6 }} />
              Chế độ xem kiểm duyệt của Quản trị viên. Quản trị viên không chỉnh sửa trực tiếp nội dung câu hỏi do giảng viên biên soạn.
            </div>
            {(detailModal.questions || []).slice(0, 10).map((q, idx) => (
              <div key={q.id} style={{ padding: 10, borderBottom: '1px solid #f1f5f9', fontSize: 13.5 }}>
                <strong>Câu {idx + 1} ({q.typeLabel}):</strong> {q.content}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Hide Violation Modal */}
      {hideTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setHideTarget(null)}>
          <div style={{ background: '#fff', borderRadius: 16, maxWidth: 460, width: '100%', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px', color: '#dc2626' }}>Ẩn bài đánh giá vi phạm</h3>
            <p style={{ fontSize: 13.5, color: '#475569' }}>
              Bài đánh giá <strong>{hideTarget.title}</strong> sẽ bị ẩn khỏi danh sách của học viên.
            </p>
            <textarea
              rows={3}
              className="form-control"
              placeholder="Nhập lý do ẩn bài đánh giá..."
              value={hideReason}
              onChange={(e) => setHideReason(e.target.value)}
              style={{ width: '100%', marginBottom: 14 }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setHideTarget(null)}>Hủy</button>
              <button type="button" className="btn btn-primary btn-sm" style={{ background: '#dc2626', borderColor: '#dc2626' }} onClick={() => handleVisibility(hideTarget.id, 'HIDE', hideReason)}>
                Xác nhận ẩn
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
