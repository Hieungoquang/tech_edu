import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

function formatDateTime(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ').substring(0, 16);
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function InstructorDashboardPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    stats: {
      totalCourses: 0,
      totalLessons: 0,
      totalStudents: 0,
      pendingGradingCount: 0,
      unansweredQnaCount: 0,
      totalQnaCount: 0,
      avgRating: 5.0,
    },
    courses: [],
    recentSubmissions: [],
    recentQuestions: [],
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await api.get('/api/web/instructor/dashboard');
        if (mounted && res.data) {
          setData({
            stats: res.data.stats || {},
            courses: res.data.courses || [],
            recentSubmissions: res.data.recentSubmissions || [],
            recentQuestions: res.data.recentQuestions || [],
          });
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải dữ liệu Dashboard.');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [toast]);

  const { stats, recentSubmissions, recentQuestions, courses } = data;

  return (
    <InstructorLayout title="Dashboard Giảng viên">
      <div className="page-title-wrap">
        <div>
          <h1>Bảng điều khiển Giảng viên</h1>
          <p>Chào mừng trở lại! Theo dõi hiệu suất giảng dạy và tương tác với học viên của bạn.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/instructor/classrooms/create" className="btn btn-sm btn-primary">
            <i className="fa-solid fa-video" /> Thêm Lớp học Trực tuyến
          </Link>
          <Link to="/instructor/courses/curriculum" className="btn btn-sm btn-outline">
            <i className="fa-solid fa-plus" /> Tạo bài giảng mới
          </Link>
          <Link to="/instructor/challenges" className="btn btn-sm btn-outline">
            <i className="fa-solid fa-code" /> Thêm Coding Challenge
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon emerald"><i className="fa-solid fa-book-bookmark" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : (stats.totalCourses ?? 0)}</h3>
            <span>Khóa học phụ trách</span>
            <div className="trend up"><i className="fa-solid fa-arrow-trend-up" /> Dữ liệu hệ thống</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue"><i className="fa-solid fa-file-lines" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : (stats.totalLessons ?? 0)}</h3>
            <span>Tổng số bài giảng</span>
            <div className="trend up"><i className="fa-solid fa-users" /> {stats.totalStudents ?? 0} lượt đăng ký</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon amber"><i className="fa-solid fa-pen-ruler" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : (stats.pendingGradingCount ?? 0)}</h3>
            <span>Bài tập chờ chấm</span>
            <div className="trend down" style={{ color: '#d97706' }}>
              <i className="fa-solid fa-comments" /> {stats.unansweredQnaCount ?? 0} Q&amp;A chưa trả lời
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple"><i className="fa-solid fa-star" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : `${stats.avgRating ?? 5.0} / 5`}</h3>
            <span>Đánh giá trung bình</span>
            <div className="trend up"><i className="fa-solid fa-arrow-trend-up" /> Hoạt động tích cực</div>
          </div>
        </div>
      </div>

      {/* Dashboard Columns */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(280px, 1fr)', gap: 24 }}>
        {/* Left: Recent Submissions & Questions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="admin-card">
            <div className="admin-card-header">
              <h3>
                <i className="fa-solid fa-clock-rotate-left" style={{ color: 'var(--primary)', marginRight: 8 }} />
                Bài nộp thực hành mới nhất
              </h3>
              <Link to="/instructor/grading" className="btn btn-sm btn-outline" style={{ fontSize: '0.8rem' }}>
                Xem tất cả
              </Link>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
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
                  {loading ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>Đang tải...</td></tr>
                  ) : recentSubmissions.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>Chưa có bài nộp nào.</td></tr>
                  ) : (
                    recentSubmissions.map((sub) => {
                      const name = sub.userFullName || sub.userName || 'Học viên';
                      const graded = sub.status === 'GRADED';
                      return (
                        <tr key={sub.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div className="avatar-sm" style={{ width: 28, height: 28, fontSize: '0.75rem' }}>
                                {name.charAt(0).toUpperCase()}
                              </div>
                              <b>{name}</b>
                            </div>
                          </td>
                          <td>{sub.assignmentTitle}</td>
                          <td>{sub.classroomTitle}</td>
                          <td>{formatDateTime(sub.submittedAt)}</td>
                          <td>
                            {graded ? (
                              <span className="badge-status active">Đạt {sub.score}/100</span>
                            ) : (
                              <span className="badge-status pending">Chờ chấm điểm</span>
                            )}
                          </td>
                          <td>
                            <Link
                              to={`/instructor/grading?submissionId=${sub.id}`}
                              className={`btn-action${graded ? '' : ' edit'}`}
                              title={graded ? 'Xem chi tiết' : 'Chấm bài'}
                            >
                              <i className={`fa-solid ${graded ? 'fa-eye' : 'fa-pen'}`} />
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header">
              <h3>
                <i className="fa-solid fa-comments" style={{ color: '#0284c7', marginRight: 8 }} />
                Thảo luận &amp; Câu hỏi cần giải đáp
              </h3>
              <Link to="/instructor/qna" className="btn btn-sm btn-outline" style={{ fontSize: '0.8rem' }}>
                Vào Diễn đàn Q&amp;A
              </Link>
            </div>
            <div className="admin-card-body" style={{ padding: '12px 22px' }}>
              {loading ? (
                <div style={{ padding: 16, textAlign: 'center', color: 'var(--muted)' }}>Đang tải...</div>
              ) : recentQuestions.length === 0 ? (
                <div style={{ padding: 16, textAlign: 'center', color: 'var(--muted)' }}>Chưa có câu hỏi Q&amp;A nào.</div>
              ) : (
                recentQuestions.map((q) => (
                  <div key={q.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, gap: 10 }}>
                      <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--ink)' }}>
                        {q.userFullName || q.userName || 'Học viên'}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{formatDateTime(q.createdAt)}</span>
                    </div>
                    <p style={{ fontSize: '0.85rem', color: '#527a9a', margin: '0 0 8px' }}>{q.content}</p>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.78rem', background: '#edf6ff', padding: '2px 8px', borderRadius: 4 }}>
                        {q.classroomTitle}
                      </span>
                      {q.answered ? (
                        <span className="badge-status active" style={{ fontSize: '0.72rem' }}>Đã giải đáp</span>
                      ) : (
                        <span className="badge-status pending" style={{ fontSize: '0.72rem' }}>Chưa phản hồi</span>
                      )}
                      <Link to="/instructor/qna" className="btn btn-sm btn-primary" style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: '0.78rem' }}>
                        Trả lời ngay
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="admin-card">
            <div className="admin-card-header">
              <h3>Lối tắt nhanh</h3>
            </div>
            <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Link to="/instructor/courses" className="btn btn-outline" style={{ justifyContent: 'flex-start', textAlign: 'left', gap: 10 }}>
                <i className="fa-solid fa-folder-plus" style={{ color: 'var(--primary)' }} /> Quản lý Khóa học của tôi
              </Link>
              <Link to="/instructor/challenges" className="btn btn-outline" style={{ justifyContent: 'flex-start', textAlign: 'left', gap: 10 }}>
                <i className="fa-solid fa-laptop-code" style={{ color: '#2563eb' }} /> Cấu hình Test Cases tự động
              </Link>
              <Link to="/instructor/quizzes" className="btn btn-outline" style={{ justifyContent: 'flex-start', textAlign: 'left', gap: 10 }}>
                <i className="fa-solid fa-list-ol" style={{ color: '#d97706' }} /> Tạo đề trắc nghiệm (Quiz)
              </Link>
              <Link to="/instructor/mock-exams" className="btn btn-outline" style={{ justifyContent: 'flex-start', textAlign: 'left', gap: 10 }}>
                <i className="fa-solid fa-clipboard-list" style={{ color: '#0284c7' }} /> Quản lý Đề thi thử
              </Link>
              <Link to="/instructor/announcements" className="btn btn-outline" style={{ justifyContent: 'flex-start', textAlign: 'left', gap: 10 }}>
                <i className="fa-solid fa-bullhorn" style={{ color: '#7c3aed' }} /> Gửi thông báo đến học viên
              </Link>
            </div>
          </div>

          <div className="admin-card" style={{ background: '#f0f7ff', border: '1px solid #dbeafe', color: '#0c4a6e' }}>
            <div className="admin-card-body">
              <h3 style={{ color: '#0c4a6e', marginBottom: 10, fontSize: '1.05rem' }}>
                <i className="fa-solid fa-award" style={{ color: '#0284c7', marginRight: 6 }} />
                Khóa học nổi bật
              </h3>
              {courses.length === 0 ? (
                <p style={{ fontSize: '0.85rem', color: '#0369a1', margin: 0 }}>Chưa có khóa học nào.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {courses.slice(0, 4).map((c) => (
                    <div key={c.id} style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 8, padding: '10px 12px' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0c4a6e' }}>{c.title}</div>
                      <div style={{ fontSize: '0.78rem', color: '#0369a1', marginTop: 2 }}>
                        {c.totalLessons || 0} bài giảng • {c.enrolledCount || 0} học viên • <i className="fa-solid fa-star" style={{ color: '#f59e0b', margin: '0 3px' }} />{c.rating || 5.0}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </InstructorLayout>
  );
}
