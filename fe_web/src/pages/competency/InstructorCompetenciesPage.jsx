import React, { useCallback, useEffect, useState } from 'react';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import '../learningpath/LearningPath.css';

export default function InstructorCompetenciesPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [courseId, setCourseId] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [groupCode, setGroupCode] = useState('TIN_HOC_CO_BAN');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [recForm, setRecForm] = useState({ competencyId: '', title: '', reason: '', lessonId: '', practiceTaskId: '' });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/competencies/instructor/overview', {
        params: {
          courseId: courseId || undefined,
          classroomId: classroomId || undefined,
          groupCode,
        },
      });
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải năng lực học viên.');
    } finally {
      setLoading(false);
    }
  }, [courseId, classroomId, groupCode, toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openStudent = async (studentId) => {
    try {
      const res = await api.get(`/api/competencies/instructor/students/${studentId}`, { params: { groupCode } });
      setSelectedStudent(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xem hồ sơ học viên.');
    }
  };

  const handleRecommend = async (e) => {
    e.preventDefault();
    if (!selectedStudent?.student?.id) return;
    try {
      await api.post(`/api/competencies/instructor/students/${selectedStudent.student.id}/recommend`, recForm);
      toast.success('Đã gửi đề xuất học liệu cho học viên.');
      setRecForm({ competencyId: '', title: '', reason: '', lessonId: '', practiceTaskId: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi đề xuất.');
    }
  };

  const handleExportExcel = async () => {
    try {
      const res = await api.get('/api/competencies/instructor/export', {
        params: { courseId: courseId || undefined, classroomId: classroomId || undefined, groupCode },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bao-cao-nang-luc.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Không thể xuất báo cáo Excel.');
    }
  };

  return (
    <InstructorLayout title="Năng lực học viên">
      <div className="lp-card" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="lp-form-control" style={{ maxWidth: 220 }} value={groupCode} onChange={(e) => setGroupCode(e.target.value)}>
          {(data?.groups || []).map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
        </select>
        <select className="lp-form-control" style={{ maxWidth: 240 }} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">Tất cả khóa học phụ trách</option>
          {(data?.courses || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <select className="lp-form-control" style={{ maxWidth: 240 }} value={classroomId} onChange={(e) => setClassroomId(e.target.value)}>
          <option value="">Tất cả lớp học phụ trách</option>
          {(data?.classrooms || []).map((cl) => <option key={cl.id} value={cl.id}>{cl.title}</option>)}
        </select>
        <button type="button" className="btn btn-primary btn-sm" onClick={handleExportExcel}>
          <i className="fa-solid fa-file-excel" /> Xuất Excel
        </button>
      </div>

      {loading || !data ? (
        <div className="lp-card">Đang tải thống kê năng lực...</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 18 }}>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Tổng số học viên</div>
              <div style={{ fontSize: 26, fontWeight: 800 }}>{data.totalStudents}</div>
            </div>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Điểm năng lực TB</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#f97316' }}>
                {data.averageScore != null ? `${data.averageScore}/10` : 'Chưa có'}
              </div>
            </div>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Đã được đánh giá</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#16a34a' }}>{data.assessedStudents}</div>
            </div>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Cần hỗ trợ</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#dc2626' }}>{data.needSupportStudents}</div>
            </div>
          </div>

          <div className="lp-grid-2">
            <div className="lp-card">
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Danh sách học viên ({(data.students || []).length})</h3>
              <div style={{ display: 'grid', gap: 8 }}>
                {(data.students || []).map((st) => (
                  <div key={st.studentId} className="lp-item-row" style={{ cursor: 'pointer' }} onClick={() => openStudent(st.studentId)}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{st.fullName}</div>
                      <div style={{ fontSize: 12.5, color: '#64748b' }}>
                        Đã đánh giá: {st.assessedSkillsCount} · Cần hỗ trợ: {st.needsImprovementCount}
                      </div>
                    </div>
                    <span className="lp-badge lp-badge-orange">
                      {st.overallScore != null ? `${st.overallScore}/10` : 'Chưa đánh giá'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lp-card">
              {!selectedStudent ? (
                <div style={{ color: '#64748b', fontSize: 14 }}>Chọn một học viên bên trái để xem hồ sơ năng lực chi tiết và gửi đề xuất bài học.</div>
              ) : (
                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 800 }}>{selectedStudent.student.fullName}</h3>
                  <div style={{ display: 'grid', gap: 6, marginBottom: 14 }}>
                    {(selectedStudent.skills || []).map((sk) => (
                      <div key={sk.competencyId} className="lp-item-row">
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{sk.name}</span>
                        <span className="lp-badge lp-badge-slate">{sk.score != null ? `${sk.score}/10` : 'Chưa đánh giá'}</span>
                      </div>
                    ))}
                  </div>

                  <h4 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>Đề xuất bài học / luyện tập</h4>
                  <form onSubmit={handleRecommend} style={{ display: 'grid', gap: 8 }}>
                    <input required className="lp-form-control" placeholder="Tiêu đề đề xuất..." value={recForm.title} onChange={(e) => setRecForm({ ...recForm, title: e.target.value })} />
                    <textarea required rows={2} className="lp-form-control" placeholder="Lý do đề xuất..." value={recForm.reason} onChange={(e) => setRecForm({ ...recForm, reason: e.target.value })} />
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
