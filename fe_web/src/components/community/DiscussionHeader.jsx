import React from 'react';

export default function DiscussionHeader({ onCreateClick }) {
  return (
    <header className="community-banner">
      <div className="community-banner-left">
        <div className="community-banner-icon" aria-hidden="true">
          <i className="fa-solid fa-comments" />
        </div>
        <div>
          <h1 className="community-banner-title">Diễn đàn thảo luận</h1>
          <p className="community-banner-subtitle">
            Đặt câu hỏi, chia sẻ kiến thức và cùng nhau tiến bộ
          </p>
        </div>
      </div>

      <button type="button" className="community-create-btn" onClick={onCreateClick}>
        <i className="fa-solid fa-plus" />
        <span>Tạo bài viết mới</span>
      </button>
    </header>
  );
}
