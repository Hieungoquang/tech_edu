import React, { useEffect, useState, useCallback } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

const emptyForm = { fullName: '', userName: '', email: '', role: 'STUDENT', password: '', isActive: true };

export default function AdminAccountsPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [accounts, setAccounts] = useState([]);
  const [stats, setStats] = useState({ totalUsers: 0, adminCount: 0, instructorCount: 0, studentCount: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (roleFilter !== 'ALL') params.role = roleFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/api/web/admin/accounts', { params });
      setAccounts(res.data.accounts || []);
      setStats({
        totalUsers: res.data.totalUsers || 0,
        adminCount: res.data.adminCount || 0,
        instructorCount: res.data.instructorCount || 0,
        studentCount: res.data.studentCount || 0,
      });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách tài khoản.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter, search, toast]);

  useEffect(() => {
    const t = setTimeout(fetchAccounts, 150);
    return () => clearTimeout(t);
  }, [fetchAccounts]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (acc) => {
    setEditingId(acc.id);
    setForm({
      fullName: acc.fullName || '',
      userName: acc.userName || '',
      email: acc.email || '',
      role: acc.role || 'STUDENT',
      password: '',
      isActive: acc.isActive !== false,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const res = await api.put(`/api/web/admin/accounts/${editingId}`, form);
        toast.success(res.data.message || 'Đã cập nhật tài khoản.');
      } else {
        const res = await api.post('/api/web/admin/accounts', form);
        toast.success(res.data.message || 'Đã tạo tài khoản mới.');
      }
      setModalOpen(false);
      fetchAccounts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lưu tài khoản thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (acc) => {
    const ok = await dialog.confirm(
      `Bạn có chắc muốn ${acc.isActive === false ? 'mở khóa' : 'khóa'} tài khoản "${acc.userName}"?`,
      'Đổi trạng thái tài khoản'
    );
    if (!ok) return;
    try {
      const res = await api.post(`/api/web/admin/accounts/${acc.id}/toggle-active`);
      toast.success(res.data.message);
      fetchAccounts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Thao tác thất bại.');
    }
  };

  const handleResetPassword = async (acc) => {
    const pwd = await dialog.prompt(
      `Nhập mật khẩu mới cho tài khoản "${acc.userName}" (mặc định 12345678):`,
      '12345678',
      'Đặt lại mật khẩu'
    );
    if (pwd === null) return;
    try {
      const res = await api.post(`/api/web/admin/accounts/${acc.id}/reset-password`, { newPassword: pwd || '12345678' });
      toast.success(res.data.message);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể đặt lại mật khẩu.');
    }
  };

  const handleDelete = async (acc) => {
    const ok = await dialog.confirm(
      `Xóa vĩnh viễn tài khoản "${acc.userName}" và toàn bộ dữ liệu học tập liên quan? Hành động này không thể hoàn tác.`,
      'Xác nhận xóa tài khoản'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/accounts/${acc.id}`);
      toast.success(res.data.message);
      fetchAccounts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa tài khoản.');
    }
  };

  return (
    <AdminLayout title="Quản lý Tài khoản & Phân quyền">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#111111' }}>Quản lý Tài khoản Hệ thống</h1>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.9rem' }}>
            Quản lý Học viên, Giảng viên và Quản trị viên, phân quyền và bảo mật tài khoản.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <i className="fa-solid fa-user-plus" /> Thêm Tài khoản
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 20 }}>
        {[
          { label: 'Tổng tài khoản', value: stats.totalUsers, color: '#fb923c' },
          { label: 'Học viên', value: stats.studentCount, color: '#fb923c' },
          { label: 'Giảng viên', value: stats.instructorCount, color: '#6366f1' },
          { label: 'Quản trị viên', value: stats.adminCount, color: '#dc2626' },
        ].map((s, idx) => (
          <div key={idx} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 18 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Tìm theo tên, username, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 220, padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          >
            <option value="ALL">Tất cả vai trò</option>
            <option value="STUDENT">Học viên (STUDENT)</option>
            <option value="INSTRUCTOR">Giảng viên (INSTRUCTOR)</option>
            <option value="ADMIN">Quản trị viên (ADMIN)</option>
            <option value="STAFF">Nhân sự (GV + Admin)</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="LOCKED">Đã khóa</option>
          </select>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải danh sách...</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px 8px' }}>ID</th>
                  <th style={{ padding: '10px 8px' }}>Họ tên & Username</th>
                  <th style={{ padding: '10px 8px' }}>Email</th>
                  <th style={{ padding: '10px 8px' }}>Vai trò</th>
                  <th style={{ padding: '10px 8px' }}>Trạng thái</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((acc) => (
                  <tr key={acc.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 8px', color: '#64748b' }}>#{acc.id}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <div style={{ fontWeight: 700, color: '#111111' }}>{acc.fullName}</div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>@{acc.userName}</div>
                    </td>
                    <td style={{ padding: '10px 8px' }}>{acc.email}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          background: acc.role === 'ADMIN' ? '#fee2e2' : acc.role === 'INSTRUCTOR' ? '#e0e7ff' : '#ffedd5',
                          color: acc.role === 'ADMIN' ? '#b91c1c' : acc.role === 'INSTRUCTOR' ? '#4338ca' : '#f97316',
                        }}
                      >
                        {acc.role}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          background: acc.isActive !== false ? '#dcfce7' : '#f1f5f9',
                          color: acc.isActive !== false ? '#15803d' : '#64748b',
                        }}
                      >
                        {acc.isActive !== false ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(acc)} title="Chỉnh sửa" style={{ marginRight: 6 }}>
                        <i className="fa-solid fa-pen" />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleActive(acc)} title="Khóa / Mở khóa" style={{ marginRight: 6 }}>
                        <i className={`fa-solid ${acc.isActive !== false ? 'fa-lock' : 'fa-lock-open'}`} />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleResetPassword(acc)} title="Đặt lại mật khẩu" style={{ marginRight: 6 }}>
                        <i className="fa-solid fa-key" />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDelete(acc)} title="Xóa" style={{ color: '#dc2626', borderColor: '#fecaca' }}>
                        <i className="fa-solid fa-trash" />
                      </button>
                    </td>
                  </tr>
                ))}
                {accounts.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                      Không có tài khoản nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15,23,42,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16,
          }}
          onClick={() => setModalOpen(false)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 480, padding: 24, boxShadow: '0 20px 40px rgba(15,23,42,0.2)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px', color: '#111111' }}>
              {editingId ? 'Cập nhật Tài khoản' : 'Tạo Tài khoản Mới'}
            </h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Họ và tên</label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Tên đăng nhập (Username)</label>
                <input
                  type="text"
                  required
                  value={form.userName}
                  onChange={(e) => setForm({ ...form, userName: e.target.value })}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Vai trò</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                >
                  <option value="STUDENT">Học viên (STUDENT)</option>
                  <option value="INSTRUCTOR">Giảng viên (INSTRUCTOR)</option>
                  <option value="ADMIN">Quản trị viên (ADMIN)</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>
                  {editingId ? 'Mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu (mặc định 12345678)'}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={editingId ? '••••••••' : '12345678'}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Đang lưu...' : (editingId ? 'Lưu thay đổi' : 'Tạo tài khoản')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
