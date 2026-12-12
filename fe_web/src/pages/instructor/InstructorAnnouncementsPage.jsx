import React, { useEffect, useState, useCallback, useMemo } from 'react';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

function formatDateTime(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ').substring(0, 16);
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function InstructorAnnouncementsPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [recentAnnouncements, setRecentAnnouncements] = useState([]);

  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sendEmail, setSendEmail] = useState(false);
  const [sending, setSending] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/instructor/announcements');
      setCourses(res.data?.courses || []);
      setRecentAnnouncements(res.data?.recentAnnouncements || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải dữ liệu thông báo.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalRecipientsEstimate = useMemo(() => {
    if (courseId) {
      const found = courses.find((c) => String(c.id) === String(courseId));
      return found?.enrollCount ?? 0;
    }
    return courses.reduce((acc, c) => acc + (c.enrollCount || 0), 0);
  }, [courses, courseId]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      toast.warning('Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.');
      return;
    }
    setSending(true);
    try {
      const res = await api.post('/api/web/instructor/announcements', {
        title: title.trim(),
        content: content.trim(),
        courseId: courseId ? Number(courseId) : null,
        sendEmail,
      });
      toast.success(res.data?.message || 'Đã phát thông báo thành công!');
      setTitle('');
      setContent('');
      setSendEmail(false);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi thông báo.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (ann) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa bản ghi thông báo "${ann.title}"?`,
      'Xóa thông báo'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/instructor/announcements/${ann.id}`);
      toast.success(res.data?.message || 'Đã xóa thông báo!');
      setRecentAnnouncements((prev) => prev.filter((item) => item.id !== ann.id));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa thông báo.');
    }
  };

  return (
    <InstructorLayout title="Thông báo lớp học">
      <div className="page-title-wrap">
        <div>
          <h1>Thông báo Lớp học &amp; Khóa học</h1>
          <p>Gửi thông báo trực tiếp đến hộp thư hệ thống và email của học viên đã ghi danh.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1.1fr) minmax(0, 1.4fr)', gap: 24, alignItems: 'start' }}>
        {/* Left: Compose Form */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h3>
              <i className="fa-solid fa-bullhorn" style={{ color: 'var(--primary)', marginRight: 8 }} />
              Soạn thông báo mới
            </h3>
          </div>
          <form onSubmit={handleSend}>
            <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
                  Đối tượng nhận thông báo
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                >
                  <option value="">Tất cả học viên các khóa học</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.enrollCount ?? 0} học viên)
                    </option>
                  ))}
                </select>
                <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: 4 }}>
                  Ước tính phạm vi gửi: <b>{totalRecipientsEstimate}</b> lượt ghi danh.
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
                  Tiêu đề thông báo *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Lịch ôn tập trước kỳ thi MOS Excel"
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
                  Nội dung chi tiết *
                </label>
                <textarea
                  rows={6}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Nhập nội dung thông báo gửi tới học viên..."
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem', cursor: 'pointer', padding: '10px 12px', background: '#fff7ed', borderRadius: 8, border: '1px solid #fed7aa' }}>
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                />
                <span>
                  <b>Gửi kèm Email</b> tới địa chỉ email của từng học viên
                </span>
              </label>

              <button type="submit" className="btn btn-primary" disabled={sending} style={{ justifyContent: 'center' }}>
                <i className="fa-solid fa-paper-plane" /> {sending ? 'Đang gửi thông báo...' : 'Phát thông báo ngay'}
              </button>
            </div>
          </form>
        </div>

        {/* Right: Recent Announcements */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h3>
              <i className="fa-solid fa-clock-rotate-left" style={{ color: '#fb923c', marginRight: 8 }} />
              Lịch sử thông báo gần đây ({recentAnnouncements.length})
            </h3>
            <button type="button" className="btn btn-sm btn-outline" onClick={loadData}>
              <i className="fa-solid fa-rotate" />
            </button>
          </div>
          <div className="admin-card-body" style={{ padding: '8px 20px' }}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>Đang tải...</div>
            ) : recentAnnouncements.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                Chưa có thông báo nào được phát đi.
              </div>
            ) : (
              recentAnnouncements.map((ann) => (
                <div
                  key={ann.id}
                  style={{
                    padding: '14px 0',
                    borderBottom: '1px solid var(--line)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 12,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                      <b style={{ fontSize: '0.94rem', color: 'var(--ink)' }}>{ann.title}</b>
                      <span className="badge-status" style={{ background: '#edf6ff', color: '#f97316', fontSize: '0.72rem' }}>
                        ANNOUNCEMENT
                      </span>
                    </div>
                    <p style={{ margin: '0 0 6px', fontSize: '0.86rem', color: '#334155', whiteSpace: 'pre-wrap' }}>
                      {ann.message}
                    </p>
                    <div style={{ fontSize: '0.76rem', color: 'var(--muted)', display: 'flex', gap: 12 }}>
                      <span><i className="fa-regular fa-clock" /> {formatDateTime(ann.createdAt)}</span>
                      {ann.link && <span><i className="fa-solid fa-link" /> {ann.link}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-action danger"
                    title="Xóa thông báo"
                    onClick={() => handleDelete(ann)}
                  >
                    <i className="fa-solid fa-trash" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </InstructorLayout>
  );
}
