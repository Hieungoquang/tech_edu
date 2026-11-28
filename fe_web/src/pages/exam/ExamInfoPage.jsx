import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';

export default function ExamInfoPage() {
  const { id } = useParams();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [existingAttempts, setExistingAttempts] = useState(0);

  useEffect(() => {
    let mounted = true;
    const loadInfo = async () => {
      try {
        const res = await api.get(`/api/web/exam/${id}/info`);
        if (mounted && res.data?.success) {
          setExam(res.data.exam);
          setExistingAttempts(res.data.existingAttempts || 0);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải thông tin đề thi.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadInfo();
    return () => { mounted = false; };
  }, [id]);

  const limitReached = exam && exam.maxAttempts > 0 && existingAttempts >= exam.maxAttempts;

  return (
    <MainLayout>
      <main className="section" style={{ padding: '40px 0', background: '#f0f7ff', minHeight: '80vh' }}>
        <div className="container" style={{ maxWidth: 820 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28 }} />
            </div>
          ) : !exam ? (
            <div className="card" style={{ padding: 40, textAlign: 'center' }}>
              <h3>Không tìm thấy đề thi</h3>
              <Link to="/practice" className="btn btn-primary">Quay lại Luyện tập</Link>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 20, fontSize: 13.5, color: '#527a9a' }}>
                <Link to="/practice" style={{ color: '#0ea5e9', textDecoration: 'none', fontWeight: 600 }}>
                  <i className="fa-solid fa-arrow-left" style={{ marginRight: 4 }} /> Luyện tập &amp; Thi thử
                </Link>
                <span style={{ margin: '0 8px' }}>/</span>
                <span>{exam.title}</span>
              </div>

              <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #dbeafe', padding: 36, boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
                  <span style={{ background: '#f0f7ff', color: '#0369a1', border: '1px solid #dbeafe', fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 6 }}>
                    {exam.category || 'Tin học văn phòng'}
                  </span>
                  <span style={{ background: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe', fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 6 }}>
                    {exam.type || 'Đề thi thử'}
                  </span>
                </div>

                <h1 style={{ fontSize: 26, fontWeight: 800, color: '#0c4a6e', margin: '0 0 12px' }}>{exam.title}</h1>
                <p style={{ fontSize: 15, color: '#527a9a', lineHeight: 1.6, margin: '0 0 24px' }}>
                  {exam.description || 'Bài kiểm tra trắc nghiệm kiến thức và kỹ năng tin học văn phòng với thời gian bấm giờ thực tế.'}
                </p>

                {/* Specs Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, marginBottom: 28, background: '#f0f7ff', border: '1px solid #dbeafe', borderRadius: 12, padding: 18 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 10, background: '#e0f2fe', color: '#0ea5e9', display: 'grid', placeItems: 'center', fontSize: 18, flexShrink: 0 }}>
                      <i className="fa-solid fa-clock" />
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: '#527a9a', fontWeight: 600 }}>Thời gian thi</div>
                      <div style={{ fontSize: 17, fontWeight: 800, color: '#0c4a6e' }}>{exam.durationMinutes} phút</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 10, background: '#eff6ff', color: '#2563eb', display: 'grid', placeItems: 'center', fontSize: 18, flexShrink: 0 }}>
                      <i className="fa-solid fa-list-check" />
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: '#527a9a', fontWeight: 600 }}>Số lượng câu hỏi</div>
                      <div style={{ fontSize: 17, fontWeight: 800, color: '#0c4a6e' }}>{exam.totalQuestions} câu</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 10, background: '#fef3c7', color: '#d97706', display: 'grid', placeItems: 'center', fontSize: 18, flexShrink: 0 }}>
                      <i className="fa-solid fa-bullseye" />
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: '#527a9a', fontWeight: 600 }}>Điểm tối thiểu đạt</div>
                      <div style={{ fontSize: 17, fontWeight: 800, color: '#0c4a6e' }}>{exam.passMark || 70}%</div>
                    </div>
                  </div>

                  {exam.maxAttempts > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ width: 44, height: 44, borderRadius: 10, background: '#faf5ff', color: '#7c3aed', display: 'grid', placeItems: 'center', fontSize: 18, flexShrink: 0 }}>
                        <i className="fa-solid fa-rotate-left" />
                      </div>
                      <div>
                        <div style={{ fontSize: 12, color: '#527a9a', fontWeight: 600 }}>Số lần làm lại</div>
                        <div style={{ fontSize: 17, fontWeight: 800, color: '#0c4a6e' }}>
                          {existingAttempts}/{exam.maxAttempts} lần
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Rules */}
                <div style={{ background: '#f0f7ff', border: '1px solid #dbeafe', borderRadius: 12, padding: 18, marginBottom: 28 }}>
                  <div style={{ fontWeight: 700, color: '#0369a1', fontSize: 14, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <i className="fa-solid fa-circle-info" /> Quy định &amp; Lưu ý khi vào phòng thi:
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13.5, color: '#0369a1', lineHeight: 1.7 }}>
                    <li>Đồng hồ đếm ngược sẽ bắt đầu chạy ngay khi bạn bấm nút <b>"Bắt đầu làm bài thi"</b>.</li>
                    <li>Hệ thống <b>tự động lưu câu trả lời</b> (Auto-save) sau mỗi lựa chọn đáp án của bạn.</li>
                    <li>Bạn có thể bấm nút <b>"Đánh dấu xem lại"</b> (Flag) để dễ dàng quay lại rà soát các câu chưa chắc chắn.</li>
                    <li>Khi hết giờ quy định, bài thi sẽ <b>tự động được nộp</b> và hệ thống hiển thị điểm số cùng lời giải chi tiết.</li>
                  </ul>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, paddingTop: 14, borderTop: '1px solid #edf6ff' }}>
                  <Link to="/practice" className="btn btn-outline" style={{ borderRadius: 10, padding: '11px 20px', fontWeight: 600, textDecoration: 'none' }}>
                    <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} /> Quay lại danh sách
                  </Link>
                  {limitReached ? (
                    <span style={{ color: '#dc2626', fontWeight: 700, fontSize: 14 }}>
                      Bạn đã hết số lần làm bài cho phép ({exam.maxAttempts} lần).
                    </span>
                  ) : (
                    <Link
                      to={`/mock-exam/${exam.id}/room`}
                      className="btn btn-primary"
                      style={{ background: '#0ea5e9', border: 'none', borderRadius: 10, padding: '12px 28px', fontSize: 15, fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                    >
                      <span>BẮT ĐẦU LÀM BÀI THI</span>
                      <i className="fa-solid fa-arrow-right" />
                    </Link>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </MainLayout>
  );
}
