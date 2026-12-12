import React, { useEffect, useState, useCallback } from 'react';
import AdminLayout from '../../layouts/AdminLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

export default function AdminCategoriesPage() {
  const toast = useToast();
  const dialog = useDialog();

  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);

  const [catForm, setCatForm] = useState({ name: '', slug: '', icon: 'fa-layer-group', description: '', isActive: true });
  const [editingCatId, setEditingCatId] = useState(null);
  const [tagForm, setTagForm] = useState({ name: '', color: '#059669' });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/admin/categories');
      setCategories(res.data.categories || []);
      setTags(res.data.tags || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải Danh mục & Tags.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      if (editingCatId) {
        const res = await api.put(`/api/web/admin/categories/${editingCatId}`, catForm);
        toast.success(res.data.message);
      } else {
        const res = await api.post('/api/web/admin/categories', catForm);
        toast.success(res.data.message);
      }
      setEditingCatId(null);
      setCatForm({ name: '', slug: '', icon: 'fa-layer-group', description: '', isActive: true });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu danh mục.');
    }
  };

  const handleEditCategory = (cat) => {
    setEditingCatId(cat.id);
    setCatForm({
      name: cat.name || '',
      slug: cat.slug || '',
      icon: cat.icon || 'fa-layer-group',
      description: cat.description || '',
      isActive: cat.isActive !== false,
    });
  };

  const handleDeleteCategory = async (cat) => {
    const ok = await dialog.confirm(`Xóa danh mục "${cat.name}"?`, 'Xác nhận xóa');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/categories/${cat.id}`);
      toast.success(res.data.message);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa danh mục.');
    }
  };

  const handleCreateTag = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/api/web/admin/tags', tagForm);
      toast.success(res.data.message);
      setTagForm({ name: '', color: '#059669' });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi tạo thẻ tag.');
    }
  };

  const handleDeleteTag = async (tag) => {
    const ok = await dialog.confirm(`Xóa thẻ "${tag.name}"?`, 'Xác nhận xóa');
    if (!ok) return;
    try {
      const res = await api.delete(`/api/web/admin/tags/${tag.id}`);
      toast.success(res.data.message);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa thẻ.');
    }
  };

  return (
    <AdminLayout title="Quản lý Danh mục & Tags">
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: '1.45rem', color: '#111111' }}>Danh mục Chuyên môn & Thẻ phân loại (Tags)</h1>
        <p style={{ margin: '4px 0 0', color: '#527a9a', fontSize: '0.9rem' }}>
          Quản lý cấu trúc danh mục khóa học, lớp học trực tuyến và hệ thống thẻ nhãn.
        </p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>Đang tải...</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, alignItems: 'start' }}>
          {/* Left: Categories */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20 }}>
              <h3 style={{ margin: '0 0 14px', color: '#111111' }}>
                {editingCatId ? 'Chỉnh sửa Danh mục' : 'Thêm Danh mục Mới'}
              </h3>
              <form onSubmit={handleSaveCategory} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>Tên danh mục *</label>
                  <input
                    type="text"
                    required
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                    placeholder="VD: Microsoft Excel"
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>FontAwesome Icon</label>
                  <input
                    type="text"
                    value={catForm.icon}
                    onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
                    placeholder="fa-file-excel"
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>Mô tả ngắn</label>
                  <input
                    type="text"
                    value={catForm.description}
                    onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                    style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10 }}>
                  <button type="submit" className="btn btn-primary btn-sm">
                    <i className="fa-solid fa-floppy-disk" /> {editingCatId ? 'Cập nhật' : 'Thêm Danh mục'}
                  </button>
                  {editingCatId && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setEditingCatId(null);
                        setCatForm({ name: '', slug: '', icon: 'fa-layer-group', description: '', isActive: true });
                      }}
                    >
                      Hủy sửa
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20 }}>
              <h3 style={{ margin: '0 0 14px', color: '#111111' }}>Danh sách Danh mục ({categories.length})</h3>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                      <th style={{ padding: '10px 8px' }}>Danh mục</th>
                      <th style={{ padding: '10px 8px' }}>Slug</th>
                      <th style={{ padding: '10px 8px', textAlign: 'center' }}>Khóa học</th>
                      <th style={{ padding: '10px 8px', textAlign: 'right' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((c) => (
                      <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span style={{ width: 32, height: 32, borderRadius: 8, background: '#ffedd5', color: '#fb923c', display: 'grid', placeItems: 'center' }}>
                              <i className={`fa-solid ${c.icon || 'fa-folder'}`} />
                            </span>
                            <div>
                              <div style={{ fontWeight: 700, color: '#111111' }}>{c.name}</div>
                              {c.description && <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{c.description}</div>}
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '10px 8px', fontFamily: 'monospace', fontSize: '0.82rem' }}>{c.slug}</td>
                        <td style={{ padding: '10px 8px', textAlign: 'center', fontWeight: 700, color: '#fb923c' }}>{c.courseCount ?? 0}</td>
                        <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEditCategory(c)} style={{ marginRight: 6 }}>
                            <i className="fa-solid fa-pen" />
                          </button>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDeleteCategory(c)} style={{ color: '#dc2626', borderColor: '#fecaca' }}>
                            <i className="fa-solid fa-trash" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right: Tags */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20 }}>
            <h3 style={{ margin: '0 0 14px', color: '#111111' }}>Thẻ phân loại (Tags)</h3>
            <form onSubmit={handleCreateTag} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
              <input
                type="text"
                required
                placeholder="VD: #MOS2019, #Java..."
                value={tagForm.name}
                onChange={(e) => setTagForm({ ...tagForm, name: e.target.value })}
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Màu hiển thị:</label>
                <input
                  type="color"
                  value={tagForm.color}
                  onChange={(e) => setTagForm({ ...tagForm, color: e.target.value })}
                  style={{ width: 42, height: 32, border: 'none', cursor: 'pointer' }}
                />
                <button type="submit" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}>
                  <i className="fa-solid fa-plus" /> Thêm Tag
                </button>
              </div>
            </form>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {tags.map((t) => (
                <span
                  key={t.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 12px',
                    borderRadius: 999,
                    background: `${t.color || '#059669'}18`,
                    color: t.color || '#059669',
                    border: `1px solid ${t.color || '#059669'}44`,
                    fontSize: '0.82rem',
                    fontWeight: 700,
                  }}
                >
                  {t.name}
                  <button
                    type="button"
                    onClick={() => handleDeleteTag(t)}
                    style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, fontSize: '0.9rem' }}
                    title="Xóa tag"
                  >
                    &times;
                  </button>
                </span>
              ))}
              {tags.length === 0 && <p style={{ color: '#64748b', fontSize: '0.85rem' }}>Chưa có thẻ phân loại nào.</p>}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
