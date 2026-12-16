import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import InstructorLayout from '../../layouts/InstructorLayout';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import './AssessmentStyles.css';

export default function InstructorAssessmentsPage() {
  const toast = useToast();
  const dialog = useDialog();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({});
  const [assessments, setAssessments] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/assessments/instructor/list');
      if (res.data?.success) {
        setStats(res.data.stats || {});
        setAssessments(res.data.assessments || []);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách bài đánh giá.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleClone = async (id) => {
    try {
      const res = await api.post(`/api/assessments/instructor/${id}/clone`);
      toast.success(res.data?.message || 'Đã sao chép bài đánh giá!');
      loadList();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể sao chép bài đánh giá.');
    }
  };

  const handlePublish = async (item) => {
    try {
      const res = await api.post(`/api/assessments/instructor/${item.id}/publish`);
      toast.success(res.data?.message || 'Đã xuất bản bài đánh giá!');
      loadList();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xuất bản bài đánh giá.');
    }
  };

  const handleHide = async (item) => {
    const ok = await dialog.confirm({
      title: 'Ẩn bài đánh giá',
      message: `Bạn có chắc chắn muốn ẩn bài đánh giá "${item.title}" khỏi danh sách của học viên?`,
      confirmText: 'Ẩn bài đánh giá',
    });
    if (!ok) return;
    try {
      const res = await api.post(`/api/assessments/instructor/${item.id}/hide`);
      toast.success(res.data?.message || 'Đã ẩn bài đánh giá.');
      loadList();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể ẩn bài đánh giá.');
    }
  };

  const handleDelete = async (item) => {
    const ok = await dialog.confirm({
      title: 'Xóa bài đánh giá',
      message: `Thao tác này sẽ xóa vĩnh viễn bài đánh giá "${item.title}" và các lượt làm bài liên quan. Tiếp tục?`,
      confirmText: 'Xóa vĩnh viễn',
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await api.delete(`/api/assessments/instructor/${item.id}`);
      toast.success(res.data?.message || 'Đã xóa bài đánh giá.');
      loadList();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bài đánh giá.');
    }
  };

  const filtered = assessments.filter((a) => {
    const matchStatus = !statusFilter || a.status === statusFilter;
    const kw = search.trim().toLowerCase();
    const matchSearch =
      !kw ||
      (a.title || '').toLowerCase().includes(kw) ||
      (a.subjectName || '').toLowerCase().includes(kw) ||
      (a.courseTitle || '').toLowerCase().includes(kw);
    return matchStatus && matchSearch;
  });

  return (
    <InstructorLayout title="Quản lý bài đánh giá năng lực">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
            Quản lý bài đánh giá
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#64748b' }}>
            Tạo mới, biên soạn câu hỏi, cấu hình và theo dõi kết quả các bài đánh giá năng lực do bạn phụ trách.
          </p>
        </div>
        <Link to="/instructor/assessments/create" className="btn btn-primary" style={{ borderRadius: 10, fontWeight: 700 }}>
          <i className="fa-solid fa-plus" /> Tạo bài đánh giá
        </Link>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="ca-kpi-grid">
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-clipboard-list" style={{ color: '#2b84d8' }} /> Tổng số bài đánh giá</span>
          <span className="ca-kpi-value">{stats.totalAssessments ?? 0}</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-globe" style={{ color: '#16a34a' }} /> Đang xuất bản</span>
          <span className="ca-kpi-value" style={{ color: '#16a34a' }}>{stats.publishedCount ?? 0}</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-file-pen" style={{ color: '#64748b' }} /> Bản nháp</span>
          <span className="ca-kpi-value">{stats.draftCount ?? 0}</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-users" style={{ color: '#2563eb' }} /> Tổng lượt làm bài</span>
          <span className="ca-kpi-value">{stats.totalAttempts ?? 0}</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-chart-simple" style={{ color: '#eab308' }} /> Điểm trung bình</span>
          <span className="ca-kpi-value">{Number(stats.averageScore || 0).toFixed(2)} / 10</span>
        </div>
        <div className="ca-kpi-card">
          <span className="ca-kpi-label"><i className="fa-solid fa-award" style={{ color: '#0d9488' }} /> Tỷ lệ học viên đạt</span>
          <span className="ca-kpi-value">{stats.passRate ?? 0}%</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="ca-panel" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text"
          className="form-control"
          style={{ flex: 1, minWidth: 240 }}
          placeholder="Tìm theo tên bài đánh giá, chủ đề hoặc khóa học..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="form-control"
          style={{ width: 200 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="PUBLISHED">Đang xuất bản</option>
          <option value="DRAFT">Bản nháp</option>
          <option value="CLOSED">Đã đóng / Ẩn</option>
          <option value="HIDDEN">Bị quản trị ẩn</option>
        </select>
      </div>

      {/* List Table */}
      <div className="ca-panel">
        {loading ? (
          <div style={{ display: 'grid', gap: 10 }}>
            {[1, 2, 3].map((i) => <div key={i} className="ca-skeleton" style={{ height: 54 }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 48, color: '#64748b' }}>
            <i className="fa-solid fa-clipboard-check" style={{ fontSize: 38, color: '#cbd5e1', marginBottom: 12 }} />
            <h4 style={{ margin: '0 0 6px', color: '#0f172a' }}>Chưa có bài đánh giá nào</h4>
            <p style={{ margin: '0 0 16px', fontSize: 13.5 }}>Hãy tạo bài đánh giá năng lực đầu tiên theo quy trình 4 bước.</p>
            <Link to="/instructor/assessments/create" className="btn btn-primary btn-sm">
              <i className="fa-solid fa-plus" /> Tạo bài đánh giá
            </Link>
          </div>
        ) : (
          <div className="ca-table-wrap">
            <table className="ca-table">
              <thead>
                <tr>
                  <th>Tên bài đánh giá</th>
                  <th>Chủ đề / Khóa học</th>
                  <th>Câu hỏi</th>
                  <th>Thời gian</th>
                  <th>Độ khó</th>
                  <th>Lượt làm</th>
                  <th>Trạng thái</th>
                  <th>Cập nhật</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.title}</div>
                      {item.hiddenByAdmin && (
                        <div style={{ fontSize: 11.5, color: '#dc2626' }}>
                          Quản trị viên đã ẩn: {item.adminHiddenReason}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="ca-badge ca-badge-orange">{item.subjectName}</span>
                      {item.courseTitle && (
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>{item.courseTitle}</div>
                      )}
                    </td>
                    <td><strong>{item.questionCount}</strong> câu</td>
                    <td>{item.durationMinutes} phút</td>
                    <td><span className="ca-badge ca-badge-slate">{item.difficultyLabel}</span></td>
                    <td>
                      <strong>{item.attemptCount}</strong> lượt
                      {item.attemptCount > 0 && (
                        <div style={{ fontSize: 11.5, color: '#475569' }}>TB: {Number(item.avgScore).toFixed(2)}/10</div>
                      )}
                    </td>
                    <td>
                      <span className={`ca-badge ${
                        item.status === 'PUBLISHED'
                          ? 'ca-badge-green'
                          : item.status === 'HIDDEN'
                            ? 'ca-badge-red'
                            : 'ca-badge-slate'
                      }`}>
                        {item.statusLabel}
                      </span>
                    </td>
                    <td style={{ fontSize: 12.5, color: '#64748b', whiteSpace: 'nowrap' }}>
                      {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString('vi-VN') : '-'}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button type="button" className="btn btn-outline btn-sm" title="Xem kết quả đánh giá" onClick={() => navigate(`/instructor/assessments/${item.id}/results`)}>
                          <i className="fa-solid fa-chart-column" />
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" title="Chỉnh sửa" onClick={() => navigate(`/instructor/assessments/${item.id}/edit`)}>
                          <i className="fa-solid fa-pen" />
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" title="Sao chép" onClick={() => handleClone(item.id)}>
                          <i className="fa-regular fa-copy" />
                        </button>
                        {item.status !== 'PUBLISHED' && !item.hiddenByAdmin ? (
                          <button type="button" className="btn btn-primary btn-sm" title="Xuất bản" onClick={() => handlePublish(item)}>
                            <i className="fa-solid fa-rocket" />
                          </button>
                        ) : !item.hiddenByAdmin ? (
                          <button type="button" className="btn btn-outline btn-sm" title="Ẩn bài đánh giá" onClick={() => handleHide(item)}>
                            <i className="fa-solid fa-eye-slash" />
                          </button>
                        ) : null}
                        <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626', borderColor: '#fecaca' }} title="Xóa" onClick={() => handleDelete(item)}>
                          <i className="fa-solid fa-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </InstructorLayout>
  );
}
