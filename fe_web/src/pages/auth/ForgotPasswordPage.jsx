import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const initialStep =
    location.pathname.includes('verify') || location.pathname.includes('reset-password')
      ? 'verify'
      : 'email';

  const [step, setStep] = useState(initialStep); // 'email' | 'verify'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);

  const hasConfirm = confirmPassword.length > 0;
  const pwdMatches = newPassword === confirmPassword;

  useEffect(() => {
    api
      .get('/api/web/auth/forgot-password/status')
      .then((res) => {
        if (res.data?.hasSession) {
          setEmail(res.data.email || '');
          setCooldown(res.data.cooldownSeconds || 0);
          setStep('verify');
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const sendOtp = async (e) => {
    e?.preventDefault();
    if (!email.trim()) {
      toast.error('Vui lòng nhập địa chỉ email.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/api/web/auth/forgot-password/send-otp', { email: email.trim() });
      if (res.data?.success) {
        toast.success(res.data.message || 'Mã OTP đã được gửi đến email của bạn.');
        setCooldown(res.data.cooldownSeconds || 180);
        setStep('verify');
      } else {
        toast.warning(res.data?.error || 'Vui lòng chờ trước khi gửi lại.');
        if (res.data?.cooldownSeconds) setCooldown(res.data.cooldownSeconds);
        setStep('verify');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi mã OTP.');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    if (!pwdMatches) {
      toast.error('Mật khẩu xác nhận chưa khớp.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/api/web/auth/forgot-password/verify', {
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
        confirmPassword,
      });
      toast.success(res.data?.message || 'Đặt lại mật khẩu thành công!');
      navigate('/auth/login');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Xác thực OTP thất bại!');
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

            <h2>{step === 'email' ? 'Quên mật khẩu' : 'Đặt lại mật khẩu'}</h2>
            <p>
              {step === 'email'
                ? 'Nhập email đã đăng ký để nhận mã xác thực OTP 6 chữ số.'
                : 'Nhập mã OTP đã gửi về email và thiết lập mật khẩu mới.'}
            </p>
          </header>

          {/* Compact 2-step indicator matching Soft Orange + Black theme */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
              marginBottom: 20,
              padding: 4,
              borderRadius: 12,
              background: '#fff7ed',
              border: '1px solid #fed7aa',
            }}
          >
            <div
              style={{
                padding: '7px 10px',
                borderRadius: 9,
                fontSize: 12.5,
                fontWeight: 700,
                textAlign: 'center',
                background: step === 'email' ? '#111111' : 'transparent',
                color: step === 'email' ? '#ffffff' : '#78716c',
                transition: 'all 0.2s ease',
              }}
            >
              1. Nhập email
            </div>
            <div
              style={{
                padding: '7px 10px',
                borderRadius: 9,
                fontSize: 12.5,
                fontWeight: 700,
                textAlign: 'center',
                background: step === 'verify' ? '#111111' : 'transparent',
                color: step === 'verify' ? '#ffffff' : '#78716c',
                transition: 'all 0.2s ease',
              }}
            >
              2. OTP &amp; Mật khẩu mới
            </div>
          </div>

          {step === 'email' ? (
            <form className="auth-form" onSubmit={sendOtp}>
              <div className="auth-field">
                <label htmlFor="forgot-email">Email tài khoản</label>
                <div className="auth-input-wrap">
                  <input
                    id="forgot-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <button className="btn btn-primary auth-submit" type="submit" disabled={loading}>
                {loading ? 'Đang gửi mã OTP...' : 'Gửi mã xác nhận OTP'}
              </button>

              <p className="auth-terms">
                Nhớ lại mật khẩu? <Link to="/auth/login">Đăng nhập ngay</Link>
              </p>
            </form>
          ) : (
            <form className="auth-form" onSubmit={verifyOtp}>
              {email ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: '#fff7ed',
                    border: '1px solid #fed7aa',
                    marginBottom: 4,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11.5, color: '#78716c', fontWeight: 600 }}>
                      Mã OTP gửi tới
                    </div>
                    <div
                      style={{
                        fontSize: 13.5,
                        color: '#111111',
                        fontWeight: 700,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('email')}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#ea580c',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Đổi email
                  </button>
                </div>
              ) : (
                <div className="auth-field">
                  <label htmlFor="verify-email">Email tài khoản</label>
                  <div className="auth-input-wrap">
                    <input
                      id="verify-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="otp-code">Mã OTP (6 chữ số)</label>
                <div className="auth-input-wrap">
                  <input
                    id="otp-code"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="• • • • • •"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                    autoFocus
                    style={{
                      letterSpacing: 8,
                      fontSize: 18,
                      fontWeight: 800,
                      textAlign: 'center',
                    }}
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="new-password">Mật khẩu mới (tối thiểu 8 ký tự)</label>
                <div className="auth-input-wrap">
                  <input
                    id="new-password"
                    name="newPassword"
                    type={showNewPwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <button
                    className="password-toggle"
                    type="button"
                    onClick={() => setShowNewPwd((s) => !s)}
                    aria-label="Hiện hoặc ẩn mật khẩu mới"
                  >
                    {showNewPwd ? '◌' : '◉'}
                  </button>
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="confirm-new-password">Xác nhận mật khẩu mới</label>
                <div className="auth-input-wrap">
                  <input
                    id="confirm-new-password"
                    name="confirmPassword"
                    type={showConfirmPwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                  <button
                    className="password-toggle"
                    type="button"
                    onClick={() => setShowConfirmPwd((s) => !s)}
                    aria-label="Hiện hoặc ẩn xác nhận mật khẩu"
                  >
                    {showConfirmPwd ? '◌' : '◉'}
                  </button>
                </div>
                {hasConfirm && !pwdMatches ? (
                  <small style={{ color: '#dc2626', fontSize: 12, marginTop: 4, display: 'block' }}>
                    Mật khẩu xác nhận chưa khớp.
                  </small>
                ) : null}
              </div>

              <button
                className="btn btn-primary auth-submit"
                type="submit"
                disabled={loading || (hasConfirm && !pwdMatches)}
              >
                {loading ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={sendOtp}
                className="social-btn"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  opacity: cooldown > 0 || loading ? 0.6 : 1,
                  cursor: cooldown > 0 || loading ? 'not-allowed' : 'pointer',
                }}
              >
                {cooldown > 0 ? `Gửi lại mã OTP sau ${cooldown}s` : 'Gửi lại mã OTP'}
              </button>

              <p className="auth-terms">
                <Link to="/auth/login">← Quay lại đăng nhập</Link>
              </p>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
