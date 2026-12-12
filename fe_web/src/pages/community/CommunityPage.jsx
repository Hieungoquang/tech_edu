import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import DiscussionHeader from '../../components/community/DiscussionHeader';
import CategorySidebar from '../../components/community/CategorySidebar';
import DiscussionFilter from '../../components/community/DiscussionFilter';
import DiscussionCard from '../../components/community/DiscussionCard';
import CommunityStats from '../../components/community/CommunityStats';
import TrendingDiscussions from '../../components/community/TrendingDiscussions';
import DiscussionEditor from '../../components/community/DiscussionEditor';
import CommunitySkeleton from '../../components/community/CommunitySkeleton';
import '../../styles/community.css';

const PAGE_SIZE = 10;

export default function CommunityPage() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const dialog = useDialog();
  const [searchParams, setSearchParams] = useSearchParams();

  const [posts, setPosts] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'Tất cả');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('search') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'latest');

  // Real sidebar data from Backend
  const [stats, setStats] = useState(null);
  const [categoryCounts, setCategoryCounts] = useState({});
  const [trendingPosts, setTrendingPosts] = useState([]);

  // Unified Create / Edit Modal
  const [editorOpen, setEditorOpen] = useState(searchParams.get('create') === 'true');
  const [editorMode, setEditorMode] = useState('create');
  const [editingPost, setEditingPost] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      setEditorMode('create');
      setEditingPost(null);
      setEditorOpen(true);
    }
  }, [searchParams]);

  const fetchPosts = useCallback(
    async (targetPage = 0, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      try {
        const params = {
          sort,
          page: targetPage,
          size: PAGE_SIZE,
        };
        if (selectedCategory === 'MINE') {
          params.mine = true;
        } else if (selectedCategory && selectedCategory !== 'Tất cả') {
          params.category = selectedCategory;
        }
        if (debouncedSearch) {
          params.search = debouncedSearch;
        }

        const res = await api.get('/api/web/community', { params });
        const incoming = res.data?.posts || [];
        setPosts((prev) => (append ? [...prev, ...incoming] : incoming));
        setTotalCount(res.data?.totalCount ?? incoming.length);
        setPage(targetPage);
        setHasMore(Boolean(res.data?.hasMore));

        if (res.data?.stats) setStats(res.data.stats);
        if (res.data?.categoryCounts) setCategoryCounts(res.data.categoryCounts);
        if (Array.isArray(res.data?.trendingPosts)) setTrendingPosts(res.data.trendingPosts);
      } catch (err) {
        if (err.response?.status !== 401) {
          toast.error(err.response?.data?.error || 'Không thể tải danh sách bài viết diễn đàn.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [selectedCategory, debouncedSearch, sort, toast]
  );

  useEffect(() => {
    fetchPosts(0, false);
  }, [fetchPosts]);

  const syncUrlParams = (nextCat, nextSort, nextSearch) => {
    const next = new URLSearchParams();
    if (nextCat && nextCat !== 'Tất cả') next.set('category', nextCat);
    if (nextSort && nextSort !== 'latest') next.set('sort', nextSort);
    if (nextSearch) next.set('search', nextSearch);
    setSearchParams(next, { replace: true });
  };

  const handleSelectCategory = (cat) => {
    setSelectedCategory(cat);
    syncUrlParams(cat, sort, search);
  };

  const handleSortChange = (nextSort) => {
    setSort(nextSort);
    syncUrlParams(selectedCategory, nextSort, search);
  };

  const openCreateModal = () => {
    setEditorMode('create');
    setEditingPost(null);
    setEditorOpen(true);
  };

  const openEditModal = (post) => {
    setEditorMode('edit');
    setEditingPost(post);
    setEditorOpen(true);
  };

  const closeEditorModal = () => {
    setEditorOpen(false);
    setEditingPost(null);
    if (searchParams.get('create') === 'true') {
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  };

  const handleEditorSubmit = async (payload) => {
    setSubmitting(true);
    try {
      if (editorMode === 'edit' && editingPost) {
        const res = await api.put(`/api/web/community/posts/${editingPost.id}`, payload);
        toast.success(res.data?.message || 'Cập nhật bài viết thành công!');
      } else {
        const res = await api.post('/api/web/community/posts', payload);
        toast.success(res.data?.message || 'Đăng bài viết thảo luận thành công!');
      }
      closeEditorModal();
      fetchPosts(0, false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu bài viết. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (post) => {
    try {
      const res = await api.post(`/api/web/community/posts/${post.id}/like`);
      const nextLiked = Boolean(res.data?.liked);
      const nextCount = res.data?.likeCount ?? res.data?.voteCount ?? 0;
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, liked: nextLiked, likeCount: nextCount, voteCount: nextCount }
            : p
        )
      );
      setTrendingPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, liked: nextLiked, likeCount: nextCount, voteCount: nextCount }
            : p
        )
      );
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể cập nhật lượt thích.');
    }
  };

  const handleTogglePin = async (post) => {
    try {
      const res = await api.post(`/api/web/community/posts/${post.id}/pin`);
      toast.success(res.data?.message || 'Đã cập nhật trạng thái ghim bài viết!');
      fetchPosts(0, false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể ghim bài viết.');
    }
  };

  const handleDeletePost = async (post) => {
    const ok = await dialog.confirm(
      `Bạn có chắc chắn muốn xóa bài viết "${post.title}"?\nHành động này không thể hoàn tác.`,
      'Xóa bài viết'
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/community/posts/${post.id}`);
      toast.success(res.data?.message || 'Đã xóa bài viết thành công!');
      fetchPosts(0, false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bài viết.');
    }
  };

  const handleCopyLink = (post) => {
    const url = `${window.location.origin}/community/post/${post.id}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        toast.info('Đã sao chép liên kết bài viết!');
      });
    }
  };

  const renderEmptyState = () => {
    let title = 'Chưa có bài viết thảo luận nào';
    let desc = 'Hãy là người đầu tiên đặt câu hỏi hoặc chia sẻ kiến thức cùng cộng đồng TechEdu.';
    let showReset = false;

    if (selectedCategory === 'MINE') {
      title = 'Bạn chưa đăng bài viết nào';
      desc = 'Chia sẻ kinh nghiệm học tập hoặc đặt câu hỏi đầu tiên của bạn ngay bây giờ.';
    } else if (debouncedSearch || selectedCategory !== 'Tất cả' || sort === 'unanswered') {
      title = 'Không tìm thấy bài viết phù hợp';
      desc = 'Thử thay đổi từ khóa tìm kiếm, chuyên mục hoặc bộ lọc sắp xếp.';
      showReset = true;
    }

    return (
      <div className="comm-card comm-empty">
        <div className="comm-empty-icon">
          <i className="fa-regular fa-comments" />
        </div>
        <h3 style={{ margin: '0 0 6px', fontSize: '1.08rem', fontWeight: 800, color: '#0f172a' }}>
          {title}
        </h3>
        <p style={{ margin: '0 auto 18px', maxWidth: 420, fontSize: '0.9rem', color: '#64748b' }}>
          {desc}
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          {showReset && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ borderRadius: 10, padding: '8px 16px', fontWeight: 700 }}
              onClick={() => {
                setSearch('');
                setDebouncedSearch('');
                setSelectedCategory('Tất cả');
                setSort('latest');
                setSearchParams({}, { replace: true });
              }}
            >
              Đặt lại bộ lọc
            </button>
          )}
          <button type="button" className="community-create-btn" onClick={openCreateModal}>
            <i className="fa-solid fa-plus" />
            <span>Tạo bài viết mới</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <MainLayout>
      <div className="community-page">
        <div className="community-container">
          <DiscussionHeader onCreateClick={openCreateModal} />

          <div className="community-layout">
            {/* Left Sidebar: Categories */}
            <CategorySidebar
              selectedCategory={selectedCategory}
              categoryCounts={categoryCounts}
              onSelectCategory={handleSelectCategory}
            />

            {/* Center Column: Filter + Post Feed */}
            <section aria-label="Danh sách thảo luận">
              <DiscussionFilter
                search={search}
                onSearchChange={setSearch}
                sort={sort}
                onSortChange={handleSortChange}
                totalCount={loading ? undefined : totalCount}
              />

              {loading ? (
                <CommunitySkeleton count={4} />
              ) : posts.length === 0 ? (
                renderEmptyState()
              ) : (
                <>
                  <div className="comm-post-list">
                    {posts.map((post) => (
                      <DiscussionCard
                        key={post.id}
                        post={post}
                        currentUser={user}
                        isAdmin={isAdmin}
                        onToggleLike={handleToggleLike}
                        onEdit={openEditModal}
                        onDelete={handleDeletePost}
                        onTogglePin={handleTogglePin}
                        onCopyLink={handleCopyLink}
                      />
                    ))}
                  </div>

                  {hasMore && (
                    <div className="comm-load-more-wrap">
                      <button
                        type="button"
                        className="comm-load-more-btn"
                        disabled={loadingMore}
                        onClick={() => fetchPosts(page + 1, true)}
                      >
                        {loadingMore ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin" />
                            <span>Đang tải thêm...</span>
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-angles-down" />
                            <span>Xem thêm bài viết ({posts.length}/{totalCount})</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Right Sidebar: Stats, Trending, Topics, Guidelines */}
            <aside className="community-right-sidebar" aria-label="Thông tin cộng đồng">
              <CommunityStats stats={stats} />
              <TrendingDiscussions
                trendingPosts={trendingPosts}
                categoryCounts={categoryCounts}
                onSelectCategory={handleSelectCategory}
              />
            </aside>
          </div>
        </div>
      </div>

      {/* Unified Create / Edit Discussion Modal */}
      <DiscussionEditor
        open={editorOpen}
        mode={editorMode}
        initialPost={editingPost}
        submitting={submitting}
        onClose={closeEditorModal}
        onSubmit={handleEditorSubmit}
        confirmDiscard={dialog.confirm}
      />
    </MainLayout>
  );
}
