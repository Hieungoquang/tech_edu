import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import '../learningpath/LearningPath.css';

export default function AdminCompetenciesPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [newSkill, setNewSkill] = useState({ groupId: '', parentId: '', code: '', name: '', description: '' });
  const [cfg, setCfg] = useState({
    practiceWeight: '0.20',
    practicalWeight: '0.30',
    assessmentWeight: '0.50',
    minEvidences: 2,
    aggregationPolicy: 'LATEST',
    changeNote: '',
  });

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/competencies/admin/overview');
      setData(res.data);
      if (res.data?.groups?.length && !newSkill.groupId) {
        setNewSkill((p) => ({ ...p, groupId: String(res.data.groups[0].id) }));
      }
      if (res.data?.activeConfig) {
        const ac = res.data.activeConfig;
        setCfg((p) => ({
          ...p,
          practiceWeight: String(ac.practiceWeight ?? '0.20'),
          practicalWeight: String(ac.practicalWeight ?? '0.30'),
          assessmentWeight: String(ac.assessmentWeight ?? '0.50'),
          minEvidences: ac.minEvidences ?? 2,
          aggregationPolicy: ac.aggregationPolicy || 'LATEST',
        }));
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải quản lý năng lực.');
    } finally {
      setLoading(false);
    }
  }, [toast, newSkill.groupId]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const handleCreateSkill = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/competencies/admin/competencies', newSkill);
      toast.success('Đã thêm kỹ năng vào danh mục.');
      setNewSkill((p) => ({ ...p, code: '', name: '', description: '' }));
      loadAdmin();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thêm kỹ năng.');
    }
  };

  const handleToggleActive = async (c) => {
    try {
      await api.put(`/api/competencies/admin/competencies/${c.id}`, { ...c, active: !c.active });
      toast.success(c.active ? 'Đã ngừng sử dụng kỹ năng.' : 'Đã kích hoạt lại kỹ năng.');
      loadAdmin();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể cập nhật trạng thái.');
    }
  };

  const handleDeleteSkill = async (id) => {
    try {
      await api.delete(`/api/competencies/admin/competencies/${id}`);
      toast.success('Đã xóa kỹ năng.');
      loadAdmin();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa kỹ năng.');
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      await api.put('/api/competencies/admin/config', cfg);
      toast.success('Đã tạo phiên bản cấu hình trọng số mới.');
      loadAdmin();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu cấu hình.');
    }
  };

  return (
    <AdminLayout title="Quản lý Danh mục & Cấu hình Năng lực">
      {loading || !data ? (
        <div className="lp-card">Đang tải dữ liệu...</div>
      ) : (
        <div className="lp-grid-2">
          <div>
            <div className="lp-card">
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Thêm kỹ năng / kiến thức thành phần</h3>
              <form onSubmit={handleCreateSkill} style={{ display: 'grid', gap: 10 }}>
                <select className="lp-form-control" value={newSkill.groupId} onChange={(e) => setNewSkill({ ...newSkill, groupId: e.target.value })}>
                  {(data.groups || []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <select className="lp-form-control" value={newSkill.parentId} onChange={(e) => setNewSkill({ ...newSkill, parentId: e.target.value })}>
                  <option value="">-- Kỹ năng chính (SKILL) --</option>
                  {(data.competencies || []).filter((c) => !c.parentId).map((c) => (
                    <option key={c.id} value={c.id}>Thuộc kỹ năng: {c.name}</option>
                  ))}
                </select>
                <input required className="lp-form-control" placeholder="Mã kỹ năng (VD: BASIC_EXCEL_PIVOT)" value={newSkill.code} onChange={(e) => setNewSkill({ ...newSkill, code: e.target.value })} />
                <input required className="lp-form-control" placeholder="Tên kỹ năng" value={newSkill.name} onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })} />
                <button type="submit" className="btn btn-primary btn-sm">Thêm vào danh mục</button>
              </form>
            </div>

            <div className="lp-card">
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Danh mục năng lực ({(data.competencies || []).length})</h3>
              <div style={{ display: 'grid', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
                {(data.competencies || []).map((c) => (
                  <div key={c.id} className="lp-item-row">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                        {c.parentId ? '↳ ' : ''}{c.name}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>{c.code} · {c.nodeType}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleActive(c)}>
                        {c.active ? 'Ngừng' : 'Kích hoạt'}
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => handleDeleteSkill(c.id)}>
                        Xóa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="lp-card">
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>
                Cấu hình trọng số (Phiên bản v{data.activeConfig?.versionNumber || 1})
              </h3>
              <form onSubmit={handleSaveConfig} style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700 }}>Luyện tập</label>
                    <input className="lp-form-control" value={cfg.practiceWeight} onChange={(e) => setCfg({ ...cfg, practiceWeight: e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700 }}>Thực hành</label>
                    <input className="lp-form-control" value={cfg.practicalWeight} onChange={(e) => setCfg({ ...cfg, practicalWeight: e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700 }}>Đánh giá</label>
                    <input className="lp-form-control" value={cfg.assessmentWeight} onChange={(e) => setCfg({ ...cfg, assessmentWeight: e.target.value })} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700 }}>Số bằng chứng tối thiểu</label>
                    <input type="number" min={1} className="lp-form-control" value={cfg.minEvidences} onChange={(e) => setCfg({ ...cfg, minEvidences: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700 }}>Chính sách tổng hợp</label>
                    <select className="lp-form-control" value={cfg.aggregationPolicy} onChange={(e) => setCfg({ ...cfg, aggregationPolicy: e.target.value })}>
                      <option value="LATEST">Lần làm gần nhất (LATEST)</option>
                      <option value="AVERAGE">Trung bình (AVERAGE)</option>
                      <option value="BEST_CAPPED">Cao nhất (BEST_CAPPED)</option>
                    </select>
                  </div>
                </div>
                <input className="lp-form-control" placeholder="Ghi chú thay đổi cấu hình..." value={cfg.changeNote} onChange={(e) => setCfg({ ...cfg, changeNote: e.target.value })} />
                <button type="submit" className="btn btn-primary btn-sm">Lưu phiên bản cấu hình mới</button>
              </form>
            </div>

            <div className="lp-card">
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Nhật ký tính toán năng lực</h3>
              <div style={{ display: 'grid', gap: 6, maxHeight: 280, overflowY: 'auto' }}>
                {(data.calculationLogs || []).map((log) => (
                  <div key={log.id} className="lp-item-row">
                    <div>
                      <strong style={{ fontSize: 13 }}>{log.triggerEvent}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>User #{log.userId} · {log.affectedSkillsCount} kỹ năng</div>
                    </div>
                    <span className={`lp-badge ${log.status === 'SUCCESS' ? 'lp-badge-green' : 'lp-badge-amber'}`}>{log.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
