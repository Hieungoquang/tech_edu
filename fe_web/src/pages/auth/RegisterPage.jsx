import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import MainLayout from '../../layouts/MainLayout';

export default function RegisterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ fullname: '', email: '', password: '', confirmPassword: '', agree: false });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/api/web/auth/register', form);
      toast.success(res.data?.message || 'Đăng ký thành công!');
      navigate('/auth/login');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Đăng ký thất bại!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <div className="container" style={{ maxWidth: 480, padding: '44px 16px' }}>
        <div className="card" style={{ padding: 32, borderRadius: 20, boxShadow: '0 12px 32px rgba(15,23,42,0.08)', background: '#fff', border: '1px solid #dbeafe' }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <img src="/images/logo.svg" alt="TechEdu" style={{ width: 52, height: 52, marginBottom: 10 }} />
            <h1 style={{ fontSize: 24, fontWeight: 800, color: '#0c4a6e', margin: '0 0 6px' }}>Tạo tài khoản TechEdu</h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: 0 }}>Bắt đầu hành trình chinh phục CNTT miễn phí</p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Họ và tên</label>
              <input
                type="text"
                required
                value={form.fullname}
                onChange={(e) => setForm({ ...form, fullname: e.target.value })}
                style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Mật khẩu (tối thiểu 8 ký tự)</label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Xác nhận mật khẩu</label>
              <input
                type="password"
                required
                minLength={8}
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: '#475569', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.agree}
                onChange={(e) => setForm({ ...form, agree: e.target.checked })}
                style={{ marginTop: 3 }}
              />
              <span>
                Tôi đồng ý với{' '}
                <Link to="/terms" style={{ color: '#0284c7', fontWeight: 600 }}>Điều khoản sử dụng</Link> và{' '}
                <Link to="/privacy" style={{ color: '#0284c7', fontWeight: 600 }}>Chính sách bảo mật</Link>
              </span>
            </label>

            <button type="submit" disabled={loading} className="btn btn-primary" style={{ width: '100%', padding: 12, fontSize: 15, fontWeight: 700, borderRadius: 12 }}>
              {loading ? 'Đang xử lý...' : 'Đăng ký tài khoản'}
            </button>

            <p style={{ textAlign: 'center', fontSize: 13.5, color: '#64748b', marginTop: 6 }}>
              Đã có tài khoản?{' '}
              <Link to="/auth/login" style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'none' }}>
                Đăng nhập
              </Link>
            </p>
          </form>
        </div>
      </div>
    </MainLayout>
  );
}
