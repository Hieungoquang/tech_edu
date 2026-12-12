import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import '../learningpath/LearningPath.css';

export default function AdminMistakesPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cfg, setCfg] = useState({
    domain: 'DEFAULT',
    requiredCorrectStreak: 2,
    spacedIntervalsCsv: '1,3,7,14,30',
    highPriorityMinOccurrences: 3,
    mediumPriorityMinOccurrences: 2,
    notificationsEnabled: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/mistakes/admin/overview');
      setData(res.data);
      const def = (res.data?.configs || []).find((c) => c.domain === 'DEFAULT');
      if (def) setCfg(def);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải cấu hình Sổ tay lỗi sai.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.put('/api/mistakes/admin/config', cfg);
      toast.success('Đã cập nhật cấu hình Sổ tay lỗi sai.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu cấu hình.');
    }
  };

  return (
    <AdminLayout title="Quản lý Sổ tay lỗi sai thông minh">
      {loading || !data ? (
        <div className="lp-card">Đang tải...</div>
      ) : (
        <div className="lp-grid-2">
          <div className="lp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Cấu hình khắc phục &amp; Ôn tập ngắt quãng</h3>
            <form onSubmit={handleSave} style={{ display: 'grid', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>Số bài đúng liên tiếp để xác nhận RESOLVED</label>
                <input type="number" min={1} className="lp-form-control" value={cfg.requiredCorrectStreak} onChange={(e) => setCfg({ ...cfg, requiredCorrectStreak: Number(e.target.value) })} />
              </div>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>Lịch ôn tập ngắt quãng (ngày, phân cách dấu phẩy)</label>
                <input className="lp-form-control" value={cfg.spacedIntervalsCsv} onChange={(e) => setCfg({ ...cfg, spacedIntervalsCsv: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>Ngưỡng ưu tiên HIGH (số lần)</label>
                  <input type="number" min={2} className="lp-form-control" value={cfg.highPriorityMinOccurrences} onChange={(e) => setCfg({ ...cfg, highPriorityMinOccurrences: Number(e.target.value) })} />
                </div>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>Ngưỡng ưu tiên MEDIUM</label>
                  <input type="number" min={1} className="lp-form-control" value={cfg.mediumPriorityMinOccurrences} onChange={(e) => setCfg({ ...cfg, mediumPriorityMinOccurrences: Number(e.target.value) })} />
                </div>
              </div>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600 }}>
                <input type="checkbox" checked={Boolean(cfg.notificationsEnabled)} onChange={(e) => setCfg({ ...cfg, notificationsEnabled: e.target.checked })} />
                Bật nhắc ôn tập ngắt quãng
              </label>
              <button type="submit" className="btn btn-primary btn-sm">Lưu cấu hình</button>
            </form>
          </div>

          <div className="lp-card">
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Thống kê &amp; Danh mục loại lỗi</h3>
            <div style={{ marginBottom: 12, fontSize: 14 }}>
              Tổng nhóm lỗi: <strong>{data.totalMistakes}</strong> · Chưa khắc phục: <strong>{data.unresolvedCount}</strong> · Đã khắc phục: <strong>{data.resolvedCount}</strong>
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {(data.categories || []).map((c) => (
                <div key={c.id} className="lp-item-row">
                  <span style={{ fontWeight: 700, fontSize: 13.5 }}>{c.name}</span>
                  <span className="lp-badge lp-badge-slate">{c.domain}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
