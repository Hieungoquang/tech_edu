import React from 'react';
import { Link } from 'react-router-dom';
import { ITEM_TYPE_META, STATUS_META, getItemLink } from './learningPathUtils';

export default function RoadmapStageCard({ stage, isOpen, onToggle, onStartItem }) {
  const stMeta = STATUS_META[stage.status] || STATUS_META.NOT_STARTED;
  const statusClass =
    stage.status === 'COMPLETED'
      ? 'completed'
      : stage.status === 'IN_PROGRESS'
        ? 'in-progress'
        : 'not-started';

  const items = stage.items || [];
  const completedCount = items.filter((i) => i.status === 'COMPLETED' || i.status === 'SKIPPED').length;
  const pct = Math.max(0, Math.min(100, Number(stage.progressPercent || 0)));
  const firstPending = items.find((i) => i.status !== 'COMPLETED' && i.status !== 'SKIPPED') || items[0];

  const renderDotIcon = () => {
    if (stage.status === 'COMPLETED') return <i className="fa-solid fa-check" />;
    if (stage.status === 'IN_PROGRESS') return <i className="fa-solid fa-play" style={{ fontSize: '0.68rem' }} />;
    return <span>{stage.stageOrder}</span>;
  };

  return (
    <article className={`lp-stage-item ${statusClass}`}>
      <div className="lp-stage-dot" aria-hidden="true">
        {renderDotIcon()}
      </div>

      <div className="lp-stage-header">
        <div
          className="lp-stage-header-main"
          role="button"
          tabIndex={0}
          aria-expanded={isOpen}
          onClick={onToggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggle();
            }
          }}
        >
          <div className="lp-stage-title-row">
            <span className="lp-stage-order-tag">Chặng {stage.stageOrder}</span>
            <h4 className="lp-stage-title">{stage.title}</h4>
            <span className={`lp-badge ${stMeta.badge}`}>
              <i className={stMeta.icon} /> {stMeta.label}
            </span>
          </div>

          {stage.description && <p className="lp-stage-desc">{stage.description}</p>}

          <div className="lp-stage-meta">
            <span>
              <i className="fa-regular fa-clock" /> ~{stage.estimatedMinutes || 0} phút
            </span>
            <span>
              <i className="fa-solid fa-list-check" /> {completedCount}/{items.length} nội dung
            </span>
            <span>
              Tiến độ: <strong>{pct.toFixed(0)}%</strong>
            </span>
          </div>

          <div className="lp-stage-progress-track">
            <div className={`lp-stage-progress-fill ${statusClass}`} style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="lp-stage-actions">
          {firstPending && stage.status !== 'COMPLETED' && stage.status !== 'PAUSED' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onStartItem(firstPending)}
            >
              {stage.status === 'IN_PROGRESS' ? 'Tiếp tục' : 'Bắt đầu'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-outline btn-sm lp-toggle-btn"
            aria-label={isOpen ? 'Thu gọn chặng' : 'Mở rộng chặng'}
            onClick={onToggle}
          >
            <i className={`fa-solid ${isOpen ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="lp-stage-body">
          {stage.reason && (
            <div className="lp-stage-reason">
              <i className="fa-solid fa-lightbulb" />
              <div>
                <strong>Lý do đề xuất:</strong> {stage.reason}
              </div>
            </div>
          )}

          {items.length === 0 ? (
            <div className="lp-empty-inline">Chặng này chưa có nội dung học tập nào.</div>
          ) : (
            <div className="lp-items-list">
              {items.map((item) => {
                const itemMeta = STATUS_META[item.status] || STATUS_META.NOT_STARTED;
                const typeMeta = ITEM_TYPE_META[item.itemType] || {
                  label: item.itemType || 'Nội dung',
                  icon: 'fa-solid fa-book',
                  color: '#475569',
                  bg: '#f1f5f9',
                };
                const isDone = item.status === 'COMPLETED';
                const itemLink = getItemLink(item);

                return (
                  <div key={item.id} className={`lp-item-row ${isDone ? 'is-done' : ''}`}>
                    <div className="lp-item-left">
                      <div
                        className="lp-item-type-icon"
                        style={{ color: typeMeta.color, background: typeMeta.bg }}
                        aria-hidden="true"
                      >
                        <i className={typeMeta.icon} />
                      </div>
                      <div className="lp-item-info">
                        <Link to={itemLink} className="lp-item-title">
                          {item.title}
                        </Link>
                        <div className="lp-item-sub">
                          <span>{typeMeta.label}</span>
                          <span>· ~{item.estimatedMinutes || 20} phút</span>
                          {item.lastScore != null && (
                            <span className="lp-item-score">· Điểm: {item.lastScore}/10</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="lp-item-right">
                      <span className={`lp-badge ${itemMeta.badge}`}>{itemMeta.label}</span>
                      <Link
                        to={itemLink}
                        className={`btn btn-sm ${isDone ? 'btn-outline' : 'btn-primary'}`}
                      >
                        {isDone ? 'Xem lại' : 'Học ngay'}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
