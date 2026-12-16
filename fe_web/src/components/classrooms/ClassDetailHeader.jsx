import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './ClassDetailHeader.css';

function GoogleMeetIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path fill="#00832D" d="M14.5 11.98 18.8 16.9l.58.38c.37.24.87-.03.87-.47V7.19c0-.44-.5-.71-.87-.47l-.58.38-4.3 4.88z" />
      <path fill="#0066DA" d="M3 16.5v2.25C3 19.99 4.01 21 5.25 21H7.5l.75-2.75L7.5 16.5H3z" />
      <path fill="#E94235" d="M7.5 3H5.25C4.01 3 3 4.01 3 5.25V7.5l4.5 0V3z" />
      <path fill="#2684FC" d="M3 7.5h4.5v9H3z" />
      <path fill="#00AC47" d="M14.5 7.5V3H7.5v4.5h7zm0 9H7.5V21h7v-4.5z" />
      <path fill="#FFBA00" d="M14.5 7.5H16c.83 0 1.5.67 1.5 1.5v6c0 .83-.67 1.5-1.5 1.5h-1.5v-9z" />
    </svg>
  );
}

function MsTeamsIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="17.5" cy="7.5" r="2.2" fill="#5059C9" />
      <path fill="#5059C9" d="M15.2 10.6h4.6c.7 0 1.2.5 1.2 1.2v4.1c0 1.4-1.1 2.6-2.6 2.6h-.5c-1.4 0-2.6-1.1-2.6-2.6v-5.3z" />
      <circle cx="12.5" cy="6.2" r="2.8" fill="#7B83EB" />
      <path fill="#7B83EB" d="M8.5 10h8c.8 0 1.5.7 1.5 1.5v5.3c0 2.3-1.9 4.2-4.2 4.2h-2.6C8.9 21 7 19.1 7 16.8v-5.3c0-.8.7-1.5 1.5-1.5z" />
      <rect x="2.5" y="7.5" width="9.5" height="9.5" rx="1.6" fill="#4B53BC" />
      <path fill="#FFFFFF" d="M5.1 10.2h4.3v1.1H7.9v3.8H6.6v-3.8H5.1v-1.1z" />
    </svg>
  );
}

function GoogleCalendarIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path fill="#4285F4" d="M18 3H6C4.34 3 3 4.34 3 6v12c0 1.66 1.34 3 3 3h12c1.66 0 3-1.34 3-3V6c0-1.66-1.34-3-3-3z" />
      <rect x="6" y="6" width="12" height="12" rx="1.2" fill="#FFFFFF" />
      <path fill="#EA4335" d="M18 21v-3h3c0 1.66-1.34 3-3 3z" />
      <path fill="#FBBC04" d="M18 6h3v12h-3z" />
      <path fill="#34A853" d="M6 18h12v3H6z" />
      <path fill="#1967D2" d="M9.6 15.2c-.5 0-.9-.1-1.3-.4-.4-.2-.6-.6-.8-1l1-.4c.1.3.3.5.5.6.2.1.4.2.7.2.3 0 .5-.1.7-.2.2-.2.3-.4.3-.6 0-.3-.1-.5-.3-.6-.2-.2-.5-.2-.8-.2h-.5v-.9h.5c.3 0 .5-.1.7-.2.2-.1.3-.3.3-.5s-.1-.4-.2-.5c-.2-.1-.4-.2-.6-.2-.2 0-.4.1-.6.2-.2.1-.3.3-.3.5l-1-.4c.1-.4.4-.7.7-.9.3-.2.8-.3 1.2-.3.4 0 .7.1 1 .2.3.1.5.3.7.6.2.2.2.5.2.8 0 .3-.1.6-.2.8-.2.2-.4.4-.6.5.3.1.5.3.7.5.2.3.3.6.3.9 0 .4-.1.7-.3 1-.2.3-.4.5-.8.6-.3.1-.7.2-1.1.2zm4.8-.1V10.4l-1 .7-.5-.8 1.7-1.2h.9v6h-1.1z" />
    </svg>
  );
}

function SubjectBrandIcon({ subject, size = 15 }) {
  const s = (subject || '').toLowerCase();
  if (s.includes('word')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#185ABD" />
        <path fill="#FFFFFF" d="M6.2 7.5h2l1.6 6.4 1.7-6.4h1.6l1.7 6.4 1.6-6.4h1.9l-2.5 9.2h-1.9L12.3 10.6l-1.6 6.1H8.8L6.2 7.5z" />
      </svg>
    );
  }
  if (s.includes('excel')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#107C41" />
        <path fill="#FFFFFF" d="M7.5 7.5h2.3l2.2 3.3 2.2-3.3h2.3l-3.3 4.6 3.5 4.6h-2.3L12 13.3l-2.4 3.4H7.3l3.5-4.6-3.3-4.6z" />
      </svg>
    );
  }
  if (s.includes('powerpoint') || s.includes('ppt')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#C43E1C" />
        <path fill="#FFFFFF" d="M8.5 7.2h4.1c2.2 0 3.6 1.2 3.6 3.1 0 2-1.4 3.2-3.7 3.2h-2v3.3h-2V7.2zm2 4.7h1.8c1.1 0 1.8-.6 1.8-1.5 0-1-.7-1.5-1.8-1.5h-1.8v3z" />
      </svg>
    );
  }
  return <i className="fa-solid fa-book" />;
}

function formatScheduleDisplay(scheduleText, startTimeText) {
  const raw = (scheduleText || '').trim();
  if (raw) {
    // Expand shorthand like "T2, T4, T6" -> "Thứ 2, 4, 6"
    const expanded = raw.replace(/\bT([2-7])(?:\s*,\s*T([2-7]))+/g, (match) => {
      const nums = match.match(/[2-7]/g);
      return nums ? `Thứ ${nums.join(', ')}` : match;
    });
    return expanded;
  }
  return startTimeText || 'Theo lịch lớp học';
}

export default function ClassDetailHeader({
  classroom,
  membersCount = 0,
  linkedCourse = null,
  canModify = false,
  isAdmin = false,
  startTimeFormatted = '',
  joining = false,
  hostActionLoading = '',
  onJoinRoom,
  onHostAction,
  onOpenMembersTab,
  onCopyCode,
  onSendCodeEmail,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const status = (classroom?.status || 'UPCOMING').toUpperCase();
  const isLocked = Boolean(classroom?.isLocked);
  const isLive = status === 'LIVE';
  const isUpcoming = status === 'UPCOMING';
  const isEnded = status === 'ENDED';

  const maxParticipants = Number(classroom?.maxParticipants) || 50;
  const fillPct = Math.min(100, Math.round((membersCount / Math.max(1, maxParticipants)) * 100));

  const ratingCount = Number(classroom?.ratingCount) || 0;
  const ratingValue = Number(classroom?.rating) || 0;

  const instructorName = classroom?.instructorName || 'Giảng viên';
  const instructorInitial = instructorName.trim().charAt(0).toUpperCase() || 'G';
  const platformLabel = classroom?.platform === 'MS_TEAMS' ? 'Microsoft Teams' : 'Google Meet';
  const scheduleDisplay = formatScheduleDisplay(classroom?.scheduleText, startTimeFormatted);
  const manageRoute = isAdmin ? '/admin/classrooms' : '/instructor/classrooms';

  const renderStatusBadge = () => {
    if (isLocked) {
      return (
        <span className="cdh-badge cdh-badge-locked">
          <i className="fa-solid fa-lock" /> Đã khóa
        </span>
      );
    }
    if (isLive) {
      return (
        <span className="cdh-badge cdh-badge-live">
          <span className="cdh-live-dot" /> Đang diễn ra · LIVE
        </span>
      );
    }
    if (isUpcoming) {
      return (
        <span className="cdh-badge cdh-badge-upcoming">
          <i className="fa-regular fa-clock" /> Sắp diễn ra
        </span>
      );
    }
    return (
      <span className="cdh-badge cdh-badge-ended">
        <i className="fa-solid fa-circle-check" /> Đã kết thúc
      </span>
    );
  };

  const renderRoomStatusText = () => {
    if (isLocked) {
      return (
        <div className="cdh-room-status locked">
          <i className="fa-solid fa-lock" /> Phòng đang bị khóa
        </div>
      );
    }
    if (isLive) {
      return (
        <div className="cdh-room-status live">
          <span className="cdh-live-dot" /> Đang mở trực tuyến
        </div>
      );
    }
    if (isUpcoming) {
      return (
        <div className="cdh-room-status">
          <i className="fa-regular fa-clock" /> Chờ bắt đầu buổi học
        </div>
      );
    }
    return (
      <div className="cdh-room-status">
        <i className="fa-solid fa-flag-checkered" /> Buổi học đã kết thúc
      </div>
    );
  };

  const renderPrimaryAction = () => {
    // 1. Locked room
    if (isLocked) {
      return (
        <button type="button" className="cdh-btn-primary" disabled>
          <i className="fa-solid fa-lock" />
          Phòng học đang bị khóa
        </button>
      );
    }

    // 2. Upcoming
    if (isUpcoming) {
      if (canModify) {
        const busy = hostActionLoading === 'start-now';
        return (
          <button
            type="button"
            className="cdh-btn-primary"
            disabled={Boolean(hostActionLoading)}
            onClick={() => onHostAction('start-now')}
          >
            <i className={`fa-solid ${busy ? 'fa-spinner fa-spin' : 'fa-play'}`} />
            {busy ? 'Đang mở phòng...' : 'Bắt đầu buổi học'}
          </button>
        );
      }
      if (classroom?.meetingUrl) {
        return (
          <button
            type="button"
            className="cdh-btn-primary"
            disabled={joining}
            onClick={onJoinRoom}
          >
            <i className={`fa-solid ${joining ? 'fa-spinner fa-spin' : 'fa-door-open'}`} />
            {joining ? 'Đang kết nối...' : 'Tham gia phòng chờ'}
          </button>
        );
      }
      return (
        <button type="button" className="cdh-btn-primary" disabled>
          <i className="fa-regular fa-clock" />
          Chưa đến giờ học
        </button>
      );
    }

    // 3. LIVE
    if (isLive) {
      if (canModify) {
        const ending = hostActionLoading === 'end-now';
        return (
          <>
            <button
              type="button"
              className="cdh-btn-primary"
              disabled={joining || Boolean(hostActionLoading)}
              onClick={onJoinRoom}
            >
              <i className={`fa-solid ${joining ? 'fa-spinner fa-spin' : 'fa-video'}`} />
              {joining ? 'Đang mở phòng...' : 'Vào phòng học'}
            </button>
            <button
              type="button"
              className="cdh-btn-end"
              disabled={Boolean(hostActionLoading)}
              onClick={() => onHostAction('end-now')}
            >
              <i className={`fa-solid ${ending ? 'fa-spinner fa-spin' : 'fa-stop'}`} />
              {ending ? 'Đang kết thúc...' : 'Kết thúc buổi học'}
            </button>
          </>
        );
      }
      return (
        <button
          type="button"
          className="cdh-btn-primary"
          disabled={joining}
          onClick={onJoinRoom}
        >
          <i className={`fa-solid ${joining ? 'fa-spinner fa-spin' : 'fa-video'}`} />
          {joining ? 'Đang tham gia...' : 'Tham gia ngay'}
        </button>
      );
    }

    // 4. ENDED
    if (isEnded) {
      if (canModify) {
        return (
          <button type="button" className="cdh-btn-primary" onClick={onOpenMembersTab}>
            <i className="fa-solid fa-chart-column" />
            Xem báo cáo buổi học
          </button>
        );
      }
      if (classroom?.recordingUrl) {
        return (
          <a
            href={classroom.recordingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="cdh-btn-primary"
          >
            <i className="fa-solid fa-circle-play" />
            Xem lại buổi học
          </a>
        );
      }
      return (
        <button type="button" className="cdh-btn-primary" disabled>
          <i className="fa-solid fa-circle-check" />
          Buổi học đã kết thúc
        </button>
      );
    }

    return null;
  };

  return (
    <div className="cdh-wrapper">
      {/* Back link outside main card */}
      <div className="cdh-top-nav">
        <Link to="/classrooms" className="cdh-back-link">
          <i className="fa-solid fa-arrow-left" />
          <span>Danh sách lớp học</span>
        </Link>
      </div>

      {/* Main 2-column white card */}
      <section className="cdh-card" aria-label="Tổng quan thông tin lớp học">
        {/* LEFT COLUMN (70%): Class Information */}
        <div className="cdh-left">
          <div className="cdh-badges">
            {renderStatusBadge()}
            <span className="cdh-badge cdh-badge-platform">
              {classroom?.platform === 'MS_TEAMS' ? <MsTeamsIcon /> : <GoogleMeetIcon />}
              <span>{platformLabel}</span>
            </span>
            {classroom?.subject && (
              <span className="cdh-badge cdh-badge-subject">
                <SubjectBrandIcon subject={classroom.subject} />
                <span>{classroom.subject}</span>
              </span>
            )}
          </div>

          <h1 className="cdh-title">{classroom?.title}</h1>

          <div className="cdh-instructor">
            <div className="cdh-avatar" aria-hidden="true">
              {classroom?.instructorAvatar ? (
                <img src={classroom.instructorAvatar} alt={instructorName} />
              ) : (
                instructorInitial
              )}
            </div>
            <div>
              <div className="cdh-instructor-name">{instructorName}</div>
              <div className="cdh-instructor-role">Giảng viên phụ trách</div>
            </div>
          </div>

          <div className="cdh-meta-grid">
            <div className="cdh-meta-item">
              <span className="cdh-meta-icon" aria-hidden="true">
                <i className="fa-regular fa-clock" />
              </span>
              <div className="cdh-meta-body">
                <div className="cdh-meta-label">Lịch học</div>
                <div className="cdh-meta-value">{scheduleDisplay}</div>
              </div>
            </div>

            <div className="cdh-meta-item">
              <span className="cdh-meta-icon" aria-hidden="true">
                <i className="fa-solid fa-users" />
              </span>
              <div className="cdh-meta-body">
                <div className="cdh-meta-label">Sĩ số lớp</div>
                <div className="cdh-meta-value">
                  {membersCount}/{maxParticipants} học viên
                </div>
                <div
                  className="cdh-progress-track"
                  role="progressbar"
                  aria-valuenow={fillPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="cdh-progress-fill" style={{ width: `${fillPct}%` }} />
                </div>
              </div>
            </div>

            <div className="cdh-meta-item">
              <span className="cdh-meta-icon" aria-hidden="true">
                <i className={ratingCount > 0 ? 'fa-solid fa-star' : 'fa-regular fa-star'} />
              </span>
              <div className="cdh-meta-body">
                <div className="cdh-meta-label">Đánh giá</div>
                {ratingCount > 0 ? (
                  <div className="cdh-meta-value">
                    {ratingValue.toFixed(1)} ({ratingCount} lượt)
                  </div>
                ) : (
                  <div className="cdh-meta-value muted">Chưa có đánh giá</div>
                )}
              </div>
            </div>
          </div>

          {linkedCourse && (
            <Link to={`/courses/${linkedCourse.id}`} className="cdh-linked-course">
              <i className="fa-solid fa-book-open" />
              <span>Khóa học liên kết: {linkedCourse.title}</span>
              <i className="fa-solid fa-arrow-right" style={{ fontSize: 11 }} />
            </Link>
          )}
        </div>

        {/* RIGHT COLUMN (30%): Online Classroom Actions */}
        <div className="cdh-right">
          <div className="cdh-room-header">
            <div>
              <h2 className="cdh-room-title">Phòng học trực tuyến</h2>
              {renderRoomStatusText()}
            </div>

            {canModify && (
              <div className="cdh-menu-wrap" ref={menuRef}>
                <button
                  type="button"
                  className="cdh-menu-trigger"
                  title="Tùy chọn quản lý lớp học"
                  aria-label="Tùy chọn quản lý lớp học"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((prev) => !prev)}
                >
                  <i className="fa-solid fa-ellipsis-vertical" />
                </button>

                {menuOpen && (
                  <div className="cdh-dropdown" role="menu">
                    {isEnded && (
                      <button
                        type="button"
                        role="menuitem"
                        className="cdh-dropdown-item"
                        disabled={Boolean(hostActionLoading)}
                        onClick={() => {
                          setMenuOpen(false);
                          onHostAction('start-now');
                        }}
                      >
                        <i className="fa-solid fa-play" style={{ color: '#059669', width: 16 }} />
                        Mở lại buổi học LIVE
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      className="cdh-dropdown-item"
                      disabled={Boolean(hostActionLoading)}
                      onClick={() => {
                        setMenuOpen(false);
                        onHostAction('toggle-lock');
                      }}
                    >
                      <i
                        className={isLocked ? 'fa-solid fa-unlock' : 'fa-solid fa-lock'}
                        style={{ color: isLocked ? '#059669' : '#d97706', width: 16 }}
                      />
                      {isLocked ? 'Mở khóa phòng học' : 'Khóa phòng học'}
                    </button>

                    {onSendCodeEmail && (
                      <button
                        type="button"
                        role="menuitem"
                        className="cdh-dropdown-item"
                        onClick={() => {
                          setMenuOpen(false);
                          onSendCodeEmail();
                        }}
                      >
                        <i className="fa-regular fa-envelope" style={{ color: '#2b84d8', width: 16 }} />
                        Mời học viên qua Email
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      className="cdh-dropdown-item"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenMembersTab();
                      }}
                    >
                      <i className="fa-solid fa-users-gear" style={{ color: '#475569', width: 16 }} />
                      Quản lý học viên
                    </button>

                    <Link
                      to={manageRoute}
                      role="menuitem"
                      className="cdh-dropdown-item"
                      onClick={() => setMenuOpen(false)}
                    >
                      <i className="fa-solid fa-pen-to-square" style={{ color: '#475569', width: 16 }} />
                      Chỉnh sửa lớp học
                    </Link>

                    {isLive && (
                      <button
                        type="button"
                        role="menuitem"
                        className="cdh-dropdown-item danger"
                        disabled={Boolean(hostActionLoading)}
                        onClick={() => {
                          setMenuOpen(false);
                          onHostAction('end-now');
                        }}
                      >
                        <i className="fa-solid fa-stop" style={{ width: 16 }} />
                        Kết thúc buổi học
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {classroom?.isPrivate && (
            <div className="cdh-code-box" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
              <div className="cdh-code-meta" style={{ color: '#92400e', fontWeight: 600 }}>
                <i className="fa-solid fa-lock" style={{ color: '#d97706' }} />
                <span>Chế độ lớp riêng tư · Cần giảng viên duyệt yêu cầu tham gia</span>
              </div>
            </div>
          )}

          <div className="cdh-actions">
            {renderPrimaryAction()}

            <div className="cdh-calendar-row">
              {classroom?.googleCalendarLink ? (
                <a
                  href={classroom.googleCalendarLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cdh-btn-outline"
                  title="Thêm lịch học vào Google Calendar"
                >
                  <GoogleCalendarIcon />
                  <span>Google Calendar</span>
                </a>
              ) : (
                <button type="button" className="cdh-btn-outline" disabled>
                  <GoogleCalendarIcon />
                  <span>Google Calendar</span>
                </button>
              )}

              <a
                href={`/classrooms/${classroom?.id}/calendar.ics`}
                className="cdh-btn-outline"
                title="Tải tệp lịch (.ICS)"
              >
                <i className="fa-solid fa-download" />
                <span>Tải lịch (.ICS)</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
