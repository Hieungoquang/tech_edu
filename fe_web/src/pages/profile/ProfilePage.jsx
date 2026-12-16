import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../api/client';

export default function ProfilePage() {
  const { user: authUser, loading: authLoading, refreshAuth } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState(null);
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(searchParams.get('edit') === 'true' ? 'edit' : 'info');

  // Edit info form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingInfo, setSavingInfo] = useState(false);

  // Avatar upload
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Change password form
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/profile');
      const u = res.data?.user;
      setProfile(u || null);
      setStats(res.data?.stats || null);
      setEnrolledCourses(res.data?.enrolledCourses || []);
      if (u) {
        setFullName(u.fullName || '');
        setPhone(u.phone || '');
      }
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/auth/login');
        return;
      }
      toast.error('Không thể tải thông tin hồ sơ.');
    } finally {
      setLoading(false);
    }
  }, [navigate, toast]);

  useEffect(() => {
    if (!authLoading) {
      if (!authUser) {
        navigate('/auth/login');
      } else {
        loadProfile();
      }
    }
  }, [authLoading, authUser, loadProfile, navigate]);

  const handleUpdateInfo = async (e) => {
    e.preventDefault();
    setSavingInfo(true);
    try {
      const res = await api.post('/api/web/profile/update', {
        fullName: fullName.trim(),
        phone: phone.trim(),
      });
      setProfile(res.data?.user || profile);
      toast.success(res.data?.message || 'Cập nhật thông tin thành công!');
      await refreshAuth();
      setActiveTab('info');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật thông tin!');
    } finally {
      setSavingInfo(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('avatarFile', file);
    setUploadingAvatar(true);
    try {
      const res = await api.post('/api/web/profile/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setProfile(res.data?.user || { ...profile, avatarUrl: res.data?.avatarUrl });
      toast.success(res.data?.message || 'Cập nhật ảnh đại diện thành công!');
      await refreshAuth();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi tải ảnh đại diện!');
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('Mật khẩu mới phải có ít nhất 8 ký tự!');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Mật khẩu xác nhận không khớp!');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await api.post('/api/web/profile/change-password', {
        oldPassword,
        newPassword,
        confirmPassword,
      });
      toast.success(res.data?.message || 'Đã thay đổi mật khẩu thành công!');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi đổi mật khẩu!');
    } finally {
      setSavingPassword(false);
    }
  };

  const roleLabel =
    profile?.role === 'ADMIN'
      ? 'Quản trị viên'
      : profile?.role === 'INSTRUCTOR'
      ? 'Giảng viên'
      : 'Học viên';

  const avatarInitial = (profile?.fullName || profile?.userName || 'U').charAt(0).toUpperCase();

  return (
    <MainLayout>
      <div className="container" style={{ paddingTop: 24, paddingBottom: 60 }}>
        {loading || !profile ? (
          <div style={{ padding: '64px 20px', textAlign: 'center', color: 'var(--muted)' }}>
            <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 8 }} /> Đang tải hồ sơ cá nhân...
          </div>
        ) : (
          <div
            style={{
              maxWidth: 860,
              margin: '16px auto',
              background: '#ffffff',
              border: '1px solid var(--line)',
              borderRadius: 20,
              boxShadow: '0 10px 30px rgba(0,0,0,0.06)',
              overflow: 'hidden',
            }}
          >
            {/* Header Banner */}
            <div
              style={{
                background: '#f0f7ff',
                borderBottom: '1px solid #93c5fd',
                padding: '32px 32px',
                color: '#111111',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 20,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                <div style={{ position: 'relative' }}>
                  <div
                    style={{
                      width: 88,
                      height: 88,
                      borderRadius: '50%',
                      background: '#ffffff',
                      border: '4px solid #ffffff',
                      color: '#111111',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 36,
                      fontWeight: 800,
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                      overflow: 'hidden',
                    }}
                  >
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt="Avatar"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <span>{avatarInitial}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    title="Đổi ảnh đại diện"
                    style={{
                      position: 'absolute',
                      right: -2,
                      bottom: -2,
                      width: 30,
                      height: 30,
                      borderRadius: '50%',
                      border: '2px solid #fff',
                      background: '#4a9dec',
                      color: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <i className={uploadingAvatar ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-camera'} />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.gif,.webp"
                    onChange={handleAvatarChange}
                    style={{ display: 'none' }}
                  />
                </div>

                <div>
                  <h1 style={{ margin: '0 0 6px', fontSize: 25, fontWeight: 800, color: '#111111' }}>
                    {profile.fullName || profile.userName}
                  </h1>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        background: 'rgba(255,255,255,0.85)',
                        color: '#4a9dec',
                        border: '1px solid #e5e7eb',
                        padding: '3px 12px',
                        borderRadius: 20,
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      {roleLabel}
                    </span>
                    <span style={{ fontSize: 13.5, color: '#2b84d8', fontWeight: 600 }}>{profile.email}</span>
                  </div>
                </div>
              </div>

              {stats && (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '8px 14px', textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#4a9dec' }}>Lv.{stats.level ?? 1}</div>
                    <div style={{ fontSize: 11, color: '#527a9a', fontWeight: 600 }}>{stats.totalXp ?? 0} XP</div>
                  </div>
                  <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '8px 14px', textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#1d6fb8' }}>
                      <i className="fa-solid fa-fire" style={{ marginRight: 4 }} />
                      {stats.streak ?? 0}
                    </div>
                    <div style={{ fontSize: 11, color: '#527a9a', fontWeight: 600 }}>Ngày streak</div>
                  </div>
                  <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '8px 14px', textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#059669' }}>{stats.enrolledCount ?? 0}</div>
                    <div style={{ fontSize: 11, color: '#527a9a', fontWeight: 600 }}>Khóa học</div>
                  </div>
                </div>
              )}
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 6, padding: '14px 32px 0', borderBottom: '1px solid #edf6ff', flexWrap: 'wrap' }}>
              {[
                { id: 'info', icon: 'fa-solid fa-id-card', label: 'Thông tin tài khoản' },
                { id: 'edit', icon: 'fa-solid fa-user-pen', label: 'Chỉnh sửa hồ sơ' },
                { id: 'password', icon: 'fa-solid fa-key', label: 'Đổi mật khẩu' },
                { id: 'courses', icon: 'fa-solid fa-book-open', label: `Khóa học (${enrolledCourses.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    padding: '10px 14px',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    color: activeTab === tab.id ? '#4a9dec' : '#527a9a',
                    borderBottom: activeTab === tab.id ? '2.5px solid #4a9dec' : '2.5px solid transparent',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                  }}
                >
                  <i className={tab.icon} /> {tab.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div style={{ padding: 32 }}>
              {activeTab === 'info' && (
                <div>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', margin: '0 0 16px' }}>
                    Thông tin tài khoản
                  </h3>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                      gap: 16,
                      marginBottom: 24,
                    }}
                  >
                    {[
                      { label: 'Tên đăng nhập', value: profile.userName },
                      { label: 'Họ và tên', value: profile.fullName || 'Chưa cập nhật' },
                      { label: 'Số điện thoại', value: profile.phone || 'Chưa cập nhật' },
                      { label: 'Địa chỉ Email', value: profile.email },
                      { label: 'Vai trò hệ thống', value: roleLabel },
                      { label: 'Bài học đã hoàn thành', value: `${stats?.completedLessonsCount ?? 0} bài học` },
                    ].map((item, i) => (
                      <div
                        key={i}
                        style={{ background: '#f0f7ff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '14px 18px' }}
                      >
                        <label
                          style={{
                            display: 'block',
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: '#527a9a',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            marginBottom: 5,
                          }}
                        >
                          {item.label}
                        </label>
                        <p style={{ margin: 0, fontSize: 15.5, fontWeight: 600, color: 'var(--ink)' }}>{item.value}</p>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: 12,
                      marginTop: 24,
                      borderTop: '1px solid #edf6ff',
                      paddingTop: 20,
                    }}
                  >
                    <Link to="/" className="btn btn-outline">
                      <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} />
                      Quay về Trang chủ
                    </Link>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setActiveTab('edit')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
                    >
                      <i className="fa-solid fa-user-pen" /> Cập nhật thông tin
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'edit' && (
                <form onSubmit={handleUpdateInfo} style={{ maxWidth: 540 }}>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', margin: '0 0 16px' }}>
                    Chỉnh sửa thông tin cá nhân
                  </h3>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#111111', marginBottom: 6 }}>
                      Ảnh đại diện
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingAvatar}
                      >
                        <i className="fa-solid fa-upload" style={{ marginRight: 6 }} />
                        {uploadingAvatar ? 'Đang tải ảnh...' : 'Tải ảnh từ máy tính'}
                      </button>
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>Hỗ trợ JPG, PNG, GIF, WEBP</span>
                    </div>
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#111111', marginBottom: 6 }}>
                      Họ và tên
                    </label>
                    <input
                      type="text"
                      className="input"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#111111', marginBottom: 6 }}>
                      Số điện thoại
                    </label>
                    <input
                      type="tel"
                      className="input"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#111111', marginBottom: 6 }}>
                      Email (không thể thay đổi)
                    </label>
                    <input
                      type="email"
                      className="input"
                      value={profile.email || ''}
                      disabled
                      style={{ width: '100%', background: '#f8fafc', color: '#64748b' }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn btn-primary" disabled={savingInfo}>
                      {savingInfo ? 'Đang lưu...' : 'Lưu thay đổi'}
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => setActiveTab('info')}>
                      Hủy
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'password' && (
                <form onSubmit={handleChangePassword} style={{ maxWidth: 480 }}>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', margin: '0 0 16px' }}>
                    Đổi mật khẩu
                  </h3>

                  <div style={{ marginBottom: 14 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#111111', marginBottom: 6 }}>
                      Mật khẩu hiện tại
                    </label>
                    <input
                      type="password"
                      className="input"
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      required
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#111111', marginBottom: 6 }}>
                      Mật khẩu mới (tối thiểu 8 ký tự)
                    </label>
                    <input
                      type="password"
                      className="input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={8}
                      required
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#111111', marginBottom: 6 }}>
                      Xác nhận mật khẩu mới
                    </label>
                    <input
                      type="password"
                      className="input"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={8}
                      required
                      style={{ width: '100%' }}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                    {savingPassword ? 'Đang xử lý...' : 'Cập nhật mật khẩu'}
                  </button>
                </form>
              )}

              {activeTab === 'courses' && (
                <div>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', margin: '0 0 16px' }}>
                    Khóa học đã đăng ký
                  </h3>
                  {enrolledCourses.length === 0 ? (
                    <div style={{ padding: '36px 20px', textAlign: 'center', background: '#f8fafc', borderRadius: 12, border: '1px dashed #cbd5e1' }}>
                      <p style={{ margin: '0 0 12px', color: 'var(--muted)' }}>Bạn chưa đăng ký khóa học nào.</p>
                      <Link to="/courses" className="btn btn-sm btn-primary">
                        Khám phá khóa học
                      </Link>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {enrolledCourses.map((c) => (
                        <div
                          key={c.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 16,
                            padding: '14px 18px',
                            borderRadius: 12,
                            border: '1px solid #e5e7eb',
                            background: '#f8fbff',
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 220 }}>
                            <div style={{ fontSize: 15, fontWeight: 700, color: '#111111', marginBottom: 4 }}>{c.title}</div>
                            <div style={{ fontSize: 12.5, color: '#527a9a', marginBottom: 8 }}>
                              {c.category || 'CNTT'} • {c.completedLessons || 0}/{c.totalLessons || 0} bài học ({c.progressPercent || 0}%)
                            </div>
                            <div style={{ height: 7, background: '#e5e7eb', borderRadius: 99, overflow: 'hidden', maxWidth: 320 }}>
                              <div
                                style={{
                                  height: '100%',
                                  width: `${c.progressPercent || 0}%`,
                                  background: c.progressPercent >= 100 ? '#10b981' : '#4a9dec',
                                  borderRadius: 99,
                                }}
                              />
                            </div>
                          </div>
                          <Link to={`/courses/lesson?courseId=${c.id}`} className="btn btn-sm btn-outline">
                            Vào học <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
