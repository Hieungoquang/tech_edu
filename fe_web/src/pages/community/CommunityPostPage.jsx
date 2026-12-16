import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import { canEditPost, canDeletePost, canEditComment, canDeleteComment } from '../../utils/permissions';
import DiscussionEditor from '../../components/community/DiscussionEditor';
import '../../styles/community.css';

function formatDateTime(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return String(dt);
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
    return { label: 'Giảng viên', bg: '#eff6ff', color: '#4a9dec', border: '#bae0fd' };
  }
  return { label: 'Học viên', bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' };
}

function renderInlineFormatting(text, keyPrefix = 'in') {
  if (!text) return null;
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          style={{
            background: '#f1f5f9',
            color: '#0f172a',
            padding: '2px 6px',
            borderRadius: 5,
            fontSize: '0.9em',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={key}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: '#4a9dec', textDecoration: 'underline', fontWeight: 600 }}
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function RichPostContent({ content }) {
  if (!content) return null;
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div style={{ fontSize: 15.5, color: '#1e293b', lineHeight: 1.75 }}>
      {segments.map((seg, sIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const codeBody = seg.slice(3, -3).replace(/^\w+\n/, '');
          return (
            <pre
              key={`code-${sIdx}`}
              style={{
                background: '#0f172a',
                color: '#e2e8f0',
                padding: '14px 16px',
                borderRadius: 12,
                overflowX: 'auto',
                fontSize: 13.5,
                lineHeight: 1.6,
                margin: '14px 0',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              }}
            >
              <code>{codeBody.trim()}</code>
            </pre>
          );
        }

        const lines = seg.split('\n');
        return (
          <React.Fragment key={`seg-${sIdx}`}>
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              const k = `line-${sIdx}-${lIdx}`;
              if (!trimmed) {
                return <div key={k} style={{ height: 8 }} />;
              }
              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={k} style={{ margin: '14px 0 6px', fontSize: 16.5, fontWeight: 800, color: '#111111' }}>
                    {renderInlineFormatting(trimmed.slice(4), k)}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={k} style={{ margin: '16px 0 8px', fontSize: 18, fontWeight: 800, color: '#111111' }}>
                    {renderInlineFormatting(trimmed.slice(3), k)}
                  </h3>
                );
              }
              if (trimmed.startsWith('# ')) {
                return (
                  <h2 key={k} style={{ margin: '18px 0 8px', fontSize: 20, fontWeight: 800, color: '#111111' }}>
                    {renderInlineFormatting(trimmed.slice(2), k)}
                  </h2>
                );
              }
              if (trimmed.startsWith('> ')) {
                return (
                  <blockquote
                    key={k}
                    style={{
                      margin: '10px 0',
                      padding: '8px 14px',
                      borderLeft: '4px solid #7cc4fa',
                      background: '#f0f7ff',
                      borderRadius: '0 8px 8px 0',
                      color: '#334155',
                    }}
                  >
                    {renderInlineFormatting(trimmed.slice(2), k)}
                  </blockquote>
                );
              }
              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return (
                  <div key={k} style={{ display: 'flex', gap: 8, paddingLeft: 8, margin: '4px 0' }}>
                    <span style={{ color: '#4a9dec', fontWeight: 800 }}>•</span>
                    <span>{renderInlineFormatting(trimmed.slice(2), k)}</span>
                  </div>
                );
              }
              const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
              if (orderedMatch) {
                return (
                  <div key={k} style={{ display: 'flex', gap: 8, paddingLeft: 8, margin: '4px 0' }}>
                    <span style={{ color: '#4a9dec', fontWeight: 700 }}>{orderedMatch[1]}.</span>
                    <span>{renderInlineFormatting(orderedMatch[2], k)}</span>
                  </div>
                );
              }
              return (
                <p key={k} style={{ margin: '4px 0' }}>
                  {renderInlineFormatting(line, k)}
                </p>
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export default function CommunityPostPage() {
  const { id, postId } = useParams();
  const resolvedId = id || postId;
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [liked, setLiked] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);

  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [liking, setLiking] = useState(false);

  // Reply & Edit comment state
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [savingCommentEdit, setSavingCommentEdit] = useState(false);

  // Unified Edit Post Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [savingPostEdit, setSavingPostEdit] = useState(false);

  const loadPostDetail = useCallback(async () => {
    if (!resolvedId) return;
    setLoading(true);
    try {
      const res = await api.get(`/api/web/community/posts/${resolvedId}`);
      setPost(res.data?.post || null);
      setComments(res.data?.comments || []);
      setRelatedPosts(res.data?.relatedPosts || []);
      setLiked(Boolean(res.data?.liked ?? res.data?.post?.liked));
      setCanEdit(Boolean(res.data?.canEdit ?? res.data?.post?.canEdit));
    } catch (err) {
      if (err.response?.status !== 401) {
        toast.error(err.response?.data?.error || 'Không thể tải bài viết.');
        navigate('/community');
      }
    } finally {
      setLoading(false);
    }
  }, [resolvedId, toast, navigate]);

  useEffect(() => {
    loadPostDetail();
  }, [loadPostDetail]);

  const handleToggleLike = async () => {
    if (!post || liking) return;
    setLiking(true);
    try {
      const res = await api.post(`/api/web/community/posts/${post.id}/like`);
      const nextLiked = Boolean(res.data?.liked);
      const nextCount = res.data?.likeCount ?? res.data?.voteCount ?? 0;
      setLiked(nextLiked);
      setPost((prev) => (prev ? { ...prev, liked: nextLiked, likeCount: nextCount, voteCount: nextCount } : prev));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thích bài viết.');
    } finally {
      setLiking(false);
    }
  };

  const handleTogglePin = async () => {
    if (!post) return;
    try {
      const res = await api.post(`/api/web/community/posts/${post.id}/pin`);
      const isPinned = Boolean(res.data?.isPinned);
      setPost((prev) => (prev ? { ...prev, isPinned } : prev));
      toast.success(res.data?.message || (isPinned ? 'Đã ghim bài viết!' : 'Đã bỏ ghim bài viết!'));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể cập nhật trạng thái ghim.');
    }
  };

  const handleSavePostEdit = async (payload) => {
    if (!post) return;
    setSavingPostEdit(true);
    try {
      const res = await api.put(`/api/web/community/posts/${post.id}`, payload);
      if (res.data?.post) {
        setPost((prev) => ({ ...prev, ...res.data.post }));
      }
      setEditModalOpen(false);
      toast.success(res.data?.message || 'Cập nhật bài viết thành công!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể cập nhật bài viết.');
    } finally {
      setSavingPostEdit(false);
    }
  };

  const handleDeletePost = async () => {
    if (!post) return;
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa bài viết "${post.title}"?\nHành động này không thể hoàn tác.`,
      'Xóa bài viết'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/community/posts/${post.id}`);
      toast.success(res.data?.message || 'Đã xóa bài viết thành công!');
      navigate('/community');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bài viết.');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) {
      toast.warning('Vui lòng nhập nội dung bình luận!');
      return;
    }
    setSubmittingComment(true);
    try {
      const res = await api.post(`/api/web/community/posts/${post.id}/comments`, {
        content: commentText.trim(),
      });
      const created = res.data?.comment;
      if (created) {
        setComments((prev) => [...prev, created]);
      }
      if (res.data?.commentCount !== undefined) {
        setPost((prev) => (prev ? { ...prev, commentCount: res.data.commentCount } : prev));
      }
      setCommentText('');
      toast.success(res.data?.message || 'Đã đăng bình luận thành công!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi bình luận.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (comment) => {
    const ok = await dialog.confirm('Bạn có chắc muốn xóa bình luận này?', 'Xóa bình luận');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/community/comments/${comment.id}`);
      setComments((prev) => prev.filter((c) => c.id !== comment.id && c.parentId !== comment.id));
      if (res.data?.commentCount !== undefined) {
        setPost((prev) => (prev ? { ...prev, commentCount: res.data.commentCount } : prev));
      }
      toast.success(res.data?.message || 'Đã xóa bình luận!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bình luận.');
    }
  };

  const handleReplyComment = async (parentId) => {
    if (!replyText.trim()) {
      toast.warning('Vui lòng nhập nội dung phản hồi!');
      return;
    }
    setSubmittingReply(true);
    try {
      const res = await api.post(`/api/web/community/posts/${post.id}/comments`, {
        content: replyText.trim(),
        parentId,
      });
      const created = res.data?.comment;
      if (created) {
        setComments((prev) => [...prev, created]);
      }
      if (res.data?.commentCount !== undefined) {
        setPost((prev) => (prev ? { ...prev, commentCount: res.data.commentCount } : prev));
      }
      setReplyText('');
      setReplyingToId(null);
      toast.success(res.data?.message || 'Đã gửi phản hồi!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi phản hồi.');
    } finally {
      setSubmittingReply(false);
    }
  };

  const startEditComment = (comment) => {
    setEditingCommentId(comment.id);
    setEditingCommentText(comment.content || '');
  };

  const handleSaveCommentEdit = async (comment) => {
    if (!editingCommentText.trim()) {
      toast.warning('Nội dung bình luận không được để trống!');
      return;
    }
    setSavingCommentEdit(true);
    try {
      const res = await api.put(`/api/web/community/comments/${comment.id}`, {
        content: editingCommentText.trim(),
      });
      const updated = res.data?.comment;
      if (updated) {
        setComments((prev) => prev.map((c) => (c.id === comment.id ? { ...c, ...updated } : c)));
      }
      setEditingCommentId(null);
      setEditingCommentText('');
      toast.success(res.data?.message || 'Đã cập nhật bình luận!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể cập nhật bình luận.');
    } finally {
      setSavingCommentEdit(false);
    }
  };

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).then(() => {
        toast.info('Đã sao chép đường dẫn bài viết!');
      });
    }
  };

  return (
    <MainLayout>
      <div className="section" style={{ padding: '26px 0 56px', background: '#f8fafc', minHeight: '80vh' }}>
        <div className="container" style={{ maxWidth: 1180, margin: '0 auto', padding: '0 16px' }}>
          {/* Breadcrumb */}
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <Link
              to="/community"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                textDecoration: 'none',
                color: '#4a9dec',
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              <i className="fa-solid fa-arrow-left" /> Quay lại diễn đàn thảo luận
            </Link>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 64, color: '#64748b' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, marginBottom: 10, color: '#4a9dec' }} />
              <div>Đang tải nội dung bài viết...</div>
            </div>
          ) : !post ? (
            <div style={{ background: '#fff', borderRadius: 16, padding: 48, textAlign: 'center', border: '1px solid #e5e7eb' }}>
              <h3 style={{ color: '#111111' }}>Không tìm thấy bài viết</h3>
              <Link to="/community" className="btn btn-primary btn-sm">
                Về diễn đàn
              </Link>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 22, alignItems: 'start' }}>
              {/* Main Column */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
                {/* Post Detail Card */}
                <article
                  style={{
                    background: '#fff',
                    borderRadius: 18,
                    border: post.isPinned ? '1.5px solid #fbbf24' : '1px solid #e5e7eb',
                    padding: '24px 26px',
                    boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
                  }}
                >
                  {/* Badges & Action Buttons */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {post.isPinned && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 12,
                            fontWeight: 700,
                            background: '#fffbeb',
                            color: '#b45309',
                            border: '1px solid #fde68a',
                            padding: '4px 10px',
                            borderRadius: 999,
                          }}
                        >
                          <i className="fa-solid fa-thumbtack" /> Đã ghim
                        </span>
                      )}
                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 700,
                          background: '#f0f7ff',
                          color: '#2b84d8',
                          border: '1px solid #e5e7eb',
                          padding: '4px 12px',
                          borderRadius: 999,
                        }}
                      >
                        {String(post.category || '').replace(/^[^\p{L}\p{N}]+/u, '').trim() || 'Thảo luận'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={handleTogglePin}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 9,
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: '1px solid #fde68a',
                            background: post.isPinned ? '#fef3c7' : '#fff',
                            color: '#b45309',
                          }}
                        >
                          <i className="fa-solid fa-thumbtack" /> {post.isPinned ? 'Bỏ ghim' : 'Ghim bài'}
                        </button>
                      )}
                      {canEdit && canEditPost(user, post) && (
                        <button
                          type="button"
                          onClick={() => setEditModalOpen(true)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 9,
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: '1px solid #bae0fd',
                            background: '#f0f7ff',
                            color: '#2b84d8',
                          }}
                        >
                          <i className="fa-regular fa-pen-to-square" /> Chỉnh sửa
                        </button>
                      )}
                      {canEdit && canDeletePost(user, post) && (
                        <button
                          type="button"
                          onClick={handleDeletePost}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 9,
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#dc2626',
                          }}
                        >
                          <i className="fa-regular fa-trash-can" /> Xóa bài
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Title */}
                  <h1 style={{ margin: '0 0 16px', fontSize: '1.65rem', fontWeight: 800, color: '#111111', lineHeight: 1.35 }}>
                    {post.title}
                  </h1>

                  {/* Author info */}
                  {(() => {
                    const roleBadge = getRoleBadge(post.authorRole);
                    return (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          paddingBottom: 16,
                          marginBottom: 18,
                          borderBottom: '1px solid #f1f5f9',
                        }}
                      >
                        <div
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: '50%',
                            background: 'linear-gradient(135deg, #7cc4fa 0%, #4a9dec 100%)',
                            color: '#fff',
                            fontWeight: 800,
                            fontSize: 16,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {(post.authorName || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: 15, color: '#0f172a' }}>{post.authorName}</strong>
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
                          <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                            Đăng lúc {formatDateTime(post.createdAt)}
                            {post.updatedAt && post.updatedAt !== post.createdAt && (
                              <span> • Cập nhật: {formatDateTime(post.updatedAt)}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Body */}
                  <div style={{ marginBottom: 22 }}>
                    <RichPostContent content={post.content} />
                  </div>

                  {/* Interaction Bar */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                      paddingTop: 16,
                      borderTop: '1px solid #f1f5f9',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <button
                        type="button"
                        disabled={liking}
                        onClick={handleToggleLike}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '8px 16px',
                          borderRadius: 999,
                          fontSize: 14,
                          fontWeight: 700,
                          cursor: 'pointer',
                          border: liked ? '1.5px solid #fda4af' : '1.5px solid #cbd5e1',
                          background: liked ? '#fff1f2' : '#fff',
                          color: liked ? '#e11d48' : '#334155',
                        }}
                      >
                        <i className={liked ? 'fa-solid fa-heart' : 'fa-regular fa-heart'} />
                        <span>{liked ? 'Đã thích' : 'Thích'}</span>
                        <span
                          style={{
                            background: liked ? '#ffe4e6' : '#f1f5f9',
                            padding: '1px 8px',
                            borderRadius: 999,
                            fontSize: 12.5,
                          }}
                        >
                          {post.likeCount ?? post.voteCount ?? 0}
                        </span>
                      </button>

                      <a
                        href="#commentsSection"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '8px 16px',
                          borderRadius: 999,
                          fontSize: 14,
                          fontWeight: 700,
                          textDecoration: 'none',
                          border: '1.5px solid #e2e8f0',
                          background: '#f8fafc',
                          color: '#334155',
                        }}
                      >
                        <i className="fa-regular fa-comment-dots" />
                        <span>{comments.length} bình luận</span>
                      </a>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyLink}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '7px 14px',
                        borderRadius: 999,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: '1px solid #e2e8f0',
                        background: '#fff',
                        color: '#475569',
                      }}
                    >
                      <i className="fa-solid fa-share-nodes" /> Chia sẻ
                    </button>
                  </div>
                </article>

                {/* Comments Section */}
                <section
                  id="commentsSection"
                  style={{
                    background: '#fff',
                    borderRadius: 18,
                    border: '1px solid #e5e7eb',
                    padding: '22px 26px',
                    boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
                  }}
                >
                  <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 800, color: '#111111' }}>
                    <i className="fa-regular fa-comments" style={{ color: '#4a9dec', marginRight: 8 }} />
                    Bình luận ({comments.length})
                  </h2>

                  {/* Add Comment Form */}
                  <form onSubmit={handleAddComment} style={{ marginBottom: 22 }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #7cc4fa 0%, #4a9dec 100%)',
                          color: '#fff',
                          fontWeight: 800,
                          fontSize: 15,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: 2,
                        }}
                      >
                        {(user?.fullName || user?.userName || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div style={{ flex: 1 }}>
                        <textarea
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          rows={3}
                          placeholder="Viết bình luận..."
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: 12,
                            border: '1px solid #cbd5e1',
                            fontSize: 14,
                            lineHeight: 1.55,
                            boxSizing: 'border-box',
                            resize: 'vertical',
                            fontFamily: 'inherit',
                          }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                          <button
                            type="submit"
                            className="btn btn-primary btn-sm"
                            disabled={submittingComment || !commentText.trim()}
                            style={{ borderRadius: 10, padding: '8px 18px', fontWeight: 700 }}
                          >
                            {submittingComment ? (
                              <>
                                <i className="fa-solid fa-spinner fa-spin" /> Đang gửi...
                              </>
                            ) : (
                              <>
                                <i className="fa-solid fa-paper-plane" /> Gửi bình luận
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>

                  {/* Comment List */}
                  {comments.length === 0 ? (
                    <div
                      style={{
                        textAlign: 'center',
                        padding: '28px 16px',
                        background: '#f8fafc',
                        borderRadius: 12,
                        border: '1px dashed #cbd5e1',
                        color: '#64748b',
                        fontSize: 14,
                      }}
                    >
                      Chưa có bình luận nào. Hãy là người đầu tiên thảo luận!
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      {(() => {
                        const topComments = comments.filter((c) => !c.parentId);
                        const repliesByParent = comments.reduce((acc, c) => {
                          if (c.parentId) {
                            if (!acc[c.parentId]) acc[c.parentId] = [];
                            acc[c.parentId].push(c);
                          }
                          return acc;
                        }, {});

                        const renderCommentItem = (c, isReply = false) => {
                          const roleBadge = getRoleBadge(c.authorRole);
                          const allowEdit = canEditComment(user, c);
                          const allowDelete = canDeleteComment(user, c);
                          const isEditing = editingCommentId === c.id;
                          const childReplies = isReply ? [] : (repliesByParent[c.id] || []);

                          return (
                            <div
                              key={c.id}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 10,
                                marginLeft: isReply ? 36 : 0,
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  gap: 12,
                                  padding: isReply ? '12px 14px' : '14px 16px',
                                  background: isReply ? '#ffffff' : '#f8fafc',
                                  borderRadius: 14,
                                  border: '1px solid #e2e8f0',
                                }}
                              >
                                <div
                                  style={{
                                    width: isReply ? 30 : 36,
                                    height: isReply ? 30 : 36,
                                    borderRadius: '50%',
                                    background: c.authorRole === 'ADMIN'
                                      ? 'linear-gradient(135deg, #f87171, #dc2626)'
                                      : c.authorRole === 'INSTRUCTOR'
                                      ? 'linear-gradient(135deg, #7cc4fa, #4a9dec)'
                                      : 'linear-gradient(135deg, #94a3b8, #64748b)',
                                    color: '#fff',
                                    fontWeight: 800,
                                    fontSize: isReply ? 12 : 14,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                  }}
                                >
                                  {(c.authorName || 'U').charAt(0).toUpperCase()}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      flexWrap: 'wrap',
                                      gap: 8,
                                      marginBottom: 6,
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                      <strong style={{ fontSize: 14, color: '#111111' }}>{c.authorName}</strong>
                                      <span
                                        style={{
                                          fontSize: 10.5,
                                          fontWeight: 700,
                                          padding: '2px 7px',
                                          borderRadius: 999,
                                          background: roleBadge.bg,
                                          color: roleBadge.color,
                                          border: `1px solid ${roleBadge.border}`,
                                        }}
                                      >
                                        {roleBadge.label}
                                      </span>
                                      <span style={{ fontSize: 12, color: '#64748b' }}>
                                        {formatDateTime(c.createdAt)}
                                        {c.updatedAt ? ' (đã chỉnh sửa)' : ''}
                                      </span>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                      {!isReply && user && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReplyingToId(replyingToId === c.id ? null : c.id);
                                            setReplyText('');
                                          }}
                                          style={{
                                            background: 'none',
                                            border: 'none',
                                            color: '#475569',
                                            cursor: 'pointer',
                                            fontSize: 12.5,
                                            fontWeight: 600,
                                            padding: '2px 6px',
                                          }}
                                        >
                                          <i className="fa-solid fa-reply" /> Trả lời
                                        </button>
                                      )}
                                      {allowEdit && !isEditing && (
                                        <button
                                          type="button"
                                          onClick={() => startEditComment(c)}
                                          title="Chỉnh sửa bình luận"
                                          style={{
                                            background: 'none',
                                            border: 'none',
                                            color: '#1d6fb8',
                                            cursor: 'pointer',
                                            fontSize: 12.5,
                                            fontWeight: 600,
                                            padding: '2px 6px',
                                          }}
                                        >
                                          <i className="fa-regular fa-pen-to-square" /> Sửa
                                        </button>
                                      )}
                                      {allowDelete && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteComment(c)}
                                          title="Xóa bình luận"
                                          style={{
                                            background: 'none',
                                            border: 'none',
                                            color: '#ef4444',
                                            cursor: 'pointer',
                                            fontSize: 12.5,
                                            fontWeight: 600,
                                            padding: '2px 6px',
                                          }}
                                        >
                                          <i className="fa-regular fa-trash-can" /> Xóa
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {isEditing ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                      <textarea
                                        value={editingCommentText}
                                        onChange={(e) => setEditingCommentText(e.target.value)}
                                        rows={3}
                                        style={{
                                          width: '100%',
                                          padding: '8px 10px',
                                          borderRadius: 10,
                                          border: '1px solid #cbd5e1',
                                          fontSize: 13.5,
                                          resize: 'vertical',
                                        }}
                                      />
                                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingCommentId(null);
                                            setEditingCommentText('');
                                          }}
                                          className="btn btn-outline btn-sm"
                                        >
                                          Hủy
                                        </button>
                                        <button
                                          type="button"
                                          disabled={savingCommentEdit}
                                          onClick={() => handleSaveCommentEdit(c)}
                                          className="btn btn-primary btn-sm"
                                        >
                                          {savingCommentEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div
                                      style={{
                                        fontSize: 14,
                                        color: '#1e293b',
                                        lineHeight: 1.6,
                                        whiteSpace: 'pre-wrap',
                                        wordBreak: 'break-word',
                                      }}
                                    >
                                      {c.content}
                                    </div>
                                  )}

                                  {replyingToId === c.id && !isReply && (
                                    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                      <textarea
                                        value={replyText}
                                        onChange={(e) => setReplyText(e.target.value)}
                                        rows={2}
                                        placeholder={`Phản hồi ${c.authorName}...`}
                                        style={{
                                          width: '100%',
                                          padding: '8px 10px',
                                          borderRadius: 10,
                                          border: '1px solid #cbd5e1',
                                          fontSize: 13.5,
                                          resize: 'vertical',
                                        }}
                                      />
                                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReplyingToId(null);
                                            setReplyText('');
                                          }}
                                          className="btn btn-outline btn-sm"
                                        >
                                          Hủy
                                        </button>
                                        <button
                                          type="button"
                                          disabled={submittingReply}
                                          onClick={() => handleReplyComment(c.id)}
                                          className="btn btn-primary btn-sm"
                                        >
                                          {submittingReply ? 'Đang gửi...' : 'Gửi phản hồi'}
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {childReplies.length > 0 && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                  {childReplies.map((r) => renderCommentItem(r, true))}
                                </div>
                              )}
                            </div>
                          );
                        };

                        return topComments.map((c) => renderCommentItem(c, false));
                      })()}
                    </div>
                  )}
                </section>
              </div>

              {/* Sidebar */}
              <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Related Posts */}
                <div
                  style={{
                    background: '#fff',
                    borderRadius: 16,
                    border: '1px solid #e5e7eb',
                    padding: 18,
                    boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
                  }}
                >
                  <h3 style={{ margin: '0 0 12px', fontSize: 15.5, fontWeight: 800, color: '#111111' }}>
                    <i className="fa-solid fa-layer-group" style={{ color: '#4a9dec', marginRight: 8 }} />
                    Bài viết cùng chuyên mục
                  </h3>
                  {relatedPosts.length === 0 ? (
                    <div style={{ fontSize: 13.5, color: '#64748b' }}>
                      Chưa có bài viết liên quan nào khác trong chuyên mục này.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {relatedPosts.map((rp) => (
                        <Link
                          key={rp.id}
                          to={`/community/post/${rp.id}`}
                          style={{
                            display: 'block',
                            padding: '10px 12px',
                            borderRadius: 10,
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            textDecoration: 'none',
                          }}
                        >
                          <div
                            style={{
                              fontSize: 13.5,
                              fontWeight: 700,
                              color: '#111111',
                              lineHeight: 1.4,
                              marginBottom: 4,
                            }}
                          >
                            {rp.title}
                          </div>
                          <div style={{ display: 'flex', gap: 10, fontSize: 12, color: '#64748b' }}>
                            <span>
                              <i className="fa-regular fa-heart" /> {rp.likeCount ?? rp.voteCount ?? 0}
                            </span>
                            <span>
                              <i className="fa-regular fa-comment" /> {rp.commentCount || 0}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick CTA */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, #f0f7ff 0%, #e0effe 100%)',
                    borderRadius: 16,
                    border: '1px solid #bae0fd',
                    padding: 18,
                  }}
                >
                  <h4 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 800, color: '#111111' }}>
                    Bạn có câu hỏi khác?
                  </h4>
                  <p style={{ margin: '0 0 12px', fontSize: 13, color: '#334155', lineHeight: 1.5 }}>
                    Đăng bài viết mới để nhận được hỗ trợ nhanh chóng từ giảng viên và cộng đồng TechEdu.
                  </p>
                  <Link
                    to="/community?create=true"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', textAlign: 'center', display: 'inline-block', borderRadius: 10, fontWeight: 700, boxSizing: 'border-box' }}
                  >
                    <i className="fa-solid fa-plus" /> Tạo bài viết mới
                  </Link>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
      <DiscussionEditor
        open={editModalOpen}
        mode="edit"
        initialPost={post}
        submitting={savingPostEdit}
        onClose={() => setEditModalOpen(false)}
        onSubmit={handleSavePostEdit}
        confirmDiscard={dialog.confirm}
      />
    </MainLayout>
  );
}
