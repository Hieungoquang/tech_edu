import React from 'react';
import { SORT_OPTIONS } from './communityUtils';

export default function DiscussionFilter({
  search,
  onSearchChange,
  sort,
  onSortChange,
  totalCount,
}) {
  return (
    <div className="comm-card comm-filter-bar">
      <div className="comm-search-wrap">
        <i className="fa-solid fa-magnifying-glass comm-search-icon" aria-hidden="true" />
        <input
          type="text"
          className="comm-search-input"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm theo tiêu đề, nội dung hoặc tác giả..."
          aria-label="Tìm kiếm bài viết"
        />
        {search && (
          <button
            type="button"
            className="comm-search-clear"
            onClick={() => onSearchChange('')}
            title="Xóa từ khóa"
            aria-label="Xóa từ khóa"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {typeof totalCount === 'number' && (
          <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600, whiteSpace: 'nowrap' }}>
            {totalCount} bài viết
          </span>
        )}
        <select
          className="comm-sort-select"
          value={sort}
          onChange={(e) => onSortChange(e.target.value)}
          aria-label="Sắp xếp bài viết"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
