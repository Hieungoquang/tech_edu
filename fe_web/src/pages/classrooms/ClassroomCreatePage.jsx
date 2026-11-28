import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import InstructorLayout from '../../layouts/InstructorLayout';
import AdminLayout from '../../layouts/AdminLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function ClassroomCreatePage({ layout }) {
  const { isAdmin, isInstructor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const effectiveLayout = layout || (location.pathname.startsWith('/admin') ? 'admin' : location.pathname.startsWith('/instructor') ? 'instructor' : isAdmin ? 'admin' : isInstructor ? 'instructor' : 'main');
  const backUrl = effectiveLayout === 'admin' ? '/admin/classrooms' : effectiveLayout === 'instructor' ? '/instructor/classrooms' : '/classrooms';

  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [courses, setCourses] = useState([]);

  const [form, setForm] = useState({
    title: '',
    description: '',
    subject: 'Công nghệ thông tin',
    courseId: '',
    platform: 'GOOGLE_MEET',
    meetingUrl: '',
    meetingCode: '',
    instructorName: '',
    startTime: '',
    endTime: '',
    scheduleText: '',
    status: 'LIVE',
    maxParticipants: 100,
    recordingUrl: '',
    materialsUrl: '',
  });

  const [generatingMeet, setGeneratingMeet] = useState(false);
  const [conflictMsg, setConflictMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/api/web/classrooms');
        setCategories(res.data?.categories || []);
        setTags(res.data?.tags || []);
        setInstructors(res.data?.instructors || []);
        setCourses(res.data?.courses || []);
        setForm((prev) => ({
          ...prev,
          instructorName: prev.instructorName || res.data?.defaultInstructor || '',
          subject: (res.data?.categories?.[0]?.name) || prev.subject,
        }));
      } catch (err) {
        if (err.response?.status !== 401) {
          toast.error('Không thể tải dữ liệu biểu mẫu tạo lớp.');
        }
      }
    })();
  }, [toast]);

  // Check schedule conflict when instructorName / startTime / endTime changes
  useEffect(() => {
    if (!form.instructorName || !form.startTime || !form.endTime) {
      setConflictMsg('');
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/api/web/classrooms/check-conflict', {
          params: {
            instructorName: form.instructorName,
            startTime: form.startTime,
            endTime: form.endTime,
          },
        });
        setConflictMsg(res.data?.hasConflict ? res.data.conflictMessage : '');
      } catch {
        setConflictMsg('');
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [form.instructorName, form.startTime, form.endTime]);

  const setField = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const applyQuickTime = (mode) => {
    const now = new Date();
    let start = new Date(now);
    let end = new Date(now);
    if (mode === 'now') {
      end.setHours(end.getHours() + 2);
    } else if (mode === 'plus1h') {
      start.setHours(start.getHours() + 1, 0, 0, 0);
      end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    } else if (mode === 'tonight') {
      start.setHours(19, 30, 0, 0);
      end.setHours(21, 30, 0, 0);
    } else if (mode === 'tomorrow') {
      start.setDate(start.getDate() + 1);
      start.setHours(9, 0, 0, 0);
      end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    }
    setForm((prev) => ({
      ...prev,
      startTime: toLocalInputValue(start),
      endTime: toLocalInputValue(end),
    }));
  };

  const handleGenerateMeet = async () => {
    setGeneratingMeet(true);
    try {
      const res = await api.get('/api/web/classrooms/generate-meet', {
        params: {
          title: form.title || 'Lớp học trực tuyến TechEdu',
          instructorName: form.instructorName,
          startTime: form.startTime,
          endTime: form.endTime,
        },
      });
      if (res.data?.success) {
        setForm((prev) => ({
          ...prev,
          platform: 'GOOGLE_MEET',
          meetingUrl: res.data.meetingUrl || prev.meetingUrl,
          meetingCode: res.data.meetingCode || prev.meetingCode,
        }));
        toast.success(res.data.message || 'Đã tự động sinh phòng Google Meet!');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể sinh phòng Google Meet.');
    } finally {
      setGeneratingMeet(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || form.title.trim().length < 3) {
      toast.error('Tên lớp học phải từ 3 đến 150 ký tự!');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        courseId: form.courseId ? Number(form.courseId) : null,
        maxParticipants: Number(form.maxParticipants) || 100,
      };
      const res = await api.post('/api/web/classrooms/create', payload);
      if (res.data?.warning) {
        toast.warning(res.data.warning);
      }
      toast.success(res.data?.message || 'Tạo lớp học trực tuyến thành công!');
      const createdId = res.data?.classroom?.id;
      navigate(createdId ? `/classrooms/${createdId}` : backUrl);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi tạo lớp học.');
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div style={{ maxWidth: 1160, margin: '0 auto', padding: effectiveLayout === 'main' ? '28px 16px 56px' : 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#527a9a', marginBottom: 4 }}>
            <Link to={backUrl} style={{ color: '#527a9a', textDecoration: 'none' }}>Lớp học trực tuyến</Link>
            <span style={{ margin: '0 6px' }}>/</span>
            <span style={{ color: '#0284c7' }}>Tạo lớp học mới</span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: '#0c4a6e', display: 'flex', alignItems: 'center', gap: 10 }}>
            <i className="fa-solid fa-video" style={{ color: '#0284c7' }} /> Thêm Lớp Học Trực Tuyến
          </h1>
        </div>
        <Link to={backUrl} className="btn btn-outline btn-sm">
          <i className="fa-solid fa-arrow-left" /> Quay lại danh sách
        </Link>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 22, alignItems: 'start' }}>
        {/* Main Form */}
        <form onSubmit={handleSubmit} style={{ background: '#fff', borderRadius: 16, border: '1px solid #dbeafe', padding: 24, boxShadow: '0 4px 14px rgba(15,23,42,0.03)' }}>
          {/* Auto Meet Box */}
          <div style={{ background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)', border: '1.5px solid #bae6fd', borderRadius: 14, padding: '14px 16px', marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: '#0ea5e9', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 18 }}>
                <i className="fa-solid fa-wand-magic-sparkles" />
              </div>
              <div>
                <div style={{ fontWeight: 800, color: '#0c4a6e', fontSize: 14.5 }}>Tự động tạo phòng Google Meet</div>
                <div style={{ fontSize: 12.5, color: '#334155' }}>Để trống link phòng hoặc bấm nút để tạo nhanh phòng Meet + mã lớp.</div>
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleGenerateMeet} disabled={generatingMeet}>
              <i className="fa-solid fa-bolt" /> {generatingMeet ? 'Đang tạo...' : 'Sinh phòng Meet'}
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>
                Tên lớp học <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={150}
                value={form.title}
                onChange={(e) => setField('title', e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Môn học / Chuyên đề</label>
                <select
                  value={form.subject}
                  onChange={(e) => setField('subject', e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, background: '#fff' }}
                >
                  {categories.map((c) => (
                    <option key={`cat-${c.id}`} value={c.name}>{c.name}</option>
                  ))}
                  {tags.map((t) => (
                    <option key={`tag-${t.id}`} value={t.name}>{t.name}</option>
                  ))}
                  {categories.length === 0 && tags.length === 0 && (
                    <option value="Công nghệ thông tin">Công nghệ thông tin</option>
                  )}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Gắn với khóa học (tùy chọn)</label>
                <select
                  value={form.courseId}
                  onChange={(e) => setField('courseId', e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, background: '#fff' }}
                >
                  <option value="">-- Lớp mở tự do (không ràng buộc khóa học) --</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Giảng viên phụ trách</label>
                <select
                  value={form.instructorName}
                  onChange={(e) => setField('instructorName', e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, background: '#fff' }}
                >
                  {instructors.map((inst) => (
                    <option key={inst.id} value={inst.fullName || inst.userName}>
                      {inst.fullName || inst.userName} ({inst.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Nền tảng trực tuyến</label>
                <select
                  value={form.platform}
                  onChange={(e) => setField('platform', e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, background: '#fff' }}
                >
                  <option value="GOOGLE_MEET">Google Meet</option>
                  <option value="MS_TEAMS">Microsoft Teams</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Link phòng học (để trống = tự động tạo Meet)</label>
                <input
                  type="text"
                  value={form.meetingUrl}
                  onChange={(e) => setField('meetingUrl', e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Mã tham gia / Mật khẩu</label>
                <input
                  type="text"
                  value={form.meetingCode}
                  onChange={(e) => setField('meetingCode', e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Thời gian bắt đầu</label>
                  <input
                    type="datetime-local"
                    value={form.startTime}
                    onChange={(e) => setField('startTime', e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Thời gian kết thúc</label>
                  <input
                    type="datetime-local"
                    value={form.endTime}
                    onChange={(e) => setField('endTime', e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                <button type="button" onClick={() => applyQuickTime('now')} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f0f7ff', color: '#0c4a6e', cursor: 'pointer', fontWeight: 600 }}>Bắt đầu ngay (2h)</button>
                <button type="button" onClick={() => applyQuickTime('plus1h')} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f0f7ff', color: '#0c4a6e', cursor: 'pointer', fontWeight: 600 }}>Sau 1 giờ</button>
                <button type="button" onClick={() => applyQuickTime('tonight')} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f0f7ff', color: '#0c4a6e', cursor: 'pointer', fontWeight: 600 }}>Tối nay 19:30</button>
                <button type="button" onClick={() => applyQuickTime('tomorrow')} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f0f7ff', color: '#0c4a6e', cursor: 'pointer', fontWeight: 600 }}>Ngày mai 09:00</button>
              </div>
              {conflictMsg && (
                <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: 13, fontWeight: 600 }}>
                  <i className="fa-solid fa-triangle-exclamation" style={{ marginRight: 6 }} /> {conflictMsg}
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Lịch học hiển thị</label>
                <input
                  type="text"
                  value={form.scheduleText}
                  onChange={(e) => setField('scheduleText', e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Trạng thái ban đầu</label>
                <select
                  value={form.status}
                  onChange={(e) => setField('status', e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, background: '#fff' }}
                >
                  <option value="LIVE">Đang diễn ra (LIVE)</option>
                  <option value="UPCOMING">Sắp diễn ra (UPCOMING)</option>
                  <option value="ENDED">Đã kết thúc (ENDED)</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Sĩ số tối đa</label>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={form.maxParticipants}
                  onChange={(e) => setField('maxParticipants', e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>Mô tả buổi học</label>
              <textarea
                rows={4}
                maxLength={500}
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box', fontFamily: 'inherit' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 12, borderTop: '1px solid #e2e8f0' }}>
              <Link to={backUrl} className="btn btn-outline">Hủy</Link>
              <button type="submit" className="btn btn-primary" disabled={submitting} style={{ padding: '10px 24px', fontWeight: 700 }}>
                <i className="fa-solid fa-check" /> {submitting ? 'Đang tạo lớp...' : 'Tạo lớp học ngay'}
              </button>
            </div>
          </div>
        </form>

        {/* Live Preview Card */}
        <div style={{ position: 'sticky', top: 20 }}>
          <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #dbeafe', overflow: 'hidden', boxShadow: '0 10px 25px -5px rgba(15,23,42,0.08)' }}>
            <div style={{ padding: '12px 16px', background: 'linear-gradient(135deg, rgba(56,189,248,0.14), rgba(2,132,199,0.06))', borderBottom: '1px solid #dbeafe', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#0284c7' }}>
                <i className="fa-solid fa-eye" /> XEM TRƯỚC THẺ LỚP
              </span>
              <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#fff', color: '#0c4a6e', border: '1px solid #bae6fd' }}>
                {form.platform === 'MS_TEAMS' ? 'MS Teams' : 'Google Meet'}
              </span>
            </div>
            <div style={{ padding: 18 }}>
              <span style={{ display: 'inline-block', fontSize: 11.5, fontWeight: 700, background: '#f0f7ff', color: '#0369a1', border: '1px solid #dbeafe', padding: '2px 8px', borderRadius: 6, marginBottom: 8 }}>
                {form.subject || 'Công nghệ thông tin'}
              </span>
              <h3 style={{ margin: '0 0 8px', fontSize: 16.5, fontWeight: 800, color: '#0c4a6e', lineHeight: 1.4 }}>
                {form.title || 'Tên lớp học trực tuyến của bạn'}
              </h3>
              <p style={{ margin: '0 0 14px', fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
                {form.description || 'Mô tả ngắn gọn về mục tiêu và nội dung của buổi học trực tuyến.'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#334155', paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
                <div><i className="fa-solid fa-chalkboard-user" style={{ width: 18, color: '#0284c7' }} /> {form.instructorName || 'Giảng viên TechEdu'}</div>
                <div><i className="fa-regular fa-clock" style={{ width: 18, color: '#0284c7' }} /> {form.scheduleText || (form.startTime ? form.startTime.replace('T', ' ') : 'Tự động theo thời gian')}</div>
                <div><i className="fa-solid fa-users" style={{ width: 18, color: '#0284c7' }} /> Tối đa {form.maxParticipants || 100} học viên</div>
                {form.meetingCode && (
                  <div><i className="fa-solid fa-key" style={{ width: 18, color: '#0284c7' }} /> Mã: <code>{form.meetingCode}</code></div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (effectiveLayout === 'admin') {
    return <AdminLayout title="Thêm Lớp học Trực tuyến">{content}</AdminLayout>;
  }
  if (effectiveLayout === 'instructor') {
    return <InstructorLayout title="Thêm Lớp học Trực tuyến">{content}</InstructorLayout>;
  }
  return <MainLayout>{content}</MainLayout>;
}
