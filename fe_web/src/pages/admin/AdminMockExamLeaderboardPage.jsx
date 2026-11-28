import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AdminMockExamLeaderboardPage() {
  const { id } = useParams();
  const toast = useToast();

  const [exam, setExam] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api.get(`/api/web/admin/mock-exams/${id}/leaderboard`)
      .then((res) => {
        if (mounted) {
          setExam(res.data.exam);
          setLeaderboard(res.data.leaderboard || []);
        }
      })
      .catch((err) => toast.error(err.response?.data?.error || 'Không thể tải bảng xếp hạng.'))
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [id, toast]);

  const badgeForRank = (rank) => {
    if (rank === 1) return { bg: '#fef3c7', color: '#b45309', icon: 'fa-crown' };
    if (rank === 2) return { bg: '#f1f5f9', color: '#475569', icon: 'fa-medal' };
    if (rank === 3) return { bg: '#ffedd5', color: '#c2410c', icon: 'fa-award' };
    return null;
  };

  return (
    <AdminLayout title={`Bảng xếp hạng${exam ? ` - ${exam.title}` : ''}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Link to="/admin/mock-exams" style={{ fontSize: '0.85rem', color: '#0284c7', fontWeight: 600, textDecoration: 'none' }}>
            <i className="fa-solid fa-arrow-left" /> Quay lại danh sách Đề thi
          </Link>
          <h1 style={{ margin: '6px 0 0', fontSize: '1.45rem', color: '#0c4a6e' }}>
            <i className="fa-solid fa-trophy" style={{ color: '#f59e0b', marginRight: 8 }} />
            Bảng Xếp Hạng: {exam?.title || 'Đề thi'}
          </h1>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.88rem' }}>
            Tổng số lượt dự thi: <b>{leaderboard.length}</b> · Điểm đạt: <b>{exam?.passMark || 70}%</b>
          </p>
        </div>
        <Link to={`/admin/mock-exams/${id}/questions`} className="btn btn-outline btn-sm">
          <i className="fa-solid fa-list-ol" /> Quản lý Câu hỏi
        </Link>
      </div>

      <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 14, padding: 20 }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải bảng xếp hạng...</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px 8px', width: 80 }}>Hạng</th>
                  <th style={{ padding: '10px 8px' }}>Thí sinh</th>
                  <th style={{ padding: '10px 8px', textAlign: 'center' }}>Số câu đúng</th>
                  <th style={{ padding: '10px 8px', textAlign: 'center' }}>Điểm số</th>
                  <th style={{ padding: '10px 8px' }}>Kết quả</th>
                  <th style={{ padding: '10px 8px' }}>Thời gian nộp</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row) => {
                  const b = badgeForRank(row.rank);
                  return (
                    <tr key={row.id || row.rank} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 800 }}>
                        {b ? (
                          <span style={{ padding: '4px 10px', borderRadius: 999, background: b.bg, color: b.color, fontSize: '0.8rem' }}>
                            <i className={`fa-solid ${b.icon}`} /> #{row.rank}
                          </span>
                        ) : (
                          `#${row.rank}`
                        )}
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <div style={{ fontWeight: 700, color: '#0c4a6e' }}>{row.userName}</div>
                        <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{row.userEmail}</div>
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'center' }}>
                        <b>{row.correctAnswers ?? 0}</b> / {row.totalQuestions ?? 0}
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'center', fontWeight: 800, fontSize: '1rem', color: '#0284c7' }}>
                        {row.score ?? 0}%
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <span
                          style={{
                            padding: '3px 10px',
                            borderRadius: 999,
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            background: row.isPassed ? '#dcfce7' : '#fee2e2',
                            color: row.isPassed ? '#15803d' : '#b91c1c',
                          }}
                        >
                          {row.isPassed ? 'ĐẠT' : 'CHƯA ĐẠT'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 8px', fontSize: '0.82rem', color: '#64748b' }}>
                        {row.completedAt ? String(row.completedAt).replace('T', ' ').slice(0, 19) : '—'}
                      </td>
                    </tr>
                  );
                })}
                {leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: '#64748b' }}>
                      Chưa có thí sinh nào hoàn thành đề thi này.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
