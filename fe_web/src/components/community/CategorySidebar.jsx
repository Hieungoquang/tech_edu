import React from 'react';
import { FORUM_CATEGORIES } from './communityUtils';

export default function CategorySidebar({
  selectedCategory,
  categoryCounts = {},
  onSelectCategory,
}) {
  return (
    <aside className="comm-card community-left-sidebar" style={{ padding: '14px 10px' }}>
      <h2 className="comm-sidebar-title">Chuyên mục</h2>
      <nav className="comm-cat-list" aria-label="Danh mục diễn đàn">
        {FORUM_CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat.key;
          const count = categoryCounts[cat.key];
          return (
            <button
              key={cat.key}
              type="button"
              className={`comm-cat-item${isActive ? ' active' : ''}`}
              onClick={() => onSelectCategory(cat.key)}
            >
              <span className="comm-cat-item-left">
                <span
                  className="comm-cat-icon"
                  style={{
                    background: isActive ? '#ffedd5' : cat.bg,
                    color: isActive ? '#ea580c' : cat.color,
                  }}
                >
                  <i className={cat.icon} />
                </span>
                <span className="comm-cat-label">{cat.label}</span>
              </span>
              {typeof count === 'number' && (
                <span className="comm-cat-count">{count}</span>
              )}
            </button>
          );
        })}

        <div className="comm-cat-divider" />

        <button
          type="button"
          className={`comm-cat-item${selectedCategory === 'MINE' ? ' active' : ''}`}
          onClick={() => onSelectCategory('MINE')}
        >
          <span className="comm-cat-item-left">
            <span
              className="comm-cat-icon"
              style={{
                background: selectedCategory === 'MINE' ? '#ffedd5' : '#fff7ed',
                color: '#f97316',
              }}
            >
              <i className="fa-solid fa-user-pen" />
            </span>
            <span className="comm-cat-label">Bài viết của tôi</span>
          </span>
          {typeof categoryCounts.MINE === 'number' && (
            <span className="comm-cat-count">{categoryCounts.MINE}</span>
          )}
        </button>
      </nav>
    </aside>
  );
}
