import React, { useEffect, useState, useCallback, useMemo } from 'react';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

function formatDateTime(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ').substring(0, 16);
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

function roleLabel(role) {
  const r = String(role || '').toUpperCase();
  if (r === 'ADMIN') return { text: 'Quản trị viên', bg: '#fef2f2', color: '#dc2626' };
  if (r === 'INSTRUCTOR') return { text: 'Giảng viên', bg: '#e0f2fe', color: '#0369a1' };
  return { text: 'Học viên', bg: '#f1f5f9', color: '#475569' };
}

export default function InstructorQnaPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState([]);
  const [unansweredCount, setUnansweredCount] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [submittingId, setSubmittingId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/instructor/qna');
      setQuestions(res.data?.questions || []);
      setUnansweredCount(res.data?.unansweredCount ?? 0);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách câu hỏi Q&A.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      if (statusFilter === 'UNANSWERED' && item.answered) return false;
      if (statusFilter === 'ANSWERED' && !item.answered) return false;
      if (q) {
        const hay = `${item.content || ''} ${item.userFullName || ''} ${item.userName || ''} ${item.classroomTitle || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [questions, search, statusFilter]);

  const handleReply = async (e, questionId) => {
    e.preventDefault();
    const content = (replyDrafts[questionId] || '').trim();
    if (!content) {
      toast.warning('Vui lòng nhập nội dung phản hồi.');
      return;
    }
    setSubmittingId(questionId);
    try {
      const res = await api.post(`/api/web/instructor/qna/${questionId}/reply`, { content });
      toast.success(res.data?.message || 'Đã gửi phản hồi thành công!');
      const newReply = res.data?.reply;
      setReplyDrafts((prev) => ({ ...prev, [questionId]: '' }));
      if (newReply) {
        setQuestions((prev) => {
          const next = prev.map((q) => {
            if (q.id !== questionId) return q;
            return {
              ...q,
              answered: true,
              replies: [...(q.replies || []), newReply],
            };
          });
          setUnansweredCount(next.filter((x) => !x.answered).length);
          return next;
        });
      } else {
        await loadData();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi phản hồi.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <InstructorLayout title="Hỏi đáp (Q&A)">
      <div className="page-title-wrap">
        <div>
          <h1>Diễn đàn Hỏi đáp (Q&amp;A)</h1>
          <p>Giải đáp thắc mắc của học viên trong các lớp học trực tuyến và gửi thông báo tự động.</p>
        </div>
        <button type="button" className="btn btn-sm btn-outline" onClick={loadData}>
          <i className="fa-solid fa-rotate" /> Làm mới
        </button>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue"><i className="fa-solid fa-comments" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : questions.length}</h3>
            <span>Tổng số câu hỏi</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon amber"><i className="fa-solid fa-circle-exclamation" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : unansweredCount}</h3>
            <span>Câu hỏi chưa trả lời</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon emerald"><i className="fa-solid fa-check-double" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : Math.max(0, questions.length - unansweredCount)}</h3>
            <span>Đã giải đáp</span>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="filter-bar">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo nội dung, học viên, lớp học..."
          style={{ width: 300 }}
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">Tất cả câu hỏi ({questions.length})</option>
          <option value="UNANSWERED">Chưa trả lời ({unansweredCount})</option>
          <option value="ANSWERED">Đã giải đáp ({Math.max(0, questions.length - unansweredCount)})</option>
        </select>
      </div>

      {/* Question Threads */}
      {loading ? (
        <div className="admin-card">
          <div className="admin-card-body" style={{ textAlign: 'center', padding: 36, color: 'var(--muted)' }}>
            Đang tải danh sách câu hỏi...
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="admin-card">
          <div className="admin-card-body" style={{ textAlign: 'center', padding: 36, color: 'var(--muted)' }}>
            Không có câu hỏi nào phù hợp.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filtered.map((q) => {
            const author = q.userFullName || q.userName || 'Học viên';
            const badge = roleLabel(q.userRole);
            const replies = q.replies || [];
            return (
              <div key={q.id} className="admin-card">
                <div className="admin-card-body" style={{ padding: 20 }}>
                  {/* Question Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="avatar-sm" style={{ width: 36, height: 36, fontSize: '0.85rem' }}>
                        {author.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <b style={{ color: 'var(--ink)', fontSize: '0.95rem' }}>{author}</b>
                          <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '2px 8px', borderRadius: 99, background: badge.bg, color: badge.color }}>
                            {badge.text}
                          </span>
                          <span style={{ fontSize: '0.76rem', background: '#edf6ff', color: '#0369a1', padding: '2px 8px', borderRadius: 6 }}>
                            <i className="fa-solid fa-video" style={{ marginRight: 4 }} />
                            {q.classroomTitle}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: 2 }}>
                          {formatDateTime(q.createdAt)}
                        </div>
                      </div>
                    </div>
                    {q.answered ? (
                      <span className="badge-status active">Đã giải đáp ({replies.length})</span>
                    ) : (
                      <span className="badge-status pending">Chưa phản hồi</span>
                    )}
                  </div>

                  {/* Question Body */}
                  <div style={{ fontSize: '0.94rem', color: 'var(--ink)', lineHeight: 1.6, whiteSpace: 'pre-wrap', padding: '10px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid var(--line)' }}>
                    {q.content}
                  </div>

                  {/* Replies */}
                  {replies.length > 0 && (
                    <div style={{ marginTop: 14, marginLeft: 24, paddingLeft: 14, borderLeft: '3px solid #bae6fd', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {replies.map((r) => {
                        const rAuthor = r.userFullName || r.userName || 'Giảng viên';
                        const rBadge = roleLabel(r.userRole);
                        return (
                          <div key={r.id} style={{ background: '#f0f9ff', padding: '10px 14px', borderRadius: 8 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <b style={{ fontSize: '0.85rem', color: '#0c4a6e' }}>{rAuthor}</b>
                                <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '1px 7px', borderRadius: 99, background: rBadge.bg, color: rBadge.color }}>
                                  {rBadge.text}
                                </span>
                              </div>
                              <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>{formatDateTime(r.createdAt)}</span>
                            </div>
                            <div style={{ fontSize: '0.88rem', color: '#1e293b', whiteSpace: 'pre-wrap' }}>{r.content}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Reply Form */}
                  <form onSubmit={(e) => handleReply(e, q.id)} style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <textarea
                      rows={2}
                      value={replyDrafts[q.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Nhập câu trả lời của Giảng viên..."
                      style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid var(--line)', fontSize: '0.88rem', resize: 'vertical' }}
                    />
                    <button
                      type="submit"
                      className="btn btn-sm btn-primary"
                      disabled={submittingId === q.id}
                      style={{ whiteSpace: 'nowrap', padding: '10px 16px' }}
                    >
                      <i className="fa-solid fa-reply" /> {submittingId === q.id ? 'Đang gửi...' : 'Gửi phản hồi'}
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </InstructorLayout>
  );
}
