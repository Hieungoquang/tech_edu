import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const CATEGORIES = [
  { key: 'all', label: 'Tất cả đề thi' },
  { key: 'Word', label: 'Microsoft Word' },
  { key: 'Excel', label: 'Microsoft Excel' },
  { key: 'PowerPoint', label: 'Microsoft PowerPoint' },
  { key: 'CNTT', label: 'CNTT & Khác' },
];

export default function ExamListPage() {
  const { isInstructor } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await api.get('/api/web/exam');
        if (mounted && res.data?.success) {
          setExams(res.data.exams || []);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải danh sách đề thi thử.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams.filter((e) => {
      const matchCat = category === 'all' || (e.category || '').toLowerCase().includes(category.toLowerCase());
      const matchSearch = !q || (e.title || '').toLowerCase().includes(q) || (e.category || '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [exams, category, search]);

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 24, minHeight: '80vh' }}>
        <div className="container">
          {/* Filter & Search Bar */}
          <div className="exam-filter-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
            <div className="exam-tabs" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className={`exam-tab-btn ${category === c.key ? 'active' : ''}`}
                  onClick={() => setCategory(c.key)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="exam-search-box">
                <span className="search-icon"><i className="fa-solid fa-magnifying-glass" /></span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm kiếm đề thi thử..."
                />
              </div>
              <Link to="/mock-exam/history" className="btn btn-outline" style={{ borderRadius: 10, fontSize: 13.5, padding: '9px 14px', background: '#fff' }}>
                <i className="fa-solid fa-clock-rotate-left" /> Lịch sử thi
              </Link>
              {isInstructor && (
                <Link to="/admin/mock-exams" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', borderRadius: 10, fontSize: 13.5, padding: '9px 15px' }}>
                  <i className="fa-solid fa-plus" /> Tạo đề thi mới
                </Link>
              )}
            </div>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28 }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-placeholder" style={{ padding: '64px 20px', textAlign: 'center', background: '#fff', borderRadius: 16, border: '1px dashed var(--line, #e5e7eb)' }}>
              <div className="empty-icon" style={{ fontSize: 48, marginBottom: 12 }}><i className="fa-solid fa-file-signature" /></div>
              <h3>Hiện chưa có bài thi thử nào</h3>
              <p>Các bộ đề thi thử trắc nghiệm do Giảng viên &amp; Admin biên soạn sẽ sớm xuất hiện tại đây.</p>
            </div>
          ) : (
            <div className="exam-grid">
              {filtered.map((e) => (
                <div key={e.id} className="exam-card">
                  <div>
                    <div className="exam-card-header">
                      <span className="exam-badge exam-badge-emerald">{e.category || 'Microsoft Word'}</span>
                      <span className="exam-badge exam-badge-blue">{e.type || 'Thi thử'}</span>
                    </div>

                    <h3 className="exam-card-title">
                      <Link to={`/mock-exam/info/${e.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                        {e.title}
                      </Link>
                    </h3>
                    <p className="exam-card-desc">
                      {e.description || 'Đề thi trắc nghiệm tổng hợp kiến thức có tính giờ và chấm điểm tự động.'}
                    </p>
                  </div>

                  <div>
                    <div className="exam-card-meta">
                      <div className="exam-card-meta-item">
                        <i className="fa-solid fa-clock" style={{ color: '#4a9dec' }} />
                        <span>{e.durationMinutes || 60} phút</span>
                      </div>
                      <div style={{ width: 1, height: 16, background: '#cbd5e1' }} />
                      <div className="exam-card-meta-item">
                        <i className="fa-solid fa-circle-question" style={{ color: '#4a9dec' }} />
                        <span>{e.totalQuestions || 0} câu hỏi</span>
                      </div>
                      <div style={{ width: 1, height: 16, background: '#cbd5e1' }} />
                      <div className="exam-card-meta-item">
                        <i className="fa-solid fa-award" style={{ color: '#d97706' }} />
                        <span>Đạt: {e.passMark || 70}%</span>
                      </div>
                    </div>

                    <div className="exam-card-footer" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <Link to={`/mock-exam/info/${e.id}`} className="btn btn-outline" style={{ borderRadius: 8, fontSize: 13, padding: '8px 12px', whiteSpace: 'nowrap' }}>
                        <i className="fa-solid fa-circle-info" /> Quy chế
                      </Link>
                      <Link to={`/mock-exam/${e.id}/room`} className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', borderRadius: 8, fontSize: 13.5, padding: '8px 14px' }}>
                        Vào thi <i className="fa-solid fa-arrow-right" />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </MainLayout>
  );
}
