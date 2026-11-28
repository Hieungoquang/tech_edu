import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import MainLayout from '../../layouts/MainLayout';

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';
  const navigate = useNavigate();
  const { refreshAuth } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forceChange, setForceChange] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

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
      await refreshAuth();
      toast.success(res.data?.message || 'Đăng nhập thành công!');
      navigate(redirect.startsWith('/') ? redirect : '/');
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
    <MainLayout>
      <div className="container" style={{ maxWidth: 460, padding: '48px 16px' }}>
        <div className="card" style={{ padding: 32, borderRadius: 20, boxShadow: '0 12px 32px rgba(15,23,42,0.08)', background: '#fff', border: '1px solid #dbeafe' }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <img src="/images/logo.svg" alt="TechEdu" style={{ width: 52, height: 52, marginBottom: 10 }} />
            <h1 style={{ fontSize: 24, fontWeight: 800, color: '#0c4a6e', margin: '0 0 6px' }}>
              {forceChange ? 'Đổi mật khẩu lần đầu' : 'Đăng nhập TechEdu'}
            </h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: 0 }}>
              {forceChange ? 'Vui lòng thiết lập mật khẩu mới để bảo vệ tài khoản' : 'Chào mừng bạn quay lại học tập!'}
            </p>
          </div>

          {!forceChange ? (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                  Email hoặc Tên đăng nhập
                </label>
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label style={{ fontSize: 13.5, fontWeight: 600, color: '#334155' }}>Mật khẩu</label>
                  <Link to="/auth/forgot-password" style={{ fontSize: 13, color: '#0284c7', textDecoration: 'none', fontWeight: 600 }}>
                    Quên mật khẩu?
                  </Link>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{ width: '100%', padding: '11px 40px 11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
                  >
                    <i className={`fa-regular ${showPwd ? 'fa-eye-slash' : 'fa-eye'}`} />
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="btn btn-primary" style={{ width: '100%', padding: '12px', fontSize: 15, fontWeight: 700, borderRadius: 12 }}>
                {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0', color: '#94a3b8', fontSize: 12.5 }}>
                <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #e2e8f0' }} />
                <span>Hoặc đăng nhập với</span>
                <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #e2e8f0' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <a
                  href="/auth/oauth2/google"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '10px', borderRadius: 10, border: '1px solid #e2e8f0', textDecoration: 'none', color: '#334155', fontWeight: 600, fontSize: 13.5 }}
                >
                  <i className="fa-brands fa-google" style={{ color: '#ea4335' }} /> Google
                </a>
                <a
                  href="/auth/oauth2/facebook"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '10px', borderRadius: 10, border: '1px solid #e2e8f0', textDecoration: 'none', color: '#334155', fontWeight: 600, fontSize: 13.5 }}
                >
                  <i className="fa-brands fa-facebook" style={{ color: '#1877f2' }} /> Facebook
                </a>
              </div>

              <p style={{ textAlign: 'center', fontSize: 13.5, color: '#64748b', marginTop: 8 }}>
                Chưa có tài khoản?{' '}
                <Link to="/auth/register" style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'none' }}>
                  Đăng ký ngay
                </Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleForceChange} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Mật khẩu mới (tối thiểu 8 ký tự)</label>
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
                {loading ? 'Đang cập nhật...' : 'Đổi mật khẩu & Tiếp tục'}
              </button>
            </form>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
