import React from 'react';
import { formatDateTime, getGoalLabel, STATUS_META } from './learningPathUtils';

export default function PathDetailModal({ open, onClose, path, versions = [] }) {
  if (!open || !path) return null;

  const statusMeta = STATUS_META[path.status] || STATUS_META.NOT_STARTED;

  return (
    <div className="lp-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Chi tiết lộ trình và lịch sử điều chỉnh">
      <div className="lp-modal lp-modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="lp-modal-header">
          <div>
            <h3 className="lp-modal-title">Chi tiết lộ trình &amp; Lịch sử điều chỉnh</h3>
            <p className="lp-modal-sub">Thông tin phiên bản hiện tại và các lần cập nhật lộ trình của bạn.</p>
          </div>
          <button type="button" className="lp-modal-close" onClick={onClose} aria-label="Đóng">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="lp-detail-grid">
          <div className="lp-detail-box">
            <span className="lp-detail-label">Phiên bản hiện tại</span>
            <strong className="lp-detail-value">Phiên bản v{path.activeVersionNumber || 1}</strong>
          </div>
          <div className="lp-detail-box">
            <span className="lp-detail-label">Nguồn tạo lộ trình</span>
            <strong className="lp-detail-value">
              {path.sourceType === 'AI_RAG' ? 'AI + RAG cá nhân hóa' : 'Lộ trình mẫu chuẩn'}
            </strong>
          </div>
          <div className="lp-detail-box">
            <span className="lp-detail-label">Trạng thái</span>
            <span className={`lp-badge ${statusMeta.badge}`}>{statusMeta.label}</span>
          </div>
          <div className="lp-detail-box">
            <span className="lp-detail-label">Mục tiêu</span>
            <strong className="lp-detail-value">{getGoalLabel(path.goalType)}</strong>
          </div>
          <div className="lp-detail-box">
            <span className="lp-detail-label">Ngày tạo</span>
            <strong className="lp-detail-value">{formatDateTime(path.createdAt)}</strong>
          </div>
          <div className="lp-detail-box">
            <span className="lp-detail-label">Cập nhật gần nhất</span>
            <strong className="lp-detail-value">{formatDateTime(path.updatedAt)}</strong>
          </div>
        </div>

        <div className="lp-history-section">
          <h4 className="lp-history-title">
            <i className="fa-solid fa-clock-rotate-left" /> Lịch sử điều chỉnh lộ trình
          </h4>

          {versions.length === 0 ? (
            <div className="lp-empty-box lp-empty-compact">
              <i className="fa-regular fa-file-lines" />
              <p>Đây là phiên bản đầu tiên của lộ trình. Chưa có lịch sử điều chỉnh trước đó.</p>
            </div>
          ) : (
            <div className="lp-history-list">
              {versions.map((ver) => (
                <div key={ver.id} className="lp-history-item">
                  <div className="lp-history-item-top">
                    <span className="lp-badge lp-badge-slate">Phiên bản v{ver.versionNumber}</span>
                    <span className="lp-badge lp-badge-blue">
                      {ver.sourceType === 'AI_RAG' ? 'AI + RAG' : 'Lộ trình mẫu'}
                    </span>
                    <span className="lp-history-date">{formatDateTime(ver.createdAt)}</span>
                  </div>
                  <div className="lp-history-reason">
                    <strong>Lý do điều chỉnh:</strong>{' '}
                    {ver.changeReason || 'Học viên cập nhật mục tiêu hoặc tạo lại lộ trình'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lp-modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
