import React, { useEffect, useRef, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function formatDateVi(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return d && m && y ? `${d}/${m}/${y}` : isoDate;
}

export default function CreateClassroomModal({
  mode = 'modal', // 'modal' | 'page'
  isOpen = true,
  onClose,
  onCreated,
  categoriesProp,
  tagsProp,
}) {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [categories, setCategories] = useState(categoriesProp || []);
  const [tags, setTags] = useState(tagsProp || []);
  const [instructors, setInstructors] = useState([]);
  const [selectedInstructorId, setSelectedInstructorId] = useState('');
  const [defaultInstructor, setDefaultInstructor] = useState(user?.fullName || user?.userName || '');

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [maxParticipants, setMaxParticipants] = useState(50);
  const [description, setDescription] = useState('');

  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailPreview, setThumbnailPreview] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startClock, setStartClock] = useState('19:00');
  const [endClock, setEndClock] = useState('21:00');
  const [weeklyDays, setWeeklyDays] = useState(['T2', 'T4', 'T6']);

  const [meetingMode, setMeetingMode] = useState('GOOGLE_MEET'); // 'GOOGLE_MEET' | 'CUSTOM'
  const [customMeetingUrl, setCustomMeetingUrl] = useState('');
  const [accessType, setAccessType] = useState('PUBLIC'); // 'PUBLIC' | 'PRIVATE'
  const [meetingCode, setMeetingCode] = useState('');
  const [inviteEmails, setInviteEmails] = useState('');

  const [requireApproval, setRequireApproval] = useState(true);
  const [enableAttendance, setEnableAttendance] = useState(true);
  const [enableAiAssistant, setEnableAiAssistant] = useState(true);

  const [conflictMsg, setConflictMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (categoriesProp && categoriesProp.length > 0) setCategories(categoriesProp);
  }, [categoriesProp]);

  useEffect(() => {
    if (tagsProp && tagsProp.length > 0) setTags(tagsProp);
  }, [tagsProp]);

  useEffect(() => {
    if (!isOpen) return;
    if (categoriesProp && categoriesProp.length > 0) return;
    (async () => {
      try {
        const res = await api.get('/api/web/classrooms');
        setCategories(res.data?.categories || []);
        setTags(res.data?.tags || []);
        if (res.data?.defaultInstructor) {
          setDefaultInstructor(res.data.defaultInstructor);
        }
      } catch {
        /* ignore */
      }
    })();
  }, [isOpen, categoriesProp]);

  useEffect(() => {
    if (!isOpen || !isAdmin) return;
    (async () => {
      try {
        const res = await api.get('/api/web/classrooms/instructors');
        const list = (res.data?.instructors || []).filter(
          (u) => u.role === 'INSTRUCTOR' || u.role === 'ADMIN'
        );
        setInstructors(list);
        if (list.length > 0 && !selectedInstructorId) {
          const preferred = list.find((u) => u.role === 'INSTRUCTOR') || list[0];
          setSelectedInstructorId(String(preferred.id));
          setDefaultInstructor(preferred.fullName);
        }
      } catch {
        /* ignore */
      }
    })();
  }, [isOpen, isAdmin]);

  // Check schedule conflict when date/time changes
  useEffect(() => {
    if (!isOpen || !defaultInstructor || !startDate) {
      setConflictMsg('');
      return;
    }
    const startIso = `${startDate}T${startClock || '08:00'}`;
    const endIso = `${endDate || startDate}T${endClock || '10:00'}`;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/api/web/classrooms/check-conflict', {
          params: {
            instructorName: defaultInstructor,
            startTime: startIso,
            endTime: endIso,
          },
        });
        setConflictMsg(res.data?.hasConflict ? res.data.conflictMessage : '');
      } catch {
        setConflictMsg('');
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [isOpen, defaultInstructor, startDate, endDate, startClock, endClock]);

  useEffect(() => {
    if (mode !== 'modal' || !isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, isOpen, onClose]);

  if (mode === 'modal' && !isOpen) return null;

  const toggleDay = (day) => {
    setWeeklyDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : WEEKDAYS.filter((w) => prev.includes(w) || w === day)
    );
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.png') && !lower.endsWith('.jpg') && !lower.endsWith('.jpeg')) {
      toast.error('Chỉ chấp nhận ảnh định dạng PNG, JPG, JPEG.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ảnh đại diện tối đa 5MB.');
      return;
    }
    setThumbnailFile(file);
    const reader = new FileReader();
    reader.onload = () => setThumbnailPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const removeThumbnail = () => {
    setThumbnailFile(null);
    setThumbnailPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 3) {
      toast.error('Tên lớp học phải từ 3 đến 150 ký tự!');
      return;
    }
    if (!subject) {
      toast.error('Vui lòng chọn môn học!');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('Vui lòng chọn ngày bắt đầu và ngày kết thúc!');
      return;
    }
    if (endDate < startDate) {
      toast.error('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu!');
      return;
    }
    if (meetingMode === 'CUSTOM' && !customMeetingUrl.trim()) {
      toast.error('Vui lòng nhập đường dẫn phòng học trực tuyến!');
      return;
    }

    setSubmitting(true);
    try {
      let uploadedThumbUrl = null;
      if (thumbnailFile) {
        const fd = new FormData();
        fd.append('file', thumbnailFile);
        const upRes = await api.post('/api/web/classrooms/upload-thumbnail', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        uploadedThumbUrl = upRes.data?.url || null;
      }

      const startTime = `${startDate}T${startClock || '08:00'}`;
      const endTime = `${endDate}T${endClock || '10:00'}`;

      const timeRange = startClock && endClock ? `${startClock} - ${endClock}` : startClock || '';
      const daysLabel = weeklyDays.length > 0 ? weeklyDays.join(', ') : `${formatDateVi(startDate)} - ${formatDateVi(endDate)}`;
      const scheduleText = timeRange ? `${daysLabel} • ${timeRange}` : daysLabel;

      const payload = {
        title: title.trim(),
        subject,
        maxParticipants: Number(maxParticipants) || 50,
        description: description.trim(),
        thumbnailUrl: uploadedThumbUrl,
        startTime,
        endTime,
        weeklyDays: weeklyDays.join(','),
        scheduleText,
        platform: meetingMode === 'GOOGLE_MEET' ? 'GOOGLE_MEET' : 'CUSTOM',
        meetingUrl: meetingMode === 'GOOGLE_MEET' ? '' : customMeetingUrl.trim(),
        instructorId: isAdmin && selectedInstructorId ? Number(selectedInstructorId) : undefined,
        instructorName: defaultInstructor || user?.fullName || user?.userName || '',
        accessType,
        meetingCode: accessType === 'PRIVATE' ? meetingCode.trim() : '',
        inviteEmails: accessType === 'PRIVATE' ? inviteEmails.trim() : '',
        requireApproval,
        enableAttendance,
        enableAiAssistant,
      };

      const res = await api.post('/api/web/classrooms/create', payload);
      if (res.data?.warning) {
        toast.warning(res.data.warning);
      }
      toast.success(res.data?.message || 'Đã gửi yêu cầu tạo lớp học trực tuyến thành công!');
      if (onCreated) onCreated(res.data?.classroom);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi tạo lớp học trực tuyến.');
    } finally {
      setSubmitting(false);
    }
  };

  const subjectOptions = [];
  const seenSubjects = new Set();
  for (const c of categories) {
    if (c?.name && !seenSubjects.has(c.name)) {
      seenSubjects.add(c.name);
      subjectOptions.push(c.name);
    }
  }
  for (const t of tags) {
    if (t?.name && !seenSubjects.has(t.name)) {
      seenSubjects.add(t.name);
      subjectOptions.push(t.name);
    }
  }
  if (subjectOptions.length === 0) {
    subjectOptions.push('Microsoft Word', 'Microsoft Excel', 'Microsoft PowerPoint', 'Công nghệ thông tin cơ bản');
  }

  const labelStyle = {
    display: 'block',
    fontSize: 13.5,
    fontWeight: 700,
    color: '#0f172a',
    marginBottom: 6,
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 13px',
    borderRadius: 10,
    border: '1.5px solid #cbd5e1',
    fontSize: 14,
    color: '#0f172a',
    background: '#fff',
    boxSizing: 'border-box',
    outline: 'none',
    fontFamily: 'inherit',
  };

  const sectionTitleStyle = {
    fontSize: 14.5,
    fontWeight: 800,
    color: '#111111',
    margin: '0 0 14px',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 8,
    borderBottom: '1px solid #e2e8f0',
  };

  const radioCardStyle = (active) => ({
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: '12px 14px',
    borderRadius: 12,
    border: active ? '1.5px solid #4a9dec' : '1.5px solid #e2e8f0',
    background: active ? '#f0f7ff' : '#fff',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  });

  const dialogCard = (
    <div
      style={{
        background: '#fff',
        borderRadius: 18,
        width: '100%',
        maxWidth: 740,
        boxShadow: mode === 'modal' ? '0 24px 60px rgba(15, 23, 42, 0.25)' : '0 8px 28px rgba(15, 23, 42, 0.06)',
        border: '1px solid #e5e7eb',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        maxHeight: mode === 'modal' ? '92vh' : 'none',
        margin: mode === 'page' ? '0 auto' : 0,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div
        style={{
          padding: '20px 24px 16px',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          background: 'linear-gradient(135deg, #f8fafc 0%, #f0f7ff 100%)',
        }}
      >
        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 800, color: '#111111' }}>
            Thêm lớp học trực tuyến
          </h2>
          <p style={{ margin: 0, fontSize: 13.5, color: '#64748b' }}>
            Thiết lập thông tin và cấu hình lớp học mới.
          </p>
        </div>
        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              border: '1px solid #e2e8f0',
              background: '#fff',
              color: '#475569',
              cursor: 'pointer',
              fontSize: 16,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <i className="fa-solid fa-xmark" />
          </button>
        )}
      </div>

      {/* Form Body */}
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
        }}
      >
        <div
          style={{
            padding: '20px 24px',
            overflowY: mode === 'modal' ? 'auto' : 'visible',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          {/* Section 1: Thông tin cơ bản */}
          <section>
            <h3 style={sectionTitleStyle}>
              <i className="fa-solid fa-circle-info" style={{ color: '#4a9dec' }} />
              Thông tin cơ bản
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label htmlFor="cls-title" style={labelStyle}>
                  Tên lớp học <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  id="cls-title"
                  type="text"
                  required
                  minLength={3}
                  maxLength={150}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Đánh giá năng lực Excel cơ bản - Nhóm 01"
                  style={inputStyle}
                />
              </div>

              {isAdmin && (
                <div>
                  <label htmlFor="cls-instructor" style={labelStyle}>
                    Giảng viên phụ trách <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <select
                    id="cls-instructor"
                    required
                    value={selectedInstructorId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedInstructorId(val);
                      const found = instructors.find((u) => String(u.id) === val);
                      if (found) setDefaultInstructor(found.fullName);
                    }}
                    style={inputStyle}
                  >
                    <option value="">Chọn giảng viên phụ trách</option>
                    {instructors.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.fullName} ({inst.role === 'INSTRUCTOR' ? 'Giảng viên' : 'Quản trị viên'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                <div>
                  <label htmlFor="cls-subject" style={labelStyle}>
                    Môn học <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <select
                    id="cls-subject"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Chọn môn học</option>
                    {subjectOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cls-max" style={labelStyle}>
                    Số lượng học viên tối đa <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    id="cls-max"
                    type="number"
                    required
                    min={5}
                    max={500}
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cls-desc" style={labelStyle}>Mô tả lớp học</label>
                <textarea
                  id="cls-desc"
                  rows={3}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Giới thiệu mục tiêu, nội dung chính và yêu cầu của lớp học..."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              <div>
                <label style={labelStyle}>Ảnh đại diện lớp học</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
                {!thumbnailPreview ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                    }}
                    style={{
                      border: '1.5px dashed #93c5fd',
                      borderRadius: 12,
                      padding: '18px 16px',
                      background: '#f8fafc',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 14,
                      cursor: 'pointer',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          background: '#e0effe',
                          color: '#4a9dec',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: 18,
                          flexShrink: 0,
                        }}
                      >
                        <i className="fa-regular fa-image" />
                      </div>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: '#111111' }}>Tải ảnh đại diện</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>PNG, JPG, JPEG (tối đa 5MB)</div>
                      </div>
                    </div>
                    <span
                      style={{
                        padding: '7px 14px',
                        borderRadius: 9,
                        border: '1px solid #bae0fd',
                        background: '#fff',
                        color: '#4a9dec',
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      <i className="fa-solid fa-upload" style={{ marginRight: 6 }} />
                      Chọn ảnh
                    </span>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      padding: 10,
                      borderRadius: 12,
                      border: '1.5px solid #bae0fd',
                      background: '#f0f7ff',
                    }}
                  >
                    <img
                      src={thumbnailPreview}
                      alt="Xem trước ảnh đại diện"
                      style={{ width: 76, height: 54, objectFit: 'cover', borderRadius: 8, border: '1px solid #cbd5e1' }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#111111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {thumbnailFile?.name}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>PNG, JPG, JPEG</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn btn-outline btn-sm"
                    >
                      Đổi ảnh
                    </button>
                    <button
                      type="button"
                      onClick={removeThumbnail}
                      style={{
                        border: 'none',
                        background: '#fee2e2',
                        color: '#dc2626',
                        borderRadius: 8,
                        width: 32,
                        height: 32,
                        cursor: 'pointer',
                      }}
                      title="Xóa ảnh"
                    >
                      <i className="fa-solid fa-trash" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Section 2: Thời gian học */}
          <section>
            <h3 style={sectionTitleStyle}>
              <i className="fa-regular fa-calendar-days" style={{ color: '#4a9dec' }} />
              Thời gian học
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                <div>
                  <label htmlFor="cls-start-date" style={labelStyle}>
                    Ngày bắt đầu <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    id="cls-start-date"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (!endDate || e.target.value > endDate) setEndDate(e.target.value);
                    }}
                    placeholder="Chọn ngày bắt đầu"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="cls-end-date" style={labelStyle}>
                    Ngày kết thúc <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    id="cls-end-date"
                    type="date"
                    required
                    min={startDate || undefined}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    placeholder="Chọn ngày kết thúc"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                <div>
                  <label htmlFor="cls-start-time" style={labelStyle}>Giờ bắt đầu</label>
                  <input
                    id="cls-start-time"
                    type="time"
                    value={startClock}
                    onChange={(e) => setStartClock(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="cls-end-time" style={labelStyle}>Giờ kết thúc</label>
                  <input
                    id="cls-end-time"
                    type="time"
                    value={endClock}
                    onChange={(e) => setEndClock(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle}>Lịch học hằng tuần</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {WEEKDAYS.map((day) => {
                    const active = weeklyDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        style={{
                          minWidth: 46,
                          height: 38,
                          borderRadius: 10,
                          border: active ? '1.5px solid #4a9dec' : '1.5px solid #cbd5e1',
                          background: active ? '#4a9dec' : '#fff',
                          color: active ? '#fff' : '#334155',
                          fontWeight: 700,
                          fontSize: 13.5,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {conflictMsg && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    color: '#92400e',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  <i className="fa-solid fa-triangle-exclamation" style={{ marginRight: 6 }} />
                  {conflictMsg}
                </div>
              )}
            </div>
          </section>

          {/* Section 3: Cấu hình lớp học */}
          <section>
            <h3 style={sectionTitleStyle}>
              <i className="fa-solid fa-sliders" style={{ color: '#4a9dec' }} />
              Cấu hình lớp học
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Hình thức học trực tuyến */}
              <div>
                <label style={labelStyle}>Hình thức học trực tuyến</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                  <label style={radioCardStyle(meetingMode === 'GOOGLE_MEET')}>
                    <input
                      type="radio"
                      name="meetingMode"
                      checked={meetingMode === 'GOOGLE_MEET'}
                      onChange={() => setMeetingMode('GOOGLE_MEET')}
                      style={{ marginTop: 3, accentColor: '#4a9dec' }}
                    />
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>Google Meet</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        Tự động tạo phòng học Google Meet
                      </div>
                    </div>
                  </label>

                  <label style={radioCardStyle(meetingMode === 'CUSTOM')}>
                    <input
                      type="radio"
                      name="meetingMode"
                      checked={meetingMode === 'CUSTOM'}
                      onChange={() => setMeetingMode('CUSTOM')}
                      style={{ marginTop: 3, accentColor: '#4a9dec' }}
                    />
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>
                        Sử dụng đường dẫn phòng học khác
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        MS Teams, Zoom hoặc đường dẫn riêng
                      </div>
                    </div>
                  </label>
                </div>

                {meetingMode === 'CUSTOM' && (
                  <div style={{ marginTop: 10 }}>
                    <input
                      type="url"
                      required
                      value={customMeetingUrl}
                      onChange={(e) => setCustomMeetingUrl(e.target.value)}
                      placeholder="https://teams.microsoft.com/... hoặc https://zoom.us/j/..."
                      style={inputStyle}
                    />
                  </div>
                )}
              </div>

              {/* Quyền truy cập lớp học */}
              <div>
                <label style={labelStyle}>Quyền truy cập lớp học</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                  <label style={radioCardStyle(accessType === 'PUBLIC')}>
                    <input
                      type="radio"
                      name="accessType"
                      checked={accessType === 'PUBLIC'}
                      onChange={() => setAccessType('PUBLIC')}
                      style={{ marginTop: 3, accentColor: '#4a9dec' }}
                    />
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a', lineHeight: 1.4 }}>
                      <strong>Công khai</strong> – Học viên có thể tìm kiếm và vào lớp trực tiếp
                    </div>
                  </label>

                  <label style={radioCardStyle(accessType === 'PRIVATE')}>
                    <input
                      type="radio"
                      name="accessType"
                      checked={accessType === 'PRIVATE'}
                      onChange={() => setAccessType('PRIVATE')}
                      style={{ marginTop: 3, accentColor: '#4a9dec' }}
                    />
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a', lineHeight: 1.4 }}>
                      <strong>Riêng tư</strong> – Học viên bấm Yêu cầu tham gia và chờ giảng viên duyệt
                    </div>
                  </label>
                </div>

                {accessType === 'PRIVATE' && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: '#f0f7ff',
                      border: '1px solid #bae0fd',
                    }}
                  >
                    <div style={{ fontSize: 13, color: '#134878', fontWeight: 600, lineHeight: 1.5 }}>
                      <i className="fa-solid fa-user-shield" style={{ color: '#1d6fb8', marginRight: 6 }} />
                      Chế độ riêng tư không sử dụng mật khẩu. Học viên sẽ bấm nút <strong>Yêu cầu tham gia lớp học</strong> và chỉ được vào lớp sau khi bạn duyệt trong tab Thành viên.
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <label style={{ ...labelStyle, marginBottom: 6 }}>
                        <i className="fa-solid fa-envelope" style={{ color: '#1d6fb8', marginRight: 6 }} />
                        Mời học viên qua Email ngay khi tạo lớp <span style={{ fontWeight: 500, color: '#64748b' }}>(tùy chọn)</span>
                      </label>
                      <input
                        type="text"
                        value={inviteEmails}
                        onChange={(e) => setInviteEmails(e.target.value)}
                        placeholder="VD: sv1@gmail.com, sv2@gmail.com (nhiều email cách nhau bằng dấu phẩy)"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Checkboxes */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={requireApproval}
                    onChange={(e) => setRequireApproval(e.target.checked)}
                    style={{ width: 17, height: 17, accentColor: '#4a9dec' }}
                  />
                  <span>
                    Yêu cầu giảng viên duyệt học viên tham gia{' '}
                    <span style={{ fontWeight: 500, color: '#64748b', fontSize: 12.5 }}>
                      (tự động gửi mã phòng qua Email khi duyệt)
                    </span>
                  </span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={enableAttendance}
                    onChange={(e) => setEnableAttendance(e.target.checked)}
                    style={{ width: 17, height: 17, accentColor: '#4a9dec' }}
                  />
                  Bật chức năng điểm danh
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={enableAiAssistant}
                    onChange={(e) => setEnableAiAssistant(e.target.checked)}
                    style={{ width: 17, height: 17, accentColor: '#4a9dec' }}
                  />
                  Bật trợ lý AI hỗ trợ học tập (LLM + RAG)
                </label>
              </div>

              {/* Info banner */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: '#f0f7ff',
                  border: '1px solid #bae0fd',
                  color: '#2b84d8',
                  fontSize: 13,
                  lineHeight: 1.5,
                  fontWeight: 500,
                }}
              >
                <i className="fa-solid fa-circle-info" style={{ marginTop: 2, fontSize: 15, flexShrink: 0 }} />
                <span>
                  Mã lớp học sẽ được hệ thống tự động tạo. Lớp học cần được Admin phê duyệt trước khi chính thức hoạt động.
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid #e2e8f0',
            background: '#f8fafc',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
          }}
        >
          <button
            type="button"
            className="btn btn-outline"
            onClick={onClose}
            disabled={submitting}
            style={{ padding: '10px 18px', fontWeight: 700 }}
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ padding: '10px 22px', fontWeight: 700 }}
          >
            {submitting ? 'Đang gửi...' : 'Gửi yêu cầu tạo lớp'}
          </button>
        </div>
      </form>
    </div>
  );

  if (mode === 'page') {
    return dialogCard;
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9995,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Thêm lớp học trực tuyến"
    >
      {dialogCard}
    </div>
  );
}
