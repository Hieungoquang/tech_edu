import React from 'react';
import { Link } from 'react-router-dom';
import { FORUM_CATEGORIES } from './communityUtils';

export default function TrendingDiscussions({
  trendingPosts = [],
  categoryCounts = {},
  onSelectCategory,
}) {
  const popularTopics = FORUM_CATEGORIES
    .filter((c) => c.key !== 'Tất cả')
    .map((c) => ({ ...c, count: categoryCounts[c.key] || 0 }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <>
      {/* Trending Discussions */}
      <section className="comm-card comm-widget">
        <h3 className="comm-widget-title">
          <i className="fa-solid fa-fire" style={{ color: '#f97316' }} />
          <span>Thảo luận nổi bật</span>
        </h3>

        {trendingPosts.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
            Chưa có bài viết nổi bật nào.
          </div>
        ) : (
          <div className="comm-trending-list">
            {trendingPosts.map((post) => (
              <Link
                key={post.id}
                to={`/community/post/${post.id}`}
                className="comm-trending-item"
              >
                <div className="comm-trending-title">{post.title}</div>
                <div className="comm-trending-meta">
                  <span>
                    <i className="fa-regular fa-heart" /> {post.likeCount ?? post.voteCount ?? 0}
                  </span>
                  <span>
                    <i className="fa-regular fa-comment-dots" /> {post.commentCount ?? 0}
                  </span>
                  <span style={{ marginLeft: 'auto', color: '#94a3b8' }}>{post.authorName}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Popular Topics */}
      <section className="comm-card comm-widget">
        <h3 className="comm-widget-title">
          <i className="fa-solid fa-hashtag" style={{ color: '#f97316' }} />
          <span>Chủ đề được quan tâm</span>
        </h3>

        {popularTopics.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
            Chưa có dữ liệu chủ đề.
          </div>
        ) : (
          <div className="comm-topics-wrap">
            {popularTopics.map((topic) => (
              <button
                key={topic.key}
                type="button"
                className="comm-topic-chip"
                onClick={() => onSelectCategory(topic.key)}
              >
                <i className={topic.icon} style={{ color: topic.color }} />
                <span>{topic.label}</span>
                <span style={{ color: '#94a3b8', fontWeight: 700 }}>({topic.count})</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Community Guidelines */}
      <section className="comm-card comm-widget">
        <h3 className="comm-widget-title">
          <i className="fa-solid fa-shield-heart" style={{ color: '#f97316' }} />
          <span>Quy tắc cộng đồng học tập</span>
        </h3>
        <ul className="comm-rules-list">
          <li>
            <i className="fa-solid fa-check" style={{ color: '#16a34a', marginTop: 3 }} />
            <span>Đặt tiêu đề rõ ràng, chọn đúng chuyên mục để nhận hỗ trợ nhanh.</span>
          </li>
          <li>
            <i className="fa-solid fa-check" style={{ color: '#16a34a', marginTop: 3 }} />
            <span>Tôn trọng lẫn nhau, góp ý mang tính xây dựng trong học tập.</span>
          </li>
          <li>
            <i className="fa-solid fa-check" style={{ color: '#16a34a', marginTop: 3 }} />
            <span>Đính kèm đoạn công thức hoặc mã nguồn cụ thể khi đặt câu hỏi.</span>
          </li>
          <li>
            <i className="fa-solid fa-check" style={{ color: '#16a34a', marginTop: 3 }} />
            <span>Không đăng nội dung spam, quảng cáo hoặc sao chép không ghi nguồn.</span>
          </li>
        </ul>
      </section>
    </>
  );
}
