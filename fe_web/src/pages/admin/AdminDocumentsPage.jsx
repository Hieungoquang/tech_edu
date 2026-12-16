import React, { useEffect, useState, useCallback } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

export default function AdminDocumentsPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [documents, setDocuments] = useState([]);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ totalDocuments: 0, privateCount: 0, publicCount: 0, sharedCount: 0 });
  const [loading, setLoading] = useState(true);

  const [folderId, setFolderId] = useState(null);
  const [filterUserId, setFilterUserId] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadVisibility, setUploadVisibility] = useState('PUBLIC');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (folderId) params.folderId = folderId;
      if (filterUserId) params.filterUserId = filterUserId;
      const res = await api.get('/api/web/admin/documents', { params });
      setDocuments(res.data.documents || []);
      setBreadcrumbs(res.data.breadcrumbs || []);
      setUsers(res.data.users || []);
      setStats({
        totalDocuments: res.data.totalDocuments || 0,
        privateCount: res.data.privateCount || 0,
        publicCount: res.data.publicCount || 0,
        sharedCount: res.data.sharedCount || 0,
      });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách tài liệu.');
    } finally {
      setLoading(false);
    }
  }, [folderId, filterUserId, toast]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      toast.warning('Vui lòng chọn tệp tin để tải lên.');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('title', uploadTitle || uploadFile.name);
      fd.append('description', uploadDesc);
      fd.append('visibility', uploadVisibility);
      if (folderId) fd.append('folderId', folderId);
      const res = await api.post('/api/web/admin/documents/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data.message);
      setUploadOpen(false);
      setUploadTitle('');
      setUploadDesc('');
      setUploadFile(null);
      fetchDocuments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Upload tài liệu thất bại.');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateFolder = async () => {
    const name = await dialog.prompt('Nhập tên thư mục mới:', '', 'Tạo Thư mục');
    if (!name || !name.trim()) return;
    try {
      const res = await api.post('/api/web/admin/documents/folder', { folderName: name.trim(), folderId });
      toast.success(res.data.message);
      fetchDocuments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tạo thư mục.');
    }
  };

  const handleToggleVisibility = async (doc) => {
    try {
      const res = await api.post(`/api/web/admin/documents/${doc.id}/toggle-visibility`);
      toast.success(res.data.message);
      fetchDocuments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi đổi trạng thái.');
    }
  };

  const handleDelete = async (doc) => {
    const ok = await dialog.confirm(`Xóa vĩnh viễn "${doc.title}"?`, 'Xác nhận xóa');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/documents/${doc.id}`);
      toast.success(res.data.message);
      fetchDocuments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa tài liệu.');
    }
  };

  return (
    <AdminLayout title="Quản lý Tài liệu & AI RAG">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#111111' }}>Kho Tài liệu Hệ thống</h1>
          <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.9rem' }}>
            Quản lý tài liệu học tập, thư mục và tự động lập chỉ mục AI RAG cho tệp PDF/DOCX.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-outline" onClick={handleCreateFolder}>
            <i className="fa-solid fa-folder-plus" /> Tạo Thư mục
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setUploadOpen(true)}>
            <i className="fa-solid fa-cloud-arrow-up" /> Tải lên Tài liệu
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginBottom: 20 }}>
        {[
          { label: 'Tổng mục hiện tại', value: stats.totalDocuments, color: '#4a9dec' },
          { label: 'Công khai (PUBLIC)', value: stats.publicCount, color: '#16a34a' },
          { label: 'Riêng tư (PRIVATE)', value: stats.privateCount, color: '#d97706' },
          { label: 'Đang chia sẻ', value: stats.sharedCount, color: '#6366f1' },
        ].map((s, idx) => (
          <div key={idx} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Breadcrumbs & Filter */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.9rem', fontWeight: 600 }}>
            <button
              type="button"
              onClick={() => setFolderId(null)}
              style={{ background: 'none', border: 'none', color: '#4a9dec', cursor: 'pointer', fontWeight: 700, padding: 0 }}
            >
              <i className="fa-solid fa-hard-drive" /> Thư mục gốc
            </button>
            {breadcrumbs.map((b) => (
              <React.Fragment key={b.id}>
                <span style={{ color: '#94a3b8' }}>/</span>
                <button
                  type="button"
                  onClick={() => setFolderId(b.id)}
                  style={{ background: 'none', border: 'none', color: '#4a9dec', cursor: 'pointer', fontWeight: 700, padding: 0 }}
                >
                  {b.title}
                </button>
              </React.Fragment>
            ))}
          </div>

          <select
            value={filterUserId}
            onChange={(e) => setFilterUserId(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
          >
            <option value="">Tất cả chủ sở hữu</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.fullName} (@{u.userName})</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>Đang tải tài liệu...</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px 8px' }}>Tên tài liệu / Thư mục</th>
                  <th style={{ padding: '10px 8px' }}>Chủ sở hữu</th>
                  <th style={{ padding: '10px 8px' }}>Dung lượng</th>
                  <th style={{ padding: '10px 8px' }}>Hiển thị</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((d) => (
                  <tr key={d.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 8px' }}>
                      {d.isFolder ? (
                        <button
                          type="button"
                          onClick={() => setFolderId(d.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#4a9dec', padding: 0 }}
                        >
                          <i className="fa-solid fa-folder" style={{ color: '#f59e0b', fontSize: '1.1rem' }} />
                          {d.title}
                        </button>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <i className="fa-solid fa-file-lines" style={{ color: '#4a9dec', fontSize: '1.05rem' }} />
                          <div>
                            <div style={{ fontWeight: 700, color: '#111111' }}>{d.title}</div>
                            <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{d.fileName}</div>
                          </div>
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '10px 8px' }}>{d.ownerName}</td>
                    <td style={{ padding: '10px 8px' }}>{d.isFolder ? '—' : d.formattedSize}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          background: d.visibility === 'PUBLIC' ? '#dcfce7' : '#f1f5f9',
                          color: d.visibility === 'PUBLIC' ? '#15803d' : '#475569',
                        }}
                      >
                        {d.visibility}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {!d.isFolder && (
                        <>
                          <a href={d.previewUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" title="Xem trước" style={{ marginRight: 6 }}>
                            <i className="fa-solid fa-eye" />
                          </a>
                          <a href={d.downloadUrl} className="btn btn-outline btn-sm" title="Tải xuống" style={{ marginRight: 6 }}>
                            <i className="fa-solid fa-download" />
                          </a>
                        </>
                      )}
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleVisibility(d)} title="Đổi Public/Private" style={{ marginRight: 6 }}>
                        <i className={`fa-solid ${d.visibility === 'PUBLIC' ? 'fa-lock' : 'fa-globe'}`} />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDelete(d)} title="Xóa" style={{ color: '#dc2626', borderColor: '#fecaca' }}>
                        <i className="fa-solid fa-trash" />
                      </button>
                    </td>
                  </tr>
                ))}
                {documents.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                      Thư mục này hiện chưa có tài liệu nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {uploadOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={() => setUploadOpen(false)}
        >
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 480, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px', color: '#111111' }}>Tải lên Tài liệu Mới</h3>
            <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Chọn tệp tin *</label>
                <input
                  type="file"
                  required
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Tiêu đề tài liệu</label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Để trống sẽ dùng tên tệp"
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Mô tả</label>
                <textarea
                  rows={2}
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>Chế độ hiển thị</label>
                <select
                  value={uploadVisibility}
                  onChange={(e) => setUploadVisibility(e.target.value)}
                  style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                >
                  <option value="PUBLIC">Công khai (PUBLIC)</option>
                  <option value="PRIVATE">Riêng tư (PRIVATE)</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setUploadOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={uploading}>
                  {uploading ? 'Đang tải lên...' : 'Tải lên'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
