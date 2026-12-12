import React from 'react';
import { Link } from 'react-router-dom';
import { REC_TYPE_LABELS, formatDateTime, getRecommendationLink } from './learningPathUtils';

export default function RecommendationDetailModal({
  rec,
  onClose,
  onRespond,
  respondingId,
}) {
  if (!rec) return null;

  const targetLink = getRecommendationLink(rec);
  const isBusy = respondingId === rec.id;

  return (
    <div className="lp-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Chi tiết đề xuất từ Trợ lý AI">
      <div className="lp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lp-modal-header">
          <div>
            <span className="lp-badge lp-badge-blue" style={{ marginBottom: 8 }}>
              {REC_TYPE_LABELS[rec.recommendationType] || rec.recommendationType || 'Đề xuất AI'}
            </span>
            <h3 className="lp-modal-title">{rec.title}</h3>
          </div>
          <button type="button" className="lp-modal-close" onClick={onClose} aria-label="Đóng">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="lp-rec-detail-body">
          <div className="lp-rec-detail-block">
            <div className="lp-detail-label">Lý do đề xuất</div>
            <p style={{ margin: '4px 0 0', color: '#334155', lineHeight: 1.6 }}>{rec.reason}</p>
          </div>

          <div className="lp-detail-grid" style={{ marginTop: 14 }}>
            <div className="lp-detail-box">
              <span className="lp-detail-label">Nguồn kích hoạt</span>
              <strong className="lp-detail-value">{rec.triggerEvent || 'AI_ADAPTATION'}</strong>
            </div>
            <div className="lp-detail-box">
              <span className="lp-detail-label">Thời gian tạo</span>
              <strong className="lp-detail-value">{formatDateTime(rec.createdAt)}</strong>
            </div>
          </div>

          {targetLink && (
            <div className="lp-rec-detail-link-box">
              <span>Học liệu liên kết sẵn sàng để truy cập trực tiếp:</span>
              <Link to={targetLink} className="btn btn-outline btn-sm" onClick={onClose}>
                <i className="fa-solid fa-arrow-up-right-from-square" /> Mở nội dung học tập
              </Link>
            </div>
          )}

          <div className="lp-rec-detail-note">
            <i className="fa-solid fa-shield-check" /> Khi áp dụng đề xuất vào lộ trình, toàn bộ tiến độ bạn đã hoàn thành sẽ được giữ nguyên và hệ thống tự động tránh thêm nội dung trùng lặp.
          </div>
        </div>

        <div className="lp-modal-footer">
          <button
            type="button"
            className="btn btn-outline"
            disabled={isBusy}
            onClick={async () => {
              await onRespond(rec.id, 'DISMISS');
              onClose();
            }}
          >
            Bỏ qua
          </button>

          {rec.recommendationType === 'ENTRY_ASSESSMENT' && rec.suggestedAssessmentId ? (
            <Link
              to={`/assessments/${rec.suggestedAssessmentId}/info`}
              className="btn btn-primary"
              onClick={onClose}
            >
              Làm bài đánh giá
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={isBusy}
              onClick={async () => {
                await onRespond(rec.id, 'ACCEPT');
                onClose();
              }}
            >
              {isBusy ? 'Đang áp dụng...' : 'Áp dụng vào lộ trình'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
