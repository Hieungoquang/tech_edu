import React, { useEffect, useState, useCallback } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

export default function AdminCommunityModerationPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState({ totalPosts: 0, pinnedCount: 0, hiddenCount: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expandedPostId, setExpandedPostId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', category: 'Mẹo & Thủ thuật', isPinned: false });
  const [saving, setSaving] = useState(false);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/admin/community');
      setPosts(res.data.posts || []);
      setStats({
        totalPosts: res.data.totalPosts || 0,
        pinnedCount: res.data.pinnedCount || 0,
        hiddenCount: res.data.hiddenCount || 0,
      });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách bài viết cộng đồng.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/api/web/admin/community/posts', form);
      toast.success(res.data.message);
      setModalOpen(false);
      setForm({ title: '', content: '', category: 'Mẹo & Thủ thuật', isPinned: false });
      fetchPosts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể đăng bài viết.');
    } finally {
      setSaving(false);
    }
  };

  const handlePin = async (post) => {
    try {
      const res = await api.post(`/api/web/admin/community/posts/${post.id}/pin`);
      toast.success(res.data.message);
      fetchPosts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi ghim bài viết.');
    }
  };

  const handleToggleHide = async (post) => {
    try {
      const res = await api.post(`/api/web/admin/community/posts/${post.id}/toggle-hide`);
      toast.success(res.data.message);
      fetchPosts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi ẩn/hiện bài viết.');
    }
  };

  const handleDeletePost = async (post) => {
    const ok = await dialog.confirm(`Xóa vĩnh viễn bài viết "${post.title}" và tất cả bình luận?`, 'Xác nhận xóa');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/community/posts/${post.id}`);
      toast.success(res.data.message);
      fetchPosts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa bài viết.');
    }
  };

  const handleDeleteComment = async (commentId) => {
    const ok = await dialog.confirm('Xóa bình luận này?', 'Xác nhận xóa bình luận');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/community/comments/${commentId}`);
      toast.success(res.data.message);
      fetchPosts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa bình luận.');
    }
  };

  const filtered = posts.filter((p) =>
    !search.trim() ||
    (p.title || '').toLowerCase().includes(search.toLowerCase()) ||
    (p.authorName || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminLayout title="Kiểm duyệt Diễn đàn Cộng đồng">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#0c4a6e' }}>Diễn đàn Thảo luận & Kiểm duyệt</h1>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.9rem' }}>
            Ghim thông báo, đăng mẹo học tập, ẩn hoặc xóa bài viết/bình luận vi phạm.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <i className="fa-solid fa-plus" /> Đăng Mẹo / Thông báo
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 20 }}>
        <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0284c7' }}>{stats.totalPosts}</div>
          <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Tổng bài thảo luận</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#d97706' }}>{stats.pinnedCount}</div>
          <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Đang ghim nổi bật</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#dc2626' }}>{stats.hiddenCount}</div>
          <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Đang bị ẩn</div>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 14, padding: 18 }}>
        <div style={{ marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Tìm bài viết theo tiêu đề hoặc tác giả..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', maxWidth: 380, padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải bài viết...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filtered.map((post) => (
              <div
                key={post.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderLeft: post.isPinned ? '4px solid #f59e0b' : post.isHidden ? '4px solid #ef4444' : '4px solid #0ea5e9',
                  borderRadius: 12,
                  padding: 16,
                  background: post.isHidden ? '#fef2f2' : '#fff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                      {post.isPinned && (
                        <span style={{ padding: '2px 8px', borderRadius: 999, background: '#fef3c7', color: '#b45309', fontSize: '0.72rem', fontWeight: 700 }}>
                          <i className="fa-solid fa-thumbtack" /> Đã ghim
                        </span>
                      )}
                      {post.isHidden && (
                        <span style={{ padding: '2px 8px', borderRadius: 999, background: '#fee2e2', color: '#b91c1c', fontSize: '0.72rem', fontWeight: 700 }}>
                          Đang ẩn
                        </span>
                      )}
                      <span style={{ padding: '2px 8px', borderRadius: 999, background: '#e0f2fe', color: '#0369a1', fontSize: '0.72rem', fontWeight: 700 }}>
                        {post.category || 'Thảo luận'}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                        bởi <b>{post.authorName}</b> ({post.authorRole})
                      </span>
                    </div>
                    <h4 style={{ margin: '0 0 6px', color: '#0c4a6e', fontSize: '1rem' }}>{post.title}</h4>
                    <p style={{ margin: 0, color: '#334155', fontSize: '0.88rem', whiteSpace: 'pre-line' }}>{post.content}</p>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setExpandedPostId(expandedPostId === post.id ? null : post.id)}
                      title="Xem bình luận"
                    >
                      <i className="fa-solid fa-comments" /> {post.comments?.length || 0}
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handlePin(post)} title="Ghim / Bỏ ghim">
                      <i className="fa-solid fa-thumbtack" style={{ color: post.isPinned ? '#d97706' : undefined }} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleHide(post)} title="Ẩn / Hiển thị">
                      <i className={`fa-solid ${post.isHidden ? 'fa-eye' : 'fa-eye-slash'}`} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDeletePost(post)} title="Xóa bài" style={{ color: '#dc2626', borderColor: '#fecaca' }}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  </div>
                </div>

                {expandedPostId === post.id && (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #cbd5e1' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: 8 }}>
                      Bình luận ({post.comments?.length || 0})
                    </div>
                    {post.comments && post.comments.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {post.comments.map((cm) => (
                          <div key={cm.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '8px 12px', borderRadius: 8 }}>
                            <div>
                              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0c4a6e' }}>
                                {cm.authorName} <span style={{ fontWeight: 400, color: '#64748b' }}>({cm.authorRole})</span>
                              </div>
                              <div style={{ fontSize: '0.85rem', color: '#334155' }}>{cm.content}</div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleDeleteComment(cm.id)}
                              style={{ color: '#dc2626', borderColor: '#fecaca' }}
                              title="Xóa bình luận"
                            >
                              <i className="fa-solid fa-trash" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>Chưa có bình luận nào.</p>
                    )}
                  </div>
                )}
              </div>
            ))}
            {filtered.length === 0 && (
              <div style={{ textAlign: 'center', padding: 32, color: '#64748b' }}>Không có bài viết nào.</div>
            )}
          </div>
        )}
      </div>

      {/* Create Tip Modal */}
      {modalOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={() => setModalOpen(false)}
        >
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 520, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px', color: '#0c4a6e' }}>Đăng Mẹo học tập / Thông báo Cộng đồng</h3>
            <form onSubmit={handleCreatePost} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Tiêu đề *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Chuyên mục</label>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Nội dung *</label>
                <textarea
                  rows={5}
                  required
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={form.isPinned}
                  onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                />
                Ghim lên đầu diễn đàn
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Đang đăng...' : 'Đăng bài'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
