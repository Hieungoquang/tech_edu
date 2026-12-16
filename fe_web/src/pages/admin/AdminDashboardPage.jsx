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
import {
  ChartCard,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../../components/dashboard/DashboardUI';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

function formatDateTime(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ').substring(0, 16);
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function AdminDashboardPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [range, setRange] = useState('30d');
  const [courseSearch, setCourseSearch] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/api/web/admin/dashboard', { params: { range } });
      setData(res.data);
    } catch (err) {
      const msg = err.response?.data?.error || 'Không thể tải dữ liệu Tổng quan hệ thống.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [range]);

  const kpis = data?.kpis || {};
  const aiStatus = data?.aiStatus || {};
  const recentUsers = data?.recentUsers || [];
  const recentAuditLogs = data?.recentAuditLogs || [];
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
        backgroundColor: '#2B84D8',
        borderRadius: 6,
        maxBarThickness: 38,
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
        backgroundColor: ['#2B84D8', '#2563EB', '#172B3A'],
        borderWidth: 0,
      },
    ],
  };

  const aiActive = Boolean(aiStatus.active);
  const geminiConfigured = Boolean(aiStatus.geminiConfigured);

  return (
    <AdminLayout title="Tổng quan hệ thống">
      <PageHeader
        title="Tổng quan hệ thống"
        description="Giám sát chỉ số vận hành, kiểm duyệt nội dung đào tạo, trạng thái AI/RAG và nhật ký quản trị."
        actions={
          <>
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              style={{ height: 36, padding: '0 12px', borderRadius: 9, border: '1px solid #E2E8F0', background: '#FFFFFF', fontSize: 13, fontWeight: 600, color: '#172B3A' }}
            >
              <option value="7d">7 ngày gần nhất</option>
              <option value="30d">30 ngày gần nhất</option>
              <option value="90d">90 ngày gần nhất</option>
              <option value="all">Toàn thời gian</option>
            </select>
            <Link to="/admin/analytics" className="btn btn-sm btn-outline">
              <i className="fa-solid fa-chart-line" style={{ marginRight: 6 }} />
              Báo cáo chi tiết
            </Link>
            <Link to="/admin/courses/moderation" className="btn btn-sm btn-primary" style={{ background: '#2B84D8', borderColor: '#2B84D8' }}>
              <i className="fa-solid fa-clipboard-check" style={{ marginRight: 6 }} />
              Kiểm duyệt ({kpis.pendingModerationCount ?? 0})
            </Link>
          </>
        }
      />

      {loading ? (
        <LoadingSkeleton cards={6} rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <>
          {/* 6 KPI Stat Cards */}
          <div className="td-stats-grid">
            <StatCard
              icon="fa-users"
              label="Tổng người dùng"
              value={kpis.totalUsers ?? 0}
              sub={`${kpis.studentCount ?? 0} HV · ${kpis.instructorCount ?? 0} GV · ${kpis.adminCount ?? 0} Admin`}
              tone="info"
              to="/admin/accounts"
            />
            <StatCard
              icon="fa-book-open"
              label="Tổng khóa học"
              value={kpis.totalCourses ?? 0}
              sub={`${kpis.activeCourseCount ?? 0} công khai · ${kpis.totalLessons ?? 0} bài giảng`}
              tone="primary"
              to="/admin/courses/moderation"
            />
            <StatCard
              icon="fa-video"
              label="Lớp học online"
              value={kpis.totalClassrooms ?? 0}
              sub="Toàn bộ phòng học trực tuyến"
              tone="purple"
              to="/admin/classrooms"
            />
            <StatCard
              icon="fa-award"
              label="Đánh giá năng lực"
              value={kpis.totalAssessments ?? kpis.totalExams ?? 0}
              sub={`${kpis.totalExamResults ?? 0} lượt làm bài đã ghi nhận`}
              tone="success"
              to="/admin/assessments"
            />
            <StatCard
              icon="fa-clipboard-check"
              label="Chờ kiểm duyệt"
              value={kpis.pendingModerationCount ?? 0}
              sub={`${kpis.pendingCoursesCount ?? 0} khóa · ${kpis.pendingLessonsCount ?? 0} bài · ${kpis.reportedPostsCount ?? 0} báo cáo`}
              tone={(kpis.pendingModerationCount ?? 0) > 0 ? 'warning' : 'success'}
              to="/admin/courses/moderation"
            />
            <StatCard
              icon="fa-brain"
              label="Kho tri thức RAG"
              value={aiStatus.totalChunks ?? kpis.totalDocuments ?? 0}
              sub={aiActive ? `${aiStatus.lessonsIndexed ?? 0} bài · ${aiStatus.documentsIndexed ?? 0} tài liệu` : 'AI Service đang ngoại tuyến'}
              tone={aiActive ? 'primary' : 'error'}
              to="/admin/documents"
            />
          </div>

          {/* Pending Work & AI/RAG Live Monitor */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, marginBottom: 22 }}>
            <ChartCard
              title="Công việc cần xử lý"
              icon="fa-list-check"
              iconColor="#D97706"
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { label: 'Khóa học chờ kiểm duyệt', count: kpis.pendingCoursesCount ?? 0, to: '/admin/courses/moderation', icon: 'fa-book-open' },
                  { label: 'Bài giảng chờ kiểm duyệt', count: kpis.pendingLessonsCount ?? 0, to: '/admin/courses/moderation', icon: 'fa-file-lines' },
                  { label: 'Báo cáo vi phạm thảo luận', count: kpis.reportedPostsCount ?? 0, to: '/admin/community/moderation', icon: 'fa-flag' },
                  { label: 'Bài đánh giá năng lực toàn hệ thống', count: kpis.totalAssessments ?? 0, to: '/admin/assessments', icon: 'fa-award' },
                ].map((item, idx) => (
                  <Link
                    key={idx}
                    to={item.to}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '11px 14px',
                      borderRadius: 10,
                      border: '1px solid #E2E8F0',
                      textDecoration: 'none',
                      color: '#172B3A',
                      background: '#FAFCFE',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600 }}>
                      <i className={`fa-solid ${item.icon}`} style={{ color: '#2B84D8', width: 18, textAlign: 'center' }} />
                      {item.label}
                    </span>
                    <StatusBadge tone={item.count > 0 && idx < 3 ? 'warning' : 'neutral'}>{item.count}</StatusBadge>
                  </Link>
                ))}
              </div>
            </ChartCard>

            <ChartCard
              title="Giám sát AI & RAG (Kiểm tra kết nối thực tế)"
              icon="fa-microchip"
              iconColor="#2563EB"
              action={
                <Link to="/admin/documents" className="btn btn-sm btn-outline" style={{ fontSize: 12 }}>
                  Quản lý RAG
                </Link>
              }
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { label: 'Python AI Service', ok: aiActive, okText: 'Đang hoạt động', errText: 'Ngoại tuyến' },
                  { label: 'Gemini LLM', ok: aiActive && geminiConfigured, okText: aiStatus.model || 'Đã cấu hình', errText: 'Chưa kết nối' },
                  { label: 'Embedding & Vector DB', ok: aiActive, okText: `${aiStatus.totalChunks ?? 0} chunks`, errText: 'Không khả dụng' },
                  { label: 'Kho tài liệu tri thức', ok: (kpis.totalDocuments ?? 0) > 0, okText: `${kpis.totalDocuments ?? 0} tài liệu`, errText: 'Chưa có tài liệu' },
                ].map((svc, idx) => (
                  <div key={idx} style={{ padding: 12, borderRadius: 10, border: '1px solid #E2E8F0', background: '#FFFFFF' }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#64748B', marginBottom: 6 }}>{svc.label}</div>
                    <StatusBadge tone={svc.ok ? 'success' : 'error'} icon={svc.ok ? 'fa-circle-check' : 'fa-circle-xmark'}>
                      {svc.ok ? svc.okText : svc.errText}
                    </StatusBadge>
                  </div>
                ))}
              </div>
              {!aiActive && (
                <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 8, background: '#FEF2F2', color: '#991B1B', fontSize: 12.5 }}>
                  <i className="fa-solid fa-circle-info" style={{ marginRight: 6 }} />
                  {aiStatus.message || 'Không thể kết nối Python AI RAG Service.'}
                </div>
              )}
            </ChartCard>
          </div>

          {/* Charts Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, marginBottom: 22 }}>
            <ChartCard title="Phân bố khóa học theo danh mục" icon="fa-chart-column" iconColor="#2B84D8">
              <div style={{ height: 220 }}>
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
                  <EmptyState icon="fa-chart-bar" title="Chưa có dữ liệu khóa học" />
                )}
              </div>
            </ChartCard>

            <ChartCard title="Cơ cấu vai trò tài khoản" icon="fa-chart-pie" iconColor="#2563EB">
              <div style={{ height: 220, display: 'flex', justifyContent: 'center' }}>
                <Doughnut
                  data={roleChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom' } },
                  }}
                />
              </div>
            </ChartCard>
          </div>

          {/* Bottom Activity Row: Recent Courses + Recent Users + Audit Logs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) minmax(300px, 1fr)', gap: 20, alignItems: 'start' }}>
            <ChartCard
              title="Khóa học gần đây"
              icon="fa-book"
              action={
                <input
                  type="text"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Tìm khóa học..."
                  style={{ height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12.5 }}
                />
              }
            >
              {recentCourses.length === 0 ? (
                <EmptyState icon="fa-book-open" title="Chưa có khóa học nào" />
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="data-table" style={{ width: '100%' }}>
                    <thead>
                      <tr>
                        <th>Khóa học</th>
                        <th>Danh mục</th>
                        <th>Giảng viên</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentCourses.map((c) => {
                        const st = String(c.approvalStatus || 'APPROVED').toUpperCase();
                        const tone = st === 'APPROVED' || st === 'PUBLISHED' ? 'success' : st === 'REJECTED' ? 'error' : 'warning';
                        return (
                          <tr key={c.id}>
                            <td style={{ fontWeight: 700, color: '#172B3A' }}>{c.title}</td>
                            <td>{c.category}</td>
                            <td>{c.instructor || '--'}</td>
                            <td><StatusBadge tone={tone}>{st}</StatusBadge></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </ChartCard>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <ChartCard
                title="Thành viên mới"
                icon="fa-user-plus"
                iconColor="#16A34A"
                action={<Link to="/admin/accounts" style={{ fontSize: 12.5, fontWeight: 600, color: '#2B84D8', textDecoration: 'none' }}>Xem tất cả</Link>}
              >
                {recentUsers.length === 0 ? (
                  <EmptyState icon="fa-users" title="Chưa có thành viên mới" />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {recentUsers.map((u) => (
                      <div key={u.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingBottom: 8, borderBottom: '1px solid #F1F5F9' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 13, color: '#172B3A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.fullName || u.userName}</div>
                          <div style={{ fontSize: 11.5, color: '#64748B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email}</div>
                        </div>
                        <StatusBadge tone={u.role === 'ADMIN' ? 'error' : u.role === 'INSTRUCTOR' ? 'info' : 'neutral'}>{u.role}</StatusBadge>
                      </div>
                    ))}
                  </div>
                )}
              </ChartCard>

              <ChartCard title="Nhật ký hoạt động quản trị" icon="fa-shield-halved" iconColor="#172B3A">
                {recentAuditLogs.length === 0 ? (
                  <EmptyState icon="fa-clock-rotate-left" title="Chưa có nhật ký quản trị" description="Các thao tác kiểm duyệt, khóa tài khoản và cấu hình hệ thống sẽ được ghi nhận tại đây." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {recentAuditLogs.map((log) => (
                      <div key={log.id} style={{ fontSize: 12.5, paddingBottom: 8, borderBottom: '1px solid #F1F5F9' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <strong style={{ color: '#172B3A' }}>{log.actorName || 'Admin'}</strong>
                          <span style={{ fontSize: 11, color: '#64748B' }}>{formatDateTime(log.createdAt)}</span>
                        </div>
                        <div style={{ color: '#475569', marginTop: 2 }}>{log.details || log.action}</div>
                      </div>
                    ))}
                  </div>
                )}
              </ChartCard>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
