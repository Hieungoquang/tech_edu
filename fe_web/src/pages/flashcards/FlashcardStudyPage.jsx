import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { loadSavedAiFlashcardSets } from '../../components/voice/ClippyRichCards';

export default function FlashcardStudyPage() {
  const { id } = useParams();
  const toast = useToast();

  const [setInfo, setSetInfo] = useState(null);
  const [cards, setCards] = useState([]);
  const [queue, setQueue] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [loading, setLoading] = useState(true);

  // Spaced repetition stats: { [cardId]: 'known' | 'unsure' | 'unknown' }
  const [ratings, setRatings] = useState({});
  const [finished, setFinished] = useState(false);

  const loadSet = useCallback(async () => {
    setLoading(true);
    try {
      if (id && id.startsWith('ai-')) {
        const aiDeck = loadSavedAiFlashcardSets().find((s) => s.id === id);
        if (aiDeck) {
          const list = aiDeck.cards || [];
          setSetInfo(aiDeck);
          setCards(list);
          setQueue(list);
          setCurrentIdx(0);
          setFlipped(false);
          setShowHint(false);
          setRatings({});
          setFinished(false);
          setLoading(false);
          return;
        }
      }
      const res = await api.get(`/api/web/flashcards/study/${id || 'today'}`);
      const list = res.data?.cards || [];
      setSetInfo(res.data?.set || null);
      setCards(list);
      setQueue(list);
      setCurrentIdx(0);
      setFlipped(false);
      setShowHint(false);
      setRatings({});
      setFinished(false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải bộ thẻ học.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadSet();
  }, [loadSet]);

  const currentCard = queue[currentIdx] || null;

  const handleRate = useCallback(
    (level) => {
      if (!currentCard) return;
      setRatings((prev) => ({ ...prev, [currentCard.id]: level }));

      // Spaced repetition: if "unknown", re-queue card at the end of current session
      let nextQueue = queue;
      if (level === 'unknown') {
        nextQueue = [...queue, { ...currentCard, _requeued: true }];
        setQueue(nextQueue);
      }

      setFlipped(false);
      setShowHint(false);

      if (currentIdx + 1 < nextQueue.length) {
        setCurrentIdx((i) => i + 1);
      } else {
        setFinished(true);
      }
    },
    [currentCard, currentIdx, queue]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (finished || !currentCard) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === '1') {
        handleRate('unknown');
      } else if (e.key === '2') {
        handleRate('unsure');
      } else if (e.key === '3') {
        handleRate('known');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, currentCard, handleRate]);

  const knownCount = Object.values(ratings).filter((v) => v === 'known').length;
  const unsureCount = Object.values(ratings).filter((v) => v === 'unsure').length;
  const unknownCount = Object.values(ratings).filter((v) => v === 'unknown').length;
  const progressPercent = queue.length > 0 ? Math.min(100, Math.round(((finished ? queue.length : currentIdx) * 100) / queue.length)) : 0;

  return (
    <MainLayout>
      <div className="section" style={{ paddingTop: 24 }}>
        <div className="container" style={{ maxWidth: 820 }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
            <Link to="/flashcards" className="btn btn-sm btn-outline" style={{ textDecoration: 'none' }}>
              <i className="fa-solid fa-arrow-left" /> Quay lại danh sách
            </Link>
            {setInfo && (
              <span style={{ fontSize: 13, fontWeight: 700, color: '#2b84d8', background: '#e0effe', padding: '4px 12px', borderRadius: 999 }}>
                {setInfo.category || 'Flashcards'} • {cards.length} thẻ gốc
              </span>
            )}
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 60 }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, color: '#4a9dec' }} />
              <p>Đang tải thẻ học...</p>
            </div>
          ) : cards.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 50, background: '#fff', borderRadius: 16, border: '1px dashed #cbd5e1' }}>
              <h3>Bộ thẻ này chưa có dữ liệu</h3>
              <Link to="/flashcards" className="btn btn-primary" style={{ marginTop: 12 }}>
                Chọn bộ thẻ khác
              </Link>
            </div>
          ) : (
            <>
              <h1 style={{ fontSize: 24, fontWeight: 800, color: '#111111', margin: '0 0 12px' }}>
                {setInfo?.title || 'Học Flashcard'}
              </h1>

              {/* Progress Bar */}
              <div style={{ marginBottom: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#527a9a', marginBottom: 6 }}>
                  <span>
                    Tiến độ phiên học: <strong>{Math.min(currentIdx + (finished ? 0 : 1), queue.length)}</strong> / {queue.length}
                  </span>
                  <span>
                    <span style={{ color: '#16a34a', fontWeight: 700, marginRight: 10 }}>
                      <i className="fa-solid fa-check" style={{ marginRight: 4 }} />
                      Đã nhớ: {knownCount}
                    </span>
                    <span style={{ color: '#d97706', fontWeight: 700, marginRight: 10 }}>~ Hơi nhớ: {unsureCount}</span>
                    <span style={{ color: '#dc2626', fontWeight: 700 }}>
                      <i className="fa-solid fa-xmark" style={{ marginRight: 4 }} />
                      Chưa nhớ: {unknownCount}
                    </span>
                  </span>
                </div>
                <div style={{ height: 8, background: '#e5e7eb', borderRadius: 6, overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${progressPercent}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #7cc4fa, #4a9dec)',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </div>

              {finished ? (
                <div
                  style={{
                    background: '#fff',
                    borderRadius: 20,
                    border: '1px solid #bae0fd',
                    padding: '44px 28px',
                    textAlign: 'center',
                    boxShadow: '0 12px 32px rgba(14, 165, 233, 0.1)',
                  }}
                >
                  <div style={{ fontSize: 52, marginBottom: 12, color: '#f59e0b' }}>
                    <i className="fa-solid fa-trophy" />
                  </div>
                  <h2 style={{ margin: '0 0 8px', color: '#111111', fontSize: 24 }}>Hoàn thành phiên ôn tập!</h2>
                  <p style={{ color: '#527a9a', marginBottom: 24 }}>
                    Bạn đã hoàn thành tất cả các thẻ trong bộ <strong>{setInfo?.title}</strong>.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginBottom: 28, flexWrap: 'wrap' }}>
                    <div style={{ padding: '12px 20px', borderRadius: 12, background: '#ecfdf5', color: '#15803d', fontWeight: 700 }}>
                      Đã nhớ: {knownCount}
                    </div>
                    <div style={{ padding: '12px 20px', borderRadius: 12, background: '#fffbeb', color: '#b45309', fontWeight: 700 }}>
                      Hơi nhớ: {unsureCount}
                    </div>
                    <div style={{ padding: '12px 20px', borderRadius: 12, background: '#fef2f2', color: '#b91c1c', fontWeight: 700 }}>
                      Ôn lại: {unknownCount}
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
                    <button type="button" className="btn btn-primary" onClick={loadSet}>
                      <i className="fa-solid fa-rotate-right" /> Học lại từ đầu
                    </button>
                    <Link to="/flashcards" className="btn btn-outline">
                      Chọn bộ thẻ khác
                    </Link>
                  </div>
                </div>
              ) : (
                currentCard && (
                  <>
                    {/* 3D Flip Card */}
                    <div
                      onClick={() => setFlipped((f) => !f)}
                      style={{
                        perspective: 1200,
                        cursor: 'pointer',
                        marginBottom: 22,
                        userSelect: 'none',
                      }}
                    >
                      <div
                        style={{
                          position: 'relative',
                          width: '100%',
                          minHeight: 310,
                          transition: 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
                          transformStyle: 'preserve-3d',
                          transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                        }}
                      >
                        {/* Front */}
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden',
                            background: '#ffffff',
                            border: '2px solid #bae0fd',
                            borderRadius: 20,
                            padding: '32px 28px',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            alignItems: 'center',
                            textAlign: 'center',
                            boxShadow: '0 16px 36px rgba(14, 165, 233, 0.12)',
                            boxSizing: 'border-box',
                          }}
                        >
                          <span
                            style={{
                              background: '#e0effe',
                              color: '#4a9dec',
                              padding: '4px 12px',
                              borderRadius: 999,
                              fontSize: 12,
                              fontWeight: 700,
                              marginBottom: 18,
                            }}
                          >
                            {currentCard._requeued && (
                              <>
                                <i className="fa-solid fa-repeat" style={{ marginRight: 5 }} />
                                Ôn lại •{' '}
                              </>
                            )}
                            CÂU HỎI
                          </span>
                          <h2 style={{ fontSize: 22, fontWeight: 800, color: '#111111', lineHeight: 1.45, margin: '0 0 18px' }}>
                            {currentCard.front}
                          </h2>
                          {currentCard.hint && (
                            <div onClick={(e) => e.stopPropagation()} style={{ marginBottom: 14 }}>
                              {showHint ? (
                                <span style={{ fontSize: 13.5, color: '#b45309', background: '#fffbeb', padding: '6px 12px', borderRadius: 8 }}>
                                  <i className="fa-solid fa-lightbulb" style={{ color: '#f59e0b', marginRight: 5 }} />
                                  Gợi ý: {currentCard.hint}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setShowHint(true)}
                                  style={{ background: 'none', border: 'none', color: '#4a9dec', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}
                                >
                                  <i className="fa-regular fa-lightbulb" style={{ color: '#f59e0b', marginRight: 5 }} />
                                  Xem gợi ý
                                </button>
                              )}
                            </div>
                          )}
                          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                            Nhấn vào thẻ hoặc phím <kbd>Space</kbd> để lật xem đáp án
                          </p>
                        </div>

                        {/* Back */}
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)',
                            background: 'linear-gradient(135deg, #f0f7ff 0%, #e0effe 100%)',
                            border: '2px solid #7cc4fa',
                            borderRadius: 20,
                            padding: '32px 28px',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            alignItems: 'center',
                            textAlign: 'center',
                            boxShadow: '0 16px 36px rgba(14, 165, 233, 0.16)',
                            boxSizing: 'border-box',
                          }}
                        >
                          <span
                            style={{
                              background: '#4a9dec',
                              color: '#fff',
                              padding: '4px 12px',
                              borderRadius: 999,
                              fontSize: 12,
                              fontWeight: 700,
                              marginBottom: 16,
                            }}
                          >
                            ĐÁP ÁN
                          </span>
                          <div style={{ fontSize: 17.5, fontWeight: 600, color: '#111111', lineHeight: 1.6, whiteSpace: 'pre-line', maxWidth: 660 }}>
                            {currentCard.back}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Rating Actions */}
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => handleRate('unknown')}
                        style={{
                          padding: '12px 22px',
                          borderRadius: 12,
                          border: '1.5px solid #fca5a5',
                          background: '#fef2f2',
                          color: '#dc2626',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <i className="fa-solid fa-xmark" style={{ marginRight: 6 }} />
                        Chưa nhớ (1)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRate('unsure')}
                        style={{
                          padding: '12px 22px',
                          borderRadius: 12,
                          border: '1.5px solid #fcd34d',
                          background: '#fffbeb',
                          color: '#b45309',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ~ Hơi nhớ (2)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRate('known')}
                        style={{
                          padding: '12px 22px',
                          borderRadius: 12,
                          border: '1.5px solid #86efac',
                          background: '#ecfdf5',
                          color: '#15803d',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <i className="fa-solid fa-check" style={{ marginRight: 6 }} />
                        Đã nhớ (3)
                      </button>
                    </div>
                  </>
                )
              )}
            </>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
