import React from 'react';

export default function CommunityStats({ stats }) {
  const hasStats = stats && (
    typeof stats.totalPosts === 'number' ||
    typeof stats.totalComments === 'number' ||
    typeof stats.totalMembers === 'number'
  );

  return (
    <section className="comm-card comm-widget">
      <h3 className="comm-widget-title">
        <i className="fa-solid fa-chart-simple" style={{ color: '#f97316' }} />
        <span>Thống kê cộng đồng</span>
      </h3>

      {!hasStats ? (
        <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>Chưa có dữ liệu thống kê.</div>
      ) : (
        <div className="comm-stats-grid">
          <div className="comm-stat-box">
            <div className="comm-stat-value">{stats.totalPosts ?? 0}</div>
            <div className="comm-stat-label">Bài viết</div>
          </div>
          <div className="comm-stat-box">
            <div className="comm-stat-value">{stats.totalComments ?? 0}</div>
            <div className="comm-stat-label">Bình luận</div>
          </div>
          <div className="comm-stat-box">
            <div className="comm-stat-value">{stats.totalMembers ?? 0}</div>
            <div className="comm-stat-label">Thành viên</div>
          </div>
        </div>
      )}
    </section>
  );
}
