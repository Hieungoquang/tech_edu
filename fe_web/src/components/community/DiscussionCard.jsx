import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { canDeletePost, canEditPost } from '../../utils/permissions';
import {
  formatRelativeTime,
  getAvatarBg,
  getCategoryMeta,
  getRoleBadge,
  stripMarkdownPreview,
} from './communityUtils';

export default function DiscussionCard({
  post,
  currentUser,
  isAdmin,
  onToggleLike,
  onEdit,
  onDelete,
  onTogglePin,
  onCopyLink,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const menuRef = useRef(null);

  const allowEdit = canEditPost(currentUser, post);
  const allowDelete = canDeletePost(currentUser, post);
  const roleBadge = getRoleBadge(post.authorRole);
  const catMeta = getCategoryMeta(post.category);
  const previewText = stripMarkdownPreview(post.content, 240);
  const likeCount = post.likeCount ?? post.voteCount ?? 0;
  const commentCount = post.commentCount ?? 0;
  const authorName = post.authorName || 'Học viên';
  const initial = authorName.trim().charAt(0).toUpperCase() || 'U';

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  return (
    <article className={`comm-card comm-post-card${post.isPinned ? ' pinned' : ''}`}>
      {/* Header: Author + Category + 3-dot Menu */}
      <div className="comm-post-top">
        <div className="comm-author-row">
          {post.authorAvatar && !imgError ? (
            <img
              src={post.authorAvatar}
              alt={authorName}
              className="comm-avatar"
              onError={() => setImgError(true)}
            />
          ) : (
            <div
              className="comm-avatar-fallback"
              style={{ background: getAvatarBg(post.authorRole) }}
              aria-hidden="true"
            >
              {initial}
            </div>
          )}

          <div className="comm-author-meta">
            <div className="comm-author-line">
              <span className="comm-author-name">{authorName}</span>
              <span
                className="comm-role-badge"
                style={{
                  background: roleBadge.bg,
                  color: roleBadge.color,
                  borderColor: roleBadge.border,
                }}
              >
                {roleBadge.label}
              </span>
              {post.isPinned && (
                <span className="comm-pinned-pill">
                  <i className="fa-solid fa-thumbtack" /> Đã ghim
                </span>
              )}
            </div>
            <div className="comm-time">
              {formatRelativeTime(post.createdAt)}
            </div>
          </div>
        </div>

        <div className="comm-post-top-right">
          <span
            className="comm-cat-pill"
            style={{
              background: catMeta.bg,
              color: catMeta.color,
              borderColor: catMeta.border,
            }}
          >
            <i className={catMeta.icon} />
            <span>{catMeta.label}</span>
          </span>

          <div className="comm-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="comm-menu-trigger"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Tùy chọn bài viết"
              aria-expanded={menuOpen}
            >
              <i className="fa-solid fa-ellipsis-vertical" />
            </button>

            {menuOpen && (
              <div className="comm-menu-dropdown" role="menu">
                <button
                  type="button"
                  className="comm-menu-item"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onCopyLink(post);
                  }}
                >
                  <i className="fa-solid fa-link" /> Sao chép liên kết
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    className="comm-menu-item"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onTogglePin(post);
                    }}
                  >
                    <i className="fa-solid fa-thumbtack" />
                    {post.isPinned ? 'Bỏ ghim bài viết' : 'Ghim bài viết'}
                  </button>
                )}

                {allowEdit && (
                  <button
                    type="button"
                    className="comm-menu-item"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit(post);
                    }}
                  >
                    <i className="fa-regular fa-pen-to-square" /> Chỉnh sửa bài viết
                  </button>
                )}

                {allowDelete && (
                  <button
                    type="button"
                    className="comm-menu-item danger"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(post);
                    }}
                  >
                    <i className="fa-regular fa-trash-can" /> Xóa bài viết
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Title & Plain-text Excerpt */}
      <Link to={`/community/post/${post.id}`} className="comm-post-title-link">
        {post.title}
      </Link>
      {previewText && <p className="comm-post-excerpt">{previewText}</p>}

      {/* Footer: Like, Comment Count, View Discussion */}
      <div className="comm-post-footer">
        <div className="comm-post-metrics">
          <button
            type="button"
            className={`comm-metric-btn${post.liked ? ' liked' : ''}`}
            onClick={() => onToggleLike(post)}
          >
            <i className={`fa-${post.liked ? 'solid' : 'regular'} fa-heart`} />
            <span>{likeCount}</span>
          </button>

          <Link to={`/community/post/${post.id}`} className="comm-metric-btn">
            <i className="fa-regular fa-comment-dots" />
            <span>{commentCount} bình luận</span>
          </Link>
        </div>

        <Link to={`/community/post/${post.id}`} className="comm-view-btn">
          <span>Xem thảo luận</span>
          <i className="fa-solid fa-arrow-right" style={{ fontSize: 11 }} />
        </Link>
      </div>
    </article>
  );
}
