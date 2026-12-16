import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import './dashboard.css';

export default function DashboardLayout({
  children,
  title = 'Tổng quan',
  roleBadge = 'Admin',
  roleSubtitle = 'Quản trị viên',
  navGroups = [],
  allowedCheck,
  unauthorizedMessage = 'Bạn không có quyền truy cập trang này!',
}) {
  const { user, logout, loading } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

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
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!loading && !allowedCheck) {
      toast.error(unauthorizedMessage);
      navigate('/auth/login');
    }
  }, [loading, allowedCheck, navigate, toast, unauthorizedMessage]);

  const handleLogout = async () => {
    await logout();
    toast.success('Đã đăng xuất.');
    navigate('/auth/login');
  };

  if (loading || !allowedCheck) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: '#64748B', fontFamily: 'var(--td-font)' }}>
        <i className="fa-solid fa-spinner fa-spin" style={{ color: '#2B84D8', marginRight: 8 }} />
        Đang kiểm tra quyền truy cập...
      </div>
    );
  }

  const fullPath = location.pathname + location.search;
  const isItemActive = (item) => {
    if (item.exact) return location.pathname === item.to;
    if (item.match) return item.match(location.pathname, fullPath);
    return location.pathname.startsWith(item.to.split('?')[0]);
  };

  return (
    <div className="td-shell">
      <div className={`td-backdrop${mobileOpen ? ' show' : ''}`} onClick={() => setMobileOpen(false)} />

      <aside className={`td-sidebar${collapsed ? ' collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`}>
        <div className="td-sidebar-brand">
          <Link to={navGroups[0]?.items?.[0]?.to || '/'} className="td-brand-link">
            <span className="td-brand-logo">
              <img src="/images/logo.svg" alt="TechEdu" />
            </span>
            {!collapsed && (
              <span className="td-brand-text">
                <strong>
                  Tech<span>Edu</span>
                </strong>
                <small>LEARNING HUB</small>
              </span>
            )}
          </Link>
          {!collapsed && <span className="td-role-pill">{roleBadge}</span>}
        </div>

        <nav className="td-nav" aria-label="Điều hướng chính">
          {navGroups.map((group, gIdx) => (
            <React.Fragment key={gIdx}>
              <div className="td-nav-group">{group.title}</div>
              {group.items.map((item) => {
                const active = isItemActive(item);
                return (
                  <Link
                    key={item.to + item.label}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    className={`td-nav-item${active ? ' active' : ''}`}
                  >
                    <span className="td-nav-icon">
                      <i className={`fa-solid ${item.icon}`} />
                    </span>
                    <span className="td-nav-label">{item.label}</span>
                  </Link>
                );
              })}
            </React.Fragment>
          ))}
        </nav>

        <div className="td-sidebar-footer">
          <div className="td-user-box">
            <div className="td-avatar">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt="Avatar" />
              ) : (
                <span>{(user?.fullName || user?.userName || 'U').charAt(0).toUpperCase()}</span>
              )}
            </div>
            {!collapsed && (
              <div className="td-user-meta">
                <div className="td-user-name">{user?.fullName || user?.userName}</div>
                <div className="td-user-role">{roleSubtitle}</div>
              </div>
            )}
            {!collapsed && (
              <button
                type="button"
                className="td-logout-btn"
                onClick={handleLogout}
                title="Đăng xuất"
                aria-label="Đăng xuất"
              >
                <i className="fa-solid fa-right-from-bracket" />
              </button>
            )}
          </div>
        </div>
      </aside>

      <div className={`td-main${collapsed ? ' collapsed' : ''}`}>
        <header className="td-topbar">
          <div className="td-topbar-left">
            <button
              type="button"
              className="td-icon-btn"
              onClick={() => {
                if (window.innerWidth <= 992) {
                  setMobileOpen((v) => !v);
                } else {
                  setCollapsed((v) => !v);
                }
              }}
              title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
              aria-label="Thu gọn hoặc mở rộng thanh bên"
            >
              <i className={`fa-solid ${collapsed ? 'fa-angles-right' : 'fa-bars'}`} />
            </button>
            <h2 className="td-topbar-title">{title}</h2>
          </div>

          <div className="td-topbar-actions">
            <Link to="/notifications" className="td-icon-btn" title="Thông báo">
              <i className="fa-regular fa-bell" />
            </Link>
            <Link to="/profile" className="td-icon-btn" title="Hồ sơ cá nhân & Đổi mật khẩu">
              <i className="fa-regular fa-user" />
            </Link>
            <Link
              to="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 36,
                padding: '0 12px',
                borderRadius: 9,
                border: '1px solid #E2E8F0',
                background: '#FFFFFF',
                color: '#172B3A',
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <i className="fa-solid fa-house" style={{ color: '#2B84D8' }} />
              <span>Trang chủ</span>
            </Link>
          </div>
        </header>

        <main className="td-content">{children}</main>
      </div>
    </div>
  );
}
