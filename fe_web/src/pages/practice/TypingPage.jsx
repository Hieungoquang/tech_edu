import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';

function formatShortDate(dt) {
  if (!dt) return '';
  try {
    const d = new Date(dt);
    return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  } catch {
    return String(dt);
  }
}

export default function TypingPage() {
  const { user } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [samples, setSamples] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [personalBest, setPersonalBest] = useState(null);
  const [userHistory, setUserHistory] = useState([]);

  // Test settings
  const [duration, setDuration] = useState(60);
  const [selectedSampleId, setSelectedSampleId] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Test state
  const [words, setWords] = useState([]);
  const [wordStatuses, setWordStatuses] = useState([]); // 'pending' | 'correct' | 'wrong'
  const [currentWordIdx, setCurrentWordIdx] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [correctChars, setCorrectChars] = useState(0);
  const [errorChars, setErrorChars] = useState(0);
  const [totalTypedChars, setTotalTypedChars] = useState(0);

  // Result modal
  const [resultModal, setResultModal] = useState(null);

  const inputRef = useRef(null);
  const wordsContainerRef = useRef(null);
  const audioCtxRef = useRef(null);
  const statsRef = useRef({ correctChars: 0, errorChars: 0, totalTypedChars: 0, timeLeft: 60 });

  useEffect(() => {
    statsRef.current = { correctChars, errorChars, totalTypedChars, timeLeft };
  }, [correctChars, errorChars, totalTypedChars, timeLeft]);

  // Inject /css/typing.css dynamically
  useEffect(() => {
    const linkId = 'techedu-typing-css';
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = '/css/typing.css';
      document.head.appendChild(link);
    }
    return () => {
      const el = document.getElementById(linkId);
      if (el) el.remove();
    };
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await api.get('/api/web/practice/typing');
      if (res.data?.success) {
        const list = res.data.samples || [];
        setSamples(list);
        setLeaderboard(res.data.leaderboard || []);
        setPersonalBest(res.data.personalBest || null);
        setUserHistory(res.data.userHistory || []);
        if (list.length > 0 && !selectedSampleId) {
          setSelectedSampleId(list[0].id);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải dữ liệu luyện gõ phím.');
    } finally {
      setLoading(false);
    }
  }, [selectedSampleId]);

  useEffect(() => {
    loadData();
  }, []);

  const currentSample = samples.find((s) => s.id === selectedSampleId) || samples[0];

  const resetTest = useCallback((sampleObj, durSec) => {
    const text = (sampleObj?.content || 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM. Độc lập - Tự do - Hạnh phúc.').trim();
    const arr = text.split(/\s+/).filter(Boolean);
    setWords(arr);
    setWordStatuses(arr.map(() => 'pending'));
    setCurrentWordIdx(0);
    setInputVal('');
    setStarted(false);
    setFinished(false);
    setTimeLeft(durSec);
    setCorrectChars(0);
    setErrorChars(0);
    setTotalTypedChars(0);
    setResultModal(null);
    if (wordsContainerRef.current) wordsContainerRef.current.scrollTop = 0;
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  useEffect(() => {
    if (currentSample) {
      resetTest(currentSample, duration);
    }
  }, [currentSample?.id, duration]);

  const playClick = () => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.03);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.03);
    } catch {
      // ignore audio error
    }
  };

  const finishTest = useCallback(async () => {
    setStarted(false);
    setFinished(true);
    const { correctChars: cc, errorChars: ec, totalTypedChars: tc, timeLeft: tl } = statsRef.current;
    const timeSpent = Math.max(1, duration - tl);
    const minutes = timeSpent / 60;
    const wpm = Math.max(0, Math.round((cc / 5) / minutes));
    const rawWpm = Math.max(0, Math.round((tc / 5) / minutes));
    const cpm = Math.max(0, Math.round(cc / minutes));
    const accuracy = tc > 0 ? Number(((cc / tc) * 100).toFixed(1)) : 100;

    let rankTitle = 'Học viên rèn luyện (Beginner)';
    if (wpm >= 70) rankTitle = 'Bậc thầy soạn thảo (Master)';
    else if (wpm >= 50) rankTitle = 'Chuyên viên thành thạo (Pro Typist)';
    else if (wpm >= 35) rankTitle = 'Chuẩn văn phòng (Proficient)';

    let modalData = {
      wpm,
      rawWpm,
      accuracy,
      cpm,
      xpEarned: 0,
      rankTitle,
      isNewRecord: false,
    };

    if (user) {
      try {
        const res = await api.post('/api/web/practice/typing/save', {
          wpm,
          rawWpm,
          accuracy,
          cpm,
          correctChars: cc,
          errorChars: ec,
          totalChars: tc,
          timeSpentSeconds: timeSpent,
          documentCategory: currentSample?.category || 'ADMINISTRATIVE',
          documentTitle: currentSample?.title || 'Soạn thảo văn bản',
        });
        if (res.data?.success) {
          modalData = {
            ...modalData,
            wpm: res.data.wpm,
            accuracy: res.data.accuracy,
            cpm: res.data.cpm,
            rankTitle: res.data.rankTitle || rankTitle,
            xpEarned: res.data.xpEarned || 0,
            isNewRecord: Boolean(res.data.isNewRecord),
          };
          loadData();
        }
      } catch {
        // ignore save error, still show local modal
      }
    }
    setResultModal(modalData);
  }, [duration, user, currentSample, loadData]);

  // Countdown timer
  useEffect(() => {
    if (!started || finished) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setTimeout(() => finishTest(), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [started, finished, finishTest]);

  // Auto-scroll active word into view
  useEffect(() => {
    const activeEl = document.getElementById(`typing-word-${currentWordIdx}`);
    const container = wordsContainerRef.current;
    if (activeEl && container) {
      if (activeEl.offsetTop > 60) {
        container.scrollTop = activeEl.offsetTop - 50;
      } else {
        container.scrollTop = 0;
      }
    }
  }, [currentWordIdx]);

  const handleInputChange = (e) => {
    if (finished) return;
    const val = e.target.value;
    playClick();

    if (!started && val.length > 0) {
      setStarted(true);
    }

    // Space commits current word
    if (val.endsWith(' ')) {
      const typedWord = val.trim();
      const targetWord = words[currentWordIdx] || '';
      if (!typedWord) {
        setInputVal('');
        return;
      }

      const isWordCorrect = typedWord === targetWord;
      let cc = 0;
      let ec = 0;
      const maxLen = Math.max(typedWord.length, targetWord.length);
      for (let i = 0; i < maxLen; i++) {
        if (typedWord[i] === targetWord[i]) cc++;
        else ec++;
      }
      if (isWordCorrect) cc++; // space

      setCorrectChars((p) => p + cc);
      setErrorChars((p) => p + ec);
      setTotalTypedChars((p) => p + typedWord.length + 1);

      setWordStatuses((prev) => {
        const next = [...prev];
        next[currentWordIdx] = isWordCorrect ? 'correct' : 'wrong';
        return next;
      });

      const nextIdx = currentWordIdx + 1;
      setInputVal('');
      if (nextIdx >= words.length) {
        setCurrentWordIdx(nextIdx);
        setTimeout(() => finishTest(), 50);
      } else {
        setCurrentWordIdx(nextIdx);
      }
      return;
    }

    setInputVal(val);
  };

  const handleDurationChange = async (sec) => {
    if (started && !finished) {
      const ok = await dialog.confirm('Bạn có muốn hủy bài kiểm tra hiện tại để đổi thời gian?');
      if (!ok) return;
    }
    setDuration(sec);
  };

  const handleSampleChange = async (newId) => {
    if (started && !finished) {
      const ok = await dialog.confirm('Bạn có muốn đổi bài văn bản khác không?');
      if (!ok) return;
    }
    setSelectedSampleId(newId);
  };

  const timeElapsed = Math.max(1, duration - timeLeft);
  const liveWpm = started || finished ? Math.max(0, Math.round((correctChars / 5) / (timeElapsed / 60))) : 0;
  const liveAccuracy = totalTypedChars > 0 ? ((correctChars / totalTypedChars) * 100).toFixed(1) : '100';

  return (
    <MainLayout>
      <div style={{ background: '#f0f7ff', color: '#0c4a6e', minHeight: '85vh', paddingBottom: 40 }}>
        <main className="typing-container">
          <div style={{ marginBottom: 14 }}>
            <Link to="/practice?tab=typing" style={{ color: '#0284c7', fontWeight: 600, fontSize: 13.5, textDecoration: 'none' }}>
              <i className="fa-solid fa-arrow-left" /> Quay lại Luyện tập
            </Link>
          </div>

          {/* Hero Banner */}
          <div className="typing-hero">
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.75)', color: '#0284c7', border: '1px solid #dbeafe', padding: '4px 12px', borderRadius: 12, fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>
                <i className="fa-solid fa-keyboard" /> Rèn luyện kỹ năng Soạn thảo Tin học Văn phòng
              </div>
              <h1>Thử thách Gõ phím 10 ngón &amp; Soạn thảo Chuẩn Thể thức</h1>
              <p>Kiểm tra tốc độ gõ (WPM), độ chính xác và độ chuẩn hóa thể thức văn bản hành chính theo Nghị định 30/2020/NĐ-CP cùng các tài liệu văn phòng thực tế.</p>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.78)', border: '1px solid #dbeafe', borderRadius: 16, padding: '14px 22px', textAlign: 'center', color: '#0c4a6e' }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', color: '#0369a1', letterSpacing: 0.5 }}>Kỷ lục cá nhân</div>
              <div style={{ fontSize: 32, fontWeight: 900, lineHeight: 1.1, marginTop: 2, color: '#0c4a6e' }}>
                <span>{personalBest?.wpm || 0}</span> <span style={{ fontSize: 15, fontWeight: 700, color: '#0284c7' }}>WPM</span>
              </div>
              <div style={{ fontSize: 12, color: '#0369a1', fontWeight: 600, marginTop: 4 }}>
                {personalBest ? `Độ chính xác: ${personalBest.accuracy}%` : 'Chưa có kỷ lục'}
              </div>
            </div>
          </div>

          {/* Controls Bar */}
          <div className="typing-controls-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: '#527a9a', textTransform: 'uppercase' }}>Thời gian:</span>
              <div className="pill-group">
                {[
                  { sec: 60, label: '60 giây', icon: 'fa-stopwatch' },
                  { sec: 180, label: '3 phút', icon: 'fa-clock' },
                  { sec: 300, label: '5 phút', icon: 'fa-hourglass-half' },
                ].map((opt) => (
                  <button
                    key={opt.sec}
                    type="button"
                    className={`pill-btn ${duration === opt.sec ? 'active' : ''}`}
                    onClick={() => handleDurationChange(opt.sec)}
                  >
                    <i className={`fa-solid ${opt.icon}`} /> {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: '#527a9a', textTransform: 'uppercase' }}>Chủ đề văn bản:</span>
              <select
                value={selectedSampleId}
                onChange={(e) => handleSampleChange(e.target.value)}
                style={{ padding: '7px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5, fontWeight: 600, color: '#0c4a6e', background: '#fff', outline: 'none', cursor: 'pointer', maxWidth: 340 }}
              >
                {samples.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.categoryName}] {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className={`pill-btn ${soundEnabled ? 'active' : ''}`}
                onClick={() => setSoundEnabled((v) => !v)}
              >
                <i className={`fa-solid ${soundEnabled ? 'fa-volume-high' : 'fa-volume-xmark'}`} /> Âm thanh
              </button>
              <button type="button" className="btn-typing-restart" onClick={() => resetTest(currentSample, duration)}>
                <i className="fa-solid fa-rotate-right" /> Làm lại
              </button>
            </div>
          </div>

          {/* Live Stats Panel */}
          <div className="typing-stats-panel">
            <div className="stat-box">
              <div className="stat-box-label"><i className="fa-solid fa-hourglass-start" style={{ color: '#f59e0b' }} /> Thời gian còn lại</div>
              <div className="stat-box-val timer">{timeLeft}s</div>
            </div>
            <div className="stat-box">
              <div className="stat-box-label"><i className="fa-solid fa-gauge-high" style={{ color: '#0ea5e9' }} /> Tốc độ gõ (WPM)</div>
              <div className="stat-box-val wpm">{liveWpm}</div>
            </div>
            <div className="stat-box">
              <div className="stat-box-label"><i className="fa-solid fa-bullseye" style={{ color: '#0284c7' }} /> Độ chính xác</div>
              <div className="stat-box-val accuracy">{liveAccuracy}%</div>
            </div>
            <div className="stat-box">
              <div className="stat-box-label"><i className="fa-solid fa-triangle-exclamation" style={{ color: '#ef4444' }} /> Ký tự lỗi</div>
              <div className="stat-box-val errors">{errorChars}</div>
            </div>
          </div>

          {/* Interactive Typing Arena */}
          <div className={`typing-arena-card ${started ? 'active-focus' : ''}`} onClick={() => inputRef.current?.focus()}>
            <div className="typing-doc-header">
              <div className="typing-doc-title">
                <i className="fa-solid fa-file-lines" style={{ color: '#0ea5e9' }} />
                <span>{currentSample?.title || 'Đang tải văn bản...'}</span>
              </div>
              <span style={{ fontSize: 12.5, color: '#527a9a', fontWeight: 500 }}>
                {started ? (
                  <><i className="fa-solid fa-fire" style={{ color: '#f97316' }} /> Đang tính giờ! Hãy giữ vững nhịp gõ chính xác...</>
                ) : (
                  <><i className="fa-solid fa-lightbulb" style={{ color: '#f59e0b' }} /> Bấm vào khung và bắt đầu gõ để tính giờ tự động</>
                )}
              </span>
            </div>

            <div className="typing-words-display" ref={wordsContainerRef}>
              {loading ? (
                <div style={{ color: '#527a9a', padding: 20 }}>Đang tải mẫu văn bản...</div>
              ) : (
                words.map((word, wIdx) => {
                  const isCurrent = wIdx === currentWordIdx;
                  const status = wordStatuses[wIdx];
                  return (
                    <span
                      key={wIdx}
                      id={`typing-word-${wIdx}`}
                      className={`word ${isCurrent ? 'current' : ''} ${status === 'correct' ? 'correct' : status === 'wrong' ? 'wrong' : ''}`}
                    >
                      {word.split('').map((ch, cIdx) => {
                        let cls = 'char';
                        if (isCurrent && cIdx < inputVal.length) {
                          cls += inputVal[cIdx] === ch ? ' correct' : ' wrong';
                        }
                        return (
                          <span key={cIdx} className={cls}>
                            {ch}
                          </span>
                        );
                      })}
                    </span>
                  );
                })
              )}
            </div>

            <div style={{ marginTop: 18 }}>
              <input
                ref={inputRef}
                type="text"
                value={inputVal}
                onChange={handleInputChange}
                disabled={finished || loading}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Gõ từ tại đây và nhấn Space..."
                style={{
                  width: '100%',
                  padding: '12px 18px',
                  borderRadius: 12,
                  border: '1.5px solid #cbd5e1',
                  fontSize: 16,
                  fontFamily: "'JetBrains Mono', monospace",
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div className="typing-arena-footer">
              <div style={{ fontSize: 13, color: '#527a9a' }}>
                Tiến độ: <b>{Math.min(currentWordIdx, words.length)}/{words.length}</b> từ
              </div>
              <span style={{ fontSize: 12, color: '#527a9a' }}>
                Hỗ trợ bộ gõ tiếng Việt Telex / VNI / Microsoft
              </span>
            </div>
          </div>

          {/* Leaderboard & Personal History */}
          <div className="typing-secondary-grid">
            <div className="widget-card">
              <h3 className="widget-title">
                <i className="fa-solid fa-trophy" style={{ color: '#eab308' }} /> Bảng Xếp Hạng Cao Thủ Soạn Thảo (Top 10)
              </h3>
              {leaderboard.length > 0 ? (
                <div style={{ overflowX: 'auto' }}>
                  <table className="leaderboard-table">
                    <thead>
                      <tr>
                        <th style={{ width: 45 }}>Hạng</th>
                        <th>Học viên</th>
                        <th>Tốc độ</th>
                        <th>Chính xác</th>
                        <th>Danh hiệu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((u, idx) => (
                        <tr key={idx}>
                          <td>
                            <span className={`rank-badge-num ${u.rank === 1 ? 'rank-badge-1' : u.rank === 2 ? 'rank-badge-2' : u.rank === 3 ? 'rank-badge-3' : ''}`}>
                              {u.rank || idx + 1}
                            </span>
                          </td>
                          <td><b>{u.userName}</b></td>
                          <td><b style={{ color: '#0ea5e9' }}>{u.wpm} WPM</b></td>
                          <td>{u.accuracy}%</td>
                          <td>
                            <span style={{ fontSize: 11, background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                              {u.rankTitle}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: 24, color: '#527a9a', fontSize: 13.5 }}>
                  Chưa có lượt thi đấu nào. Hãy là người đầu tiên lập kỷ lục!
                </div>
              )}
            </div>

            <div className="widget-card">
              <h3 className="widget-title">
                <i className="fa-solid fa-clock-rotate-left" style={{ color: '#0284c7' }} /> Lịch sử kiểm tra gần đây
              </h3>
              {userHistory.length > 0 ? (
                userHistory.map((h) => (
                  <div key={h.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #edf6ff' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0c4a6e' }}>{h.documentTitle}</div>
                      <div style={{ fontSize: 11.5, color: '#527a9a' }}>{formatShortDate(h.createdAt)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 15, fontWeight: 800, color: '#0ea5e9' }}>{h.wpm} WPM</div>
                      <div style={{ fontSize: 11.5, color: '#527a9a' }}>{h.accuracy}% chính xác</div>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', padding: 24, color: '#527a9a', fontSize: 13.5 }}>
                  Bạn chưa hoàn thành bài thử thách nào. Hãy bắt đầu ngay phía trên!
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Result Modal */}
        {resultModal && (
          <div className="typing-modal-overlay" style={{ display: 'flex' }}>
            <div className="typing-modal-card">
              <div className="typing-modal-header">
                <div style={{ fontSize: 42, marginBottom: 8, color: '#f59e0b' }}><i className="fa-solid fa-trophy" /></div>
                <h2 style={{ margin: '0 0 4px', fontSize: 22, fontWeight: 800, color: '#0c4a6e' }}>HOÀN THÀNH BÀI THỬ THÁCH!</h2>
                <p style={{ margin: 0, fontSize: 14, color: '#0369a1', fontWeight: 600 }}>{resultModal.rankTitle}</p>
              </div>
              <div className="typing-modal-body">
                <div className="result-grid-summary">
                  <div className="result-item-box">
                    <div className="lbl">Tốc độ gõ</div>
                    <div className="val" style={{ color: '#0ea5e9' }}>{resultModal.wpm} WPM</div>
                  </div>
                  <div className="result-item-box">
                    <div className="lbl">Độ chính xác</div>
                    <div className="val" style={{ color: '#0284c7' }}>{resultModal.accuracy}%</div>
                  </div>
                  <div className="result-item-box">
                    <div className="lbl">Ký tự gõ / phút (CPM)</div>
                    <div className="val" style={{ color: '#7c3aed' }}>{resultModal.cpm} CPM</div>
                  </div>
                  <div className="result-item-box">
                    <div className="lbl">Thưởng kinh nghiệm</div>
                    <div className="val" style={{ color: '#d97706' }}>+{resultModal.xpEarned} XP</div>
                  </div>
                </div>

                {resultModal.isNewRecord && (
                  <div style={{ background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 12, padding: '12px 16px', marginBottom: 20, textAlign: 'center', color: '#92400e', fontWeight: 700, fontSize: 13.5 }}>
                    <i className="fa-solid fa-star" style={{ color: '#f59e0b' }} /> CHÚC MỪNG: BẠN ĐÃ LẬP KỶ LỤC TỐC ĐỘ GÕ PHÍM MỚI!
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => resetTest(currentSample, duration)}
                    style={{ flex: 1, padding: 12, fontWeight: 700, borderRadius: 10, background: '#0ea5e9', color: '#fff', border: 'none', cursor: 'pointer' }}
                  >
                    <i className="fa-solid fa-rotate-right" /> Thử thách lại
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultModal(null)}
                    style={{ padding: '12px 20px', fontWeight: 600, borderRadius: 10, border: '1px solid #cbd5e1', color: '#1e4e68', background: '#fff', cursor: 'pointer' }}
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
