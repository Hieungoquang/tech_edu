import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';

const STATUS_STYLE = {
  ACCEPTED: { bg: '#064e3b', color: '#6ee7b7', label: 'Accepted (AC)' },
  OK: { bg: '#064e3b', color: '#6ee7b7', label: 'Chạy thành công' },
  WRONG_ANSWER: { bg: '#7f1d1d', color: '#fca5a5', label: 'Wrong Answer (WA)' },
  COMPILE_ERROR: { bg: '#0f385e', color: '#7cc4fa', label: 'Compile Error (CE)' },
  RUNTIME_ERROR: { bg: '#0f385e', color: '#7cc4fa', label: 'Runtime Error (RE)' },
  TIME_LIMIT_EXCEEDED: { bg: '#78350f', color: '#fde68a', label: 'Time Limit Exceeded (TLE)' },
  SYSTEM_ERROR: { bg: '#3f3f46', color: '#e4e4e7', label: 'System Error' },
};

export default function ChallengeSolvePage() {
  const { id } = useParams();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [challenge, setChallenge] = useState(null);
  const [publicTests, setPublicTests] = useState([]);
  const [languages, setLanguages] = useState({});
  const [starterCodes, setStarterCodes] = useState({});
  const [isSolved, setIsSolved] = useState(false);

  // Editor state
  const [selectedLang, setSelectedLang] = useState('PYTHON');
  const [codeByLang, setCodeByLang] = useState({});
  const [customInput, setCustomInput] = useState('');
  const [useCustomInput, setUseCustomInput] = useState(false);

  // Console state
  const [consoleTab, setConsoleTab] = useState('result'); // 'result' | 'custom' | 'submissions'
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [judgeResult, setJudgeResult] = useState(null);
  const [submissions, setSubmissions] = useState([]);

  const loadSubmissions = useCallback(async () => {
    try {
      const res = await api.get(`/api/challenges/${id}/submissions`);
      if (Array.isArray(res.data)) {
        setSubmissions(res.data);
      }
    } catch {
      // ignore
    }
  }, [id]);

  useEffect(() => {
    let mounted = true;
    const loadDetail = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/web/challenges/${id}`);
        if (mounted && res.data?.success) {
          setChallenge(res.data.challenge);
          setPublicTests(res.data.publicTests || []);
          const langs = res.data.languages || {};
          setLanguages(langs);
          const starters = res.data.starterCodes || {};
          setStarterCodes(starters);
          setCodeByLang(starters);
          setIsSolved(Boolean(res.data.isSolved));

          const langKeys = Object.keys(langs);
          if (langKeys.length > 0) {
            setSelectedLang(langKeys[0]);
          }
          loadSubmissions();
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải bài tập lập trình.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadDetail();
    return () => { mounted = false; };
  }, [id, loadSubmissions]);

  const currentCode = codeByLang[selectedLang] ?? starterCodes[selectedLang] ?? '';

  const handleCodeChange = (val) => {
    setCodeByLang((prev) => ({ ...prev, [selectedLang]: val }));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = currentCode.substring(0, start) + '    ' + currentCode.substring(end);
      handleCodeChange(next);
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      }, 0);
    }
  };

  const handleRun = async () => {
    if (!currentCode.trim()) {
      toast.warning('Vui lòng nhập mã nguồn trước khi chạy thử.');
      return;
    }
    setRunning(true);
    setConsoleTab('result');
    try {
      const res = await api.post(`/api/challenges/${id}/run`, {
        language: selectedLang,
        sourceCode: currentCode,
        customInput: useCustomInput ? customInput : null,
      });
      setJudgeResult({ ...res.data, mode: 'run' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lỗi khi chạy thử mã nguồn.');
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!currentCode.trim()) {
      toast.warning('Vui lòng nhập mã nguồn trước khi nộp bài.');
      return;
    }
    setSubmitting(true);
    setConsoleTab('result');
    try {
      const res = await api.post(`/api/challenges/${id}/submit`, {
        language: selectedLang,
        sourceCode: currentCode,
        customInput: null,
      });
      setJudgeResult({ ...res.data, mode: 'submit' });
      if (res.data?.status === 'ACCEPTED') {
        setIsSolved(true);
        toast.success('Accepted! Bạn đã vượt qua toàn bộ test case!');
      } else {
        toast.warning(`Kết quả nộp bài: ${res.data?.status || 'Chưa đạt'}`);
      }
      loadSubmissions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lỗi khi nộp bài.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetCode = () => {
    handleCodeChange(starterCodes[selectedLang] || '');
    toast.info('Đã khôi phục mã khởi tạo.');
  };

  if (loading) {
    return (
      <MainLayout hideFooter hideAi>
        <div style={{ textAlign: 'center', padding: 80, color: '#527a9a' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 30, marginBottom: 10 }} />
          <div>Đang tải phòng lập trình...</div>
        </div>
      </MainLayout>
    );
  }

  if (!challenge) {
    return (
      <MainLayout>
        <div style={{ textAlign: 'center', padding: 80 }}>
          <h3>Không tìm thấy bài tập lập trình</h3>
          <Link to="/practice?tab=challenges" className="btn btn-primary">Quay lại danh sách</Link>
        </div>
      </MainLayout>
    );
  }

  const stInfo = judgeResult ? (STATUS_STYLE[judgeResult.status] || STATUS_STYLE.SYSTEM_ERROR) : null;

  return (
    <MainLayout hideFooter hideAi>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 42%) minmax(0, 58%)', height: 'calc(100vh - 68px)', overflow: 'hidden', background: '#1e1f29' }}>
        {/* Left Pane: Problem Description */}
        <div style={{ background: '#fff', borderRight: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
          <div style={{ padding: '18px 22px', borderBottom: '1px solid #edf6ff' }}>
            <div style={{ marginBottom: 8 }}>
              <Link to="/practice?tab=challenges" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#111111', fontWeight: 600, textDecoration: 'none', fontSize: 13 }}>
                <i className="fa-solid fa-arrow-left" /> Quay lại Luyện tập
              </Link>
            </div>
            <h1 style={{ fontSize: '1.3rem', fontWeight: 700, color: '#111111', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span>{challenge.title}</span>
              {isSolved && <i className="fa-solid fa-circle-check" style={{ color: '#4a9dec', fontSize: '1.2rem' }} title="Đã hoàn thành" />}
            </h1>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span
                style={{
                  padding: '3px 10px',
                  borderRadius: 99,
                  fontSize: 12,
                  fontWeight: 700,
                  background: challenge.difficulty === 'EASY' ? '#f0f7ff' : challenge.difficulty === 'MEDIUM' ? '#fffbeb' : '#fee2e2',
                  color: challenge.difficulty === 'EASY' ? '#4a9dec' : challenge.difficulty === 'MEDIUM' ? '#b45309' : '#b91c1c',
                }}
              >
                {challenge.difficulty === 'EASY' ? 'Dễ' : challenge.difficulty === 'MEDIUM' ? 'Trung bình' : 'Khó'}
              </span>
              <span style={{ fontSize: 13, color: '#527a9a' }}><i className="fa-solid fa-clock" /> {challenge.timeLimitMs}ms</span>
              <span style={{ fontSize: 13, color: '#527a9a' }}><i className="fa-solid fa-award" /> {challenge.points} điểm</span>
            </div>
          </div>

          <div style={{ padding: '18px 22px', lineHeight: 1.65, color: '#1e4e68', fontSize: 14.5, flex: 1 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: '#527a9a', marginBottom: 8 }}>
              Yêu cầu bài toán
            </div>
            <div style={{ whiteSpace: 'pre-wrap', marginBottom: 18 }}>
              {challenge.description || 'Không có mô tả chi tiết.'}
            </div>

            {challenge.inputFormat && (
              <>
                <div style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', color: '#527a9a', margin: '16px 0 6px' }}>Định dạng Input</div>
                <div style={{ background: '#f0f7ff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 14px', whiteSpace: 'pre-wrap', fontSize: 13.5 }}>
                  {challenge.inputFormat}
                </div>
              </>
            )}

            {challenge.outputFormat && (
              <>
                <div style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', color: '#527a9a', margin: '16px 0 6px' }}>Định dạng Output</div>
                <div style={{ background: '#f0f7ff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 14px', whiteSpace: 'pre-wrap', fontSize: 13.5 }}>
                  {challenge.outputFormat}
                </div>
              </>
            )}

            {challenge.constraintsText && (
              <>
                <div style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', color: '#527a9a', margin: '16px 0 6px' }}>Ràng buộc</div>
                <div style={{ background: '#f0f7ff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 14px', whiteSpace: 'pre-wrap', fontSize: 13.5 }}>
                  {challenge.constraintsText}
                </div>
              </>
            )}

            {publicTests.length > 0 && (
              <>
                <div style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', color: '#527a9a', margin: '18px 0 8px' }}>
                  Ví dụ (Test case công khai)
                </div>
                {publicTests.map((tc, idx) => (
                  <div key={tc.id || idx} style={{ background: '#edf6ff', borderRadius: 8, padding: 12, marginBottom: 12, fontFamily: 'Consolas, monospace', fontSize: 13 }}>
                    <div style={{ fontWeight: 700, color: '#2b84d8', marginBottom: 4 }}>Ví dụ #{idx + 1}</div>
                    <div style={{ fontWeight: 600, color: '#2b5b7c', fontSize: 12 }}>Input:</div>
                    <pre style={{ margin: '2px 0 8px', whiteSpace: 'pre-wrap', color: '#111111' }}>{tc.input || '(trống)'}</pre>
                    <div style={{ fontWeight: 600, color: '#2b5b7c', fontSize: 12 }}>Output:</div>
                    <pre style={{ margin: '2px 0 0', whiteSpace: 'pre-wrap', color: '#111111' }}>{tc.expectedOutput || '(trống)'}</pre>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Right Pane: Editor & Console */}
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#282a36', minWidth: 0 }}>
          {/* Toolbar */}
          <div style={{ background: '#1e1f29', padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #383a4c', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <select
                value={selectedLang}
                onChange={(e) => setSelectedLang(e.target.value)}
                style={{ background: '#282a36', color: '#f8f8f2', border: '1px solid #44475a', padding: '6px 12px', borderRadius: 6, fontSize: 13.5, outline: 'none', cursor: 'pointer' }}
              >
                {Object.entries(languages).map(([code, info]) => (
                  <option key={code} value={code}>
                    {info.name} {info.available === false ? '(Chưa cài compiler)' : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleResetCode}
                style={{ background: 'transparent', color: '#94a3b8', border: '1px solid #44475a', padding: '6px 10px', borderRadius: 6, fontSize: 12.5, cursor: 'pointer' }}
                title="Khôi phục code mặc định"
              >
                <i className="fa-solid fa-rotate-left" /> Reset
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={handleRun}
                disabled={running || submitting}
                style={{ background: '#2b5b7c', color: '#fff', border: 'none', padding: '7px 14px', borderRadius: 6, fontWeight: 600, fontSize: 13.5, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <i className={`fa-solid ${running ? 'fa-spinner fa-spin' : 'fa-play'}`} />
                {running ? 'Đang chạy...' : 'Chạy thử'}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={running || submitting}
                style={{ background: '#7cc4fa', color: '#111111', border: 'none', padding: '7px 18px', borderRadius: 6, fontWeight: 800, fontSize: 13.5, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <i className={`fa-solid ${submitting ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
                {submitting ? 'Đang chấm...' : 'Nộp bài'}
              </button>
            </div>
          </div>

          {/* Code Textarea */}
          <div style={{ flex: 1, minHeight: 220, display: 'flex' }}>
            <textarea
              value={currentCode}
              onChange={(e) => handleCodeChange(e.target.value)}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              style={{
                width: '100%',
                height: '100%',
                background: '#282a36',
                color: '#f8f8f2',
                border: 'none',
                outline: 'none',
                padding: 16,
                fontFamily: "'JetBrains Mono', Consolas, monospace",
                fontSize: 14,
                lineHeight: 1.55,
                resize: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Bottom Console */}
          <div style={{ height: 250, background: '#1e1f29', borderTop: '2px solid #44475a', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', background: '#181920', borderBottom: '1px solid #383a4c', padding: '0 10px' }}>
              {[
                { key: 'result', label: 'Kết quả chạy / chấm' },
                { key: 'custom', label: 'Custom Input' },
                { key: 'submissions', label: `Lịch sử nộp (${submissions.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setConsoleTab(t.key)}
                  style={{
                    padding: '8px 14px',
                    fontSize: 13,
                    color: consoleTab === t.key ? '#f8f8f2' : '#94a3b8',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: `2px solid ${consoleTab === t.key ? '#7cc4fa' : 'transparent'}`,
                    cursor: 'pointer',
                    fontWeight: consoleTab === t.key ? 700 : 500,
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div style={{ padding: '12px 16px', overflowY: 'auto', flex: 1, fontFamily: 'Consolas, monospace', fontSize: 13, color: '#f8f8f2' }}>
              {consoleTab === 'result' && (
                !judgeResult ? (
                  <div style={{ color: '#94a3b8' }}>Bấm "Chạy thử" hoặc "Nộp bài" để xem kết quả thực thi và test case tại đây.</div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                      <span style={{ background: stInfo.bg, color: stInfo.color, padding: '4px 12px', borderRadius: 6, fontWeight: 700 }}>
                        {stInfo.label}
                      </span>
                      {judgeResult.total > 0 && (
                        <span>Passed: <b>{judgeResult.passed}/{judgeResult.total}</b></span>
                      )}
                      {judgeResult.score > 0 && (
                        <span>Điểm: <b style={{ color: '#7cc4fa' }}>{judgeResult.score}</b></span>
                      )}
                      <span>Max time: <b>{judgeResult.maxRuntimeMs}ms</b></span>
                    </div>

                    {judgeResult.compileOutput && (
                      <pre style={{ background: '#111827', color: '#fca5a5', padding: 10, borderRadius: 6, whiteSpace: 'pre-wrap', marginBottom: 10 }}>
                        {judgeResult.compileOutput}
                      </pre>
                    )}

                    {(judgeResult.tests || []).map((t) => {
                      const ok = t.status === 'ACCEPTED' || t.status === 'OK';
                      return (
                        <div key={t.index} style={{ background: '#282a36', border: `1px solid ${ok ? '#065f46' : '#7f1d1d'}`, borderRadius: 8, padding: 10, marginBottom: 8 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <strong style={{ color: ok ? '#6ee7b7' : '#fca5a5' }}>
                              Test #{t.index} {t.hidden ? '(Ẩn)' : ''} — {t.status}
                            </strong>
                            <span style={{ color: '#94a3b8' }}>{t.timeMs}ms</span>
                          </div>
                          {!t.hidden && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginTop: 6 }}>
                              <div>
                                <div style={{ color: '#94a3b8', fontSize: 11 }}>Input:</div>
                                <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{t.input ?? ''}</pre>
                              </div>
                              {t.expectedOutput != null && (
                                <div>
                                  <div style={{ color: '#94a3b8', fontSize: 11 }}>Expected:</div>
                                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', color: '#93c5fd' }}>{t.expectedOutput}</pre>
                                </div>
                              )}
                              <div>
                                <div style={{ color: '#94a3b8', fontSize: 11 }}>Actual:</div>
                                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', color: ok ? '#6ee7b7' : '#fca5a5' }}>{t.actualOutput ?? ''}</pre>
                              </div>
                            </div>
                          )}
                          {t.error && (
                            <pre style={{ margin: '6px 0 0', color: '#7cc4fa', whiteSpace: 'pre-wrap' }}>{t.error}</pre>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {consoleTab === 'custom' && (
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, cursor: 'pointer', color: '#e2e8f0' }}>
                    <input type="checkbox" checked={useCustomInput} onChange={(e) => setUseCustomInput(e.target.checked)} />
                    <span>Sử dụng Custom Input khi bấm "Chạy thử"</span>
                  </label>
                  <textarea
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    rows={5}
                    placeholder="Nhập dữ liệu stdin tùy chỉnh..."
                    style={{ width: '100%', background: '#282a36', color: '#f8f8f2', border: '1px solid #44475a', borderRadius: 6, padding: 10, fontFamily: 'Consolas, monospace', boxSizing: 'border-box' }}
                  />
                </div>
              )}

              {consoleTab === 'submissions' && (
                submissions.length === 0 ? (
                  <div style={{ color: '#94a3b8' }}>Chưa có lượt nộp bài nào.</div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ color: '#94a3b8', borderBottom: '1px solid #383a4c', textAlign: 'left' }}>
                        <th style={{ padding: '6px 8px' }}>Thời gian</th>
                        <th style={{ padding: '6px 8px' }}>Ngôn ngữ</th>
                        <th style={{ padding: '6px 8px' }}>Trạng thái</th>
                        <th style={{ padding: '6px 8px' }}>Test</th>
                        <th style={{ padding: '6px 8px' }}>Điểm</th>
                      </tr>
                    </thead>
                    <tbody>
                      {submissions.map((s) => (
                        <tr key={s.id} style={{ borderBottom: '1px solid #2d303e' }}>
                          <td style={{ padding: '6px 8px', color: '#cbd5e1' }}>{s.createdAt ? new Date(s.createdAt).toLocaleString('vi-VN') : ''}</td>
                          <td style={{ padding: '6px 8px' }}>{s.language}</td>
                          <td style={{ padding: '6px 8px', color: s.status === 'ACCEPTED' ? '#6ee7b7' : '#fca5a5', fontWeight: 700 }}>{s.status}</td>
                          <td style={{ padding: '6px 8px' }}>{s.passedCount}/{s.totalCount}</td>
                          <td style={{ padding: '6px 8px', color: '#7cc4fa', fontWeight: 700 }}>{s.score}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
