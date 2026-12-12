import React from 'react';
import { getGoalLabel, STATUS_META, formatMinutes } from './learningPathUtils';

export default function RoadmapOverview({
  path,
  goal,
  analytics,
  nextActionItem,
  onStartOrContinue,
  onOpenGoalModal,
  onPauseResume,
  onOpenDetailModal,
  actionBusy,
}) {
  const goalLabel = getGoalLabel(path?.goalType || goal?.goalType);
  const dailyMinutes = goal?.dailyStudyMinutes || 45;
  const progress = Math.max(0, Math.min(100, Number(path?.progressPercent || 0)));
  const statusMeta = STATUS_META[path?.status] || STATUS_META.NOT_STARTED;
  const latestAssessment = analytics?.assessments?.[0] || null;
  const completedTodayCount = Number(analytics?.completedTodayCount || 0);

  // SVG circular progress ring geometry
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  const renderPrimaryCta = () => {
    if (!path) {
      return (
        <button type="button" className="btn btn-primary lp-cta-primary" onClick={onOpenGoalModal}>
          <i className="fa-solid fa-wand-magic-sparkles" /> Thiết lập mục tiêu &amp; Tạo lộ trình
        </button>
      );
    }
    if (path.status === 'PAUSED') {
      return (
        <button
          type="button"
          className="btn btn-primary lp-cta-primary"
          disabled={actionBusy}
          onClick={onPauseResume}
        >
          <i className="fa-solid fa-play" /> Tiếp tục lộ trình
        </button>
      );
    }
    if (path.status === 'COMPLETED') {
      return (
        <button type="button" className="btn btn-primary lp-cta-primary" onClick={onOpenGoalModal}>
          <i className="fa-solid fa-rotate" /> Tạo lộ trình mới
        </button>
      );
    }
    if (nextActionItem) {
      const label = path.status === 'NOT_STARTED' ? 'Bắt đầu học' : 'Tiếp tục học';
      return (
        <button
          type="button"
          className="btn btn-primary lp-cta-primary"
          onClick={() => onStartOrContinue(nextActionItem)}
        >
          <i className="fa-solid fa-play" /> {label}
        </button>
      );
    }
    return (
      <button type="button" className="btn btn-primary lp-cta-primary" onClick={onOpenGoalModal}>
        <i className="fa-solid fa-sliders" /> Điều chỉnh lộ trình
      </button>
    );
  };

  return (
    <section className="lp-overview-card" aria-label="Tổng quan lộ trình học tập">
      <div className="lp-overview-top">
        <div className="lp-overview-main">
          <div className="lp-overview-badges">
            <span className="lp-badge lp-badge-orange">
              <i className="fa-solid fa-route" /> Lộ trình học tập của tôi
            </span>
            {path && (
              <span className={`lp-badge ${statusMeta.badge}`}>
                <i className={statusMeta.icon} /> {statusMeta.label}
              </span>
            )}
            {path?.sourceType && (
              <span className="lp-badge lp-badge-blue">
                <i className={`fa-solid ${path.sourceType === 'AI_RAG' ? 'fa-brain' : 'fa-layer-group'}`} />
                {path.sourceType === 'AI_RAG' ? 'AI + RAG cá nhân hóa' : 'Lộ trình mẫu'}
              </span>
            )}
          </div>

          <h1 className="lp-overview-title">
            {path ? path.title : 'Xây dựng lộ trình học tập cá nhân hóa'}
          </h1>

          <p className="lp-overview-desc">
            {path?.summary || 'Đặt mục tiêu học tập rõ ràng để hệ thống AI + RAG đồng hành và gợi ý lộ trình phù hợp nhất với năng lực thực tế của bạn.'}
          </p>

          <div className="lp-overview-meta-row">
            <span>
              <i className="fa-solid fa-bullseye" /> Mục tiêu: <strong>{goalLabel}</strong>
            </span>
            <span>
              <i className="fa-regular fa-clock" /> Thời lượng: <strong>{dailyMinutes} phút/ngày</strong>
            </span>
            {path?.estimatedTotalMinutes > 0 && (
              <span>
                <i className="fa-solid fa-hourglass-half" /> Tổng thời lượng: <strong>{formatMinutes(path.estimatedTotalMinutes)}</strong>
              </span>
            )}
          </div>

          <div className="lp-overview-actions">
            {renderPrimaryCta()}

            {path && (
              <>
                <button
                  type="button"
                  className="btn btn-outline lp-btn-secondary"
                  onClick={onOpenGoalModal}
                >
                  <i className="fa-solid fa-sliders" /> Điều chỉnh lộ trình
                </button>
                {path.status !== 'PAUSED' && path.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    className="btn btn-outline lp-btn-secondary"
                    disabled={actionBusy}
                    onClick={onPauseResume}
                  >
                    <i className="fa-solid fa-pause" /> Tạm dừng
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-outline lp-btn-secondary"
                  onClick={onOpenDetailModal}
                >
                  <i className="fa-solid fa-clock-rotate-left" /> Chi tiết &amp; Lịch sử
                </button>
              </>
            )}
          </div>
        </div>

        {path && (
          <div className="lp-ring-box" title={`Hoàn thành ${progress.toFixed(0)}%`}>
            <svg className="lp-ring-svg" viewBox="0 0 112 112">
              <circle className="lp-ring-track" cx="56" cy="56" r={radius} />
              <circle
                className={`lp-ring-fill ${progress >= 100 ? 'is-complete' : ''}`}
                cx="56"
                cy="56"
                r={radius}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <div className="lp-ring-center">
              <span className="lp-ring-pct">{progress.toFixed(0)}%</span>
              <span className="lp-ring-label">Tiến độ</span>
            </div>
          </div>
        )}
      </div>

      {path && (
        <div className="lp-stats-grid">
          <div className="lp-stat-card">
            <div className="lp-stat-icon lp-stat-icon-green">
              <i className="fa-solid fa-flag-checkered" />
            </div>
            <div>
              <div className="lp-stat-label">Chặng hoàn thành</div>
              <div className="lp-stat-value">
                {path.completedStages || 0} / {path.totalStages || 0} <span className="lp-stat-unit">chặng</span>
              </div>
            </div>
          </div>

          <div className="lp-stat-card">
            <div className="lp-stat-icon lp-stat-icon-orange">
              <i className="fa-solid fa-calendar-day" />
            </div>
            <div>
              <div className="lp-stat-label">Mục tiêu mỗi ngày</div>
              <div className="lp-stat-value">
                {dailyMinutes} <span className="lp-stat-unit">phút/ngày</span>
              </div>
              {completedTodayCount > 0 && (
                <div className="lp-stat-sub">Hôm nay đã hoàn thành {completedTodayCount} hoạt động</div>
              )}
            </div>
          </div>

          <div className="lp-stat-card">
            <div className="lp-stat-icon lp-stat-icon-blue">
              <i className="fa-solid fa-chart-line" />
            </div>
            <div>
              <div className="lp-stat-label">Đánh giá gần nhất</div>
              {latestAssessment ? (
                <>
                  <div className="lp-stat-value">
                    {Number(latestAssessment.totalScore || 0).toFixed(1)} <span className="lp-stat-unit">/ 10</span>
                  </div>
                  <div className="lp-stat-sub" title={latestAssessment.examTitle}>
                    {latestAssessment.examTitle}
                  </div>
                </>
              ) : (
                <>
                  <div className="lp-stat-value lp-stat-empty">Chưa có dữ liệu</div>
                  <div className="lp-stat-sub">Hoàn thành bài đánh giá để cập nhật</div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
