import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';

function formatDate(dt) {
  if (!dt) return '';
  try {
    return new Date(dt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return String(dt);
  }
}

export default function ExamHistoryPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await api.get('/api/web/exam/history');
        if (mounted && res.data?.success) {
          setHistory(res.data.history || []);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải lịch sử thi thử.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  const passedCount = history.filter((h) => h.isPassed).length;
  const passRate = history.length > 0 ? Math.round((passedCount * 100) / history.length) : 0;

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 24, minHeight: '80vh' }}>
        <div className="container">
          <div style={{ marginBottom: 20 }}>
            <Link to="/practice" className="btn btn-outline" style={{ background: '#fff', color: 'var(--ink)', borderRadius: 10, fontSize: 13.5, padding: '8px 14px', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-arrow-left" /> Quay lại Luyện tập &amp; Thi thử
            </Link>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28 }} />
            </div>
          ) : history.length === 0 ? (
            <div className="empty-placeholder" style={{ padding: '72px 20px', textAlign: 'center', background: '#fff', borderRadius: 16, border: '1px dashed var(--line, #e5e7eb)' }}>
            <div className="empty-placeholder" style={{ padding: '72px 20px', textAlign: 'center', background: '#fff', borderRadius: 16, border: '1.5px dashed var(--line, #e5e7eb)' }}>
              <div style={{ fontSize: 52, marginBottom: 16, color: '#4a9dec' }}><i className="fa-solid fa-scroll" /></div>
              <h3 style={{ fontSize: 24, fontWeight: 800, color: '#111111', margin: '0 0 10px' }}>Trống - Chưa có lịch sử thi thử</h3>
              <p style={{ fontSize: 15, color: '#527a9a', maxWidth: 520, margin: '0 auto 24px', lineHeight: 1.6 }}>
                Bạn chưa tham gia bài thi thử hoặc bài luyện tập trắc nghiệm nào trên hệ thống TechEdu.
              </p>
              <Link to="/practice" className="btn btn-primary" style={{ padding: '12px 28px', fontWeight: 700, fontSize: 15 }}>
                <i className="fa-solid fa-play" style={{ marginRight: 6 }} /> Vào thi ngay <i className="fa-solid fa-arrow-right" />
              </Link>
            </div>
            </div>
          ) : (
            <>
              {/* Stats Summary */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 24 }}>
                <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: '#eff6ff', color: '#111111', display: 'grid', placeItems: 'center', fontSize: 20 }}>
                    <i className="fa-solid fa-list-check" />
                  </div>
                  <div>
                    <small style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600, display: 'block' }}>Tổng lượt làm bài</small>
                    <b style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>{history.length}</b>
                  </div>
                </div>

                <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: '#f0f7ff', color: '#7cc4fa', display: 'grid', placeItems: 'center', fontSize: 20 }}>
                    <i className="fa-solid fa-trophy" />
                  </div>
                  <div>
                    <small style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600, display: 'block' }}>Bài thi ĐẠT (Pass)</small>
                    <b style={{ fontSize: 20, fontWeight: 800, color: '#4a9dec' }}>{passedCount}</b>
                  </div>
                </div>

                <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: '#fef3c7', color: '#d97706', display: 'grid', placeItems: 'center', fontSize: 20 }}>
                    <i className="fa-solid fa-star" />
                  </div>
                  <div>
                    <small style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600, display: 'block' }}>Tỷ lệ ĐẠT</small>
                    <b style={{ fontSize: 20, fontWeight: 800, color: '#d97706' }}>{passRate}%</b>
                  </div>
                </div>
              </div>

              <h3 style={{ fontSize: 18, fontWeight: 800, color: 'var(--ink)', margin: '0 0 16px' }}>
                <i className="fa-solid fa-clock-rotate-left" style={{ color: 'var(--primary)', marginRight: 8 }} />
                Lịch sử lượt thi đã hoàn thành ({history.length})
              </h3>

              {history.map((item) => (
                <div
                  key={item.id}
                  style={{
                    background: '#fff',
                    border: '1px solid #e5e7eb',
                    borderRadius: 14,
                    padding: '20px 24px',
                    marginBottom: 16,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 16,
                    boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 280 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                      <span
                        style={{
                          background: item.isPassed ? '#e0effe' : '#fef2f2',
                          color: item.isPassed ? '#2b84d8' : '#991b1b',
                          fontSize: 12,
                          fontWeight: 800,
                          padding: '4px 10px',
                          borderRadius: 6,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <i className={`fa-solid ${item.isPassed ? 'fa-circle-check' : 'fa-circle-xmark'}`} />
                        {item.isPassed ? 'ĐẠT (PASS)' : 'KHÔNG ĐẠT'}
                      </span>
                      {item.completedAt && (
                        <span style={{ fontSize: 13, color: 'var(--muted)' }}>
                          <i className="fa-regular fa-clock" /> {formatDate(item.completedAt)}
                        </span>
                      )}
                    </div>

                    <h4 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 700, color: 'var(--ink)' }}>
                      {item.examTitle || 'Bài kiểm tra trắc nghiệm'}
                    </h4>

                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13.5, color: '#2b5b7c' }}>
                      <span>Số câu đúng: <strong style={{ color: '#4a9dec' }}>{item.correctAnswers}/{item.totalQuestions}</strong> câu</span>
                      <span>Điểm đạt được: <strong style={{ fontSize: 15, color: 'var(--primary)' }}>{item.score}%</strong></span>
                      <span>Yêu cầu Đạt: <strong>{item.passMark || 70}%</strong></span>
                    </div>
                  </div>

                  <Link to={`/mock-exam/result/${item.id}`} className="btn btn-outline" style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                    Xem chi tiết đáp án <i className="fa-solid fa-arrow-right" />
                  </Link>
                </div>
              ))}
            </>
          )}
        </div>
      </main>
    </MainLayout>
  );
}
