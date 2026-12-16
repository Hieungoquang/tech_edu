import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import AdminLayout from '../../layouts/AdminLayout';
import InstructorLayout from '../../layouts/InstructorLayout';
import { formatScore10 } from '../../utils/scoreFormat';

export default function CertExamResultsPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [stats, setStats] = useState({ totalAttempts: 0, passedCount: 0, passRate: 0, avgScore: 0, maxScoreAchieved: 0 });

  const loadResults = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/web/certbank/exams/${id}/results`);
      setExam(res.data.exam);
      setAttempts(res.data.attempts || []);
      setStats(res.data.stats || {});
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải kết quả làm bài.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const Layout = isAdmin ? AdminLayout : InstructorLayout;

  return (
    <Layout title={exam ? `Kết quả: ${exam.title}` : 'Kết quả làm bài'}>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <Link to="/certbank/exams" style={{ color: '#4a9dec', textDecoration: 'none', fontWeight: 600 }}>
          <i className="fa-solid fa-arrow-left" /> Quay lại danh sách đề luyện tập
        </Link>
        {exam && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a
              href={`/api/web/certbank/exams/${exam.id}/results/export`}
              className="btn btn-outline btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <i className="fa-solid fa-file-csv" /> Xuất báo cáo CSV
            </a>
            <Link to={`/certbank/exams/${exam.id}/builder`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
              <i className="fa-solid fa-sliders" /> Cấu trúc đề thi
            </Link>
          </div>
        )}
      </div>

      {loading ? (
        <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>
          <i className="fa-solid fa-spinner fa-spin" /> Đang tải dữ liệu...
        </div>
      ) : (
        <>
          <h2 style={{ margin: '0 0 18px', color: '#111111' }}>
            <i className="fa-solid fa-square-poll-vertical" style={{ color: '#4a9dec', marginRight: 8 }} />
            Kết quả làm bài: {exam?.title}
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 24 }}>
            <div style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>TỔNG LƯỢT THI</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#111111', marginTop: 4 }}>{stats.totalAttempts}</div>
            </div>
            <div style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>ĐẠT YÊU CẦU</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#059669', marginTop: 4 }}>
                {stats.passedCount} <span style={{ fontSize: 14, fontWeight: 600 }}>({stats.passRate}%)</span>
              </div>
            </div>
            <div style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>ĐIỂM TRUNG BÌNH (THANG 10)</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#2b84d8', marginTop: 4 }}>{formatScore10(stats.avgScore)} / 10</div>
            </div>
            <div style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>ĐIỂM CAO NHẤT (THANG 10)</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#7c3aed', marginTop: 4 }}>{formatScore10(stats.maxScoreAchieved)} / 10</div>
            </div>
          </div>

          <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 800, textAlign: 'left', fontSize: 14 }}>
              <thead style={{ background: '#f0f7ff', borderBottom: '1px solid #e5e7eb' }}>
                <tr>
                  <th style={{ padding: '12px 16px' }}>Thí sinh</th>
                  <th style={{ padding: '12px 14px' }}>Trạng thái</th>
                  <th style={{ padding: '12px 14px' }}>Lý thuyết</th>
                  <th style={{ padding: '12px 14px' }}>Thực hành</th>
                  <th style={{ padding: '12px 14px' }}>Tổng điểm</th>
                  <th style={{ padding: '12px 14px' }}>Kết quả</th>
                  <th style={{ padding: '12px 14px' }}>Thời gian làm</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {attempts.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: 32, textAlign: 'center', color: '#64748b' }}>
                      Chưa có học viên nào làm đề thi này.
                    </td>
                  </tr>
                ) : (
                  attempts.map((a) => (
                    <tr key={a.id} style={{ borderBottom: '1px solid #edf6ff' }}>
                      <td style={{ padding: '12px 16px', fontWeight: 600 }}>{a.studentName || `HV #${a.studentId}`}</td>
                      <td style={{ padding: '12px 14px' }}>{a.statusLabel}</td>
                      <td style={{ padding: '12px 14px' }}>
                        {a.mcqMaxScore > 0 ? `${formatScore10(a.mcqScore)} / ${formatScore10(a.mcqMaxScore)} (${a.correctCount}/${a.questionCount})` : '—'}
                      </td>
                      <td style={{ padding: '12px 14px' }}>
                        {a.practicalMaxScore > 0 ? `${formatScore10(a.practicalScore)} / ${formatScore10(a.practicalMaxScore)}` : '—'}
                      </td>
                      <td style={{ padding: '12px 14px', fontWeight: 800, color: '#2b84d8' }}>
                        {formatScore10(a.totalScore)} / {formatScore10(a.maxScore || 10)}
                      </td>
                      <td style={{ padding: '12px 14px' }}>
                        {a.inProgress ? (
                          <span style={{ color: '#d97706', fontWeight: 600 }}>Đang làm</span>
                        ) : a.passed ? (
                          <span style={{ color: '#059669', fontWeight: 700 }}><i className="fa-solid fa-check-circle" /> Đạt</span>
                        ) : (
                          <span style={{ color: '#dc2626', fontWeight: 700 }}><i className="fa-solid fa-xmark-circle" /> Chưa đạt</span>
                        )}
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#527a9a' }}>{a.durationText}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <Link to={`/certbank/simulation/result/${a.id}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                          Xem bài làm
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Layout>
  );
}
