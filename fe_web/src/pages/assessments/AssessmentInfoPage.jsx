import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import './AssessmentStyles.css';

export default function AssessmentInfoPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState(null);
  const [recentAttempts, setRecentAttempts] = useState([]);
  const [confirmed, setConfirmed] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await api.get(`/api/assessments/student/${id}/info`);
        if (mounted && res.data?.success) {
          setInfo(res.data.assessment);
          setRecentAttempts(res.data.recentAttempts || []);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải thông tin bài đánh giá.');
        navigate('/assessments');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [id, navigate, toast]);

  const handleStart = async () => {
    if (!user) {
      toast.error('Vui lòng đăng nhập để bắt đầu làm bài đánh giá.');
      navigate('/auth/login');
      return;
    }
    if (!info?.inProgressAttemptId && !confirmed) {
      toast.error('Vui lòng xác nhận đã đọc quy định làm bài trước khi bắt đầu tính thời gian.');
      return;
    }
    setStarting(true);
    try {
      const res = await api.post(`/api/assessments/student/${id}/start`);
      if (res.data?.success && res.data?.attemptId) {
        navigate(`/assessments/room/${res.data.attemptId}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể bắt đầu làm bài.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <MainLayout>
      <div className="ca-container" style={{ maxWidth: 920 }}>
        <div style={{ marginBottom: 14 }}>
          <Link to="/assessments" style={{ color: '#2b84d8', fontWeight: 600, textDecoration: 'none', fontSize: 13.5 }}>
            &larr; Quay lại danh sách bài đánh giá
          </Link>
        </div>

        {loading || !info ? (
          <div className="ca-skeleton" style={{ height: 340 }} />
        ) : (
          <>
            <div className="ca-panel">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                <span className="ca-badge ca-badge-orange">{info.subjectName}</span>
                <span className="ca-badge ca-badge-slate">{info.difficultyLabel}</span>
                <span className="ca-badge ca-badge-blue">Thang điểm 10</span>
              </div>
              <h1 style={{ margin: '0 0 8px', fontSize: '1.6rem', fontWeight: 800, color: '#0f172a' }}>{info.title}</h1>
              <p style={{ margin: '0 0 18px', color: '#475569', fontSize: 14.5 }}>
                {info.description || 'Bài đánh giá năng lực chuẩn hóa, chấm điểm tự động và hỗ trợ AI phân tích năng lực sau khi hoàn thành.'}
              </p>

              <div className="ca-kpi-grid">
                <div className="ca-kpi-card">
                  <span className="ca-kpi-label"><i className="fa-solid fa-circle-question" style={{ color: '#2b84d8' }} /> Số lượng câu hỏi</span>
                  <span className="ca-kpi-value">{info.questionCount} câu</span>
                </div>
                <div className="ca-kpi-card">
                  <span className="ca-kpi-label"><i className="fa-regular fa-clock" style={{ color: '#2563eb' }} /> Thời gian làm bài</span>
                  <span className="ca-kpi-value">{info.enableTimeLimit ? `${info.durationMinutes} phút` : 'Không giới hạn'}</span>
                </div>
                <div className="ca-kpi-card">
                  <span className="ca-kpi-label"><i className="fa-solid fa-bullseye" style={{ color: '#16a34a' }} /> Thang điểm &amp; Điểm đạt</span>
                  <span className="ca-kpi-value">≥ {info.passScore} / 10</span>
                </div>
                <div className="ca-kpi-card">
                  <span className="ca-kpi-label"><i className="fa-solid fa-repeat" style={{ color: '#0d9488' }} /> Số lần thực hiện</span>
                  <span className="ca-kpi-value">
                    {info.maxAttempts > 0 ? `${info.attemptsUsed}/${info.maxAttempts}` : `${info.attemptsUsed} / ∞`}
                  </span>
                </div>
              </div>

              {/* Quy định làm bài */}
              <div style={{ background: '#f0f7ff', border: '1px solid #bae0fd', borderRadius: 12, padding: 16, marginBottom: 18 }}>
                <h4 style={{ margin: '0 0 8px', color: '#165996' }}>
                  <i className="fa-solid fa-circle-info" /> Quy định &amp; Hướng dẫn làm bài
                </h4>
                <ul style={{ margin: 0, paddingLeft: 20, color: '#334155', fontSize: 13.8, lineHeight: 1.7 }}>
                  <li>{info.instructions || 'Đọc kỹ câu hỏi và chọn đáp án chính xác nhất.'}</li>
                  <li>Thời gian làm bài được kiểm soát trực tiếp từ máy chủ và không đặt lại khi tải lại trang.</li>
                  <li>Đáp án của bạn được tự động lưu liên tục vào hệ thống; nếu mất kết nối bạn có thể vào lại để tiếp tục.</li>
                  {info.autoSubmitOnTimeout && <li>Hệ thống sẽ tự động nộp bài và chấm điểm khi hết thời gian làm bài.</li>}
                  <li>AI phân tích năng lực chỉ hoạt động sau khi bạn hoàn thành và nộp bài.</li>
                </ul>
              </div>

              {info.inProgressAttemptId ? (
                <button type="button" className="btn btn-primary" disabled={starting} onClick={handleStart} style={{ width: '100%', padding: '13px 20px', fontSize: 15, fontWeight: 700, borderRadius: 12 }}>
                  <i className="fa-solid fa-play" /> Tiếp tục bài đánh giá đang làm dở
                </button>
              ) : info.canStart ? (
                <>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 10, border: '1px solid #e2e8f0', marginBottom: 14, cursor: 'pointer', background: '#f8fafc' }}>
                    <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                    <span style={{ fontWeight: 600, fontSize: 13.8, color: '#0f172a' }}>
                      Tôi đã đọc kỹ thông tin, quy định bài đánh giá và sẵn sàng bắt đầu tính thời gian làm bài.
                    </span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!confirmed || starting}
                    onClick={handleStart}
                    style={{ width: '100%', padding: '13px 20px', fontSize: 15, fontWeight: 700, borderRadius: 12 }}
                  >
                    <i className={`fa-solid ${starting ? 'fa-spinner fa-spin' : 'fa-play'}`} /> {starting ? 'Đang khởi tạo bài đánh giá...' : 'Bắt đầu làm bài'}
                  </button>
                </>
              ) : (
                <div style={{ padding: 14, borderRadius: 10, background: '#fef2f2', color: '#b91c1c', fontWeight: 600, textAlign: 'center' }}>
                  Bạn đã sử dụng hết số lượt thực hiện cho bài đánh giá này.
                </div>
              )}
            </div>

            {recentAttempts.length > 0 && (
              <div className="ca-panel">
                <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>Kết quả gần nhất của bạn</h3>
                <div className="ca-table-wrap">
                  <table className="ca-table">
                    <thead>
                      <tr>
                        <th>Điểm (Thang 10)</th>
                        <th>Số câu đúng</th>
                        <th>Thời gian</th>
                        <th>Kết quả</th>
                        <th style={{ textAlign: 'right' }}>Chi tiết</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentAttempts.map((a) => (
                        <tr key={a.attemptId}>
                          <td><strong>{Number(a.score).toFixed(2)}</strong> / 10</td>
                          <td>{a.correctCount}/{a.questionCount}</td>
                          <td>{a.durationText}</td>
                          <td>
                            <span className={`ca-badge ${a.passed ? 'ca-badge-green' : 'ca-badge-red'}`}>
                              {a.passed ? 'Đạt' : 'Chưa đạt'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <Link to={`/assessments/result/${a.attemptId}`} className="btn btn-outline btn-sm">
                              Xem kết quả đánh giá
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}
