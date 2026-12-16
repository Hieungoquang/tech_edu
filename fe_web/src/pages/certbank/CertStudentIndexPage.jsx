import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import MainLayout from '../../layouts/MainLayout';
import { formatScore10 } from '../../utils/scoreFormat';

export default function CertStudentIndexPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState([]);
  const [exams, setExams] = useState([]);
  const [subjectId, setSubjectId] = useState(searchParams.get('subjectId') || '');
  const [keyword, setKeyword] = useState('');

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (subjectId) params.subjectId = subjectId;
      if (keyword.trim()) params.keyword = keyword.trim();
      const res = await api.get('/api/web/certbank/student/exams', { params });
      setSubjects(res.data.subjects || []);
      setExams(res.data.exams || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách đề thi thử.');
    } finally {
      setLoading(false);
    }
  }, [subjectId, keyword, toast]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const selectSubject = (id) => {
    const val = id ? String(id) : '';
    setSubjectId(val);
    if (val) setSearchParams({ subjectId: val });
    else setSearchParams({});
  };

  return (
    <MainLayout>
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '32px 20px 60px' }}>
        {/* Hero */}
        <div
          style={{
            background: 'linear-gradient(135deg, #4a9dec 0%, #2b84d8 100%)',
            borderRadius: 18,
            padding: '32px 28px',
            color: '#fff',
            marginBottom: 24,
            boxShadow: '0 10px 28px rgba(2, 132, 199, 0.18)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span style={{ display: 'inline-block', background: 'rgba(255,255,255,0.2)', padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
                LUYỆN TẬP &amp; THI THỬ TIN HỌC CƠ BẢN (THANG ĐIỂM 10)
              </span>
              <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>Phòng Luyện tập &amp; Thi thử Tin học cơ bản</h1>
              <p style={{ margin: '8px 0 0', opacity: 0.92, fontSize: 15, maxWidth: 640 }}>
                Trải nghiệm phòng thi chuẩn kết hợp Trắc nghiệm lý thuyết và Thực hành Word, Excel, PowerPoint chấm điểm tự động trên thang điểm 10.
              </p>
            </div>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm tên đề thi, chứng chỉ..."
              style={{
                minWidth: 260,
                padding: '11px 16px',
                borderRadius: 10,
                border: 'none',
                fontSize: 14,
                outline: 'none',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              }}
            />
          </div>
        </div>

        {/* Subject Tabs */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 22 }}>
          <button
            type="button"
            onClick={() => selectSubject('')}
            style={{
              padding: '9px 18px',
              borderRadius: 24,
              border: !subjectId ? '1.5px solid #4a9dec' : '1px solid #cbd5e1',
              background: !subjectId ? '#e0effe' : '#fff',
              color: !subjectId ? '#2b84d8' : '#334155',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Tất cả môn học
          </button>
          {subjects.map((s) => {
            const active = String(s.id) === String(subjectId);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => selectSubject(s.id)}
                style={{
                  padding: '9px 18px',
                  borderRadius: 24,
                  border: active ? '1.5px solid #4a9dec' : '1px solid #cbd5e1',
                  background: active ? '#e0effe' : '#fff',
                  color: active ? '#2b84d8' : '#334155',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {s.name}
              </button>
            );
          })}
        </div>

        {/* Exam Cards Grid */}
        {loading ? (
          <div style={{ padding: 60, textAlign: 'center', color: '#64748b' }}>
            <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 24 }} />
            <div style={{ marginTop: 10 }}>Đang tải danh sách đề thi...</div>
          </div>
        ) : exams.length === 0 ? (
          <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e5e7eb', padding: 48, textAlign: 'center', color: '#64748b' }}>
            Hiện chưa có đề thi nào được xuất bản trong mục này.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 18 }}>
            {exams.map((exam) => (
              <div
                key={exam.id}
                style={{
                  background: '#fff',
                  borderRadius: 14,
                  border: '1px solid #e5e7eb',
                  padding: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#2b84d8', background: '#e0effe', padding: '4px 10px', borderRadius: 20 }}>
                      {exam.subjectName}
                    </span>
                    <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>{exam.formatLabel}</span>
                  </div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: '#111111', lineHeight: 1.35 }}>
                    {exam.title}
                  </h3>
                  <div style={{ fontSize: 13, color: '#527a9a', marginBottom: 12 }}>
                    {exam.certificate}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13, color: '#334155', background: '#f8fafc', padding: 12, borderRadius: 10, marginBottom: 14 }}>
                    <div>
                      <i className="fa-regular fa-clock" style={{ color: '#2b84d8', marginRight: 6 }} />
                      {exam.enableTimeLimit === false ? 'Không giới hạn' : `${exam.durationMinutes} phút`}
                    </div>
                    <div>
                      <i className="fa-solid fa-bullseye" style={{ color: '#2b84d8', marginRight: 6 }} />
                      {exam.passScore !== null && exam.passScore !== undefined
                        ? `Điểm đạt: ${formatScore10(exam.passScore)} / 10`
                        : 'Thang điểm 10'}
                    </div>
                    {!exam.practiceOnly && (
                      <div><i className="fa-solid fa-list-check" style={{ color: '#111111', marginRight: 6 }} />{exam.questionCount} câu TN</div>
                    )}
                    {!exam.theoryOnly && (
                      <div><i className="fa-solid fa-laptop-code" style={{ color: '#7c3aed', marginRight: 6 }} />{exam.taskCount} bài TH</div>
                    )}
                  </div>
                  {exam.myBestScore !== null && exam.myBestScore !== undefined && (
                    <div style={{ fontSize: 12, fontWeight: 700, color: exam.myPassed ? '#059669' : '#d97706', marginBottom: 10 }}>
                      <i className={exam.myPassed ? 'fa-solid fa-circle-check' : 'fa-solid fa-medal'} /> Điểm cao nhất của bạn: {formatScore10(exam.myBestScore)} / 10
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {exam.inProgressAttemptId ? (
                    <Link
                      to={`/certbank/simulation/room/${exam.inProgressAttemptId}`}
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1, textAlign: 'center', textDecoration: 'none', background: '#f59e0b', borderColor: '#f59e0b' }}
                    >
                      <i className="fa-solid fa-play" /> Tiếp tục làm bài
                    </Link>
                  ) : (
                    <Link
                      to={`/certbank/simulation/exam/${exam.id}`}
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1, textAlign: 'center', textDecoration: 'none' }}
                    >
                      <i className="fa-solid fa-arrow-right" /> Xem chi tiết & Thi thử
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
