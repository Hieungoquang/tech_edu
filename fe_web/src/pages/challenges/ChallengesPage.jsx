import React, { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';

export default function ChallengesPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [challenges, setChallenges] = useState([]);
  const [courses, setCourses] = useState([]);
  const [solvedCount, setSolvedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const [courseId, setCourseId] = useState(searchParams.get('courseId') || '');
  const [difficulty, setDifficulty] = useState(searchParams.get('difficulty') || '');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = {};
        if (courseId) params.courseId = courseId;
        if (difficulty) params.difficulty = difficulty;
        const res = await api.get('/api/web/challenges', { params });
        if (mounted && res.data?.success) {
          setChallenges(res.data.challenges || []);
          setCourses(res.data.courses || []);
          setSolvedCount(res.data.solvedCount || 0);
          setTotalCount(res.data.totalCount || 0);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải danh sách thử thách lập trình.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [courseId, difficulty]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return challenges;
    return challenges.filter(
      (c) =>
        (c.title || '').toLowerCase().includes(q) ||
        (c.tags || '').toLowerCase().includes(q) ||
        (c.courseTitle || '').toLowerCase().includes(q)
    );
  }, [challenges, search]);

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 24, minHeight: '80vh' }}>
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 800, color: '#111111', margin: '0 0 4px' }}>
                <i className="fa-solid fa-code" style={{ color: '#4a9dec', marginRight: 8 }} />
                Thử thách Lập trình &amp; Thuật toán
              </h1>
              <p style={{ margin: 0, color: '#527a9a', fontSize: 14 }}>
                Viết code, chạy thử test case và chấm điểm tự động trực tuyến. Đã hoàn thành: <strong>{solvedCount}/{totalCount}</strong> bài.
              </p>
            </div>
            <Link to="/practice" className="btn btn-outline" style={{ borderRadius: 10 }}>
              <i className="fa-solid fa-arrow-left" /> Về Trung tâm Luyện tập
            </Link>
          </div>

          {/* Filter Toolbar */}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20, background: '#fff', padding: 14, borderRadius: 12, border: '1px solid #e5e7eb' }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm thử thách lập trình..."
              style={{ flex: 1, minWidth: 200, padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5 }}
            />
            <select className="select" value={courseId} onChange={(e) => setCourseId(e.target.value)} style={{ minWidth: 180 }}>
              <option value="">Tất cả khóa học</option>
              {courses.map((crs) => (
                <option key={crs.id} value={crs.id}>{crs.title}</option>
              ))}
            </select>
            <select className="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} style={{ minWidth: 140 }}>
              <option value="">Tất cả độ khó</option>
              <option value="EASY">Dễ</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="HARD">Khó</option>
            </select>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28 }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-placeholder" style={{ padding: '64px 20px', textAlign: 'center', background: '#fff', borderRadius: 14, border: '1px dashed var(--line, #e5e7eb)' }}>
              <div style={{ fontSize: 48, marginBottom: 12, color: '#4a9dec' }}><i className="fa-solid fa-laptop-code" /></div>
              <h3 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px' }}>Không tìm thấy bài tập nào</h3>
              <p style={{ fontSize: 15, color: 'var(--muted)' }}>Thử thay đổi bộ lọc khóa học hoặc độ khó.</p>
            </div>
          ) : (
            filtered.map((c) => (
              <div
                key={c.id}
                style={{
                  background: '#fff',
                  border: '1px solid #e5e7eb',
                  borderRadius: 12,
                  padding: '16px 20px',
                  marginBottom: 12,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 6,
                        fontWeight: 700,
                        background: c.difficulty === 'EASY' ? '#e0effe' : c.difficulty === 'MEDIUM' ? '#fef3c7' : '#fee2e2',
                        color: c.difficulty === 'EASY' ? '#2b84d8' : c.difficulty === 'MEDIUM' ? '#b45309' : '#b91c1c',
                      }}
                    >
                      {c.difficulty === 'EASY' ? 'Dễ' : c.difficulty === 'MEDIUM' ? 'Trung bình' : 'Khó'}
                    </span>
                    {c.courseTitle && <span style={{ fontSize: 12, color: '#4a9dec', fontWeight: 600 }}>{c.courseTitle}</span>}
                    {c.solved && (
                      <span style={{ fontSize: 12, color: '#4a9dec', fontWeight: 700 }}>
                        <i className="fa-solid fa-circle-check" /> Đã giải
                      </span>
                    )}
                  </div>
                  <h4 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 700, color: '#111111' }}>
                    <Link to={`/challenges/${c.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      {c.title}
                    </Link>
                  </h4>
                  <div style={{ fontSize: 12.5, color: '#527a9a', display: 'flex', gap: 14, alignItems: 'center' }}>
                    <span><i className="fa-solid fa-coins" style={{ color: '#f59e0b' }} /> <strong>{c.points}</strong> điểm</span>
                    <span><i className="fa-solid fa-users" /> {c.stats?.submissionCount || 0} lượt nộp</span>
                    <span><i className="fa-solid fa-check-double" style={{ color: '#4a9dec' }} /> AC: {c.stats?.acRate || 0}%</span>
                  </div>
                </div>

                <Link to={`/challenges/${c.id}`} className="btn btn-sm btn-primary" style={{ whiteSpace: 'nowrap', borderRadius: 8, padding: '8px 16px' }}>
                  {c.solved ? 'Làm lại' : 'Giải bài'} <i className="fa-solid fa-arrow-right" style={{ fontSize: 11 }} />
                </Link>
              </div>
            ))
          )}
        </div>
      </main>
    </MainLayout>
  );
}
