import React, { useCallback, useEffect, useState } from 'react';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import './LearningPath.css';

export default function InstructorLearningPathsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('students');
  const [students, setStudents] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  const [suggestForm, setSuggestForm] = useState({ title: '', reason: '', suggestedLessonId: '', suggestedPracticeTaskId: '' });
  const [tplForm, setTplForm] = useState({ title: '', description: '', goalType: 'TIN_HOC_CO_BAN', targetLevel: 'BEGINNER', stagesJson: '[]' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, tRes] = await Promise.all([
        api.get('/api/learning-paths/instructor/students'),
        api.get('/api/learning-paths/templates'),
      ]);
      setStudents(sRes.data?.students || []);
      setTemplates(tRes.data?.templates || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải dữ liệu lộ trình học viên.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openStudentDetail = async (studentId) => {
    try {
      const res = await api.get(`/api/learning-paths/instructor/students/${studentId}`);
      setSelectedDetail(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xem chi tiết học viên.');
    }
  };

  const handleSuggest = async (e) => {
    e.preventDefault();
    if (!selectedDetail?.student?.id) return;
    try {
      await api.post(`/api/learning-paths/instructor/students/${selectedDetail.student.id}/recommend`, {
        title: suggestForm.title,
        reason: suggestForm.reason,
        suggestedLessonId: suggestForm.suggestedLessonId || null,
        suggestedPracticeTaskId: suggestForm.suggestedPracticeTaskId || null,
      });
      toast.success('Đã gửi đề xuất bài học bổ sung cho học viên.');
      setSuggestForm({ title: '', reason: '', suggestedLessonId: '', suggestedPracticeTaskId: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi đề xuất.');
    }
  };

  const handleCreateTemplate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/learning-paths/templates', tplForm);
      toast.success('Đã lưu lộ trình mẫu mới.');
      setTplForm({ title: '', description: '', goalType: 'TIN_HOC_CO_BAN', targetLevel: 'BEGINNER', stagesJson: '[]' });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tạo lộ trình mẫu.');
    }
  };

  return (
    <InstructorLayout title="Lộ trình học tập học viên">
      <div style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
        <button type="button" className={`btn ${tab === 'students' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('students')}>
          Học viên phụ trách ({students.length})
        </button>
        <button type="button" className={`btn ${tab === 'templates' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('templates')}>
          Lộ trình mẫu ({templates.length})
        </button>
      </div>

      {loading ? (
        <div className="lp-card">Đang tải dữ liệu...</div>
      ) : tab === 'students' ? (
        <div className="lp-grid-2">
          <div className="lp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Tiến độ lộ trình học viên thuộc phạm vi phụ trách</h3>
            {students.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: 14 }}>Chưa có học viên nào đăng ký khóa học hoặc lớp học của bạn.</div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {students.map((st) => (
                  <div key={st.studentId} className="lp-item-row" style={{ cursor: 'pointer' }} onClick={() => openStudentDetail(st.studentId)}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{st.fullName}</div>
                      <div style={{ fontSize: 12.5, color: '#64748b' }}>
                        {st.hasPath ? `${st.pathTitle} · ${st.completedStages || 0}/${st.totalStages || 0} chặng` : 'Chưa tạo lộ trình'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      {st.hasPath && <span className="lp-badge lp-badge-orange">{Number(st.progressPercent || 0).toFixed(0)}%</span>}
                      <button type="button" className="btn btn-outline btn-sm">Chi tiết</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lp-card">
            {!selectedDetail ? (
              <div style={{ color: '#64748b', fontSize: 14 }}>Chọn một học viên bên trái để xem nội dung chưa hoàn thành và đề xuất bài học bổ sung.</div>
            ) : (
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 800 }}>{selectedDetail.student.fullName}</h3>
                <div style={{ fontSize: 13, color: '#64748b', marginBottom: 14 }}>{selectedDetail.student.email}</div>

                <h4 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>
                  Nội dung chưa hoàn thành ({(selectedDetail.incompleteItems || []).length})
                </h4>
                <div style={{ display: 'grid', gap: 6, maxHeight: 220, overflowY: 'auto', marginBottom: 16 }}>
                  {(selectedDetail.incompleteItems || []).map((it) => (
                    <div key={it.id} style={{ padding: '8px 10px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13 }}>
                      <strong>{it.title}</strong> ({it.itemType})
                    </div>
                  ))}
                </div>

                <h4 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>Đề xuất bài học bổ sung</h4>
                <form onSubmit={handleSuggest} style={{ display: 'grid', gap: 10 }}>
                  <input required className="lp-form-control" placeholder="Tiêu đề đề xuất..." value={suggestForm.title} onChange={(e) => setSuggestForm({ ...suggestForm, title: e.target.value })} />
                  <textarea required rows={2} className="lp-form-control" placeholder="Lý do đề xuất ôn tập..." value={suggestForm.reason} onChange={(e) => setSuggestForm({ ...suggestForm, reason: e.target.value })} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input type="number" className="lp-form-control" placeholder="ID Bài giảng (tùy chọn)" value={suggestForm.suggestedLessonId} onChange={(e) => setSuggestForm({ ...suggestForm, suggestedLessonId: e.target.value })} />
                    <input type="number" className="lp-form-control" placeholder="ID Bài thực hành (tùy chọn)" value={suggestForm.suggestedPracticeTaskId} onChange={(e) => setSuggestForm({ ...suggestForm, suggestedPracticeTaskId: e.target.value })} />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">Gửi đề xuất cho học viên</button>
                </form>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="lp-grid-2">
          <div className="lp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Danh sách lộ trình mẫu</h3>
            <div style={{ display: 'grid', gap: 10 }}>
              {templates.map((t) => (
                <div key={t.id} className="lp-item-row">
                  <div>
                    <div style={{ fontWeight: 700 }}>{t.title}</div>
                    <div style={{ fontSize: 12.5, color: '#64748b' }}>{t.goalType} · {t.targetLevel}</div>
                  </div>
                  <span className={`lp-badge ${t.isActive ? 'lp-badge-green' : 'lp-badge-slate'}`}>{t.isActive ? 'Đang bật' : 'Ẩn'}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="lp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Tạo lộ trình mẫu mới</h3>
            <form onSubmit={handleCreateTemplate} style={{ display: 'grid', gap: 10 }}>
              <input required className="lp-form-control" placeholder="Tên lộ trình mẫu" value={tplForm.title} onChange={(e) => setTplForm({ ...tplForm, title: e.target.value })} />
              <textarea rows={2} className="lp-form-control" placeholder="Mô tả" value={tplForm.description} onChange={(e) => setTplForm({ ...tplForm, description: e.target.value })} />
              <select className="lp-form-control" value={tplForm.goalType} onChange={(e) => setTplForm({ ...tplForm, goalType: e.target.value })}>
                <option value="TIN_HOC_CO_BAN">Tin học cơ bản</option>
                <option value="TIN_HOC_NANG_CAO">Tin học nâng cao</option>
                <option value="PYTHON">Lập trình Python</option>
                <option value="JAVA">Lập trình Java</option>
                <option value="SKILL_IMPROVEMENT">Cải thiện kỹ năng</option>
              </select>
              <button type="submit" className="btn btn-primary btn-sm">Tạo lộ trình mẫu</button>
            </form>
          </div>
        </div>
      )}
    </InstructorLayout>
  );
}
