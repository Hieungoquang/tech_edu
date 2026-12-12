import React from 'react';

export function RoadmapOverviewSkeleton() {
  return (
    <div className="lp-overview-card lp-skeleton-wrap">
      <div className="lp-overview-top">
        <div style={{ flex: 1 }}>
          <div className="lp-skel lp-skel-pill" style={{ width: 160, marginBottom: 12 }} />
          <div className="lp-skel lp-skel-title" style={{ width: '65%', marginBottom: 10 }} />
          <div className="lp-skel lp-skel-text" style={{ width: '85%', marginBottom: 18 }} />
          <div className="lp-skel lp-skel-btn" style={{ width: 180 }} />
        </div>
        <div className="lp-skel lp-skel-ring" />
      </div>
      <div className="lp-stats-grid" style={{ marginTop: 20 }}>
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="lp-stat-card">
            <div className="lp-skel lp-skel-text" style={{ width: '50%', marginBottom: 8 }} />
            <div className="lp-skel lp-skel-title" style={{ width: '70%' }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RoadmapTimelineSkeleton() {
  return (
    <div className="lp-card lp-skeleton-wrap">
      <div className="lp-skel lp-skel-title" style={{ width: 220, marginBottom: 18 }} />
      <div className="lp-timeline">
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="lp-stage-item">
            <div className="lp-stage-dot" />
            <div className="lp-skel lp-skel-title" style={{ width: '55%', marginBottom: 8 }} />
            <div className="lp-skel lp-skel-text" style={{ width: '80%' }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AiAssistantSkeleton() {
  return (
    <div className="lp-card lp-skeleton-wrap">
      <div className="lp-skel lp-skel-title" style={{ width: 190, marginBottom: 14 }} />
      <div className="lp-skel lp-skel-box" style={{ height: 76, marginBottom: 12 }} />
      <div className="lp-skel lp-skel-box" style={{ height: 110 }} />
    </div>
  );
}

export function RecentActivitiesSkeleton() {
  return (
    <div className="lp-card lp-skeleton-wrap">
      <div className="lp-skel lp-skel-title" style={{ width: 200, marginBottom: 14 }} />
      {[1, 2, 3].map((idx) => (
        <div key={idx} style={{ display: 'flex', gap: 10, marginBottom: 12, alignItems: 'center' }}>
          <div className="lp-skel" style={{ width: 34, height: 34, borderRadius: 10 }} />
          <div style={{ flex: 1 }}>
            <div className="lp-skel lp-skel-text" style={{ width: '75%', marginBottom: 6 }} />
            <div className="lp-skel lp-skel-text" style={{ width: '40%', height: 10 }} />
          </div>
        </div>
      ))}
    </div>
  );
}
