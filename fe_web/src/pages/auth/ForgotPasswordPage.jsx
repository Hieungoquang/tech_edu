import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import MainLayout from '../../layouts/MainLayout';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState('email'); // 'email' | 'verify'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/api/web/auth/forgot-password/status').then((res) => {
      if (res.data?.hasSession) {
        setEmail(res.data.email || '');
        setCooldown(res.data.cooldownSeconds || 0);
        setStep('verify');
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const sendOtp = async (e) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/api/web/auth/forgot-password/send-otp', { email });
      if (res.data?.success) {
        toast.success(res.data.message);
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
    setLoading(true);
    try {
      const res = await api.post('/api/web/auth/forgot-password/verify', { email, otp, newPassword, confirmPassword });
      toast.success(res.data?.message || 'Đặt lại mật khẩu thành công!');
      navigate('/auth/login');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Xác thực OTP thất bại!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <div className="container" style={{ maxWidth: 460, padding: '48px 16px' }}>
        <div className="card" style={{ padding: 32, borderRadius: 20, background: '#fff', border: '1px solid #dbeafe', boxShadow: '0 12px 32px rgba(15,23,42,0.08)' }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0c4a6e', textAlign: 'center', marginBottom: 8 }}>
            {step === 'email' ? 'Khôi phục mật khẩu' : 'Xác thực mã OTP'}
          </h1>
          <p style={{ textAlign: 'center', fontSize: 13.5, color: '#64748b', marginBottom: 24 }}>
            {step === 'email'
              ? 'Nhập địa chỉ email đã đăng ký để nhận mã OTP 6 chữ số.'
              : `Mã OTP đã được gửi đến ${email}`}
          </p>

          {step === 'email' ? (
            <form onSubmit={sendOtp} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Email tài khoản</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary" style={{ width: '100%', padding: 12, borderRadius: 12 }}>
                {loading ? 'Đang gửi OTP...' : 'Gửi mã xác nhận OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Mã OTP (6 chữ số)</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', letterSpacing: 6, fontSize: 18, textAlign: 'center', fontWeight: 700, boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Mật khẩu mới</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Xác nhận mật khẩu mới</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary" style={{ width: '100%', padding: 12, borderRadius: 12 }}>
                {loading ? 'Đang xác thực...' : 'Đặt lại mật khẩu'}
              </button>
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={sendOtp}
                className="btn btn-outline"
                style={{ width: '100%', padding: 10, borderRadius: 12 }}
              >
                {cooldown > 0 ? `Gửi lại mã sau ${cooldown}s` : 'Gửi lại mã OTP'}
              </button>
            </form>
          )}

          <div style={{ textAlign: 'center', marginTop: 18 }}>
            <Link to="/auth/login" style={{ fontSize: 13.5, color: '#0284c7', fontWeight: 600, textDecoration: 'none' }}>
              <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} />
              Quay lại đăng nhập
            </Link>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
