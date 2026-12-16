import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api from '../../api/client';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import CreateClassroomModal from '../../components/CreateClassroomModal';

export default function ClassroomManagePage({ layout }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();
  const location = useLocation();

  const effectiveLayout = layout || (location.pathname.startsWith('/admin') ? 'admin' : location.pathname.startsWith('/instructor') ? 'instructor' : isAdmin ? 'admin' : 'instructor');
  const createUrl = effectiveLayout === 'admin' ? '/admin/classrooms/create' : '/instructor/classrooms/create';

  const [classrooms, setClassrooms] = useState([]);
  const [stats, setStats] = useState({ totalCount: 0, liveCount: 0, upcomingCount: 0, meetCount: 0, teamsCount: 0 });
  const [categories, setCategories] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Edit modal
  const [editing, setEditing] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Broadcast modal
  const [broadcastTarget, setBroadcastTarget] = useState(null);
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/classrooms');
      setClassrooms(res.data?.classrooms || []);
      setStats(res.data?.stats || { totalCount: 0, liveCount: 0, upcomingCount: 0, meetCount: 0, teamsCount: 0 });
      setCategories(res.data?.categories || []);
      setInstructors(res.data?.instructors || []);
      setCourses(res.data?.courses || []);
    } catch (err) {
      if (err.response?.status !== 401) {
        toast.error(err.response?.data?.error || 'Không thể tải danh sách lớp học.');
      }
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return classrooms.filter((c) => {
      if (platformFilter !== 'ALL' && c.platform !== platformFilter) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (subjectFilter && !(c.subject || '').toLowerCase().includes(subjectFilter.toLowerCase())) return false;
      if (kw) {
        const hay = `${c.title || ''} ${c.instructorName || ''} ${c.meetingCode || ''} ${c.subject || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [classrooms, search, subjectFilter, platformFilter, statusFilter]);

  const handleStartNow = async (cls) => {
    try {
      const res = await api.post(`/api/web/classrooms/${cls.id}/start-now`);
      toast.success(res.data?.message || 'Đã mở lớp LIVE!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể mở lớp ngay.');
    }
  };

  const handleEndNow = async (cls) => {
    const ok = await dialog.confirm(`Bạn muốn kết thúc lớp học "${cls.title}"?`, 'Kết thúc lớp học');
    if (!ok) return;
    try {
      const res = await api.post(`/api/web/classrooms/${cls.id}/end-now`, {});
      toast.success(res.data?.message || 'Đã kết thúc lớp học!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể kết thúc lớp học.');
    }
  };

  const handleToggleLock = async (cls) => {
    try {
      const res = await api.post(`/api/web/classrooms/${cls.id}/toggle-lock`);
      toast.success(res.data?.message || 'Đã cập nhật trạng thái khóa phòng.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thay đổi trạng thái khóa.');
    }
  };

  const handleDelete = async (cls) => {
    const ok = await dialog.confirm(`Xóa vĩnh viễn lớp học "${cls.title}"? Hành động này không thể hoàn tác.`, 'Xác nhận xóa');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/classrooms/${cls.id}`);
      toast.success(res.data?.message || 'Đã xóa lớp học!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa lớp học.');
    }
  };

  const openEditModal = (cls) => {
    setEditing({
      id: cls.id,
      title: cls.title || '',
      description: cls.description || '',
      subject: cls.subject || 'Công nghệ thông tin',
      courseId: cls.courseId || '',
      platform: cls.platform || 'GOOGLE_MEET',
      meetingUrl: cls.meetingUrl || '',
      accessType: cls.isPrivate || cls.accessType === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      instructorName: cls.instructorName || '',
      scheduleText: cls.scheduleText || '',
      status: cls.status || 'LIVE',
      maxParticipants: cls.maxParticipants || 100,
      recordingUrl: cls.recordingUrl || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const payload = {
        ...editing,
        courseId: editing.courseId ? Number(editing.courseId) : null,
        maxParticipants: Number(editing.maxParticipants) || 100,
      };
      const res = await api.post(`/api/web/classrooms/${editing.id}/update`, payload);
      toast.success(res.data?.message || 'Cập nhật lớp học thành công!');
      setEditing(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật lớp học.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastTarget || !broadcastMsg.trim()) return;
    setSendingBroadcast(true);
    try {
      const res = await api.post(`/api/web/classrooms/${broadcastTarget.id}/broadcast`, { message: broadcastMsg.trim() });
      toast.success(res.data?.message || 'Đã gửi thông báo!');
      setBroadcastTarget(null);
      setBroadcastMsg('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi thông báo.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const content = (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: '1.45rem', fontWeight: 800, color: '#111111' }}>
            Quản lý Lớp học Trực tuyến
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: '#64748b' }}>
            Tạo phòng Google Meet / MS Teams, kiểm soát trạng thái LIVE, khóa phòng và điểm danh học viên.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/classrooms" className="btn btn-outline btn-sm">
            <i className="fa-solid fa-eye" /> Xem trang Lớp học
          </Link>
          <button type="button" onClick={() => setShowCreateModal(true)} className="btn btn-primary btn-sm">
            <i className="fa-solid fa-plus" /> Thêm Lớp học Trực tuyến
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 20 }}>
        {[
          { label: 'Tổng số lớp học', value: stats.totalCount, icon: 'fa-solid fa-chalkboard-user', bg: '#edf6ff', color: '#111111', border: '#e5e7eb' },
          { label: 'Đang diễn ra (LIVE)', value: stats.liveCount, icon: 'fa-solid fa-tower-broadcast', bg: '#fef2f2', color: '#dc2626', border: '#fecaca' },
          { label: 'Phòng Google Meet', value: stats.meetCount, icon: 'fa-solid fa-video', bg: '#f0f7ff', color: '#4a9dec', border: '#bae0fd' },
          { label: 'Phòng MS Teams', value: stats.teamsCount, icon: 'fa-solid fa-users-rectangle', bg: '#e0effe', color: '#4f46e5', border: '#bae0fd' },
        ].map((s) => (
          <div key={s.label} style={{ background: '#fff', border: `1px solid ${s.border}`, borderRadius: 14, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 42, height: 42, borderRadius: 12, background: s.bg, color: s.color, display: 'grid', placeItems: 'center', fontSize: 18 }}>
              <i className={s.icon} />
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>{s.label}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: s.color }}>{s.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 14, marginBottom: 18, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm tên lớp, giảng viên, mã phòng..."
          style={{ flex: '1 1 220px', padding: '8px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5 }}
        />
        <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff' }}>
          <option value="">Tất cả môn học</option>
          {categories.map((c) => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
        </select>
        <select value={platformFilter} onChange={(e) => setPlatformFilter(e.target.value)} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff' }}>
          <option value="ALL">Tất cả nền tảng</option>
          <option value="GOOGLE_MEET">Google Meet</option>
          <option value="MS_TEAMS">MS Teams</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff' }}>
          <option value="ALL">Tất cả trạng thái</option>
          <option value="LIVE">LIVE</option>
          <option value="UPCOMING">Sắp diễn ra</option>
          <option value="ENDED">Đã kết thúc</option>
        </select>
      </div>

      {/* Table */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, overflowX: 'auto' }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>Đang tải dữ liệu...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>Chưa có lớp học nào phù hợp bộ lọc.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
            <thead>
              <tr style={{ background: '#f0f7ff', borderBottom: '1px solid #e5e7eb', textAlign: 'left', color: '#111111' }}>
                <th style={{ padding: '12px 14px' }}>Lớp học &amp; Môn</th>
                <th style={{ padding: '12px 14px' }}>Giảng viên</th>
                <th style={{ padding: '12px 14px' }}>Nền tảng / Lịch</th>
                <th style={{ padding: '12px 14px' }}>Trạng thái</th>
                <th style={{ padding: '12px 14px' }}>Tham gia</th>
                <th style={{ padding: '12px 14px', textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((cls) => (
                <tr key={cls.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '12px 14px', maxWidth: 300 }}>
                    <Link to={`/classrooms/${cls.id}`} style={{ fontWeight: 700, color: '#111111', textDecoration: 'none', display: 'block', marginBottom: 4 }}>
                      {cls.title}
                    </Link>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11.5 }}>
                      <span style={{ background: '#f0f7ff', color: '#4a9dec', padding: '1px 7px', borderRadius: 4, fontWeight: 600 }}>{cls.subject}</span>
                      {cls.meetingCode && <span style={{ background: '#f1f5f9', color: '#334155', padding: '1px 7px', borderRadius: 4 }}>Mã: {cls.meetingCode}</span>}
                      {cls.isLocked && <span style={{ background: '#fee2e2', color: '#b91c1c', padding: '1px 7px', borderRadius: 4, fontWeight: 700 }}>Đã khóa</span>}
                    </div>
                  </td>
                  <td style={{ padding: '12px 14px', fontWeight: 600, color: '#334155' }}>{cls.instructorName}</td>
                  <td style={{ padding: '12px 14px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: cls.platform === 'MS_TEAMS' ? '#4338ca' : '#4a9dec' }}>
                      <i className={cls.platform === 'MS_TEAMS' ? 'fa-solid fa-users-rectangle' : 'fa-solid fa-video'} />
                      {cls.platform === 'MS_TEAMS' ? 'MS Teams' : 'Google Meet'}
                    </span>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>{cls.scheduleText || 'Theo lịch'}</div>
                  </td>
                  <td style={{ padding: '12px 14px' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '3px 9px',
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 700,
                        background: cls.status === 'LIVE' ? '#fef2f2' : cls.status === 'UPCOMING' ? '#fffbeb' : '#f1f5f9',
                        color: cls.status === 'LIVE' ? '#dc2626' : cls.status === 'UPCOMING' ? '#b45309' : '#475569',
                      }}
                    >
                      {cls.status}
                    </span>
                  </td>
                  <td style={{ padding: '12px 14px', color: '#334155' }}>
                    <div><strong>{cls.attendeeCount || 0}</strong> / {cls.maxParticipants || 100}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>{cls.assignmentCount || 0} bài tập · {cls.materialCount || 0} tài liệu</div>
                  </td>
                  <td style={{ padding: '12px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {(() => {
                      const canEdit = Boolean(isAdmin || cls.canModify);
                      return (
                        <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <Link to={`/classrooms/${cls.id}`} className="btn btn-outline btn-sm" title="Xem chi tiết">
                            <i className="fa-solid fa-eye" />
                          </Link>
                          {canEdit && cls.status !== 'LIVE' && (
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleStartNow(cls)} title="Mở LIVE ngay" style={{ color: '#16a34a', borderColor: '#bbf7d0' }}>
                              <i className="fa-solid fa-play" />
                            </button>
                          )}
                          {canEdit && cls.status === 'LIVE' && (
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEndNow(cls)} title="Kết thúc buổi học" style={{ color: '#1d6fb8', borderColor: '#bae0fd' }}>
                              <i className="fa-solid fa-stop" />
                            </button>
                          )}
                          {canEdit && (
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleLock(cls)} title={cls.isLocked ? 'Mở khóa phòng học' : 'Khóa / Ẩn phòng học'}>
                              <i className={cls.isLocked ? 'fa-solid fa-unlock' : 'fa-solid fa-lock'} />
                            </button>
                          )}
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => { setBroadcastTarget(cls); setBroadcastMsg(''); }} title="Gửi thông báo khẩn">
                            <i className="fa-solid fa-bullhorn" />
                          </button>
                          <a href={`/classrooms/${cls.id}/attendance/export`} className="btn btn-outline btn-sm" title="Xuất CSV điểm danh">
                            <i className="fa-solid fa-file-csv" />
                          </a>
                          {canEdit && (
                            <>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditModal(cls)} title="Chỉnh sửa lớp học">
                                <i className="fa-solid fa-pen" />
                              </button>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDelete(cls)} title="Xóa lớp học" style={{ color: '#dc2626', borderColor: '#fecaca' }}>
                                <i className="fa-solid fa-trash" />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit Modal */}
      {editing && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setEditing(null)}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 580, maxHeight: '90vh', overflowY: 'auto', border: '1px solid #e5e7eb' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', background: '#f0f7ff', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 17, color: '#111111' }}>Chỉnh sửa lớp học</h3>
              <button type="button" onClick={() => setEditing(null)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>&times;</button>
            </div>
            <form onSubmit={handleSaveEdit} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Tên lớp học *</label>
                <input type="text" required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Môn học</label>
                  <select value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                    {categories.map((c) => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Giảng viên</label>
                  <select value={editing.instructorName} onChange={(e) => setEditing({ ...editing, instructorName: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                    {instructors.map((i) => <option key={i.id} value={i.fullName || i.userName}>{i.fullName || i.userName}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Link phòng học</label>
                  <input type="text" value={editing.meetingUrl} onChange={(e) => setEditing({ ...editing, meetingUrl: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Chế độ lớp học</label>
                  <select
                    value={editing.accessType || 'PUBLIC'}
                    onChange={(e) => setEditing({ ...editing, accessType: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box', background: '#fff' }}
                  >
                    <option value="PUBLIC">Công khai</option>
                    <option value="PRIVATE">Riêng tư (Cần duyệt)</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Trạng thái</label>
                  <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                    <option value="LIVE">LIVE</option>
                    <option value="UPCOMING">UPCOMING</option>
                    <option value="ENDED">ENDED</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Sĩ số tối đa</label>
                  <input type="number" min={5} max={500} value={editing.maxParticipants} onChange={(e) => setEditing({ ...editing, maxParticipants: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Khóa học</label>
                  <select value={editing.courseId} onChange={(e) => setEditing({ ...editing, courseId: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                    <option value="">-- Không --</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Lịch hiển thị</label>
                <input type="text" value={editing.scheduleText} onChange={(e) => setEditing({ ...editing, scheduleText: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Link ghi âm / video xem lại</label>
                <input type="text" value={editing.recordingUrl} onChange={(e) => setEditing({ ...editing, recordingUrl: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Mô tả</label>
                <textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={savingEdit}>{savingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Broadcast Modal */}
      {broadcastTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setBroadcastTarget(null)}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 480, border: '1px solid #e5e7eb', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', background: '#f0f7ff', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 16.5, color: '#111111' }}>
                <i className="fa-solid fa-bullhorn" style={{ color: '#4a9dec', marginRight: 8 }} /> Phát thông báo khẩn
              </h3>
              <button type="button" onClick={() => setBroadcastTarget(null)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>&times;</button>
            </div>
            <form onSubmit={handleSendBroadcast} style={{ padding: 20 }}>
              <div style={{ fontSize: 13, color: '#475569', marginBottom: 10 }}>
                Lớp học: <strong>{broadcastTarget.title}</strong>
              </div>
              <textarea
                rows={4}
                required
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                placeholder="Nhập nội dung thông báo..."
                style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box', marginBottom: 14 }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setBroadcastTarget(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={sendingBroadcast}>
                  {sendingBroadcast ? 'Đang gửi...' : 'Gửi thông báo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <CreateClassroomModal
        mode="modal"
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        categoriesProp={categories}
        onCreated={() => {
          setShowCreateModal(false);
          loadData();
        }}
      />
    </div>
  );

  if (effectiveLayout === 'admin') {
    return <AdminLayout title="Quản lý Lớp học Trực tuyến">{content}</AdminLayout>;
  }
  return <InstructorLayout title="Quản lý Lớp học Trực tuyến">{content}</InstructorLayout>;
}
