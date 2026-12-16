import React, { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, PointElement, LineElement, Title, Tooltip, Legend);

export default function AdminAnalyticsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api.get('/api/web/admin/analytics')
      .then((res) => {
        if (mounted) setData(res.data);
      })
      .catch((err) => toast.error(err.response?.data?.error || 'Không thể tải báo cáo thống kê.'))
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [toast]);

  const courseAnalytics = data?.courseAnalytics || [];
  const categoryAnalytics = data?.categoryAnalytics || [];
  const examAnalytics = data?.examAnalytics || [];
  const recentResults = data?.recentResults || [];
  const scoreDistribution = data?.scoreDistribution || {};

  const topCourses = courseAnalytics.slice(0, 7);
  const topCoursesChart = {
    labels: topCourses.map((c) => (c.title?.length > 24 ? `${c.title.slice(0, 24)}…` : c.title)),
    datasets: [
      {
        label: 'Lượt đăng ký',
        data: topCourses.map((c) => c.enrolledCount || 0),
        backgroundColor: '#4a9dec',
        borderRadius: 8,
      },
    ],
  };

  const categoryChart = {
    labels: categoryAnalytics.map((c) => c.name),
    datasets: [
      {
        data: categoryAnalytics.map((c) => c.enrolledCount || 0),
        backgroundColor: ['#4a9dec', '#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6'],
        borderWidth: 0,
      },
    ],
  };

  const scoreDistChart = {
    labels: Object.keys(scoreDistribution),
    datasets: [
      {
        label: 'Số lượt thi',
        data: Object.values(scoreDistribution),
        backgroundColor: ['#ef4444', '#f59e0b', '#7cc4fa', '#16a34a'],
        borderRadius: 8,
      },
    ],
  };

  const examPassChart = {
    labels: examAnalytics.slice(0, 7).map((e) => (e.title?.length > 20 ? `${e.title.slice(0, 20)}…` : e.title)),
    datasets: [
      {
        label: 'Tỷ lệ đậu (%)',
        data: examAnalytics.slice(0, 7).map((e) => e.passRate || 0),
        backgroundColor: '#10b981',
        borderRadius: 8,
      },
      {
        label: 'Điểm TB',
        data: examAnalytics.slice(0, 7).map((e) => e.avgScore || 0),
        backgroundColor: '#6366f1',
        borderRadius: 8,
      },
    ],
  };

  return (
    <AdminLayout title="Thống kê & Báo cáo Hiệu suất">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#111111' }}>
            <i className="fa-solid fa-chart-line" style={{ color: '#4a9dec', marginRight: 8 }} />
            Thống kê & Báo cáo Hiệu suất Real-Time
          </h1>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.9rem' }}>
            Số liệu tổng hợp trực tiếp từ cơ sở dữ liệu TechEdu.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          <i className="fa-solid fa-print" /> In / Xuất PDF
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 48, color: '#64748b' }}>Đang tổng hợp báo cáo...</div>
      ) : (
        <>
          {/* KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16, marginBottom: 24 }}>
            {[
              { label: 'Tổng Lượt Đăng ký Học', value: data?.totalEnrollments ?? 0, sub: `${data?.totalStudents ?? 0} Học viên`, color: '#4a9dec', icon: 'fa-user-graduate' },
              { label: 'Bài giảng Hoàn thành', value: data?.totalCompletions ?? 0, sub: `Trên ${data?.totalCourses ?? 0} Khóa học`, color: '#16a34a', icon: 'fa-circle-check' },
              { label: 'Lượt Thi thử Trắc nghiệm', value: data?.totalExamAttempts ?? 0, sub: `Trên ${data?.totalMockExams ?? 0} Bộ đề thi`, color: '#d97706', icon: 'fa-file-pen' },
              { label: 'Tỷ lệ Đậu Thi thử (>=70)', value: `${data?.examPassRate ?? 0}%`, sub: `Điểm TB: ${data?.avgExamScore ?? 0} / 100`, color: '#7c3aed', icon: 'fa-award' },
            ].map((k, i) => (
              <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#64748b' }}>{k.label}</span>
                  <i className={`fa-solid ${k.icon}`} style={{ color: k.color, fontSize: '1.15rem' }} />
                </div>
                <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#111111' }}>{k.value}</div>
                <div style={{ fontSize: '0.78rem', color: k.color, fontWeight: 600, marginTop: 4 }}>{k.sub}</div>
              </div>
            ))}
          </div>

          {/* Charts Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, marginBottom: 24 }}>
            <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '1rem', color: '#111111' }}>Top Khóa học theo Lượt đăng ký</h3>
              <div style={{ height: 260 }}>
                <Bar data={topCoursesChart} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} />
              </div>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '1rem', color: '#111111' }}>Phân bố Học viên theo Danh mục</h3>
              <div style={{ height: 260 }}>
                <Doughnut data={categoryChart} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }} />
              </div>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '1rem', color: '#111111' }}>Phổ Điểm Thi thử</h3>
              <div style={{ height: 260 }}>
                <Bar data={scoreDistChart} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} />
              </div>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '1rem', color: '#111111' }}>Tỷ lệ Đậu & Điểm TB theo Đề thi</h3>
              <div style={{ height: 260 }}>
                <Bar data={examPassChart} options={{ responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 100 } } }} />
              </div>
            </div>
          </div>

          {/* Course Performance Table */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20, marginBottom: 24 }}>
            <h3 style={{ margin: '0 0 14px', color: '#111111' }}>Hiệu suất Chi tiết từng Khóa học</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                    <th style={{ padding: '10px 8px' }}>Khóa học</th>
                    <th style={{ padding: '10px 8px' }}>Danh mục</th>
                    <th style={{ padding: '10px 8px' }}>Giảng viên</th>
                    <th style={{ padding: '10px 8px', textAlign: 'center' }}>Đăng ký</th>
                    <th style={{ padding: '10px 8px' }}>Tiến độ TB</th>
                    <th style={{ padding: '10px 8px' }}>Đánh giá</th>
                  </tr>
                </thead>
                <tbody>
                  {courseAnalytics.map((c) => (
                    <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 700, color: '#111111' }}>{c.title}</td>
                      <td style={{ padding: '10px 8px' }}>{c.category}</td>
                      <td style={{ padding: '10px 8px' }}>{c.instructor}</td>
                      <td style={{ padding: '10px 8px', textAlign: 'center', fontWeight: 700, color: '#4a9dec' }}>{c.enrolledCount}</td>
                      <td style={{ padding: '10px 8px', minWidth: 160 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ flex: 1, height: 8, background: '#e5e7eb', borderRadius: 999, overflow: 'hidden' }}>
                            <div style={{ width: `${c.completionRate}%`, height: '100%', background: '#4a9dec' }} />
                          </div>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#4a9dec' }}>{c.completionRate}%</span>
                        </div>
                      </td>
                      <td style={{ padding: '10px 8px', fontWeight: 700, color: '#d97706' }}><i className="fa-solid fa-star" style={{ marginRight: 4 }} />{c.rating}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Exam Results */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20 }}>
            <h3 style={{ margin: '0 0 14px', color: '#111111' }}>Lượt làm bài thi gần đây</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                    <th style={{ padding: '10px 8px' }}>Học viên</th>
                    <th style={{ padding: '10px 8px' }}>Đề thi</th>
                    <th style={{ padding: '10px 8px', textAlign: 'center' }}>Số câu đúng</th>
                    <th style={{ padding: '10px 8px', textAlign: 'center' }}>Điểm</th>
                    <th style={{ padding: '10px 8px' }}>Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {recentResults.map((r) => (
                    <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 600 }}>{r.userName}</td>
                      <td style={{ padding: '10px 8px' }}>{r.examTitle}</td>
                      <td style={{ padding: '10px 8px', textAlign: 'center' }}>{r.correctAnswers} / {r.totalQuestions}</td>
                      <td style={{ padding: '10px 8px', textAlign: 'center', fontWeight: 800, color: '#4a9dec' }}>{r.score}%</td>
                      <td style={{ padding: '10px 8px' }}>
                        <span
                          style={{
                            padding: '3px 10px',
                            borderRadius: 999,
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            background: r.isPassed ? '#dcfce7' : '#fee2e2',
                            color: r.isPassed ? '#15803d' : '#b91c1c',
                          }}
                        >
                          {r.isPassed ? 'Đạt' : 'Chưa đạt'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {recentResults.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>Chưa có dữ liệu lượt thi.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
