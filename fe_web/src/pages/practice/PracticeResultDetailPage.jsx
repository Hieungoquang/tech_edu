import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';

function formatDate(dt) {
  if (!dt) return '';
  try {
    return new Date(dt).toLocaleString('vi-VN');
  } catch {
    return String(dt);
  }
}

export default function PracticeResultDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  useEffect(() => {
    let mounted = true;
    const loadDetail = async () => {
      try {
        const res = await api.get(`/api/web/practice/result/${id}`);
        if (mounted && res.data?.success) {
          setData(res.data);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải chi tiết kết quả thực hành.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadDetail();
    return () => { mounted = false; };
  }, [id]);

  const askAi = (detail) => {
    if (typeof window.explainQuestionWithAi === 'function') {
      window.explainQuestionWithAi(
        `Tiêu chí: ${detail.criteriaName}`,
        `Thực tế bài làm: ${detail.actualValue || 'Chưa đạt'}`,
        `Yêu cầu chuẩn: ${detail.expectedValue || 'Chuẩn'}. Nhận xét: ${detail.feedbackMessage || ''}`,
        'Thực hành Office'
      );
    } else {
      toast.info('Mở trợ lý AI ở góc dưới bên phải để hỏi cách sửa lỗi tiêu chí này.');
    }
  };

  const result = data?.result;
  const details = data?.details || [];
  const submission = data?.submission;
  const lesson = data?.lesson;

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 32, minHeight: '80vh' }}>
        <div className="container" style={{ maxWidth: 960 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28 }} />
            </div>
          ) : !result ? (
            <div className="card" style={{ padding: 40, textAlign: 'center' }}>
              <h3>Không tìm thấy kết quả thực hành</h3>
              <Link to="/practice/history" className="btn btn-primary">Quay lại Lịch sử</Link>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: 'var(--muted)' }}>
                <Link to="/practice/history" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}>
                  <i className="fa-solid fa-arrow-left" /> Quay lại lịch sử
                </Link>
                <span>/</span>
                <span>{lesson?.title || 'Kết quả thực hành'}</span>
              </div>

              {/* Hero Card */}
              <div
                style={{
                  background: '#fff',
                  borderRadius: 16,
                  padding: 32,
                  border: '1px solid #e5e7eb',
                  borderLeft: `6px solid ${result.isPassed ? '#7cc4fa' : '#ef4444'}`,
                  boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
                  marginBottom: 24,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 20,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '4px 10px',
                        borderRadius: 20,
                        fontSize: 12,
                        fontWeight: 700,
                        background: result.isPassed ? '#e0effe' : '#fee2e2',
                        color: result.isPassed ? '#2b84d8' : '#b91c1c',
                        border: `1px solid ${result.isPassed ? '#e5e7eb' : '#fca5a5'}`,
                      }}
                    >
                      {result.isPassed ? (
                        <><i className="fa-solid fa-check" /> ĐẠT CHỨNG CHỈ / YÊU CẦU</>
                      ) : (
                        <><i className="fa-solid fa-xmark" /> CHƯA ĐẠT (CẦN TỐI THIỂU 7.0)</>
                      )}
                    </span>
                    <span style={{ fontSize: 13, color: 'var(--muted)' }}>{formatDate(result.gradedAt)}</span>
                  </div>

                  <h1 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>
                    {lesson?.title || 'Báo Cáo Thẩm Định Tự Động'}
                  </h1>

                  <p style={{ margin: 0, fontSize: 14.5, color: '#2b5b7c', maxWidth: 600, lineHeight: 1.5 }}>
                    {result.summary}
                  </p>

                  <div style={{ marginTop: 14, display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, color: '#527a9a' }}>
                    {submission && (
                      <>
                        <span><i className="fa-solid fa-file-lines" style={{ color: 'var(--primary)' }} /> File nộp: <strong>{submission.originalFileName}</strong></span>
                        <span><i className="fa-solid fa-tag" /> Định dạng: <strong>{submission.fileType}</strong></span>
                      </>
                    )}
                    <span><i className="fa-solid fa-gears" style={{ color: '#4a9dec' }} /> Engine: <strong>Apache POI Rule-based Grader</strong></span>
                  </div>
                </div>

                <div style={{ textAlign: 'center', background: '#f0f7ff', padding: '20px 28px', borderRadius: 16, border: '1px solid #e5e7eb', minWidth: 140 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 4 }}>Tổng Điểm</div>
                  <div style={{ fontSize: 38, fontWeight: 900, lineHeight: 1, color: result.isPassed ? '#4a9dec' : '#dc2626' }}>
                    {Number(result.score || 0).toFixed(1)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600, marginTop: 4 }}>trên thang 10.0</div>
                </div>
              </div>

              {/* Rubric Table */}
              <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <i className="fa-solid fa-list-check" style={{ color: 'var(--primary)' }} />
                  Bảng Chi Tiết Kết Quả Đánh Giá Từng Tiêu Chí (Rubric)
                </h2>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>Tổng cộng: {details.length} tiêu chí</span>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', borderRadius: 12, overflow: 'hidden', border: '1px solid #e5e7eb', marginBottom: 24 }}>
                  <thead>
                    <tr style={{ background: '#f0f7ff', color: '#1e4e68', fontSize: 13.5 }}>
                      <th style={{ padding: '14px 12px', textAlign: 'center', width: 50 }}>STT</th>
                      <th style={{ padding: '14px 12px', textAlign: 'left' }}>Tiêu chí chấm</th>
                      <th style={{ padding: '14px 12px', textAlign: 'left' }}>Yêu cầu chuẩn</th>
                      <th style={{ padding: '14px 12px', textAlign: 'left' }}>Thực tế bài làm</th>
                      <th style={{ padding: '14px 12px', textAlign: 'center' }}>Trạng thái</th>
                      <th style={{ padding: '14px 12px', textAlign: 'center' }}>Điểm</th>
                      <th style={{ padding: '14px 12px', textAlign: 'left' }}>Nhận xét &amp; Lỗi phát hiện</th>
                    </tr>
                  </thead>
                  <tbody>
                    {details.map((d, idx) => (
                      <tr key={d.id || idx} style={{ borderBottom: '1px solid #edf6ff', fontSize: 13.5, color: '#111111' }}>
                        <td style={{ padding: '14px 12px', textAlign: 'center', fontWeight: 600, color: 'var(--muted)' }}>{idx + 1}</td>
                        <td style={{ padding: '14px 12px' }}><strong>{d.criteriaName}</strong></td>
                        <td style={{ padding: '14px 12px' }}>
                          <span style={{ fontFamily: 'monospace', background: '#edf6ff', padding: '2px 6px', borderRadius: 4, fontSize: 12.5 }}>
                            {d.expectedValue || 'Có'}
                          </span>
                        </td>
                        <td style={{ padding: '14px 12px' }}>{d.actualValue || 'Chưa nhận diện'}</td>
                        <td style={{ padding: '14px 12px', textAlign: 'center' }}>
                          <span
                            style={{
                              padding: '4px 10px',
                              borderRadius: 20,
                              fontSize: 12,
                              fontWeight: 700,
                              background: d.isPassed ? '#e0effe' : '#fee2e2',
                              color: d.isPassed ? '#2b84d8' : '#b91c1c',
                            }}
                          >
                            {d.isPassed ? (
                              <><i className="fa-solid fa-check" /> Đạt</>
                            ) : (
                              <><i className="fa-solid fa-xmark" /> Không đạt</>
                            )}
                          </span>
                        </td>
                        <td style={{ padding: '14px 12px', textAlign: 'center', fontWeight: 700, color: d.isPassed ? '#4a9dec' : '#dc2626' }}>
                          {Number(d.scoreEarned || 0).toFixed(1)}/{Number(d.maxScore || 0).toFixed(1)}
                        </td>
                        <td style={{ padding: '14px 12px', fontSize: 13 }}>
                          <div>{d.feedbackMessage}</div>
                          {!d.isPassed && (
                            <button
                              type="button"
                              onClick={() => askAi(d)}
                              style={{
                                marginTop: 6,
                                background: '#f0f7ff',
                                color: '#4a9dec',
                                border: '1px solid #bae0fd',
                                padding: '4px 10px',
                                borderRadius: 6,
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                              }}
                            >
                              <i className="fa-solid fa-wand-magic-sparkles" /> Nhờ AI chỉ cách sửa lỗi
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                <Link to="/practice/history" className="btn btn-outline" style={{ fontWeight: 600 }}>
                  <i className="fa-solid fa-arrow-left" /> Quay lại Lịch sử
                </Link>
                {lesson && (
                  <Link to={`/courses/lesson?courseId=${lesson.courseId}&lessonId=${lesson.id}`} className="btn btn-primary" style={{ fontWeight: 700 }}>
                    <i className="fa-solid fa-rotate-right" /> Làm lại / Vào bài học <i className="fa-solid fa-arrow-right" />
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </main>
    </MainLayout>
  );
}
