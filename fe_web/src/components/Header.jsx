import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/client';

export default function Header() {
  const { user, logout, unreadNotifications, setUnreadNotifications, isAdmin, isInstructor } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifList, setNotifList] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState({ courses: [], lessons: [] });
  const [searchLoading, setSearchLoading] = useState(false);

  const notifRef = useRef(null);
  const userMenuRef = useRef(null);

  const path = location.pathname;
  const isActive = (prefixes) => prefixes.some((p) => (p === '/' ? path === '/' : path.startsWith(p)));

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setUserMenuOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
    setNotifOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!searchOpen) return;
    if (!searchQuery.trim()) {
      setSearchResults({ courses: [], lessons: [] });
      return;
    }
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await api.get('/api/web/search', { params: { q: searchQuery } });
        setSearchResults(res.data || { courses: [], lessons: [] });
      } catch {
        setSearchResults({ courses: [], lessons: [] });
      } finally {
        setSearchLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const toggleNotif = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && user) {
      setNotifLoading(true);
      try {
        const res = await api.get('/api/web/notifications', { params: { limitHeader: true } });
        setNotifList(res.data?.notifications || []);
        if (res.data?.unreadCount !== undefined) setUnreadNotifications(res.data.unreadCount);
      } catch {
        // ignore
      } finally {
        setNotifLoading(false);
      }
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/api/web/notifications/read-all');
      setUnreadNotifications(0);
      setNotifList((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Bạn đã đăng xuất thành công!');
    navigate('/');
  };

  const avatarInitial = (user?.fullName || user?.userName || 'U').charAt(0).toUpperCase();

  return (
    <>
      <header className="site-header">
        <div className="container nav-wrap">
          <Link className="brand" to="/">
            <span className="brand-mark">
              <img src="/images/logo.svg" alt="TechEdu Logo" />
            </span>
            <span className="brand-copy">
              <strong>
                Tech<span>Edu</span>
              </strong>
              <small>LEARNING HUB</small>
            </span>
          </Link>

          <button
            className="nav-toggle"
            type="button"
            aria-label="Mở menu"
            onClick={() => setMobileNavOpen((prev) => !prev)}
          >
            <span />
            <span />
            <span />
          </button>

          <nav className={`main-nav${mobileNavOpen ? ' open' : ''}`} id="mainNav">
            <Link to="/" className={isActive(['/']) ? 'active' : ''}>
              Trang chủ
            </Link>
            <Link to="/courses" className={isActive(['/courses', '/lessons', '/flashcards']) ? 'active' : ''}>
              Học tập
            </Link>
            <Link to="/classrooms" className={isActive(['/classrooms']) ? 'active' : ''}>
              Lớp học
            </Link>
            <Link
              to="/practice"
              className={isActive(['/practice', '/challenges', '/exam', '/certbank/student']) ? 'active' : ''}
            >
              Luyện tập
            </Link>
            <Link to="/community" className={isActive(['/community']) ? 'active' : ''}>
              Thảo luận
            </Link>
            <Link to="/progress/achievements" className={isActive(['/progress']) ? 'active' : ''}>
              Huy hiệu &amp; BXH
            </Link>
            <Link to="/certificates" className={isActive(['/certificates']) ? 'active' : ''}>
              Chứng chỉ
            </Link>
          </nav>

          <div className="nav-actions">
            <button
              className="icon-btn"
              type="button"
              aria-label="Tìm kiếm"
              title="Tìm kiếm nhanh (Ctrl+K)"
              onClick={() => setSearchOpen(true)}
              style={{ cursor: 'pointer' }}
            >
              <i className="fa-solid fa-magnifying-glass" style={{ fontSize: 15 }} />
            </button>

            {user && (
              <div className="header-notif-wrap" ref={notifRef} style={{ position: 'relative' }}>
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="Thông báo"
                  onClick={toggleNotif}
                  style={{ position: 'relative', cursor: 'pointer' }}
                >
                  <i className="fa-regular fa-bell" style={{ fontSize: 16 }} />
                  {unreadNotifications > 0 && (
                    <span
                      style={{
                        display: 'inline-flex',
                        position: 'absolute',
                        top: -2,
                        right: -2,
                        background: '#ef4444',
                        color: '#fff',
                        fontSize: 10,
                        fontWeight: 800,
                        borderRadius: 10,
                        minWidth: 16,
                        height: 16,
                        padding: '0 4px',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1.5px solid #fff',
                      }}
                    >
                      {unreadNotifications > 99 ? '99+' : unreadNotifications}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: '100%',
                      marginTop: 8,
                      width: 340,
                      background: '#fff',
                      border: '1px solid #dbeafe',
                      borderRadius: 14,
                      boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                      zIndex: 9999,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        padding: '12px 16px',
                        background: '#f0f7ff',
                        borderBottom: '1px solid #dbeafe',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: 14, color: '#0c4a6e' }}>Thông báo</span>
                      <button
                        type="button"
                        onClick={markAllRead}
                        style={{ background: 'none', border: 'none', fontSize: 12, color: '#0ea5e9', fontWeight: 600, cursor: 'pointer' }}
                      >
                        Đã đọc tất cả
                      </button>
                    </div>
                    <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                      {notifLoading ? (
                        <div style={{ padding: '24px 16px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                          Đang tải thông báo...
                        </div>
                      ) : notifList.length === 0 ? (
                        <div style={{ padding: '24px 16px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                          Chưa có thông báo nào.
                        </div>
                      ) : (
                        notifList.map((n) => (
                          <div
                            key={n.id}
                            onClick={async () => {
                              if (!n.isRead) {
                                await api.post(`/api/web/notifications/${n.id}/read`).catch(() => {});
                                setUnreadNotifications((c) => Math.max(0, c - 1));
                              }
                              setNotifOpen(false);
                              if (n.link) navigate(n.link);
                            }}
                            style={{
                              padding: '11px 16px',
                              borderBottom: '1px solid #f1f5f9',
                              cursor: 'pointer',
                              background: n.isRead ? '#fff' : '#f0f9ff',
                            }}
                          >
                            <div style={{ fontWeight: n.isRead ? 600 : 700, fontSize: 13, color: '#0f172a' }}>{n.title}</div>
                            <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{n.message}</div>
                          </div>
                        ))
                      )}
                    </div>
                    <div style={{ padding: '10px 16px', background: '#f0f7ff', borderTop: '1px solid #dbeafe', textAlign: 'center' }}>
                      <Link to="/notifications" style={{ fontSize: 13, fontWeight: 700, color: '#0ea5e9', textDecoration: 'none' }}>
                        Xem tất cả thông báo <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            {user ? (
              <div className="user-chip-wrap" ref={userMenuRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="user-chip"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  style={{
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '5px 10px',
                    borderRadius: 20,
                    background: 'rgba(0,0,0,0.02)',
                    border: '1px solid rgba(0,0,0,0.06)',
                  }}
                >
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 100%)',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      flexShrink: 0,
                    }}
                  >
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <span>{avatarInitial}</span>
                    )}
                  </div>
                  <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0c4a6e', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {user.fullName || user.userName}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      {user.role === 'ADMIN' ? 'Quản trị viên' : user.role === 'INSTRUCTOR' ? 'Giảng viên' : 'Học viên'}
                    </div>
                  </div>
                  <i className={`fa-solid fa-chevron-${userMenuOpen ? 'up' : 'down'}`} style={{ fontSize: 11, color: '#64748b' }} />
                </button>

                {userMenuOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: '100%',
                      marginTop: 8,
                      background: '#fff',
                      border: '1px solid #dbeafe',
                      borderRadius: 12,
                      minWidth: 220,
                      padding: 6,
                      boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12)',
                      zIndex: 60,
                    }}
                  >
                    {isAdmin && (
                      <Link className="dropdown-item" to="/admin/dashboard" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, color: '#0369a1', fontWeight: 700, textDecoration: 'none', fontSize: 13.5 }}>
                        <i className="fa-solid fa-shield-halved" /> Quản trị Hệ thống
                      </Link>
                    )}
                    {isInstructor && (
                      <Link className="dropdown-item" to="/instructor/dashboard" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, color: '#0284c7', fontWeight: 700, textDecoration: 'none', fontSize: 13.5 }}>
                        <i className="fa-solid fa-chalkboard-user" /> Cổng Giảng viên
                      </Link>
                    )}
                    <Link className="dropdown-item" to="/profile" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, color: '#0c4a6e', textDecoration: 'none', fontSize: 13.5 }}>
                      <i className="fa-regular fa-user" /> Hồ sơ cá nhân
                    </Link>
                    <Link className="dropdown-item" to="/progress" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, color: '#0c4a6e', textDecoration: 'none', fontSize: 13.5 }}>
                      <i className="fa-solid fa-chart-line" /> Tiến độ học tập
                    </Link>
                    <Link className="dropdown-item" to="/certificates" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, color: '#0c4a6e', textDecoration: 'none', fontSize: 13.5 }}>
                      <i className="fa-solid fa-award" /> Chứng chỉ của tôi
                    </Link>
                    <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '4px 0' }} />
                    <button
                      type="button"
                      onClick={handleLogout}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '9px 12px',
                        borderRadius: 8,
                        background: 'none',
                        border: 'none',
                        color: '#ef4444',
                        fontSize: 13.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <i className="fa-solid fa-right-from-bracket" /> Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Link to="/auth/login" className="btn btn-outline" style={{ padding: '7px 14px', fontSize: 13.5 }}>
                  Đăng nhập
                </Link>
                <Link to="/auth/register" className="btn btn-primary" style={{ padding: '7px 14px', fontSize: 13.5 }}>
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Global Search Modal (Ctrl+K) */}
      {searchOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 99990,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            paddingTop: '10vh',
          }}
          onClick={() => setSearchOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 580,
              background: '#fff',
              borderRadius: 16,
              boxShadow: '0 24px 48px rgba(15, 23, 42, 0.25)',
              overflow: 'hidden',
              margin: '0 16px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', padding: '14px 18px', borderBottom: '1px solid #e2e8f0', gap: 12 }}>
              <i className="fa-solid fa-magnifying-glass" style={{ color: '#0ea5e9', fontSize: 16 }} />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm khóa học, bài học..."
                style={{ flex: 1, border: 'none', outline: 'none', fontSize: 15, color: '#0f172a' }}
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 12, color: '#64748b', cursor: 'pointer' }}
              >
                ESC
              </button>
            </div>
            <div style={{ maxHeight: 400, overflowY: 'auto', padding: 12 }}>
              {searchLoading ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>Đang tìm kiếm...</div>
              ) : !searchQuery.trim() ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13.5 }}>
                  Nhập từ khóa để tìm khóa học hoặc bài giảng trong TechEdu.
                </div>
              ) : searchResults.courses.length === 0 && searchResults.lessons.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13.5 }}>
                  Không tìm thấy kết quả phù hợp với "{searchQuery}".
                </div>
              ) : (
                <>
                  {searchResults.courses.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', padding: '4px 10px' }}>
                        Khóa học ({searchResults.courses.length})
                      </div>
                      {searchResults.courses.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(`/courses/${c.id}`);
                          }}
                          style={{ padding: '10px 12px', borderRadius: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = '#f0f9ff')}
                          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                        >
                          <i className="fa-solid fa-book-open" style={{ color: '#0ea5e9' }} />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 14, color: '#0f172a' }}>{c.title}</div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>{c.category || 'Khóa học'}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {searchResults.lessons.length > 0 && (
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', padding: '4px 10px' }}>
                        Bài học ({searchResults.lessons.length})
                      </div>
                      {searchResults.lessons.map((l) => (
                        <div
                          key={l.id}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(`/courses/${l.courseId}/lessons/${l.id}`);
                          }}
                          style={{ padding: '10px 12px', borderRadius: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = '#f0f9ff')}
                          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                        >
                          <i className="fa-solid fa-play-circle" style={{ color: '#0284c7' }} />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 14, color: '#0f172a' }}>{l.title}</div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>{l.courseTitle}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
