import React, { useCallback, useEffect, useState } from 'react';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import '../learningpath/LearningPath.css';

export default function InstructorMistakesPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [courseId, setCourseId] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [recForm, setRecForm] = useState({ title: '', reason: '', lessonId: '', practiceTaskId: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/mistakes/instructor/overview', {
        params: { courseId: courseId || undefined, classroomId: classroomId || undefined },
      });
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải phân tích lỗi sai.');
    } finally {
      setLoading(false);
    }
  }, [courseId, classroomId, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openStudent = async (studentId) => {
    try {
      const res = await api.get(`/api/mistakes/instructor/students/${studentId}`);
      setSelectedStudent(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xem lỗi sai học viên.');
    }
  };

  const handleRecommend = async (e) => {
    e.preventDefault();
    if (!selectedStudent?.student?.id) return;
    try {
      await api.post(`/api/mistakes/instructor/students/${selectedStudent.student.id}/recommend`, recForm);
      toast.success('Đã gửi đề xuất khắc phục cho học viên.');
      setRecForm({ title: '', reason: '', lessonId: '', practiceTaskId: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi đề xuất.');
    }
  };

  return (
    <InstructorLayout title="Phân tích lỗi sai học viên">
      <div className="lp-card" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <select className="lp-form-control" style={{ maxWidth: 260 }} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">Tất cả khóa học phụ trách</option>
          {(data?.courses || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <select className="lp-form-control" style={{ maxWidth: 260 }} value={classroomId} onChange={(e) => setClassroomId(e.target.value)}>
          <option value="">Tất cả lớp học phụ trách</option>
          {(data?.classrooms || []).map((cl) => <option key={cl.id} value={cl.id}>{cl.title}</option>)}
        </select>
      </div>

      {loading || !data ? (
        <div className="lp-card">Đang tải dữ liệu...</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 14, marginBottom: 18 }}>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Tổng học viên</div>
              <div style={{ fontSize: 26, fontWeight: 800 }}>{data.totalStudents}</div>
            </div>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Tổng lượt lỗi</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#1d6fb8' }}>{data.totalMistakeOccurrences}</div>
            </div>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Tỷ lệ đã khắc phục</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#16a34a' }}>{data.resolvedRate}%</div>
            </div>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Tỷ lệ tái diễn</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#dc2626' }}>{data.reopenRate}%</div>
            </div>
          </div>

          <div className="lp-grid-2">
            <div className="lp-card">
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Học viên thuộc phạm vi phụ trách</h3>
              <div style={{ display: 'grid', gap: 8 }}>
                {(data.students || []).map((st) => (
                  <div key={st.studentId} className="lp-item-row" style={{ cursor: 'pointer' }} onClick={() => openStudent(st.studentId)}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{st.fullName}</div>
                      <div style={{ fontSize: 12.5, color: '#64748b' }}>
                        Chưa khắc phục: {st.unresolvedCount} · Đã khắc phục: {st.resolvedCount}
                      </div>
                    </div>
                    <span className="lp-badge lp-badge-orange">{st.totalMistakeGroups} nhóm lỗi</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lp-card">
              {!selectedStudent ? (
                <div style={{ color: '#64748b', fontSize: 14 }}>Chọn một học viên để xem chi tiết lỗi và gửi đề xuất bài học bổ sung.</div>
              ) : (
                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 800 }}>{selectedStudent.student.fullName}</h3>
                  <div style={{ display: 'grid', gap: 6, maxHeight: 220, overflowY: 'auto', marginBottom: 14 }}>
                    {(selectedStudent.mistakes || []).map((m) => (
                      <div key={m.id} className="lp-item-row">
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{m.title} ({m.occurrenceCount} lần)</span>
                        <span className="lp-badge lp-badge-slate">{m.status}</span>
                      </div>
                    ))}
                  </div>
                  <h4 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>Giao bài luyện tập / bài giảng khắc phục</h4>
                  <form onSubmit={handleRecommend} style={{ display: 'grid', gap: 8 }}>
                    <input required className="lp-form-control" placeholder="Tiêu đề..." value={recForm.title} onChange={(e) => setRecForm({ ...recForm, title: e.target.value })} />
                    <textarea required rows={2} className="lp-form-control" placeholder="Hướng dẫn ôn tập..." value={recForm.reason} onChange={(e) => setRecForm({ ...recForm, reason: e.target.value })} />
                    <button type="submit" className="btn btn-primary btn-sm">Gửi đề xuất</button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </InstructorLayout>
  );
}
