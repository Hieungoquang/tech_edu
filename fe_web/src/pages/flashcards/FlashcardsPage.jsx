import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { loadSavedAiFlashcardSets } from '../../components/voice/ClippyRichCards';

export default function FlashcardsPage() {
  const toast = useToast();
  const [sets, setSets] = useState([]);
  const [totalCards, setTotalCards] = useState(0);
  const [todayCount, setTodayCount] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await api.get('/api/web/flashcards/sets');
        const aiSets = loadSavedAiFlashcardSets();
        const serverSets = res.data?.sets || [];
        const merged = [...aiSets, ...serverSets];
        const aiCardsCount = aiSets.reduce((sum, s) => sum + (s.cardCount || s.cards?.length || 0), 0);
        setSets(merged);
        setTotalCards((res.data?.totalCards || 0) + aiCardsCount);
        setTodayCount(res.data?.todayCount || 0);
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải danh sách bộ Flashcard.');
      } finally {
        setLoading(false);
      }
    })();
  }, [toast]);

  const categories = Array.from(new Set(sets.map((s) => s.category).filter(Boolean)));

  const filteredSets = sets.filter((s) => {
    const matchSearch =
      !search.trim() ||
      (s.title || '').toLowerCase().includes(search.trim().toLowerCase()) ||
      (s.description || '').toLowerCase().includes(search.trim().toLowerCase());
    const matchCat = !categoryFilter || s.category === categoryFilter;
    return matchSearch && matchCat;
  });

  return (
    <MainLayout>
      <div className="section" style={{ paddingTop: 28 }}>
        <div className="container" style={{ maxWidth: 1120 }}>
          {/* Hero */}
          <div
            style={{
              background: 'linear-gradient(135deg, #f0f7ff 0%, #e0effe 100%)',
              border: '1px solid #bae0fd',
              borderRadius: 18,
              padding: '28px 30px',
              marginBottom: 24,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 18,
            }}
          >
            <div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: '#fff',
                  color: '#4a9dec',
                  border: '1px solid #bae0fd',
                  padding: '4px 12px',
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 700,
                  marginBottom: 10,
                }}
              >
                <i className="fa-solid fa-layer-group" /> Lặp lại ngắt quãng (Spaced Repetition)
              </span>
              <h1 style={{ margin: '0 0 6px', fontSize: 28, fontWeight: 800, color: '#111111' }}>
                Ôn tập Flashcards Thông Minh
              </h1>
              <p style={{ margin: 0, color: '#2b84d8', fontSize: 14.5, maxWidth: 560 }}>
                Ghi nhớ công thức Excel, phím tắt Word, PowerPoint và kiến thức CNTT nhanh chóng với thẻ lật 3D tương tác.
              </p>
            </div>

            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div
                style={{
                  background: '#fff',
                  border: '1px solid #bae0fd',
                  borderRadius: 14,
                  padding: '14px 22px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 28, fontWeight: 900, color: '#111111', lineHeight: 1 }}>{totalCards}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#2b84d8', marginTop: 4 }}>TỔNG SỐ THẺ</div>
              </div>
              <Link
                to="/flashcards/study/today"
                className="btn btn-primary"
                style={{ padding: '14px 22px', borderRadius: 12, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                <i className="fa-solid fa-fire" /> Ôn nhanh hôm nay ({todayCount})
              </Link>
            </div>
          </div>

          {/* Filter Bar */}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 22 }}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm bộ thẻ theo chủ đề..."
              style={{
                flex: 1,
                minWidth: 220,
                padding: '10px 14px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                background: '#fff',
              }}
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="select"
            >
              <option value="">Tất cả chuyên đề</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Sets Grid */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: 'var(--muted)' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, color: '#4a9dec' }} />
              <p>Đang tải bộ Flashcards...</p>
            </div>
          ) : filteredSets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 50, background: '#fff', borderRadius: 16, border: '1px dashed #cbd5e1' }}>
              <div style={{ fontSize: 44, marginBottom: 10, color: '#4a9dec' }}>
                <i className="fa-solid fa-layer-group" />
              </div>
              <h3 style={{ margin: '0 0 8px', color: '#111111' }}>Chưa tìm thấy bộ thẻ nào</h3>
              <p style={{ color: '#527a9a' }}>Thử từ khóa khác hoặc chọn "Ôn nhanh hôm nay".</p>
            </div>
          ) : (
            <div className="grid-3">
              {filteredSets.map((s) => (
                <div
                  key={s.id}
                  className="card"
                  style={{
                    padding: 22,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    borderRadius: 16,
                    border: '1px solid #e5e7eb',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <span
                        style={{
                          background: '#e0effe',
                          color: '#2b84d8',
                          padding: '4px 10px',
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {s.category || 'CNTT'}
                      </span>
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: '#64748b' }}>
                        <i className="fa-regular fa-clone" style={{ marginRight: 4, color: '#4a9dec' }} />
                        {s.cardCount} thẻ
                      </span>
                    </div>
                    <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 800, color: '#111111', lineHeight: 1.4 }}>
                      {s.title}
                    </h3>
                    <p style={{ margin: '0 0 18px', fontSize: 13.5, color: '#527a9a', lineHeight: 1.55 }}>
                      {s.description || 'Bộ thẻ ghi nhớ kiến thức trọng tâm.'}
                    </p>
                  </div>

                  <Link
                    to={`/flashcards/study/${s.id}`}
                    className="btn btn-primary"
                    style={{ textAlign: 'center', textDecoration: 'none', borderRadius: 10, fontWeight: 700 }}
                  >
                    <i className="fa-solid fa-play" style={{ marginRight: 6 }} /> Bắt đầu học
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
