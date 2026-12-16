import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import './LearningPath.css';

export default function AdminLearningPathsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cfg, setCfg] = useState({ aiEnabled: true, fallbackEnabled: true, ragTopK: 6 });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/learning-paths/admin/overview');
      setData(res.data);
      if (res.data?.config) setCfg(res.data.config);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải thống kê Lộ trình học tập AI.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      await api.put('/api/learning-paths/admin/config', cfg);
      toast.success('Đã cập nhật cấu hình AI tạo lộ trình.');
      loadOverview();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu cấu hình.');
    }
  };

  return (
    <AdminLayout title="Quản lý Lộ trình học tập AI & RAG">
      {loading || !data ? (
        <div className="lp-card">Đang tải dữ liệu giám sát...</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 20 }}>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Học viên đang sử dụng</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#0f172a' }}>{data.activeStudents}</div>
            </div>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Tỷ lệ hoàn thành</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#16a34a' }}>{data.completionRate}%</div>
            </div>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Tiến độ trung bình</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#2b84d8' }}>{data.averageProgress}%</div>
            </div>
            <div className="lp-card" style={{ marginBottom: 0 }}>
              <div style={{ fontSize: 12.5, color: '#64748b', fontWeight: 700 }}>Cảnh báo / Lỗi RAG</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#dc2626' }}>{data.ragErrorCount}</div>
            </div>
          </div>

          <div className="lp-grid-2">
            <div className="lp-card">
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Cấu hình tạo lộ trình (LLM + RAG)</h3>
              <form onSubmit={handleSaveConfig} style={{ display: 'grid', gap: 12 }}>
                <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontWeight: 600 }}>
                  <input type="checkbox" checked={Boolean(cfg.aiEnabled)} onChange={(e) => setCfg({ ...cfg, aiEnabled: e.target.checked })} />
                  Bật tính năng tạo lộ trình cá nhân hóa bằng AI
                </label>
                <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontWeight: 600 }}>
                  <input type="checkbox" checked={Boolean(cfg.fallbackEnabled)} onChange={(e) => setCfg({ ...cfg, fallbackEnabled: e.target.checked })} />
                  Cho phép fallback sang lộ trình mẫu khi AI/RAG gặp lỗi
                </label>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 700, display: 'block', marginBottom: 4 }}>Số đoạn tài liệu RAG truy xuất (Top-K)</label>
                  <input type="number" min={1} max={20} className="lp-form-control" value={cfg.ragTopK} onChange={(e) => setCfg({ ...cfg, ragTopK: Number(e.target.value) })} />
                </div>
                <button type="submit" className="btn btn-primary btn-sm" style={{ width: 'fit-content' }}>Lưu cấu hình</button>
              </form>
            </div>

            <div className="lp-card">
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Lộ trình mẫu hệ thống ({(data.templates || []).length})</h3>
              <div style={{ display: 'grid', gap: 8, maxHeight: 240, overflowY: 'auto' }}>
                {(data.templates || []).map((t) => (
                  <div key={t.id} className="lp-item-row">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13.5 }}>{t.title}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{t.goalType} · {t.targetLevel}</div>
                    </div>
                    <span className={`lp-badge ${t.isActive ? 'lp-badge-green' : 'lp-badge-slate'}`}>{t.isActive ? 'Hoạt động' : 'Tắt'}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Nhật ký hoạt động AI &amp; Truy xuất RAG</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="ca-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                    <th style={{ padding: 10 }}>Hành động</th>
                    <th style={{ padding: 10 }}>Trạng thái</th>
                    <th style={{ padding: 10 }}>RAG Hits</th>
                    <th style={{ padding: 10 }}>Hợp lệ / Bị loại</th>
                    <th style={{ padding: 10 }}>Thời gian</th>
                    <th style={{ padding: 10 }}>Chi tiết lỗi</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.logs || []).map((log) => (
                    <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: 10 }}>{log.actionType}</td>
                      <td style={{ padding: 10 }}>
                        <span className={`lp-badge ${log.status === 'SUCCESS' ? 'lp-badge-green' : 'lp-badge-amber'}`}>{log.status}</span>
                      </td>
                      <td style={{ padding: 10 }}>{log.ragHitsCount}</td>
                      <td style={{ padding: 10 }}>{log.validatedItemsCount} / {log.rejectedItemsCount}</td>
                      <td style={{ padding: 10 }}>{log.latencyMs} ms</td>
                      <td style={{ padding: 10, color: '#b91c1c' }}>{log.errorMessage || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
