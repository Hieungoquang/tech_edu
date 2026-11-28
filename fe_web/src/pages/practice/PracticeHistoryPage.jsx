import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';

function formatDate(dt) {
  if (!dt) return '';
  try {
    const d = new Date(dt);
    return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return String(dt);
  }
}

export default function PracticeHistoryPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState([]);

  useEffect(() => {
    let mounted = true;
    const loadHistory = async () => {
      try {
        const res = await api.get('/api/web/practice/history');
        if (mounted && res.data?.success) {
          setResults(res.data.results || []);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải lịch sử nộp bài thực hành.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadHistory();
    return () => { mounted = false; };
  }, []);

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 24, minHeight: '80vh' }}>
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0c4a6e', margin: 0 }}>
              <i className="fa-solid fa-file-circle-check" style={{ color: '#0ea5e9', marginRight: 8 }} />
              Lịch sử bài thực hành &amp; Chấm tự động
            </h1>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/courses" className="btn btn-outline" style={{ background: '#fff', borderRadius: 10, fontSize: 13.5, padding: '8px 14px' }}>
                <i className="fa-solid fa-graduation-cap" /> Khóa học của tôi
              </Link>
              <Link to="/practice" className="btn btn-primary" style={{ borderRadius: 10, fontSize: 13.5, padding: '8px 14px' }}>
                <i className="fa-solid fa-trophy" /> Luyện tập &amp; Thi thử
              </Link>
            </div>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28 }} />
            </div>
          ) : results.length === 0 ? (
            <div className="empty-placeholder" style={{ padding: '64px 20px', textAlign: 'center', background: '#fff', borderRadius: 16, border: '1.5px dashed var(--line, #dbeafe)' }}>
              <div style={{ fontSize: 48, marginBottom: 14, color: '#0284c7' }}><i className="fa-solid fa-file-lines" /></div>
              <h3 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px' }}>Bạn chưa nộp bài thực hành nào</h3>
              <p style={{ fontSize: 14.5, color: 'var(--muted)', maxWidth: 500, margin: '0 auto 20px' }}>
                Hãy vào các bài học có bài tập thực hành (Word, Excel, PowerPoint) để tải đề và nộp bài thẩm định tự động nhé!
              </p>
              <Link to="/courses" className="btn btn-primary">Khám phá các khóa học <i className="fa-solid fa-arrow-right" /></Link>
            </div>
          ) : (
            results.map((r) => (
              <div
                key={r.id}
                style={{
                  background: '#fff',
                  border: '1px solid #dbeafe',
                  borderRadius: 14,
                  padding: '20px 24px',
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 16,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                }}
              >
                <div style={{ display: 'flex', gap: 16, alignItems: 'center', flex: 1, minWidth: 280 }}>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 800,
                      padding: '8px 16px',
                      borderRadius: 12,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      flexShrink: 0,
                      background: r.isPassed ? '#f0f7ff' : '#fef2f2',
                      color: r.isPassed ? '#0ea5e9' : '#dc2626',
                      border: `1.5px solid ${r.isPassed ? '#bae6fd' : '#fecaca'}`,
                    }}
                  >
                    <span>{Number(r.score || 0).toFixed(1)}</span>
                    <small style={{ fontSize: 12, fontWeight: 600 }}>/10</small>
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span
                        className="badge"
                        style={{
                          background: r.isPassed ? '#f0f7ff' : '#fef2f2',
                          color: r.isPassed ? '#0369a1' : '#991b1b',
                          fontWeight: 700,
                          fontSize: 12,
                          padding: '3px 8px',
                          borderRadius: 6,
                        }}
                      >
                        {r.isPassed ? <><i className="fa-solid fa-check" /> ĐẠT YÊU CẦU</> : <><i className="fa-solid fa-xmark" /> CHƯA ĐẠT</>}
                      </span>
                      <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{formatDate(r.gradedAt)}</span>
                    </div>

                    <h3 style={{ margin: '0 0 6px', fontSize: 16.5, fontWeight: 700, color: 'var(--ink)' }}>
                      {r.lessonTitle || 'Bài thực hành Tin học văn phòng'}
                    </h3>
                    <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.4 }}>
                      {r.summary || 'Đã hoàn tất chấm điểm tự động theo Rubric.'}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  {r.courseId && r.lessonId && (
                    <Link to={`/courses/lesson?courseId=${r.courseId}&lessonId=${r.lessonId}`} className="btn btn-outline" style={{ fontSize: 13 }}>
                      <i className="fa-solid fa-arrow-up-right-from-square" /> Vào bài học
                    </Link>
                  )}
                  <Link to={`/practice/result/${r.id}`} className="btn btn-primary" style={{ fontSize: 13, fontWeight: 700 }}>
                    <i className="fa-solid fa-chart-simple" /> Xem bảng Rubric <i className="fa-solid fa-arrow-right" />
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </MainLayout>
  );
}
