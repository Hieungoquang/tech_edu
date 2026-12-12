import React, { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import { canEditPost } from '../../utils/permissions';

const POST_CATEGORIES = [
  '💡 Mẹo & Thủ thuật',
  'Microsoft Excel',
  'Microsoft Word',
  'Microsoft PowerPoint',
  'CNTT & Khác',
];

export default function CommunityEditPostPage() {
  const { id, postId } = useParams();
  const resolvedId = id || postId;
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Microsoft Excel');
  const [content, setContent] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function loadPost() {
      if (!resolvedId) return;
      setLoading(true);
      setAuthorized(false);
      try {
        const res = await api.get(`/api/web/community/posts/${resolvedId}`);
        if (!active) return;
        const p = res.data?.post;
        const allowed = Boolean((res.data?.canEdit ?? p?.canEdit) && (!user || canEditPost(user, p)));
        if (!p) {
          toast.error('Bài viết không tồn tại!');
          navigate('/community', { replace: true });
          return;
        }
        if (!allowed) {
          toast.error('Bạn không có quyền chỉnh sửa bài viết này!');
          navigate(`/community/post/${resolvedId}`, { replace: true });
          return;
        }
        setAuthorized(true);
        setTitle(p.title || '');
        setCategory(p.category || 'Microsoft Excel');
        setContent(p.content || '');
      } catch (err) {
        if (active && err.response?.status !== 401) {
          toast.error(err.response?.data?.error || 'Không thể tải thông tin bài viết.');
          navigate('/community', { replace: true });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadPost();
    return () => {
      active = false;
    };
  }, [resolvedId, navigate, toast, user]);

  const applyFormat = (before, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const selected = content.slice(start, end) || placeholder;
    const nextValue = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(nextValue);
    setTimeout(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    }, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      toast.warning('Tiêu đề bài viết phải có ít nhất 3 ký tự!');
      return;
    }
    if (!content.trim()) {
      toast.warning('Nội dung bài viết không được để trống!');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put(`/api/web/community/posts/${resolvedId}`, {
        title: title.trim(),
        content: content.trim(),
        category,
      });
      toast.success(res.data?.message || 'Cập nhật bài viết thành công!');
      navigate(`/community/post/${resolvedId}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể cập nhật bài viết.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa bài viết "${title}"?\nTất cả bình luận trong bài viết cũng sẽ bị xóa.`,
      'Xóa bài viết'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/community/posts/${resolvedId}`);
      toast.success(res.data?.message || 'Đã xóa bài viết thành công!');
      navigate('/community');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bài viết.');
    }
  };

  const categoryOptions = POST_CATEGORIES.includes(category)
    ? POST_CATEGORIES
    : [category, ...POST_CATEGORIES];

  return (
    <MainLayout>
      <div className="section" style={{ padding: '28px 0 56px', background: '#f8fafc', minHeight: '80vh' }}>
        <div className="container" style={{ maxWidth: 820, margin: '0 auto', padding: '0 16px' }}>
          <div style={{ marginBottom: 16 }}>
            <Link
              to={`/community/post/${resolvedId}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                textDecoration: 'none',
                color: '#fb923c',
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              <i className="fa-solid fa-arrow-left" /> Quay lại bài viết
            </Link>
          </div>

          <div
            style={{
              background: '#fff',
              borderRadius: 18,
              border: '1px solid #e5e7eb',
              overflow: 'hidden',
              boxShadow: '0 6px 20px rgba(15, 23, 42, 0.05)',
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '20px 26px',
                background: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)',
                borderBottom: '1px solid #e5e7eb',
              }}
            >
              <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: '#111111' }}>
                <i className="fa-regular fa-pen-to-square" style={{ color: '#fb923c', marginRight: 10 }} />
                Chỉnh sửa bài viết thảo luận
              </h1>
              {user && (
                <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#475569' }}>
                  Cập nhật nội dung bài viết của bạn trên diễn đàn TechEdu.
                </p>
              )}
            </div>

            {loading || !authorized ? (
              <div style={{ textAlign: 'center', padding: 60, color: '#64748b' }}>
                <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 26, marginBottom: 10, color: '#fb923c' }} />
                <div>Đang tải dữ liệu bài viết...</div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#111111', marginBottom: 6 }}>
                    Tiêu đề bài viết <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    minLength={3}
                    maxLength={200}
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: 10,
                      border: '1px solid #cbd5e1',
                      fontSize: 15,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: '#111111', marginBottom: 6 }}>
                    Chuyên mục
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: 10,
                      border: '1px solid #cbd5e1',
                      fontSize: 14,
                      background: '#fff',
                      color: '#111111',
                      fontWeight: 600,
                      boxSizing: 'border-box',
                    }}
                  >
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {String(cat || '').replace(/^[^\p{L}\p{N}]+/u, '').trim()}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label style={{ fontSize: 13.5, fontWeight: 700, color: '#111111' }}>
                      Nội dung bài viết <span style={{ color: '#ef4444' }}>*</span>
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
                          color: !previewMode ? '#fb923c' : '#64748b',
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
                          color: previewMode ? '#fb923c' : '#64748b',
                        }}
                      >
                        Xem trước
                      </button>
                    </div>
                  </div>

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
                        { icon: 'fa-solid fa-code', title: 'Mã nội dòng', action: () => applyFormat('`', '`', '=SUM(A1:A10)') },
                        { icon: 'fa-solid fa-file-code', title: 'Khối mã', action: () => applyFormat('\n```\n', '\n```\n', '// Đoạn mã') },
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
                        minHeight: 240,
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
                      {content.trim() ? content : <span style={{ color: '#94a3b8' }}>Chưa có nội dung để xem trước...</span>}
                    </div>
                  ) : (
                    <textarea
                      ref={textareaRef}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      rows={11}
                      required
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: '0 0 10px 10px',
                        border: '1px solid #cbd5e1',
                        fontSize: 14.5,
                        lineHeight: 1.65,
                        boxSizing: 'border-box',
                        resize: 'vertical',
                        fontFamily: 'inherit',
                      }}
                    />
                  )}
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, textAlign: 'right' }}>
                    {content.length} ký tự
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                    paddingTop: 12,
                    borderTop: '1px solid #f1f5f9',
                  }}
                >
                  <button
                    type="button"
                    onClick={handleDelete}
                    style={{
                      padding: '9px 16px',
                      borderRadius: 10,
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#dc2626',
                      fontWeight: 700,
                      fontSize: 13.5,
                      cursor: 'pointer',
                    }}
                  >
                    <i className="fa-regular fa-trash-can" /> Xóa bài viết
                  </button>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <Link
                      to={`/community/post/${resolvedId}`}
                      className="btn btn-outline btn-sm"
                      style={{ borderRadius: 10, padding: '9px 18px', fontWeight: 700 }}
                    >
                      Hủy
                    </Link>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={saving}
                      style={{ borderRadius: 10, padding: '9px 22px', fontWeight: 700 }}
                    >
                      {saving ? (
                        <>
                          <i className="fa-solid fa-spinner fa-spin" /> Đang lưu...
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-floppy-disk" /> Lưu thay đổi
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
