import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getDefaultDashboardPath } from '../../utils/permissions';

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const explicitRedirect = searchParams.get('redirect');
  const navigate = useNavigate();
  const { user, refreshAuth } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forceChange, setForceChange] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const resolvePostLoginPath = (loggedInUser) => {
    const defaultPath = getDefaultDashboardPath(loggedInUser);
    const role = String(loggedInUser?.role || '').toUpperCase();
    // ADMIN and INSTRUCTOR always land straight on their role dashboard unless they explicitly targeted a valid subpage in their own portal
    if (role === 'ADMIN') {
      if (explicitRedirect && explicitRedirect.startsWith('/admin')) {
        return explicitRedirect;
      }
      return '/admin/dashboard';
    }
    if (role === 'INSTRUCTOR') {
      if (explicitRedirect && explicitRedirect.startsWith('/instructor')) {
        return explicitRedirect;
      }
      return '/instructor/dashboard';
    }
    if (explicitRedirect && explicitRedirect.startsWith('/') && explicitRedirect !== '/auth/login') {
      return explicitRedirect;
    }
    return defaultPath;
  };

  useEffect(() => {
    if (user) {
      navigate(resolvePostLoginPath(user), { replace: true });
    }
  }, [user]);

  useEffect(() => {
    const errMsg = searchParams.get('error');
    const okMsg = searchParams.get('success') || searchParams.get('info');
    if (errMsg) toast.error(errMsg);
    else if (okMsg) toast.success(okMsg);
  }, [searchParams, toast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/api/web/auth/login', { email, password });
      if (res.data?.forceChangePassword) {
        setForceChange(true);
        toast.info(res.data.message);
        return;
      }
      const loggedInUser = (await refreshAuth()) || res.data?.user;
      toast.success(res.data?.message || 'Đăng nhập thành công!');
      navigate(resolvePostLoginPath(loggedInUser), { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Đăng nhập thất bại!');
    } finally {
      setLoading(false);
    }
  };

  const handleForceChange = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/api/web/auth/force-change-password', { newPassword, confirmPassword });
      toast.success(res.data?.message || 'Đổi mật khẩu thành công!');
      setForceChange(false);
      setPassword('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi đổi mật khẩu!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-main">
        <div className="auth-card">
          <header className="auth-card-header">
            <Link to="/" className="brand" style={{ marginBottom: 18 }}>
              <span className="brand-mark">
                <img src="/images/logo.svg" alt="TechEdu Logo" />
              </span>
              <span className="brand-copy">
                <strong>Tech<span>Edu</span></strong>
                <small>LEARNING HUB</small>
              </span>
            </Link>
            <h2>{forceChange ? 'Đổi mật khẩu lần đầu' : 'Đăng nhập'}</h2>
            {forceChange ? (
              <p>Vui lòng thiết lập mật khẩu mới để bảo vệ tài khoản</p>
            ) : (
              <p>
                Chưa có tài khoản? <Link to="/auth/register">Đăng ký</Link>
              </p>
            )}
          </header>

          {!forceChange ? (
            <>
              <div className="social-login" aria-label="Đăng nhập nhanh">
                <a
                  href="/auth/oauth2/google"
                  className="social-btn"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                >
                  <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>Google</span>
                </a>
                <a
                  href="/auth/oauth2/facebook"
                  className="social-btn"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  <span>Facebook</span>
                </a>
              </div>

              <div className="auth-divider">
                <span>hoặc đăng nhập bằng tài khoản</span>
              </div>

              <form className="auth-form" onSubmit={handleSubmit}>
                <div className="auth-field">
                  <label htmlFor="email">Email hoặc Tên đăng nhập</label>
                  <div className="auth-input-wrap">
                    <input
                      id="email"
                      name="email"
                      type="text"
                      autoComplete="username"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
                    <label htmlFor="password" style={{ marginBottom: 0 }}>Mật khẩu</label>
                    <Link className="forgot-link" to="/auth/forgot-password" style={{ fontSize: 13 }}>
                      Quên mật khẩu?
                    </Link>
                  </div>
                  <div className="auth-input-wrap">
                    <input
                      id="password"
                      name="password"
                      type={showPwd ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      className="password-toggle"
                      type="button"
                      onClick={() => setShowPwd((s) => !s)}
                      aria-label="Hiện hoặc ẩn mật khẩu"
                    >
                      {showPwd ? '◌' : '◉'}
                    </button>
                  </div>
                </div>

                <button className="btn btn-primary auth-submit" type="submit" disabled={loading}>
                  {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
                </button>

                <p className="auth-terms">
                  <Link to="/">← Quay lại trang chủ</Link>
                </p>
              </form>
            </>
          ) : (
            <form className="auth-form" onSubmit={handleForceChange}>
              <div className="auth-field">
                <label htmlFor="newPassword">Mật khẩu mới (tối thiểu 8 ký tự)</label>
                <div className="auth-input-wrap">
                  <input
                    id="newPassword"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoFocus
                  />
                </div>
              </div>
              <div className="auth-field">
                <label htmlFor="confirmPassword">Xác nhận mật khẩu mới</label>
                <div className="auth-input-wrap">
                  <input
                    id="confirmPassword"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
              <button className="btn btn-primary auth-submit" type="submit" disabled={loading}>
                {loading ? 'Đang cập nhật...' : 'Đổi mật khẩu & Tiếp tục'}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
