import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AdminLayout({ children, title = 'Quản trị hệ thống' }) {
  const { user, logout, isAdmin, loading } = useAuth();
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
    if (!loading && !isAdmin) {
      toast.error('Bạn cần quyền Quản trị viên để truy cập trang này!');
      navigate('/auth/login');
    }
  }, [loading, isAdmin, navigate, toast]);

  const path = location.pathname;
  const active = (prefix) => path.startsWith(prefix);

  const handleLogout = async () => {
    await logout();
    toast.success('Đã đăng xuất.');
    navigate('/');
  };

  if (loading || !isAdmin) {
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
              <strong style={{ fontSize: '1.05rem', color: '#0f172a', display: 'block' }}>
                Tech<span style={{ color: '#0284c7' }}>Edu</span>
              </strong>
              <small style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', letterSpacing: 0.8 }}>LEARNING HUB</small>
            </span>
          </Link>
          <span className="brand-badge admin">Admin</span>
        </div>

        <div className="admin-nav">
          <span className="nav-section-title">Tổng quan hệ thống</span>
          <Link to="/admin/dashboard" className={active('/admin/dashboard') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-gauge-high" /></span>
            <span>Dashboard</span>
          </Link>

          <span className="nav-section-title">Quản lý Tài khoản</span>
          <Link to="/admin/accounts" className={active('/admin/accounts') || active('/admin/users') || active('/admin/staff') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-users-gear" /></span>
            <span>Quản lý Tài khoản</span>
          </Link>

          <span className="nav-section-title">Quản trị Nội dung</span>
          <Link to="/admin/courses/moderation" className={active('/admin/courses') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-clipboard-check" /></span>
            <span>Kiểm duyệt Khóa học</span>
          </Link>
          <Link to="/admin/classrooms" className={active('/admin/classrooms') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-video" /></span>
            <span>Lớp học Trực tuyến</span>
          </Link>
          <Link to="/certbank/exams" className={active('/certbank') || active('/admin/mock-exams') || active('/admin/question-bank') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-graduation-cap" /></span>
            <span>Luyện tập &amp; Thi thử</span>
          </Link>
          <Link to="/admin/mock-exams" className={active('/admin/mock-exams') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-file-signature" /></span>
            <span>Đề thi thử (Mock)</span>
          </Link>
          <Link to="/admin/question-bank" className={active('/admin/question-bank') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-layer-group" /></span>
            <span>Ngân hàng câu hỏi</span>
          </Link>
          <Link to="/admin/categories" className={active('/admin/categories') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-tags" /></span>
            <span>Danh mục &amp; Tags</span>
          </Link>
          <Link to="/admin/community/moderation" className={active('/admin/community') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-comments" /></span>
            <span>Diễn đàn thảo luận</span>
          </Link>
          <Link to="/admin/documents" className={active('/admin/documents') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-folder-open" /></span>
            <span>Quản lý Tài liệu</span>
          </Link>

          <span className="nav-section-title">Báo cáo &amp; Cấu hình</span>
          <Link to="/admin/analytics" className={active('/admin/analytics') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-chart-line" /></span>
            <span>Thống kê &amp; Báo cáo</span>
          </Link>
          <Link to="/admin/settings" className={active('/admin/settings') ? 'active' : ''}>
            <span className="nav-icon"><i className="fa-solid fa-gears" /></span>
            <span>Cấu hình &amp; Bảo mật</span>
          </Link>
        </div>

        <div className="sidebar-footer">
          <div className="user-quick-profile">
            <div className="avatar-sm" style={{ overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} alt="Avatar" />
              ) : (
                <span>{(user?.fullName || 'A').charAt(0).toUpperCase()}</span>
              )}
            </div>
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <div style={{ fontWeight: 700, color: '#0c4a6e', fontSize: '0.85rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {user?.fullName || 'Administrator'}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#0369a1' }}>Root Administrator</div>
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
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setSidebarOpen((s) => !s)}
              style={{ display: 'inline-flex', alignItems: 'center' }}
            >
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
