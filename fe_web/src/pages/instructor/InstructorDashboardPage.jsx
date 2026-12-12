import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import {
  ChartCard,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  QuickActions,
  StatCard,
  StatusBadge,
} from '../../components/dashboard/DashboardUI';

function formatDateTime(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ').substring(0, 16);
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function InstructorDashboardPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState({
    stats: {},
    courses: [],
    upcomingClassrooms: [],
    recentSubmissions: [],
    recentQuestions: [],
  });

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/api/web/instructor/dashboard');
      if (res.data) {
        setData({
          stats: res.data.stats || {},
          courses: res.data.courses || [],
          upcomingClassrooms: res.data.upcomingClassrooms || [],
          recentSubmissions: res.data.recentSubmissions || [],
          recentQuestions: res.data.recentQuestions || [],
        });
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Không thể tải dữ liệu Tổng quan giảng dạy.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const { stats, courses, upcomingClassrooms, recentSubmissions, recentQuestions } = data;

  const quickActions = [
    { label: 'Tạo lớp học online', to: '/instructor/classrooms/create', icon: 'fa-video', bg: '#EFF6FF', color: '#2563EB' },
    { label: 'Thêm bài giảng', to: '/instructor/courses/curriculum', icon: 'fa-book-medical', bg: '#FFF4EB', color: '#F58B35' },
    { label: 'Tạo bài thực hành', to: '/certbank/practical-tasks', icon: 'fa-file-word', bg: '#ECFDF5', color: '#16A34A' },
    { label: 'Tạo đề đánh giá', to: '/instructor/assessments/create', icon: 'fa-award', bg: '#F5F3FF', color: '#7C3AED' },
    { label: 'Tạo bài lập trình', to: '/coding-practice/manage', icon: 'fa-code', bg: '#FEF3C7', color: '#D97706' },
    { label: 'Gửi thông báo lớp', to: '/instructor/announcements', icon: 'fa-bullhorn', bg: '#FEE2E2', color: '#DC2626' },
  ];

  return (
    <InstructorLayout title="Tổng quan giảng dạy">
      <PageHeader
        title="Tổng quan giảng dạy"
        description="Theo dõi khóa học, lớp học trực tuyến, bài nộp cần chấm và tiến độ học viên trong phạm vi bạn phụ trách."
      />

      {loading ? (
        <LoadingSkeleton cards={6} rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <>
          {/* 6 Strictly Scoped KPI Cards */}
          <div className="td-stats-grid">
            <StatCard
              icon="fa-book-bookmark"
              label="Khóa học phụ trách"
              value={stats.totalCourses ?? 0}
              sub="Khóa học thuộc quyền sở hữu"
              tone="primary"
              to="/instructor/courses"
            />
            <StatCard
              icon="fa-file-lines"
              label="Tổng số bài giảng"
              value={stats.totalLessons ?? 0}
              sub="Trong các khóa học của bạn"
              tone="info"
              to="/instructor/courses/curriculum"
            />
            <StatCard
              icon="fa-users"
              label="Học viên phụ trách"
              value={stats.totalStudents ?? 0}
              sub="Học viên đã đăng ký khóa học"
              tone="success"
              to="/instructor/students"
            />
            <StatCard
              icon="fa-pen-ruler"
              label="Bài tập chờ chấm"
              value={stats.pendingGradingCount ?? 0}
              sub={`${stats.unansweredQnaCount ?? 0} câu hỏi Q&A chưa phản hồi`}
              tone={(stats.pendingGradingCount ?? 0) > 0 ? 'warning' : 'success'}
              to="/instructor/grading"
            />
            <StatCard
              icon="fa-video"
              label="Lớp học phụ trách"
              value={stats.totalClassrooms ?? 0}
              sub={`${upcomingClassrooms.length} lớp đang mở / sắp diễn ra`}
              tone="purple"
              to="/instructor/classrooms"
            />
            <StatCard
              icon="fa-star"
              label="Đánh giá trung bình"
              value={`${stats.avgRating ?? 5.0} / 5`}
              sub="Thang đánh giá 5 sao khóa học"
              tone="warning"
            />
          </div>

          {/* Quick Actions */}
          <div style={{ marginBottom: 22 }}>
            <QuickActions items={quickActions} />
          </div>

          {/* Main 2-Column Content */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.65fr) minmax(300px, 1fr)', gap: 20, alignItems: 'start' }}>
            {/* Left: Recent Submissions + My Courses + Q&A */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <ChartCard
                title="Bài nộp thực hành gần đây (Thang điểm 10)"
                icon="fa-clock-rotate-left"
                action={<Link to="/instructor/grading" className="btn btn-sm btn-outline" style={{ fontSize: 12 }}>Xem tất cả</Link>}
              >
                {recentSubmissions.length === 0 ? (
                  <EmptyState icon="fa-inbox" title="Chưa có bài nộp nào" description="Các bài tập học viên nộp trong lớp học của bạn sẽ hiển thị tại đây." />
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="data-table" style={{ width: '100%' }}>
                      <thead>
                        <tr>
                          <th>Học viên</th>
                          <th>Bài tập</th>
                          <th>Lớp học</th>
                          <th>Thời gian nộp</th>
                          <th>Trạng thái</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentSubmissions.map((sub) => {
                          const name = sub.userFullName || sub.userName || 'Học viên';
                          const graded = sub.status === 'GRADED';
                          const score10 = sub.score10 ?? (sub.score != null ? (sub.score > 10 ? sub.score / 10 : sub.score) : null);
                          return (
                            <tr key={sub.id}>
                              <td style={{ fontWeight: 700, color: '#172B3A' }}>{name}</td>
                              <td>{sub.assignmentTitle}</td>
                              <td>{sub.classroomTitle}</td>
                              <td>{formatDateTime(sub.submittedAt)}</td>
                              <td>
                                {graded ? (
                                  <StatusBadge tone="success">
                                    {score10 != null ? `${Number(score10).toFixed(1)}/10` : 'Đã chấm'}
                                  </StatusBadge>
                                ) : (
                                  <StatusBadge tone="warning">Chờ chấm</StatusBadge>
                                )}
                              </td>
                              <td>
                                <Link to={`/instructor/grading?submissionId=${sub.id}`} className="btn btn-sm btn-outline" style={{ fontSize: 12 }}>
                                  {graded ? 'Xem' : 'Chấm bài'}
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </ChartCard>

              <ChartCard
                title="Khóa học của tôi"
                icon="fa-book-open"
                action={<Link to="/instructor/courses" className="btn btn-sm btn-outline" style={{ fontSize: 12 }}>Quản lý khóa học</Link>}
              >
                {courses.length === 0 ? (
                  <EmptyState
                    icon="fa-book"
                    title="Bạn chưa tạo khóa học nào"
                    description="Tạo khóa học đầu tiên, soạn bài giảng và gửi quản trị viên kiểm duyệt."
                    action={<Link to="/instructor/courses" className="btn btn-sm btn-primary">Tạo khóa học</Link>}
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {courses.slice(0, 5).map((c) => {
                      const st = String(c.approvalStatus || 'APPROVED').toUpperCase();
                      const tone = st === 'APPROVED' || st === 'PUBLISHED' ? 'success' : st === 'REJECTED' ? 'error' : 'warning';
                      return (
                        <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 10, border: '1px solid #E2E8F0' }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13.5, color: '#172B3A' }}>{c.title}</div>
                            <div style={{ fontSize: 12, color: '#64748B' }}>{c.category} · {c.totalLessons || 0} bài giảng · {c.enrolledCount || 0} học viên</div>
                          </div>
                          <StatusBadge tone={tone}>{st}</StatusBadge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ChartCard>
            </div>

            {/* Right: Upcoming Schedule + Q&A + AI Teaching Tools */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <ChartCard
                title="Lịch giảng dạy sắp tới"
                icon="fa-calendar-days"
                iconColor="#2563EB"
                action={<Link to="/instructor/classrooms" style={{ fontSize: 12.5, fontWeight: 600, color: '#F58B35', textDecoration: 'none' }}>Xem lịch</Link>}
              >
                {upcomingClassrooms.length === 0 ? (
                  <EmptyState icon="fa-video" title="Chưa có lịch lớp học sắp tới" description="Tạo lớp học trực tuyến để lên lịch giảng dạy với học viên." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {upcomingClassrooms.map((cls) => (
                      <Link
                        key={cls.id}
                        to={`/classrooms/${cls.id}`}
                        style={{ display: 'block', padding: 12, borderRadius: 10, border: '1px solid #E2E8F0', textDecoration: 'none', color: '#172B3A' }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                          <strong style={{ fontSize: 13.5 }}>{cls.title}</strong>
                          <StatusBadge tone={cls.status === 'LIVE' ? 'success' : 'info'}>{cls.status === 'LIVE' ? 'Đang mở' : 'Sắp tới'}</StatusBadge>
                        </div>
                        <div style={{ fontSize: 12, color: '#64748B' }}>
                          {cls.scheduleText || formatDateTime(cls.startTime)}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </ChartCard>

              <ChartCard
                title="Câu hỏi & Thảo luận cần phản hồi"
                icon="fa-comments"
                iconColor="#F58B35"
                action={<Link to="/instructor/qna" style={{ fontSize: 12.5, fontWeight: 600, color: '#F58B35', textDecoration: 'none' }}>Vào Q&amp;A</Link>}
              >
                {recentQuestions.length === 0 ? (
                  <EmptyState icon="fa-comment-dots" title="Chưa có câu hỏi nào" />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {recentQuestions.map((q) => (
                      <div key={q.id} style={{ paddingBottom: 10, borderBottom: '1px solid #F1F5F9' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                          <strong style={{ color: '#172B3A' }}>{q.userFullName || q.userName}</strong>
                          <StatusBadge tone={q.answered ? 'success' : 'warning'}>{q.answered ? 'Đã trả lời' : 'Chờ phản hồi'}</StatusBadge>
                        </div>
                        <div style={{ fontSize: 12.5, color: '#475569' }}>{q.content}</div>
                      </div>
                    ))}
                  </div>
                )}
              </ChartCard>

              <ChartCard title="AI hỗ trợ giảng dạy" icon="fa-wand-magic-sparkles" iconColor="#7C3AED">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    { label: 'Tạo câu hỏi trắc nghiệm bằng AI', to: '/certbank/questions', icon: 'fa-sparkles' },
                    { label: 'Tạo đề đánh giá năng lực', to: '/instructor/assessments/create', icon: 'fa-award' },
                    { label: 'Quản lý đề thực hành & chấm AI', to: '/certbank/practical-tasks', icon: 'fa-file-word' },
                    { label: 'Phân tích kết quả học viên', to: '/instructor/assessments', icon: 'fa-chart-line' },
                  ].map((ai, idx) => (
                    <Link
                      key={idx}
                      to={ai.to}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 9, border: '1px solid #E2E8F0', background: '#FAFCFE', textDecoration: 'none', color: '#172B3A', fontSize: 13, fontWeight: 600 }}
                    >
                      <i className={`fa-solid ${ai.icon}`} style={{ color: '#7C3AED', width: 18, textAlign: 'center' }} />
                      <span>{ai.label}</span>
                    </Link>
                  ))}
                </div>
              </ChartCard>
            </div>
          </div>
        </>
      )}
    </InstructorLayout>
  );
}
