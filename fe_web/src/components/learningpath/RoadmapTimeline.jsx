import React from 'react';
import RoadmapStageCard from './RoadmapStageCard';

export default function RoadmapTimeline({
  stages = [],
  expandedStageIds,
  onToggleStage,
  onStartItem,
  error,
  onRetry,
}) {
  if (error) {
    return (
      <section className="lp-card lp-error-card" aria-label="Lỗi tải lộ trình">
        <i className="fa-solid fa-triangle-exclamation" />
        <div>
          <strong>Không thể hiển thị lộ trình học tập</strong>
          <p>{error}</p>
        </div>
        {onRetry && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
            Thử lại
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="lp-card" aria-label="Lộ trình học tập theo chặng">
      <div className="lp-section-header">
        <div>
          <h3 className="lp-section-title">
            <i className="fa-solid fa-timeline" /> Lộ trình học tập theo chặng
          </h3>
          <p className="lp-section-sub">
            Tự động mở rộng chặng đang học. Nhấn vào từng chặng để xem bài giảng, thực hành và tài liệu.
          </p>
        </div>
        <div className="lp-legend">
          <span className="lp-legend-item">
            <span className="lp-legend-dot is-green" /> Hoàn thành
          </span>
          <span className="lp-legend-item">
            <span className="lp-legend-dot is-orange" /> Đang học
          </span>
          <span className="lp-legend-item">
            <span className="lp-legend-dot is-slate" /> Chưa bắt đầu
          </span>
        </div>
      </div>

      {stages.length === 0 ? (
        <div className="lp-empty-box">
          <i className="fa-solid fa-folder-open" />
          <p>Lộ trình hiện tại chưa có chặng học tập nào. Hãy nhấn “Điều chỉnh lộ trình” để tạo lại.</p>
        </div>
      ) : (
        <div className="lp-timeline">
          {stages.map((stage) => (
            <RoadmapStageCard
              key={stage.id}
              stage={stage}
              isOpen={Boolean(expandedStageIds[stage.id])}
              onToggle={() => onToggleStage(stage.id)}
              onStartItem={onStartItem}
            />
          ))}
        </div>
      )}
    </section>
  );
}
