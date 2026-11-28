import React, { useEffect, useState, useCallback, useMemo } from 'react';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

function formatDateTime(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ').substring(0, 16);
  return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function InstructorStudentsPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [studentRows, setStudentRows] = useState([]);

  const [search, setSearch] = useState('');
  const [courseId, setCourseId] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadData = useCallback(async (searchVal, courseVal) => {
    setLoading(true);
    try {
      const params = {};
      if (searchVal && searchVal.trim()) params.search = searchVal.trim();
      if (courseVal) params.courseId = courseVal;
      const res = await api.get('/api/web/instructor/students', { params });
      setCourses(res.data?.courses || []);
      setStudentRows(res.data?.studentRows || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách học viên.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData('', '');
  }, [loadData]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    loadData(search, courseId);
  };

  const handleCourseChange = (val) => {
    setCourseId(val);
    loadData(search, val);
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get('/api/web/instructor/students/export', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'danh_sach_hoc_vien.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Đã xuất danh sách học viên ra file CSV!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xuất file CSV.');
    } finally {
      setExporting(false);
    }
  };

  const avgProgress = useMemo(() => {
    if (!studentRows.length) return 0;
    const sum = studentRows.reduce((acc, r) => acc + (r.progressPct || 0), 0);
    return Math.round(sum / studentRows.length);
  }, [studentRows]);

  const avgScoreAll = useMemo(() => {
    const scored = studentRows.filter((r) => (r.avgScore || 0) > 0);
    if (!scored.length) return 0;
    const sum = scored.reduce((acc, r) => acc + (r.avgScore || 0), 0);
    return Math.round((sum / scored.length) * 10) / 10;
  }, [studentRows]);

  return (
    <InstructorLayout title="Theo dõi Học viên">
      <div className="page-title-wrap">
        <div>
          <h1>Theo dõi Tiến độ Học viên</h1>
          <p>Quản lý danh sách học viên ghi danh, mức độ hoàn thành bài học và kết quả kiểm tra.</p>
        </div>
        <button type="button" className="btn btn-sm btn-primary" disabled={exporting} onClick={handleExportCsv}>
          <i className="fa-solid fa-file-csv" /> {exporting ? 'Đang xuất...' : 'Xuất danh sách CSV'}
        </button>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue"><i className="fa-solid fa-users" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : studentRows.length}</h3>
            <span>Lượt ghi danh hiển thị</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon emerald"><i className="fa-solid fa-chart-line" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : `${avgProgress}%`}</h3>
            <span>Tiến độ hoàn thành TB</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon amber"><i className="fa-solid fa-award" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : (avgScoreAll > 0 ? `${avgScoreAll}/10` : '--')}</h3>
            <span>Điểm kiểm tra trung bình</span>
          </div>
        </div>
      </div>

      {/* Filter */}
      <form className="filter-bar" onSubmit={handleFilterSubmit}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo họ tên, username, email..."
          style={{ width: 280 }}
        />
        <select value={courseId} onChange={(e) => handleCourseChange(e.target.value)}>
          <option value="">Tất cả khóa học</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
        <button type="submit" className="btn btn-sm btn-primary">
          <i className="fa-solid fa-magnifying-glass" /> Tìm kiếm
        </button>
        {(search || courseId) && (
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => {
              setSearch('');
              setCourseId('');
              loadData('', '');
            }}
          >
            Đặt lại
          </button>
        )}
      </form>

      {/* Table */}
      <div className="admin-card">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Học viên</th>
                <th>Khóa học tham gia</th>
                <th>Tiến độ học tập</th>
                <th>Điểm TB bài thi</th>
                <th>Ngày đăng ký</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>Đang tải...</td></tr>
              ) : studentRows.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                    Không tìm thấy học viên nào.
                  </td>
                </tr>
              ) : (
                studentRows.map((row) => {
                  const u = row.user || {};
                  const c = row.course || {};
                  const name = u.fullName || u.userName || 'Học viên';
                  const pct = row.progressPct ?? 0;
                  return (
                    <tr key={row.enrollmentId || `${u.id}-${c.id}`}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div className="avatar-sm" style={{ width: 34, height: 34, fontSize: '0.82rem', overflow: 'hidden', flexShrink: 0 }}>
                            {u.avatarUrl ? (
                              <img src={u.avatarUrl} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              name.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div>
                            <b style={{ fontSize: '0.9rem', color: 'var(--ink)' }}>{name}</b>
                            <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>{u.email || `@${u.userName}`}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <b style={{ fontSize: '0.88rem' }}>{c.title}</b>
                        {c.category && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{c.category}</div>
                        )}
                      </td>
                      <td style={{ minWidth: 190 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
                          <span>{row.completedLessons ?? 0}/{row.totalLessons ?? 0} bài</span>
                          <b style={{ color: pct >= 80 ? '#0ea5e9' : '#0c4a6e' }}>{pct}%</b>
                        </div>
                        <div style={{ height: 7, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              background: pct >= 100 ? '#10b981' : '#0284c7',
                              borderRadius: 99,
                              transition: 'width 0.3s ease',
                            }}
                          />
                        </div>
                      </td>
                      <td>
                        {row.avgScore > 0 ? (
                          <span className="badge-status active">{row.avgScore} / 10</span>
                        ) : (
                          <span style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Chưa thi</span>
                        )}
                      </td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{formatDateTime(row.enrolledAt)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </InstructorLayout>
  );
}
