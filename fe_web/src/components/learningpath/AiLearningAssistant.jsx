import React from 'react';
import { Link } from 'react-router-dom';
import { REC_TYPE_LABELS, getRecommendationLink } from './learningPathUtils';

export default function AiLearningAssistant({
  analytics,
  recommendations = [],
  adapting,
  adaptError,
  respondingId,
  onUpdateRecommendations,
  onRespondRecommendation,
  onViewDetail,
}) {
  const hasData = Boolean(analytics?.hasData);
  const latestAssessment = analytics?.assessments?.[0] || null;
  const weakAreas = analytics?.weakAreas || [];
  const needsImprovementGroups = (analytics?.skillGroups || []).filter(
    (g) => g.status === 'NEEDS_IMPROVEMENT'
  );

  return (
    <section className="lp-card lp-ai-card" aria-label="Trợ lý học tập AI">
      <div className="lp-section-header lp-ai-header">
        <div>
          <h3 className="lp-section-title">
            <i className="fa-solid fa-wand-magic-sparkles lp-ai-sparkle" /> Trợ lý học tập AI
          </h3>
          <p className="lp-section-sub">Phân tích từ dữ liệu thực tế &amp; học liệu RAG</p>
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={adapting}
          onClick={onUpdateRecommendations}
        >
          <i className={`fa-solid ${adapting ? 'fa-spinner fa-spin' : 'fa-arrows-rotate'}`} />{' '}
          {adapting ? 'Đang phân tích...' : 'Cập nhật đề xuất'}
        </button>
      </div>

      {/* Diagnostic summary block based strictly on real backend data */}
      <div className="lp-ai-diagnostic">
        {!hasData ? (
          <div className="lp-ai-nodata">
            <i className="fa-solid fa-circle-info" />
            <div>
              <strong>Chưa đủ dữ liệu phân tích năng lực</strong>
              <p>
                Hệ thống chưa ghi nhận kết quả bài giảng, bài thực hành hoặc đánh giá năng lực.
                Hãy hoàn thành bài học hoặc làm bài đánh giá đầu vào để Trợ lý AI phân tích chính xác.
              </p>
              <Link to="/assessments" className="lp-inline-link">
                Làm bài đánh giá năng lực <i className="fa-solid fa-arrow-right" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="lp-ai-metrics">
            <div className="lp-ai-metric-row">
              <span className="lp-ai-metric-label">Đánh giá gần nhất:</span>
              {latestAssessment ? (
                <span className="lp-ai-metric-val">
                  <strong>{Number(latestAssessment.totalScore || 0).toFixed(1)}/10</strong> ·{' '}
                  {latestAssessment.examTitle}
                </span>
              ) : (
                <span className="lp-ai-metric-muted">Chưa có bài đánh giá</span>
              )}
            </div>

            <div className="lp-ai-metric-row">
              <span className="lp-ai-metric-label">Kỹ năng cần cải thiện:</span>
              {weakAreas.length > 0 || needsImprovementGroups.length > 0 ? (
                <div className="lp-skill-chips">
                  {(needsImprovementGroups.length > 0
                    ? needsImprovementGroups.map((g) => `${g.group} (${g.averageScore}/10)`)
                    : weakAreas
                  ).map((skill) => (
                    <span key={skill} className="lp-skill-chip is-weak">
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="lp-ai-metric-good">
                  <i className="fa-solid fa-check-circle" /> Chưa phát hiện kỹ năng dưới ngưỡng đạt
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {adaptError && (
        <div className="lp-inline-error" role="alert">
          <i className="fa-solid fa-circle-exclamation" /> {adaptError}
        </div>
      )}

      {/* Recommendations list */}
      <div className="lp-rec-list-wrap">
        <div className="lp-rec-list-heading">
          <span>Đề xuất học tập phù hợp</span>
          <span className="lp-badge lp-badge-orange">{recommendations.length}</span>
        </div>

        {recommendations.length === 0 ? (
          <div className="lp-empty-box lp-empty-compact">
            <i className="fa-regular fa-sparkles" />
            <p>
              Hiện chưa có đề xuất mới. Hệ thống sẽ tự động gợi ý bài giảng, tài liệu hoặc bài luyện tập
              sau khi bạn hoàn thành hoạt động học tập.
            </p>
          </div>
        ) : (
          <div className="lp-rec-list">
            {recommendations.map((rec) => {
              const targetLink = getRecommendationLink(rec);
              const isBusy = respondingId === rec.id;

              return (
                <div key={rec.id} className="lp-rec-item">
                  <div className="lp-rec-top">
                    <span className="lp-badge lp-badge-blue">
                      {REC_TYPE_LABELS[rec.recommendationType] || rec.recommendationType || 'Đề xuất AI'}
                    </span>
                    <button
                      type="button"
                      className="lp-rec-detail-btn"
                      onClick={() => onViewDetail(rec)}
                    >
                      Xem chi tiết <i className="fa-solid fa-arrow-up-right-from-square" />
                    </button>
                  </div>

                  <div className="lp-rec-title">{rec.title}</div>
                  <div className="lp-rec-reason">
                    <strong>Lý do:</strong> {rec.reason}
                  </div>

                  {targetLink && (
                    <Link to={targetLink} className="lp-rec-content-link">
                      <i className="fa-solid fa-book-open-reader" /> Mở nội dung được đề xuất
                    </Link>
                  )}

                  <div className="lp-rec-actions">
                    {rec.recommendationType === 'ENTRY_ASSESSMENT' && rec.suggestedAssessmentId ? (
                      <Link
                        to={`/assessments/${rec.suggestedAssessmentId}/info`}
                        className="btn btn-primary btn-sm"
                      >
                        Làm bài đánh giá
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={isBusy}
                        onClick={() => onRespondRecommendation(rec.id, 'ACCEPT')}
                      >
                        {isBusy ? 'Đang áp dụng...' : 'Áp dụng vào lộ trình'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={isBusy}
                      onClick={() => onRespondRecommendation(rec.id, 'DISMISS')}
                    >
                      Bỏ qua
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
