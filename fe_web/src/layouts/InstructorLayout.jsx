import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function InstructorLayout({ children, title = 'Cổng Giảng viên' }) {
  const { user, logout, isInstructor, loading } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/css/admin.css';
    link.id = 'admin-css-link';
    if (!document.getElementById('admin-css-link')) document.head.appendChild(link);
    document.body.classList.add('admin-layout');
    return () => {
      document.body.classList.remove('admin-layout');
    };
  }, []);

  useEffect(() => {
    if (!loading && !isInstructor) {
      toast.error('Bạn cần quyền Giảng viên để truy cập trang này!');
      navigate('/auth/login');
    }
  }, [loading, isInstructor, navigate, toast]);

  const path = location.pathname;
  const active = (prefix) => path.startsWith(prefix);

  const handleLogout = async () => {
    await logout();
    toast.success('Đã đăng xuất.');
    navigate('/');
  };

  if (loading || !isInstructor) {
    return <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>Đang kiểm tra quyền truy cập...</div>;
  }

  return (
    <div className="admin-layout" style={{ display: 'flex', minHeight: '100vh', width: '100%' }}>
      <aside className={`admin-sidebar${sidebarOpen ? ' open' : ''}`} id="adminSidebar">
        <div className="brand-area">
          <Link to="/" className="brand" style={{ color: '#0c4a6e', display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
            <span className="brand-mark" style={{ width: 36, height: 36, borderRadius: 10, overflow: 'hidden', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <img src="/images/logo.svg" alt="TechEdu Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </span>
            <span className="brand-copy" style={{ lineHeight: 1.15 }}>
              <strong style={{ fontSize: '1rem', color: '#0f172a', display: 'block' }}>
                Tech<span style={{ color: '#0284c7' }}>Edu</span>
              </strong>
              <small style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', letterSpacing: 0.8 }}>LEARNING HUB</small>
            </span>
          </Link>
          <span className="brand-badge instructor">Giảng viên</span>
        </div>

        <div className="admin-nav">
          <span className="nav-section-title">Tổng quan</span>
          <Link to="/instructor/dashboard" className={active('/instructor/dashboard') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-chart-pie" /></span>
            <span>Dashboard</span>
          </Link>

          <span className="nav-section-title">Khóa học &amp; Bài giảng</span>
          <Link to="/instructor/courses" className={path === '/instructor/courses' ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-book-open" /></span>
            <span>Khóa học của tôi</span>
          </Link>
          <Link to="/instructor/classrooms" className={active('/instructor/classrooms') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-video" /></span>
            <span>Lớp học Trực tuyến</span>
          </Link>
          <Link to="/instructor/courses/curriculum" className={active('/instructor/courses/curriculum') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-list-check" /></span>
            <span>Cấu trúc bài giảng</span>
          </Link>

          <span className="nav-section-title">Bài tập &amp; Đánh giá</span>
          <Link to="/certbank/exams" className={active('/certbank/exams') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-file-signature" /></span>
            <span>Quản lý Đề luyện tập</span>
          </Link>
          <Link to="/certbank/questions" className={active('/certbank/questions') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-layer-group" /></span>
            <span>Ngân hàng Câu hỏi</span>
          </Link>
          <Link to="/certbank/practical-tasks" className={active('/certbank/practical-tasks') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-laptop-code" /></span>
            <span>Ngân hàng Thực hành</span>
          </Link>
          <Link to="/instructor/challenges" className={active('/instructor/challenges') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-code" /></span>
            <span>Luyện tập Code</span>
          </Link>
          <Link to="/instructor/quizzes" className={active('/instructor/quizzes') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-circle-question" /></span>
            <span>Bộ đề Trắc nghiệm</span>
          </Link>
          <Link to="/instructor/mock-exams" className={active('/instructor/mock-exams') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-clipboard-list" /></span>
            <span>Đề thi thử</span>
          </Link>
          <Link to="/instructor/grading" className={active('/instructor/grading') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-pen-ruler" /></span>
            <span>Chấm điểm &amp; Nhận xét</span>
          </Link>

          <span className="nav-section-title">Học viên &amp; Tương tác</span>
          <Link to="/instructor/students" className={active('/instructor/students') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-users" /></span>
            <span>Theo dõi học viên</span>
          </Link>
          <Link to="/instructor/qna" className={active('/instructor/qna') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-comments" /></span>
            <span>Hỏi đáp (Q&amp;A)</span>
          </Link>
          <Link to="/instructor/announcements" className={active('/instructor/announcements') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-bullhorn" /></span>
            <span>Thông báo lớp học</span>
          </Link>
        </div>

        <div className="sidebar-footer">
          <div className="user-quick-profile">
            <div className="avatar-sm" style={{ overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} alt="Avatar" />
              ) : (
                <span>{(user?.fullName || 'G').charAt(0).toUpperCase()}</span>
              )}
            </div>
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <div style={{ fontWeight: 700, color: '#0c4a6e', fontSize: '0.85rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {user?.fullName || 'Giảng viên'}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#0369a1' }}>Instructor</div>
            </div>
            <button type="button" onClick={handleLogout} title="Đăng xuất" style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '0.9rem', cursor: 'pointer' }}>
              <i className="fa-solid fa-right-from-bracket" />
            </button>
          </div>
        </div>
      </aside>

      <div className="admin-main" style={{ flex: 1, minWidth: 0 }}>
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSidebarOpen((s) => !s)}>
              <i className="fa-solid fa-bars" />
            </button>
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0c4a6e' }}>{title}</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Link to="/" className="btn btn-outline btn-sm">
              <i className="fa-solid fa-house" /> Về trang chủ
            </Link>
          </div>
        </header>
        <div className="admin-content" style={{ padding: 24 }}>{children}</div>
      </div>
    </div>
  );
}
