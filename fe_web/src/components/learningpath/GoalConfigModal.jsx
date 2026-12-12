import React from 'react';
import { GOAL_OPTIONS, LEVEL_OPTIONS } from './learningPathUtils';

export default function GoalConfigModal({
  open,
  onClose,
  hasExistingPath,
  goalForm,
  setGoalForm,
  generating,
  onSubmit,
}) {
  if (!open) return null;

  return (
    <div className="lp-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Thiết lập mục tiêu và tạo lộ trình">
      <div className="lp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lp-modal-header">
          <div>
            <h3 className="lp-modal-title">
              {hasExistingPath ? 'Điều chỉnh mục tiêu & Tạo lại lộ trình' : 'Thiết lập mục tiêu & Tạo lộ trình'}
            </h3>
            <p className="lp-modal-sub">
              {hasExistingPath
                ? 'Toàn bộ lịch sử bài giảng, bài luyện tập và điểm số bạn đã hoàn thành sẽ được bảo toàn nguyên vẹn.'
                : 'Chọn mục tiêu học tập để AI kết hợp RAG xây dựng lộ trình phù hợp nhất với bạn.'}
            </p>
          </div>
          <button type="button" className="lp-modal-close" onClick={onClose} aria-label="Đóng">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="lp-modal-form">
          <div>
            <label className="lp-form-label">Mục tiêu học tập *</label>
            <select
              className="lp-form-control"
              value={goalForm.goalType}
              onChange={(e) => setGoalForm({ ...goalForm, goalType: e.target.value })}
            >
              {GOAL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {goalForm.goalType === 'SKILL_IMPROVEMENT' && (
            <div>
              <label className="lp-form-label">Kỹ năng muốn cải thiện</label>
              <input
                className="lp-form-control"
                placeholder="VD: Hàm Excel VLOOKUP, PivotTable, Vòng lặp Python..."
                value={goalForm.targetSkill}
                onChange={(e) => setGoalForm({ ...goalForm, targetSkill: e.target.value })}
              />
            </div>
          )}

          <div className="lp-form-grid-3">
            <div>
              <label className="lp-form-label">Trình độ hiện tại</label>
              <select
                className="lp-form-control"
                value={goalForm.currentLevel}
                onChange={(e) => setGoalForm({ ...goalForm, currentLevel: e.target.value })}
              >
                {LEVEL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="lp-form-label">Thời gian học/ngày (phút)</label>
              <input
                type="number"
                min={15}
                max={360}
                className="lp-form-control"
                value={goalForm.dailyStudyMinutes}
                onChange={(e) => setGoalForm({ ...goalForm, dailyStudyMinutes: e.target.value })}
              />
            </div>
            <div>
              <label className="lp-form-label">Ngày mục tiêu hoàn thành</label>
              <input
                type="date"
                className="lp-form-control"
                value={goalForm.targetDate}
                onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })}
              />
            </div>
          </div>

          {hasExistingPath && (
            <div>
              <label className="lp-form-label">Lý do điều chỉnh (tùy chọn)</label>
              <input
                className="lp-form-control"
                placeholder="VD: Muốn tập trung ôn Excel nâng cao..."
                value={goalForm.changeReason}
                onChange={(e) => setGoalForm({ ...goalForm, changeReason: e.target.value })}
              />
            </div>
          )}

          <div className="lp-modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn btn-primary" disabled={generating}>
              <i className={`fa-solid ${generating ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />{' '}
              {generating ? 'Đang tạo...' : hasExistingPath ? 'Tạo lại lộ trình AI' : 'Tạo lộ trình ngay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
