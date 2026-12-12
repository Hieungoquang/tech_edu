import React from 'react';

export default function CommunitySkeleton({ count = 4 }) {
  return (
    <div className="comm-post-list" aria-busy="true" aria-label="Đang tải bài viết">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="comm-card comm-post-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="comm-skeleton" style={{ width: 38, height: 38, borderRadius: '50%' }} />
              <div>
                <div className="comm-skeleton" style={{ width: 130, height: 14, marginBottom: 6 }} />
                <div className="comm-skeleton" style={{ width: 80, height: 11 }} />
              </div>
            </div>
            <div className="comm-skeleton" style={{ width: 105, height: 24, borderRadius: 999 }} />
          </div>

          <div className="comm-skeleton" style={{ width: '78%', height: 20, marginBottom: 10 }} />
          <div className="comm-skeleton" style={{ width: '100%', height: 13, marginBottom: 6 }} />
          <div className="comm-skeleton" style={{ width: '88%', height: 13, marginBottom: 16 }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <div className="comm-skeleton" style={{ width: 64, height: 28, borderRadius: 8 }} />
              <div className="comm-skeleton" style={{ width: 96, height: 28, borderRadius: 8 }} />
            </div>
            <div className="comm-skeleton" style={{ width: 110, height: 28, borderRadius: 8 }} />
          </div>
        </div>
      ))}
    </div>
  );
}
