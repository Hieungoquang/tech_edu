import React, { useEffect, useState } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AdminSettingsPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingMail, setTestingMail] = useState(false);

  const [form, setForm] = useState({
    siteName: '',
    supportEmail: '',
    bannerSlogan: '',
    smtpHost: '',
    smtpPort: '587',
    smtpFrom: '',
    smtpPassword: '',
    lastBackupAt: 'Chưa sao lưu thủ công',
  });

  useEffect(() => {
    let mounted = true;
    api.get('/api/web/admin/settings')
      .then((res) => {
        if (mounted && res.data.settings) {
          setForm((prev) => ({ ...prev, ...res.data.settings, smtpPassword: '' }));
        }
      })
      .catch((err) => toast.error(err.response?.data?.error || 'Không thể tải cấu hình hệ thống.'))
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [toast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/api/web/admin/settings', form);
      toast.success(res.data.message);
      setForm((prev) => ({ ...prev, smtpPassword: '' }));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lưu cấu hình thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestMail = async () => {
    setTestingMail(true);
    try {
      const res = await api.post('/api/web/admin/settings/test-mail');
      toast.success(res.data.message);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi email thử nghiệm.');
    } finally {
      setTestingMail(false);
    }
  };

  return (
    <AdminLayout title="Cấu hình Hệ thống & Bảo mật">
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#111111' }}>Cấu hình Hệ thống & Bảo mật</h1>
        <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.9rem' }}>
          Thiết lập thông tin thương hiệu, cấu hình máy chủ gửi Email SMTP và sao lưu dữ liệu (Backup).
        </p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>Đang tải cấu hình...</div>
      ) : (
        <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
          {/* General */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, color: '#111111' }}>
              <i className="fa-solid fa-sliders" style={{ color: '#4a9dec', marginRight: 8 }} />
              Thông tin Nền tảng & Giao diện
            </h3>
            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Tên Nền tảng</label>
              <input
                type="text"
                value={form.siteName}
                onChange={(e) => setForm({ ...form, siteName: e.target.value })}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Email Hotline Hỗ trợ</label>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Khẩu hiệu Banner Trang chủ</label>
              <input
                type="text"
                value={form.bannerSlogan}
                onChange={(e) => setForm({ ...form, bannerSlogan: e.target.value })}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <i className="fa-solid fa-floppy-disk" /> {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>

          {/* SMTP */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, color: '#111111' }}>
              <i className="fa-solid fa-envelope-circle-check" style={{ color: '#4a9dec', marginRight: 8 }} />
              Cấu hình Máy chủ Email (SMTP)
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>SMTP Host</label>
                <input
                  type="text"
                  value={form.smtpHost}
                  onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Port</label>
                <input
                  type="number"
                  value={form.smtpPort}
                  onChange={(e) => setForm({ ...form, smtpPort: e.target.value })}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Email Gửi tin</label>
              <input
                type="text"
                value={form.smtpFrom}
                onChange={(e) => setForm({ ...form, smtpFrom: e.target.value })}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>App Password</label>
              <input
                type="password"
                placeholder="Nhập để cập nhật mật khẩu mới..."
                value={form.smtpPassword}
                onChange={(e) => setForm({ ...form, smtpPassword: e.target.value })}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline" onClick={handleTestMail} disabled={testingMail}>
                <i className="fa-solid fa-paper-plane" /> {testingMail ? 'Đang gửi...' : 'Gửi thử nghiệm (Test Mail)'}
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <i className="fa-solid fa-floppy-disk" /> Lưu cấu hình
              </button>
            </div>
          </div>

          {/* Backup */}
          <div style={{ gridColumn: '1 / -1', background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ margin: '0 0 6px', color: '#111111' }}>
                <i className="fa-solid fa-database" style={{ color: '#7c3aed', marginRight: 8 }} />
                Sao lưu Cơ sở Dữ liệu (JSON Snapshot)
              </h3>
              <p style={{ margin: 0, fontSize: '0.86rem', color: '#64748b' }}>
                Lần sao lưu gần nhất: <b>{form.lastBackupAt}</b>
              </p>
            </div>
            <a
              href="/admin/settings/backup"
              className="btn btn-primary"
              style={{ background: '#7c3aed', borderColor: '#7c3aed', textDecoration: 'none' }}
            >
              <i className="fa-solid fa-download" /> Tạo & Tải bản Backup ngay
            </a>
          </div>
        </form>
      )}
    </AdminLayout>
  );
}
