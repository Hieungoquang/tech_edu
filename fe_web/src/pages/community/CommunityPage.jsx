import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

const DEFAULT_CATEGORIES = [
  'Tất cả',
  '💡 Mẹo & Thủ thuật',
  'Microsoft Excel',
  'Microsoft Word',
  'Microsoft PowerPoint',
  'CNTT & Khác',
];

const POST_CATEGORIES = [
  '💡 Mẹo & Thủ thuật',
  'Microsoft Excel',
  'Microsoft Word',
  'Microsoft PowerPoint',
  'CNTT & Khác',
];

// Category values are stored in DB with an emoji prefix (e.g. '💡 Mẹo & Thủ thuật');
// keep the raw value for filtering/submitting, but display a clean label.
const stripCategoryEmoji = (cat) =>
  String(cat || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();

function formatDateTime(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return String(dt);
  const diffMs = Date.now() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getRoleBadge(role) {
  if (role === 'ADMIN') {
    return { label: 'Quản trị viên', bg: '#fef2f2', color: '#dc2626', border: '#fecaca' };
  }
  if (role === 'INSTRUCTOR') {
    return { label: 'Giảng viên', bg: '#eff6ff', color: '#0284c7', border: '#bae6fd' };
  }
  return { label: 'Học viên', bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' };
}

function stripMarkdownPreview(text) {
  if (!text) return '';
  return text
    .replace(/```[\s\S]*?```/g, ' [Đoạn mã] ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#+\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function CommunityPage() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();
  const [searchParams, setSearchParams] = useSearchParams();

  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'Tất cả');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('search') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'latest');
  const [loading, setLoading] = useState(true);

  // Create Post Modal
  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === 'true');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Microsoft Excel');
  const [newContent, setNewContent] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      setCreateOpen(true);
    }
  }, [searchParams]);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { sort };
      if (selectedCategory && selectedCategory !== 'Tất cả') {
        params.category = selectedCategory;
      }
      if (debouncedSearch) {
        params.search = debouncedSearch;
      }
      const res = await api.get('/api/web/community', { params });
      setPosts(res.data?.posts || []);
      if (Array.isArray(res.data?.categories) && res.data.categories.length > 0) {
        setCategories(res.data.categories);
      }
    } catch (err) {
      if (err.response?.status !== 401) {
        toast.error(err.response?.data?.error || 'Không thể tải danh sách bài viết thảo luận.');
      }
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, debouncedSearch, sort, toast]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    const next = new URLSearchParams(searchParams);
    if (cat && cat !== 'Tất cả') {
      next.set('category', cat);
    } else {
      next.delete('category');
    }
    next.delete('create');
    setSearchParams(next, { replace: true });
  };

  const applyFormat = (before, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setNewContent((prev) => `${prev}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? newContent.length;
    const end = el.selectionEnd ?? newContent.length;
    const selected = newContent.slice(start, end) || placeholder;
    const nextValue = newContent.slice(0, start) + before + selected + after + newContent.slice(end);
    setNewContent(nextValue);
    setTimeout(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    }, 0);
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (newTitle.trim().length < 3) {
      toast.warning('Tiêu đề bài viết phải có ít nhất 3 ký tự!');
      return;
    }
    if (!newContent.trim()) {
      toast.warning('Nội dung bài viết không được để trống!');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/api/web/community/posts', {
        title: newTitle.trim(),
        content: newContent.trim(),
        category: newCategory,
      });
      toast.success(res.data?.message || 'Đăng bài viết thảo luận thành công!');
      setCreateOpen(false);
      setNewTitle('');
      setNewContent('');
      setPreviewMode(false);
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
      loadPosts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể đăng bài viết.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (postId) => {
    try {
      const res = await api.post(`/api/web/community/posts/${postId}/like`);
      const liked = Boolean(res.data?.liked);
      const likeCount = res.data?.likeCount ?? res.data?.voteCount ?? 0;
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, liked, likeCount, voteCount: likeCount } : p))
      );
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thích bài viết.');
    }
  };

  const handleTogglePin = async (post) => {
    try {
      const res = await api.post(`/api/web/community/posts/${post.id}/pin`);
      toast.success(res.data?.message || 'Đã cập nhật trạng thái ghim!');
      loadPosts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thay đổi trạng thái ghim.');
    }
  };

  const handleDeletePost = async (post) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa bài viết "${post.title}"?\nTất cả bình luận trong bài viết cũng sẽ bị xóa.`,
      'Xóa bài viết'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/community/posts/${post.id}`);
      toast.success(res.data?.message || 'Đã xóa bài viết thành công!');
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bài viết.');
    }
  };

  const pinnedCount = posts.filter((p) => p.isPinned).length;
  const totalLikes = posts.reduce((acc, p) => acc + (p.likeCount ?? p.voteCount ?? 0), 0);

  return (
    <MainLayout>
      <div className="section" style={{ padding: '28px 0 56px', background: '#f8fafc', minHeight: '80vh' }}>
        <div className="container" style={{ maxWidth: 1180, margin: '0 auto', padding: '0 16px' }}>
          {/* Hero Banner */}
          <div
            style={{
              background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
              border: '1px solid #bae6fd',
              borderRadius: 20,
              padding: '26px 28px',
              marginBottom: 22,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 20,
              boxShadow: '0 4px 16px rgba(12, 74, 110, 0.05)',
            }}
          >
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  background: '#fff',
                  border: '1px solid #bae6fd',
                  padding: '4px 12px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#0284c7',
                  marginBottom: 10,
                }}
              >
                <i className="fa-solid fa-comments" /> Cộng đồng học tập &amp; Chia sẻ kiến thức
              </div>
              <h1 style={{ margin: '0 0 8px', fontSize: '1.75rem', fontWeight: 800, color: '#0c4a6e' }}>
                Diễn đàn thảo luận TechEdu
              </h1>
              <p style={{ margin: 0, color: '#334155', fontSize: 14.5, maxWidth: 580 }}>
                Đặt câu hỏi về Excel, Word, PowerPoint, CNTT, chia sẻ mẹo hay và cùng giải đáp với cộng đồng học viên &amp; giảng viên.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div
                style={{
                  background: '#fff',
                  border: '1px solid #dbeafe',
                  borderRadius: 14,
                  padding: '10px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <i className="fa-solid fa-newspaper" style={{ color: '#0284c7', fontSize: 18 }} />
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#0c4a6e', lineHeight: 1.1 }}>{posts.length}</div>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Bài viết</div>
                </div>
              </div>
              <div
                style={{
                  background: '#fff',
                  border: '1px solid #fde68a',
                  borderRadius: 14,
                  padding: '10px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <i className="fa-solid fa-thumbtack" style={{ color: '#d97706', fontSize: 17 }} />
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#b45309', lineHeight: 1.1 }}>{pinnedCount}</div>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Đã ghim</div>
                </div>
              </div>
              <div
                style={{
                  background: '#fff',
                  border: '1px solid #fecdd3',
                  borderRadius: 14,
                  padding: '10px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <i className="fa-solid fa-heart" style={{ color: '#e11d48', fontSize: 17 }} />
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#be123c', lineHeight: 1.1 }}>{totalLikes}</div>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Lượt thích</div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setCreateOpen(true)}
                style={{
                  borderRadius: 12,
                  padding: '11px 18px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <i className="fa-solid fa-pen-to-square" /> Tạo bài viết mới
              </button>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  style={{
                    padding: '7px 15px',
                    borderRadius: 999,
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: active ? '1.5px solid #0284c7' : '1.5px solid #dbeafe',
                    background: active ? '#0284c7' : '#fff',
                    color: active ? '#fff' : '#1e4e68',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {cat.includes('Mẹo & Thủ thuật') ? (
                    <>
                      <i className="fa-solid fa-lightbulb" style={{ color: active ? '#fde047' : '#f59e0b', marginRight: 5 }} />
                      {stripCategoryEmoji(cat)}
                    </>
                  ) : (
                    cat
                  )}
                </button>
              );
            })}
          </div>

          {/* Search & Sort Toolbar */}
          <div
            style={{
              display: 'flex',
              gap: 12,
              flexWrap: 'wrap',
              alignItems: 'center',
              background: '#fff',
              padding: '14px 18px',
              borderRadius: 14,
              border: '1px solid #dbeafe',
              marginBottom: 22,
            }}
          >
            <div style={{ position: 'relative', flex: '1 1 280px' }}>
              <i
                className="fa-solid fa-magnifying-glass"
                style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontSize: 14 }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm tiêu đề, nội dung hoặc tác giả..."
                style={{
                  width: '100%',
                  height: 40,
                  padding: '8px 36px 8px 36px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  fontSize: 14,
                  boxSizing: 'border-box',
                }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  title="Xóa từ khóa"
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    fontSize: 15,
                  }}
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>Sắp xếp:</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                style={{
                  height: 40,
                  padding: '0 12px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  fontSize: 13.5,
                  background: '#fff',
                  color: '#0c4a6e',
                  fontWeight: 600,
                }}
              >
                <option value="latest">Mới nhất</option>
                <option value="popular">Nhiều lượt thích nhất</option>
                <option value="mostCommented">Nhiều bình luận nhất</option>
              </select>
            </div>
          </div>

          {/* Posts Feed */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: 64, color: '#64748b' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, marginBottom: 10, color: '#0284c7' }} />
              <div>Đang tải bài viết thảo luận...</div>
            </div>
          ) : posts.length === 0 ? (
            <div
              style={{
                background: '#fff',
                border: '1px dashed #cbd5e1',
                borderRadius: 16,
                padding: '56px 20px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 42, marginBottom: 10, color: '#0284c7' }}><i className="fa-solid fa-comments" /></div>
              <h3 style={{ margin: '0 0 6px', color: '#0c4a6e' }}>Chưa có bài viết nào phù hợp</h3>
              <p style={{ margin: '0 0 18px', color: '#64748b', fontSize: 14 }}>
                Hãy là người đầu tiên đặt câu hỏi hoặc chia sẻ kiến thức trong chuyên mục này!
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
                <i className="fa-solid fa-plus" /> Tạo bài viết đầu tiên
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {posts.map((post) => {
                const roleBadge = getRoleBadge(post.authorRole);
                const initial = (post.authorName || 'U').charAt(0).toUpperCase();
                const likeCount = post.likeCount ?? post.voteCount ?? 0;
                const previewText = stripMarkdownPreview(post.content);

                return (
                  <article
                    key={post.id}
                    style={{
                      background: '#fff',
                      border: post.isPinned ? '1.5px solid #fbbf24' : '1px solid #dbeafe',
                      borderRadius: 16,
                      padding: '18px 22px',
                      boxShadow: post.isPinned
                        ? '0 4px 14px rgba(245, 158, 11, 0.08)'
                        : '0 2px 10px rgba(15, 23, 42, 0.03)',
                      transition: 'box-shadow 0.15s ease',
                    }}
                  >
                    {/* Header row */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                        gap: 10,
                        marginBottom: 10,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: '50%',
                            background: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
                            color: '#fff',
                            fontWeight: 800,
                            fontSize: 15,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {initial}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: 14.5, color: '#0c4a6e' }}>{post.authorName}</strong>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: roleBadge.bg,
                                color: roleBadge.color,
                                border: `1px solid ${roleBadge.border}`,
                              }}
                            >
                              {roleBadge.label}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                            <i className="fa-regular fa-clock" style={{ marginRight: 4 }} />
                            {formatDateTime(post.createdAt)}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {post.isPinned && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: 11.5,
                              fontWeight: 700,
                              background: '#fffbeb',
                              color: '#b45309',
                              border: '1px solid #fde68a',
                              padding: '3px 10px',
                              borderRadius: 999,
                            }}
                          >
                            <i className="fa-solid fa-thumbtack" /> Đã ghim
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            background: '#f0f7ff',
                            color: '#0369a1',
                            border: '1px solid #dbeafe',
                            padding: '3px 10px',
                            borderRadius: 999,
                          }}
                        >
                          {stripCategoryEmoji(post.category) || 'Thảo luận'}
                        </span>
                      </div>
                    </div>

                    {/* Title & Excerpt */}
                    <Link
                      to={`/community/post/${post.id}`}
                      style={{ textDecoration: 'none', color: '#0f172a', display: 'block', marginBottom: 8 }}
                    >
                      <h2
                        style={{
                          margin: '0 0 6px',
                          fontSize: 18,
                          fontWeight: 800,
                          color: '#0c4a6e',
                          lineHeight: 1.4,
                        }}
                      >
                        {post.title}
                      </h2>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 14,
                          color: '#475569',
                          lineHeight: 1.6,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {previewText}
                      </p>
                    </Link>

                    {/* Footer actions */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                        borderTop: '1px solid #f1f5f9',
                        paddingTop: 12,
                        marginTop: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button
                          type="button"
                          onClick={() => handleToggleLike(post.id)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 12px',
                            borderRadius: 999,
                            fontSize: 13,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: post.liked ? '1px solid #fda4af' : '1px solid #e2e8f0',
                            background: post.liked ? '#fff1f2' : '#f8fafc',
                            color: post.liked ? '#e11d48' : '#475569',
                          }}
                        >
                          <i className={post.liked ? 'fa-solid fa-heart' : 'fa-regular fa-heart'} />
                          <span>{likeCount}</span>
                        </button>

                        <Link
                          to={`/community/post/${post.id}#commentsSection`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 12px',
                            borderRadius: 999,
                            fontSize: 13,
                            fontWeight: 700,
                            textDecoration: 'none',
                            border: '1px solid #e2e8f0',
                            background: '#f8fafc',
                            color: '#475569',
                          }}
                        >
                          <i className="fa-regular fa-comment-dots" />
                          <span>{post.commentCount || 0} bình luận</span>
                        </Link>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleTogglePin(post)}
                            title={post.isPinned ? 'Bỏ ghim bài viết' : 'Ghim bài viết'}
                            style={{
                              padding: '6px 10px',
                              borderRadius: 8,
                              fontSize: 12.5,
                              fontWeight: 600,
                              cursor: 'pointer',
                              border: '1px solid #fde68a',
                              background: post.isPinned ? '#fef3c7' : '#fff',
                              color: '#b45309',
                            }}
                          >
                            <i className="fa-solid fa-thumbtack" /> {post.isPinned ? 'Bỏ ghim' : 'Ghim'}
                          </button>
                        )}
                        {post.canEdit && (
                          <>
                            <Link
                              to={`/community/post/${post.id}/edit`}
                              style={{
                                padding: '6px 10px',
                                borderRadius: 8,
                                fontSize: 12.5,
                                fontWeight: 600,
                                textDecoration: 'none',
                                border: '1px solid #dbeafe',
                                background: '#f0f9ff',
                                color: '#0284c7',
                              }}
                            >
                              <i className="fa-regular fa-pen-to-square" /> Sửa
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDeletePost(post)}
                              style={{
                                padding: '6px 10px',
                                borderRadius: 8,
                                fontSize: 12.5,
                                fontWeight: 600,
                                cursor: 'pointer',
                                border: '1px solid #fecaca',
                                background: '#fef2f2',
                                color: '#dc2626',
                              }}
                            >
                              <i className="fa-regular fa-trash-can" /> Xóa
                            </button>
                          </>
                        )}
                        <Link
                          to={`/community/post/${post.id}`}
                          className="btn btn-outline btn-sm"
                          style={{ borderRadius: 8, fontWeight: 700, padding: '6px 12px', fontSize: 12.5 }}
                        >
                          Xem chi tiết <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Create Post Modal */}
      {createOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setCreateOpen(false)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 18,
              width: '100%',
              maxWidth: 700,
              maxHeight: '90vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 24px 48px rgba(15,23,42,0.24)',
              border: '1px solid #dbeafe',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '16px 22px',
                background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
                borderBottom: '1px solid #dbeafe',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0c4a6e' }}>
                  <i className="fa-solid fa-pen-to-square" style={{ color: '#0284c7', marginRight: 8 }} />
                  Tạo bài viết thảo luận mới
                </h3>
                {user && (
                  <div style={{ fontSize: 12.5, color: '#475569', marginTop: 2 }}>
                    Đăng với tư cách: <strong>{user.fullName || user.userName}</strong>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#64748b' }}
              >
                &times;
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreatePost} style={{ padding: 22, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>
                  Tiêu đề bài viết <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  required
                  minLength={3}
                  maxLength={200}
                  autoFocus
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    fontSize: 14.5,
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#0c4a6e', marginBottom: 6 }}>
                  Chuyên mục
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    fontSize: 14,
                    background: '#fff',
                    color: '#0c4a6e',
                    fontWeight: 600,
                    boxSizing: 'border-box',
                  }}
                >
                  {POST_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {stripCategoryEmoji(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 13.5, fontWeight: 700, color: '#0c4a6e' }}>
                    Nội dung chi tiết <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ display: 'inline-flex', background: '#f1f5f9', borderRadius: 8, padding: 2 }}>
                    <button
                      type="button"
                      onClick={() => setPreviewMode(false)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        border: 'none',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: !previewMode ? '#fff' : 'transparent',
                        color: !previewMode ? '#0284c7' : '#64748b',
                      }}
                    >
                      Soạn thảo
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode(true)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        border: 'none',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: previewMode ? '#fff' : 'transparent',
                        color: previewMode ? '#0284c7' : '#64748b',
                      }}
                    >
                      Xem trước
                    </button>
                  </div>
                </div>

                {/* Rich Formatting Toolbar */}
                {!previewMode && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 4,
                      padding: '8px 10px',
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderBottom: 'none',
                      borderRadius: '10px 10px 0 0',
                    }}
                  >
                    {[
                      { icon: 'fa-solid fa-bold', title: 'In đậm', action: () => applyFormat('**', '**', 'chữ đậm') },
                      { icon: 'fa-solid fa-italic', title: 'In nghiêng', action: () => applyFormat('*', '*', 'chữ nghiêng') },
                      { icon: 'fa-solid fa-heading', title: 'Tiêu đề mục', action: () => applyFormat('\n## ', '', 'Tiêu đề mục') },
                      { icon: 'fa-solid fa-list-ul', title: 'Danh sách chấm', action: () => applyFormat('\n- ', '', 'Mục danh sách') },
                      { icon: 'fa-solid fa-list-ol', title: 'Danh sách số', action: () => applyFormat('\n1. ', '', 'Bước 1') },
                      { icon: 'fa-solid fa-quote-left', title: 'Trích dẫn', action: () => applyFormat('\n> ', '', 'Nội dung trích dẫn') },
                      { icon: 'fa-solid fa-code', title: 'Mã / Công thức nội dòng', action: () => applyFormat('`', '`', '=SUM(A1:A10)') },
                      { icon: 'fa-solid fa-file-code', title: 'Khối mã / Công thức', action: () => applyFormat('\n```\n', '\n```\n', '// Nhập đoạn mã hoặc công thức') },
                      { icon: 'fa-solid fa-link', title: 'Chèn liên kết', action: () => applyFormat('[', '](https://example.com)', 'Tên liên kết') },
                    ].map((btn) => (
                      <button
                        key={btn.title}
                        type="button"
                        title={btn.title}
                        onClick={btn.action}
                        style={{
                          width: 32,
                          height: 30,
                          borderRadius: 6,
                          border: '1px solid #e2e8f0',
                          background: '#fff',
                          color: '#334155',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 13,
                        }}
                      >
                        <i className={btn.icon} />
                      </button>
                    ))}
                  </div>
                )}

                {previewMode ? (
                  <div
                    style={{
                      minHeight: 190,
                      padding: 14,
                      borderRadius: 10,
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      fontSize: 14.5,
                      color: '#1e293b',
                      lineHeight: 1.65,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {newContent.trim() ? newContent : <span style={{ color: '#94a3b8' }}>Chưa có nội dung để xem trước...</span>}
                  </div>
                ) : (
                  <textarea
                    ref={textareaRef}
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    rows={8}
                    required
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: '0 0 10px 10px',
                      border: '1px solid #cbd5e1',
                      fontSize: 14,
                      lineHeight: 1.6,
                      boxSizing: 'border-box',
                      resize: 'vertical',
                      fontFamily: 'inherit',
                    }}
                  />
                )}
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, textAlign: 'right' }}>
                  {newContent.length} ký tự
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 4 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setCreateOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={submitting} style={{ padding: '9px 20px', fontWeight: 700 }}>
                  {submitting ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin" /> Đang đăng...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-paper-plane" /> Đăng bài viết
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
