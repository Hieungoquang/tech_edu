import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../api/client';

function formatNotifTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function getNotifIconStyle(type) {
  switch (type) {
    case 'EXAM':
      return { bg: '#fef3c7', color: '#d97706', icon: 'fa-solid fa-trophy' };
    case 'LESSON':
      return { bg: '#e0f2fe', color: '#0284c7', icon: 'fa-solid fa-book-open' };
    case 'COURSE':
      return { bg: '#e0f2fe', color: '#0369a1', icon: 'fa-solid fa-graduation-cap' };
    case 'SYSTEM':
      return { bg: '#f3e8ff', color: '#7e22ce', icon: 'fa-solid fa-gear' };
    default:
      return { bg: '#edf6ff', color: '#2b5b7c', icon: 'fa-solid fa-bell' };
  }
}

export default function NotificationsPage() {
  const { user, loading: authLoading, setUnreadNotifications } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/notifications');
      setNotifications(res.data?.notifications || []);
      if (res.data?.unreadCount !== undefined) {
        setUnreadNotifications(res.data.unreadCount);
      }
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/auth/login');
        return;
      }
      toast.error('Không thể tải danh sách thông báo.');
    } finally {
      setLoading(false);
    }
  }, [navigate, setUnreadNotifications, toast]);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        navigate('/auth/login');
      } else {
        loadNotifications();
      }
    }
  }, [authLoading, user, loadNotifications, navigate]);

  const markSingleRead = async (id) => {
    try {
      const res = await api.post(`/api/web/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      if (res.data?.unreadCount !== undefined) {
        setUnreadNotifications(res.data.unreadCount);
      }
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/api/web/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifications(0);
      toast.success('Đã đánh dấu tất cả thông báo là đã đọc.');
    } catch {
      toast.error('Không thể cập nhật trạng thái thông báo.');
    }
  };

  const filtered = notifications.filter((n) => {
    const q = search.trim().toLowerCase();
    const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
    if (q && !text.includes(q)) return false;
    if (typeFilter && (n.type || 'GENERAL') !== typeFilter) return false;
    if (readFilter === 'unread' && n.isRead) return false;
    if (readFilter === 'read' && !n.isRead) return false;
    return true;
  });

  return (
    <MainLayout>
      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          {/* Toolbar */}
          <div
            className="toolbar"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 14,
              marginBottom: 20,
            }}
          >
            <div style={{ display: 'flex', gap: 12, flex: 1, minWidth: 280, flexWrap: 'wrap' }}>
              <div className="search" style={{ flex: 1, minWidth: 200 }}>
                <input
                  type="text"
                  placeholder="Tìm kiếm thông báo..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select className="select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="">Tất cả loại thông báo</option>
                <option value="EXAM">Bài thi &amp; Kiểm tra</option>
                <option value="LESSON">Bài học &amp; Thực hành</option>
                <option value="COURSE">Khóa học</option>
                <option value="SYSTEM">Hệ thống</option>
              </select>
              <select className="select" value={readFilter} onChange={(e) => setReadFilter(e.target.value)}>
                <option value="">Tất cả trạng thái</option>
                <option value="unread">Chưa đọc</option>
                <option value="read">Đã đọc</option>
              </select>
            </div>
            <div>
              <button
                type="button"
                className="btn btn-outline"
                onClick={markAllRead}
                style={{
                  background: '#fff',
                  borderRadius: 10,
                  fontSize: 13.5,
                  padding: '8px 14px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  whiteSpace: 'nowrap',
                }}
              >
                <i className="fa-solid fa-check-double" /> Đánh dấu tất cả đã đọc
              </button>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--muted)' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 8 }} /> Đang tải thông báo...
            </div>
          ) : notifications.length === 0 ? (
            <div
              className="empty-placeholder"
              style={{
                padding: '64px 20px',
                textAlign: 'center',
                background: '#ffffff',
                borderRadius: 14,
                border: '1px dashed var(--line)',
              }}
            >
              <div className="empty-icon" style={{ fontSize: 52, marginBottom: 12, color: '#0284c7' }}>
                <i className="fa-solid fa-bell" />
              </div>
              <h3 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px' }}>
                Bạn chưa có thông báo nào
              </h3>
              <p style={{ fontSize: 15, color: 'var(--muted)', maxWidth: 480, margin: '0 auto' }}>
                Thông báo kết quả làm bài thi, hoàn thành khóa học và tin tức hệ thống sẽ hiển thị tại đây.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div
              style={{
                padding: '48px 20px',
                textAlign: 'center',
                background: '#ffffff',
                borderRadius: 14,
                border: '1px dashed var(--line)',
              }}
            >
              <div style={{ fontSize: 40, marginBottom: 8, color: '#64748b' }}>
                <i className="fa-solid fa-magnifying-glass" />
              </div>
              <h4 style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', margin: '0 0 4px' }}>
                Không tìm thấy thông báo phù hợp
              </h4>
              <p style={{ fontSize: 14, color: 'var(--muted)', margin: 0 }}>
                Vui lòng thử tìm kiếm với từ khóa hoặc bộ lọc khác.
              </p>
            </div>
          ) : (
            <div>
              {filtered.map((n) => {
                const iconStyle = getNotifIconStyle(n.type);
                const unread = !n.isRead;
                return (
                  <div
                    key={n.id}
                    style={{
                      background: unread ? '#f0f7ff' : '#ffffff',
                      border: `1px solid ${unread ? '#0284c7' : 'var(--line, #dbeafe)'}`,
                      borderRadius: 12,
                      padding: '18px 20px',
                      marginBottom: 12,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 16,
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 20,
                        flexShrink: 0,
                        background: iconStyle.bg,
                        color: iconStyle.color,
                      }}
                    >
                      <i className={iconStyle.icon} />
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 15.5,
                          fontWeight: 700,
                          color: 'var(--ink)',
                          margin: '0 0 4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        {unread && (
                          <span
                            title="Chưa đọc"
                            style={{
                              width: 9,
                              height: 9,
                              borderRadius: '50%',
                              background: '#38bdf8',
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <span>{n.title}</span>
                      </div>
                      <p style={{ fontSize: 14, color: 'var(--muted)', margin: '0 0 8px', lineHeight: 1.45 }}>
                        {n.message}
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <span style={{ fontSize: 12, color: '#527a9a', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <i className="fa-regular fa-clock" />
                          <span>{formatNotifTime(n.createdAt)}</span>
                        </span>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          {n.linkUrl && (
                            <Link
                              to={n.linkUrl}
                              onClick={() => {
                                if (unread) markSingleRead(n.id);
                              }}
                              className="btn btn-sm btn-outline"
                              style={{ fontSize: 11.5, padding: '3px 8px' }}
                            >
                              Xem chi tiết <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                            </Link>
                          )}
                          {unread && (
                            <button
                              type="button"
                              onClick={() => markSingleRead(n.id)}
                              className="btn btn-sm btn-outline"
                              style={{ fontSize: 11.5, padding: '3px 8px' }}
                            >
                              Đánh dấu đã đọc
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </MainLayout>
  );
}
