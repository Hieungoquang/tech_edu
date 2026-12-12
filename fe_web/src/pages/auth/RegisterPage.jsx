import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function RegisterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({
    fullname: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    agree: true,
  });
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const hasConfirm = form.confirmPassword.length > 0;
  const pwdMatches = form.password === form.confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pwdMatches) {
      toast.error('Mật khẩu xác nhận chưa khớp.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/api/web/auth/register', form);
      try {
        localStorage.setItem('techedu_just_registered_email', form.email.trim().toLowerCase());
      } catch {
        /* ignore */
      }
      toast.success(res.data?.message || 'Đăng ký thành công!');
      navigate('/auth/login');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Đăng ký thất bại!');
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
            <h2>Đăng ký tài khoản</h2>
            <p>
              Đã có tài khoản? <Link to="/auth/login">Đăng nhập</Link>
            </p>
          </header>

          <div className="social-login" aria-label="Đăng ký nhanh">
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
            <span>hoặc đăng ký bằng email</span>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="register-name-grid">
              <div className="auth-field">
                <label htmlFor="fullname">Họ và tên</label>
                <div className="auth-input-wrap">
                  <input
                    id="fullname"
                    name="fullname"
                    type="text"
                    value={form.fullname}
                    onChange={(e) => setForm({ ...form, fullname: e.target.value })}
                    required
                    autoFocus
                  />
                </div>
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="email">Email</label>
              <div className="auth-input-wrap">
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="password">Mật khẩu</label>
              <div className="auth-input-wrap">
                <input
                  id="password"
                  name="password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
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
              <small className="password-hint">Tối thiểu 8 ký tự, nên có chữ hoa, chữ thường và số.</small>
            </div>

            <div className="auth-field">
              <label htmlFor="confirmPassword">Xác nhận mật khẩu</label>
              <div className="auth-input-wrap">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  required
                />
                <button
                  className="password-toggle"
                  type="button"
                  onClick={() => setShowConfirmPwd((s) => !s)}
                  aria-label="Hiện hoặc ẩn mật khẩu"
                >
                  {showConfirmPwd ? '◌' : '◉'}
                </button>
              </div>
              {hasConfirm && (
                <small
                  id="passwordMatch"
                  className="password-hint"
                  aria-live="polite"
                  style={{ color: pwdMatches ? 'var(--green)' : 'var(--danger)' }}
                >
                  {pwdMatches ? '✓ Mật khẩu khớp.' : '✗ Mật khẩu xác nhận chưa khớp.'}
                </small>
              )}
            </div>

            <button id="registerSubmit" className="btn btn-primary auth-submit" type="submit" disabled={loading}>
              {loading ? 'Đang xử lý...' : 'Tạo tài khoản'}
            </button>

            <p className="auth-terms">
              <Link to="/">← Quay lại trang chủ</Link>
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
