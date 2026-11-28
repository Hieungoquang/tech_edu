import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

export default function AdminDashboardPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [courseSearch, setCourseSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    api.get('/api/web/admin/dashboard')
      .then((res) => {
        if (mounted) setData(res.data);
      })
      .catch((err) => {
        toast.error(err.response?.data?.error || 'Không thể tải dữ liệu Dashboard.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [toast]);

  const kpis = data?.kpis || {};
  const recentUsers = data?.recentUsers || [];
  const recentCourses = (data?.recentCourses || []).filter((c) =>
    !courseSearch.trim() ||
    (c.title || '').toLowerCase().includes(courseSearch.toLowerCase()) ||
    (c.category || '').toLowerCase().includes(courseSearch.toLowerCase())
  );
  const categoryCounts = data?.categoryCounts || {};
  const roleDistribution = data?.roleDistribution || {};

  const categoryChartData = {
    labels: Object.keys(categoryCounts),
    datasets: [
      {
        label: 'Số khóa học',
        data: Object.values(categoryCounts),
        backgroundColor: ['#0ea5e9', '#38bdf8', '#0284c7', '#6366f1', '#10b981', '#f59e0b', '#ec4899'],
        borderRadius: 8,
      },
    ],
  };

  const roleChartData = {
    labels: ['Học viên', 'Giảng viên', 'Quản trị viên'],
    datasets: [
      {
        data: [
          roleDistribution.STUDENT || 0,
          roleDistribution.INSTRUCTOR || 0,
          roleDistribution.ADMIN || 0,
        ],
        backgroundColor: ['#38bdf8', '#6366f1', '#0c4a6e'],
        borderWidth: 0,
      },
    ],
  };

  return (
    <AdminLayout title="Bảng Điều Khiển Quản Trị">
      {/* Welcome Hero */}
      <div
        style={{
          background: '#f0f7ff',
          border: '1px solid #dbeafe',
          borderRadius: 16,
          padding: '24px 28px',
          marginBottom: 24,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: '1.5rem', color: '#0c4a6e', display: 'flex', alignItems: 'center', gap: 10 }}>
            <i className="fa-solid fa-gauge-high" style={{ color: '#0ea5e9' }} />
            Tổng quan Hệ thống TechEdu
          </h1>
          <p style={{ margin: 0, color: '#0369a1', fontSize: '0.92rem' }}>
            Theo dõi KPIs thời gian thực, quản lý người dùng, khóa học, đề thi và hoạt động cộng đồng.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/admin/accounts" className="btn btn-primary btn-sm">
            <i className="fa-solid fa-user-plus" /> Quản lý Tài khoản
          </Link>
          <Link to="/admin/courses/moderation" className="btn btn-outline btn-sm">
            <i className="fa-solid fa-book-open" /> Duyệt Khóa học
          </Link>
          <Link to="/admin/analytics" className="btn btn-outline btn-sm">
            <i className="fa-solid fa-chart-line" /> Báo cáo chi tiết
          </Link>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 48, color: '#64748b' }}>
          <i className="fa-solid fa-spinner fa-spin" /> Đang tải dữ liệu hệ thống...
        </div>
      ) : (
        <>
          {/* 6 KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 18, marginBottom: 24 }}>
            {[
              {
                label: 'Tổng Người dùng',
                value: kpis.totalUsers ?? 0,
                sub: `${kpis.studentCount ?? 0} HV · ${kpis.instructorCount ?? 0} GV · ${kpis.adminCount ?? 0} Admin`,
                icon: 'fa-users',
                bg: '#eff6ff',
                color: '#2563eb',
              },
              {
                label: 'Khóa học Hệ thống',
                value: kpis.totalCourses ?? 0,
                sub: `${kpis.activeCourseCount ?? 0} đang xuất bản · ${kpis.totalLessons ?? 0} bài giảng`,
                icon: 'fa-book-open',
                bg: '#f0f7ff',
                color: '#0ea5e9',
              },
              {
                label: 'Bộ đề Thi thử',
                value: kpis.totalExams ?? 0,
                sub: `${kpis.totalExamResults ?? 0} lượt làm bài`,
                icon: 'fa-file-signature',
                bg: '#faf5ff',
                color: '#9333ea',
              },
              {
                label: 'Ngân hàng Câu hỏi',
                value: kpis.totalQuestions ?? 0,
                sub: 'Câu hỏi trắc nghiệm sẵn sàng',
                icon: 'fa-layer-group',
                bg: '#fffbeb',
                color: '#d97706',
              },
              {
                label: 'Kho Tài liệu',
                value: kpis.totalDocuments ?? 0,
                sub: 'Tài liệu & thư mục lưu trữ',
                icon: 'fa-folder-open',
                bg: '#ecfdf5',
                color: '#059669',
              },
              {
                label: 'Thảo luận Cộng đồng',
                value: kpis.totalPosts ?? 0,
                sub: 'Bài viết trên diễn đàn',
                icon: 'fa-comments',
                bg: '#fff1f2',
                color: '#e11d48',
              },
            ].map((card, i) => (
              <div
                key={i}
                style={{
                  background: '#fff',
                  borderRadius: 14,
                  padding: 20,
                  border: '1px solid #dbeafe',
                  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.03)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: card.bg, color: card.color, display: 'grid', placeItems: 'center', fontSize: '1.2rem' }}>
                    <i className={`fa-solid ${card.icon}`} />
                  </div>
                </div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0c4a6e', lineHeight: 1.1 }}>{card.value}</div>
                <div style={{ fontSize: '0.85rem', color: '#527a9a', marginTop: 4, fontWeight: 600 }}>{card.label}</div>
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed #e2e8f0', fontSize: '0.76rem', color: '#64748b' }}>
                  {card.sub}
                </div>
              </div>
            ))}
          </div>

          {/* Charts Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, marginBottom: 24 }}>
            <div className="admin-card" style={{ background: '#fff', borderRadius: 14, padding: 20, border: '1px solid #dbeafe' }}>
              <h3 style={{ margin: '0 0 16px', fontSize: '1.05rem', color: '#0c4a6e' }}>
                <i className="fa-solid fa-chart-column" style={{ color: '#0ea5e9', marginRight: 8 }} />
                Phân bố Khóa học theo Danh mục
              </h3>
              <div style={{ height: 260 }}>
                {Object.keys(categoryCounts).length > 0 ? (
                  <Bar
                    data={categoryChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                      scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
                    }}
                  />
                ) : (
                  <p style={{ color: '#64748b', textAlign: 'center', paddingTop: 80 }}>Chưa có dữ liệu khóa học.</p>
                )}
              </div>
            </div>

            <div className="admin-card" style={{ background: '#fff', borderRadius: 14, padding: 20, border: '1px solid #dbeafe' }}>
              <h3 style={{ margin: '0 0 16px', fontSize: '1.05rem', color: '#0c4a6e' }}>
                <i className="fa-solid fa-chart-pie" style={{ color: '#6366f1', marginRight: 8 }} />
                Cơ cấu Vai trò Tài khoản
              </h3>
              <div style={{ height: 260, display: 'flex', justifyContent: 'center' }}>
                <Doughnut
                  data={roleChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom' } },
                  }}
                />
              </div>
            </div>
          </div>

          {/* Bottom Grid: Recent Courses & Recent Users */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, alignItems: 'start' }}>
            <div className="admin-card" style={{ background: '#fff', borderRadius: 14, padding: 20, border: '1px solid #dbeafe' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0c4a6e' }}>
                  <i className="fa-solid fa-book" style={{ color: '#0ea5e9', marginRight: 8 }} />
                  Khóa học Gần đây
                </h3>
                <input
                  type="text"
                  placeholder="Tìm nhanh khóa học..."
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '0.85rem', minWidth: 200 }}
                />
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                      <th style={{ padding: '10px 8px' }}>Khóa học</th>
                      <th style={{ padding: '10px 8px' }}>Danh mục</th>
                      <th style={{ padding: '10px 8px' }}>Giảng viên</th>
                      <th style={{ padding: '10px 8px', textAlign: 'center' }}>Bài học</th>
                      <th style={{ padding: '10px 8px' }}>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentCourses.map((c) => (
                      <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 8px', fontWeight: 600, color: '#0c4a6e' }}>{c.title}</td>
                        <td style={{ padding: '10px 8px' }}>{c.category}</td>
                        <td style={{ padding: '10px 8px' }}>{c.instructor || 'Admin'}</td>
                        <td style={{ padding: '10px 8px', textAlign: 'center' }}>{c.totalLessons ?? 0}</td>
                        <td style={{ padding: '10px 8px' }}>
                          <span
                            style={{
                              padding: '3px 10px',
                              borderRadius: 999,
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              background: c.isActive ? '#dcfce7' : '#fef3c7',
                              color: c.isActive ? '#15803d' : '#b45309',
                            }}
                          >
                            {c.isActive ? 'Xuất bản' : 'Đang ẩn'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {recentCourses.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                          Không tìm thấy khóa học nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="admin-card" style={{ background: '#fff', borderRadius: 14, padding: 20, border: '1px solid #dbeafe' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0c4a6e' }}>
                  <i className="fa-solid fa-user-clock" style={{ color: '#0ea5e9', marginRight: 8 }} />
                  Thành viên Mới
                </h3>
                <Link to="/admin/accounts" style={{ fontSize: '0.82rem', color: '#0284c7', fontWeight: 600 }}>
                  Xem tất cả
                </Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentUsers.map((u) => (
                  <div
                    key={u.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #38bdf8, #0284c7)',
                        color: '#fff',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {(u.fullName || u.userName || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0c4a6e', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {u.fullName || u.userName}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {u.email}
                      </div>
                    </div>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: 999,
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        background: u.role === 'ADMIN' ? '#fee2e2' : u.role === 'INSTRUCTOR' ? '#e0e7ff' : '#e0f2fe',
                        color: u.role === 'ADMIN' ? '#b91c1c' : u.role === 'INSTRUCTOR' ? '#4338ca' : '#0369a1',
                      }}
                    >
                      {u.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
