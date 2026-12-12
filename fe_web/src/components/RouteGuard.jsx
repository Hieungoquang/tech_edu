import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDefaultDashboardPath, getUserRole } from '../utils/permissions';

/**
 * Role-based & Authentication Route Guard for React Router.
 * - requireAuth: redirects anonymous users to /auth/login?redirect=...
 * - roles: array of allowed roles (e.g. ['ADMIN'], ['INSTRUCTOR'], ['ADMIN', 'INSTRUCTOR'])
 */
export default function RouteGuard({ children, roles = null, requireAuth = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', color: '#fb923c', fontSize: 15, fontWeight: 600, gap: 10 }}>
        <i className="fa-solid fa-spinner fa-spin" /> Đang kiểm tra quyền truy cập...
      </div>
    );
  }

  const needsLogin = requireAuth || (Array.isArray(roles) && roles.length > 0);
  if (needsLogin && !user) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/auth/login?redirect=${redirect}`} replace />;
  }

  if (Array.isArray(roles) && roles.length > 0) {
    const currentRole = getUserRole(user);
    const allowed = roles.map((r) => String(r).toUpperCase());
    if (!allowed.includes(currentRole)) {
      const homePath = getDefaultDashboardPath(user);
      return (
        <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ maxWidth: 460, width: '100%', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 32, textAlign: 'center', boxShadow: '0 10px 30px rgba(15,23,42,0.08)' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fef2f2', color: '#ef4444', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, marginBottom: 16 }}>
              <i className="fa-solid fa-shield-halved" />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: '1.3rem', color: '#0f172a' }}>403 — Không có quyền truy cập</h2>
            <p style={{ margin: '0 0 24px', color: '#64748b', fontSize: 14, lineHeight: 1.6 }}>
              Tài khoản của bạn ({currentRole || 'GUEST'}) không được phân quyền để truy cập trang này.
            </p>
            <Link to={homePath} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-arrow-left" /> Quay về trang của tôi
            </Link>
          </div>
        </div>
      );
    }
  }

  return children;
}
