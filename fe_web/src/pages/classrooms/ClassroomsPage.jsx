import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

function formatDateTime(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return String(dt);
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function ClassroomsPage() {
  const { user, isAdmin, isInstructor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [classrooms, setClassrooms] = useState([]);
  const [stats, setStats] = useState({ totalCount: 0, liveCount: 0, upcomingCount: 0, endedCount: 0, meetCount: 0, teamsCount: 0 });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [tab, setTab] = useState('ALL'); // ALL | MY | LIVE | UPCOMING | ENDED
  const [platform, setPlatform] = useState('ALL');
  const [subject, setSubject] = useState('');
  const [search, setSearch] = useState('');

  // Join by code modal
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinTargetId, setJoinTargetId] = useState(null);
  const [joinTargetTitle, setJoinTargetTitle] = useState('');
  const [joining, setJoining] = useState(false);

  const loadClassrooms = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (tab === 'MY') params.scope = 'my';
      const res = await api.get('/api/web/classrooms', { params });
      setClassrooms(res.data?.classrooms || []);
      setStats(res.data?.stats || { totalCount: 0, liveCount: 0, upcomingCount: 0, endedCount: 0, meetCount: 0, teamsCount: 0 });
      setCategories(res.data?.categories || []);
    } catch (err) {
      if (err.response?.status !== 401) {
        toast.error(err.response?.data?.error || 'Không thể tải danh sách lớp học trực tuyến.');
      }
    } finally {
      setLoading(false);
    }
  }, [tab, toast]);

  useEffect(() => {
    loadClassrooms();
  }, [loadClassrooms]);

  const filteredClassrooms = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return classrooms.filter((c) => {
      if (tab === 'LIVE' && c.status !== 'LIVE') return false;
      if (tab === 'UPCOMING' && c.status !== 'UPCOMING') return false;
      if (tab === 'ENDED' && c.status !== 'ENDED') return false;
      if (platform !== 'ALL' && c.platform !== platform) return false;
      if (subject && !(c.subject || '').toLowerCase().includes(subject.toLowerCase())) return false;
      if (kw) {
        const hay = `${c.title || ''} ${c.instructorName || ''} ${c.subject || ''} ${c.meetingCode || ''} ${c.courseTitle || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [classrooms, tab, platform, subject, search]);

  const openJoinByCodeModal = (cls = null) => {
    setJoinTargetId(cls ? cls.id : null);
    setJoinTargetTitle(cls ? cls.title : '');
    setJoinCode('');
    setJoinModalOpen(true);
  };

  const handleQuickJoin = async (cls) => {
    if (cls.isLocked) {
      toast.error('Phòng học này hiện đang bị khóa bởi Quản trị viên.');
      return;
    }
    if (cls.meetingCode && !isInstructor) {
      openJoinByCodeModal(cls);
      return;
    }
    setJoining(true);
    try {
      const res = await api.post('/api/web/classrooms/join', {
        classroomId: cls.id,
        code: cls.meetingCode || '',
      });
      toast.success(res.data?.message || 'Tham gia lớp học thành công!');
      if (res.data?.meetingUrl) {
        window.open(res.data.meetingUrl, '_blank', 'noopener,noreferrer');
      }
      loadClassrooms();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tham gia lớp học.');
      if (err.response?.data?.courseId) {
        navigate(`/courses/${err.response.data.courseId}`);
      }
    } finally {
      setJoining(false);
    }
  };

  const handleJoinModalSubmit = async (e) => {
    e.preventDefault();
    if (!joinCode.trim() && !joinTargetId) {
      toast.warning('Vui lòng nhập mã lớp học!');
      return;
    }
    setJoining(true);
    try {
      const res = await api.post('/api/web/classrooms/join', {
        classroomId: joinTargetId,
        code: joinCode.trim(),
      });
      toast.success(res.data?.message || 'Tham gia lớp học thành công!');
      setJoinModalOpen(false);
      if (res.data?.classroomId) {
        navigate(`/classrooms/${res.data.classroomId}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Mã lớp học không hợp lệ hoặc không thể tham gia.');
    } finally {
      setJoining(false);
    }
  };

  const renderStatusBadge = (status) => {
    if (status === 'LIVE') {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} />
          Đang LIVE
        </span>
      );
    }
    if (status === 'UPCOMING') {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }}>
          <i className="fa-regular fa-clock" /> Sắp diễn ra
        </span>
      );
    }
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' }}>
        <i className="fa-solid fa-flag-checkered" /> Đã kết thúc
      </span>
    );
  };

  const manageUrl = isAdmin ? '/admin/classrooms' : '/instructor/classrooms';
  const createUrl = isAdmin ? '/admin/classrooms/create' : '/instructor/classrooms/create';

  return (
    <MainLayout>
      <div className="section" style={{ padding: '28px 0 56px', background: '#f8fafc', minHeight: '80vh' }}>
        <div className="container" style={{ maxWidth: 1220, margin: '0 auto', padding: '0 16px' }}>
          {/* Hero Banner */}
          <div
            style={{
              background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
              border: '1px solid #bae6fd',
              borderRadius: 20,
              padding: '26px 28px',
              marginBottom: 22,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 20,
              boxShadow: '0 4px 16px rgba(12, 74, 110, 0.05)',
            }}
          >
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#fff', border: '1px solid #bae6fd', padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, color: '#0284c7', marginBottom: 10 }}>
                <i className="fa-solid fa-video" /> Phòng học trực tuyến tương tác
              </div>
              <h1 style={{ margin: '0 0 8px', fontSize: '1.75rem', fontWeight: 800, color: '#0c4a6e' }}>
                Lớp học trực tuyến TechEdu
              </h1>
              <p style={{ margin: 0, color: '#334155', fontSize: 14.5, maxWidth: 580 }}>
                Tham gia lớp học qua Google Meet &amp; Microsoft Teams, nhận tài liệu, nộp bài tập và trao đổi trực tiếp cùng giảng viên.
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <div
                onClick={() => setTab('ALL')}
                style={{ cursor: 'pointer', background: '#fff', border: tab === 'ALL' ? '2px solid #0284c7' : '1px solid #dbeafe', borderRadius: 14, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10 }}
              >
                <i className="fa-solid fa-chalkboard-user" style={{ color: '#0284c7', fontSize: 18 }} />
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#0c4a6e', lineHeight: 1.1 }}>{stats.totalCount}</div>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Tổng lớp</div>
                </div>
              </div>
              <div
                onClick={() => setTab('LIVE')}
                style={{ cursor: 'pointer', background: '#fff', border: tab === 'LIVE' ? '2px solid #dc2626' : '1px solid #fecaca', borderRadius: 14, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10 }}
              >
                <i className="fa-solid fa-tower-broadcast" style={{ color: '#dc2626', fontSize: 18 }} />
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#dc2626', lineHeight: 1.1 }}>{stats.liveCount}</div>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Đang LIVE</div>
                </div>
              </div>
              <div
                onClick={() => setTab('UPCOMING')}
                style={{ cursor: 'pointer', background: '#fff', border: tab === 'UPCOMING' ? '2px solid #d97706' : '1px solid #fde68a', borderRadius: 14, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10 }}
              >
                <i className="fa-regular fa-calendar-check" style={{ color: '#d97706', fontSize: 18 }} />
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#b45309', lineHeight: 1.1 }}>{stats.upcomingCount}</div>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Sắp tới</div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Tabs + Actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                { key: 'ALL', label: 'Tất cả lớp học', count: stats.totalCount },
                { key: 'MY', label: 'Lớp của tôi', icon: 'fa-solid fa-user-check' },
                { key: 'LIVE', label: 'Đang LIVE', count: stats.liveCount },
                { key: 'UPCOMING', label: 'Sắp diễn ra', count: stats.upcomingCount },
                { key: 'ENDED', label: 'Đã kết thúc', count: stats.endedCount },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: 999,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: tab === item.key ? '1.5px solid #0284c7' : '1.5px solid #dbeafe',
                    background: tab === item.key ? '#0284c7' : '#fff',
                    color: tab === item.key ? '#fff' : '#1e4e68',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {item.icon && <i className={item.icon} />}
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span style={{ background: tab === item.key ? 'rgba(255,255,255,0.22)' : '#e0f2fe', color: tab === item.key ? '#fff' : '#0369a1', fontSize: 11, padding: '1px 7px', borderRadius: 999 }}>
                      {item.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => openJoinByCodeModal(null)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 10, padding: '8px 14px', fontWeight: 700 }}
              >
                <i className="fa-solid fa-key" /> Tham gia bằng mã
              </button>
              {isInstructor && (
                <>
                  <Link to={manageUrl} className="btn btn-outline btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 10, padding: '8px 14px', fontWeight: 700 }}>
                    <i className="fa-solid fa-sliders" /> Quản lý lớp
                  </Link>
                  <Link to={createUrl} className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 10, padding: '8px 14px', fontWeight: 700 }}>
                    <i className="fa-solid fa-plus" /> Tạo lớp mới
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div
            style={{
              display: 'flex',
              gap: 12,
              flexWrap: 'wrap',
              alignItems: 'center',
              background: '#fff',
              padding: '14px 18px',
              borderRadius: 14,
              border: '1px solid #dbeafe',
              marginBottom: 22,
            }}
          >
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <i className="fa-solid fa-magnifying-glass" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontSize: 14 }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên lớp, giảng viên, mã phòng, khóa học..."
                style={{ width: '100%', height: 40, padding: '8px 12px 8px 36px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
              />
            </div>

            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              style={{ height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff', color: '#0c4a6e' }}
            >
              <option value="">Tất cả môn học</option>
              {categories.map((cat) => (
                <option key={cat.id || cat.name} value={cat.name}>{cat.name}</option>
              ))}
            </select>

            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              style={{ height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff', color: '#0c4a6e' }}
            >
              <option value="ALL">Tất cả nền tảng</option>
              <option value="GOOGLE_MEET">Google Meet ({stats.meetCount})</option>
              <option value="MS_TEAMS">Microsoft Teams ({stats.teamsCount})</option>
            </select>
          </div>

          {/* Classrooms Grid */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#64748b' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, marginBottom: 10, color: '#0284c7' }} />
              <div>Đang tải danh sách lớp học...</div>
            </div>
          ) : filteredClassrooms.length === 0 ? (
            <div style={{ background: '#fff', border: '1px dashed #cbd5e1', borderRadius: 16, padding: '56px 20px', textAlign: 'center' }}>
              <div style={{ fontSize: 44, marginBottom: 10, color: '#0284c7' }}><i className="fa-solid fa-graduation-cap" /></div>
              <h3 style={{ margin: '0 0 6px', color: '#0c4a6e' }}>Chưa tìm thấy lớp học phù hợp</h3>
              <p style={{ margin: '0 0 18px', color: '#64748b', fontSize: 14 }}>
                Thử thay đổi bộ lọc hoặc sử dụng mã lớp do giảng viên cung cấp để tham gia.
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openJoinByCodeModal(null)}>
                <i className="fa-solid fa-key" /> Nhập mã tham gia lớp
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 18 }}>
              {filteredClassrooms.map((cls) => (
                <div
                  key={cls.id}
                  style={{
                    background: '#fff',
                    border: '1px solid #dbeafe',
                    borderRadius: 16,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
                  }}
                >
                  {/* Card Top */}
                  <div
                    style={{
                      padding: '12px 16px',
                      background: cls.platform === 'MS_TEAMS' ? 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)' : 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
                      borderBottom: '1px solid #dbeafe',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 12,
                        fontWeight: 700,
                        color: cls.platform === 'MS_TEAMS' ? '#4338ca' : '#0284c7',
                      }}
                    >
                      <i className={cls.platform === 'MS_TEAMS' ? 'fa-solid fa-users-rectangle' : 'fa-solid fa-video'} />
                      {cls.platform === 'MS_TEAMS' ? 'Microsoft Teams' : 'Google Meet'}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {cls.isLocked && (
                        <span style={{ fontSize: 11, fontWeight: 700, background: '#fee2e2', color: '#b91c1c', padding: '3px 8px', borderRadius: 999 }}>
                          <i className="fa-solid fa-lock" /> Khóa
                        </span>
                      )}
                      {renderStatusBadge(cls.status)}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div style={{ padding: '16px 18px', flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {cls.subject && (
                        <span style={{ fontSize: 11.5, fontWeight: 700, background: '#f0f7ff', color: '#0369a1', border: '1px solid #dbeafe', padding: '2px 8px', borderRadius: 6 }}>
                          {cls.subject}
                        </span>
                      )}
                      {cls.courseTitle && (
                        <span style={{ fontSize: 11.5, fontWeight: 600, background: '#f8fafc', color: '#475569', border: '1px solid #e2e8f0', padding: '2px 8px', borderRadius: 6 }}>
                          <i className="fa-solid fa-book" style={{ marginRight: 4 }} />
                          {cls.courseTitle}
                        </span>
                      )}
                      {cls.isAttended && (
                        <span style={{ fontSize: 11.5, fontWeight: 700, background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: 6 }}>
                          <i className="fa-solid fa-check" /> Đã tham gia
                        </span>
                      )}
                    </div>

                    <Link to={`/classrooms/${cls.id}`} style={{ textDecoration: 'none', color: '#0c4a6e' }}>
                      <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, lineHeight: 1.4 }}>{cls.title}</h3>
                    </Link>

                    {cls.description && (
                      <p style={{ margin: 0, fontSize: 13.5, color: '#475569', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {cls.description}
                      </p>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, color: '#334155', marginTop: 'auto', paddingTop: 6 }}>
                      <div>
                        <i className="fa-solid fa-chalkboard-user" style={{ width: 18, color: '#0284c7' }} />
                        Giảng viên: <strong>{cls.instructorName}</strong>
                      </div>
                      <div>
                        <i className="fa-regular fa-clock" style={{ width: 18, color: '#0284c7' }} />
                        {cls.scheduleText || (cls.startTime ? formatDateTime(cls.startTime) : 'Theo lịch trực tuyến')}
                      </div>
                      {cls.meetingCode && (
                        <div>
                          <i className="fa-solid fa-key" style={{ width: 18, color: '#0284c7' }} />
                          Mã phòng: <code style={{ background: '#f1f5f9', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>{cls.meetingCode}</code>
                        </div>
                      )}
                    </div>

                    {/* Mini stats */}
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12, color: '#64748b', borderTop: '1px solid #f1f5f9', paddingTop: 10, marginTop: 4 }}>
                      <span><i className="fa-solid fa-users" /> {cls.attendeeCount || 0}/{cls.maxParticipants || 100}</span>
                      <span><i className="fa-solid fa-file-lines" /> {cls.materialCount || 0} tài liệu</span>
                      <span><i className="fa-solid fa-clipboard-list" /> {cls.assignmentCount || 0} bài tập</span>
                      <span><i className="fa-solid fa-star" style={{ color: '#f59e0b' }} /> {cls.rating || 5.0}</span>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div style={{ padding: '12px 16px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', gap: 8 }}>
                    <Link
                      to={`/classrooms/${cls.id}`}
                      className="btn btn-outline btn-sm"
                      style={{ flex: 1, textAlign: 'center', borderRadius: 10, fontWeight: 700, padding: '8px 10px' }}
                    >
                      <i className="fa-solid fa-door-open" /> Chi tiết lớp
                    </Link>
                    <button
                      type="button"
                      disabled={joining || cls.isLocked}
                      onClick={() => handleQuickJoin(cls)}
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1, borderRadius: 10, fontWeight: 700, padding: '8px 10px' }}
                    >
                      <i className="fa-solid fa-video" /> Vào phòng
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Join by Code Modal */}
      {joinModalOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setJoinModalOpen(false)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 440, overflow: 'hidden', boxShadow: '0 24px 48px rgba(15,23,42,0.22)', border: '1px solid #dbeafe' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '16px 20px', background: '#f0f7ff', borderBottom: '1px solid #dbeafe', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0c4a6e' }}>
                <i className="fa-solid fa-key" style={{ color: '#0284c7', marginRight: 8 }} />
                {joinTargetTitle ? 'Nhập mật khẩu phòng học' : 'Tham gia lớp học bằng mã'}
              </h3>
              <button type="button" onClick={() => setJoinModalOpen(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748b' }}>
                &times;
              </button>
            </div>
            <form onSubmit={handleJoinModalSubmit} style={{ padding: 20 }}>
              {joinTargetTitle && (
                <div style={{ marginBottom: 12, padding: '10px 12px', background: '#f8fafc', borderRadius: 10, fontSize: 13.5, color: '#0c4a6e', border: '1px solid #e2e8f0' }}>
                  Lớp học: <strong>{joinTargetTitle}</strong>
                </div>
              )}
              <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>
                Mã lớp học / Mật khẩu phòng <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                autoFocus
                required
                style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box', marginBottom: 16 }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setJoinModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={joining}>
                  {joining ? 'Đang kiểm tra...' : 'Tham gia ngay'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
