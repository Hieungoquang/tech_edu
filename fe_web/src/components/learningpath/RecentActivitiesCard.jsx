import React from 'react';
import { Link } from 'react-router-dom';
import { formatDateTime, getActivityLink } from './learningPathUtils';

const ACTIVITY_META = {
  LESSON: { label: 'Bài giảng', icon: 'fa-solid fa-book-open', color: '#ea580c', bg: '#fff7ed' },
  OFFICE_PRACTICE: { label: 'Thực hành Office', icon: 'fa-solid fa-file-excel', color: '#15803d', bg: '#dcfce7' },
  ASSESSMENT: { label: 'Đánh giá năng lực', icon: 'fa-solid fa-clipboard-check', color: '#2563eb', bg: '#dbeafe' },
  CODING_PRACTICE: { label: 'Lập trình', icon: 'fa-solid fa-code', color: '#7c3aed', bg: '#f3e8ff' },
};

export default function RecentActivitiesCard({ activities = [] }) {
  return (
    <section className="lp-card" aria-label="Hoạt động học tập gần đây">
      <div className="lp-section-header" style={{ marginBottom: 14 }}>
        <h3 className="lp-section-title">
          <i className="fa-solid fa-clock-rotate-left" /> Hoạt động học tập gần đây
        </h3>
      </div>

      {activities.length === 0 ? (
        <div className="lp-empty-box lp-empty-compact">
          <i className="fa-regular fa-calendar" />
          <p>Chưa có hoạt động học tập nào được ghi nhận gần đây.</p>
        </div>
      ) : (
        <div className="lp-activity-list">
          {activities.map((act, idx) => {
            const meta = ACTIVITY_META[act.type] || ACTIVITY_META.LESSON;
            return (
              <Link
                key={`${act.type}-${act.timestamp}-${idx}`}
                to={getActivityLink(act)}
                className="lp-activity-row"
              >
                <div
                  className="lp-activity-icon"
                  style={{ color: meta.color, background: meta.bg }}
                  aria-hidden="true"
                >
                  <i className={meta.icon} />
                </div>
                <div className="lp-activity-info">
                  <div className="lp-activity-title">{act.title}</div>
                  <div className="lp-activity-meta">
                    <span>{meta.label}</span>
                    <span>· {formatDateTime(act.timestamp)}</span>
                    {act.score != null && (
                      <span className="lp-activity-score">
                        · {Number(act.score).toFixed(1)}/10
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
