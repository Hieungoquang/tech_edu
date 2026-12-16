import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import { formatScore10 } from '../../utils/scoreFormat';
import AiChatWidget, { Markdown } from '../../components/AiChatWidget';
import { formatRecDuration, useVoiceTutor } from '../../components/voice/useVoiceTutor';
import '../../components/AiChatWidget.css';
import './CodingPractice.css';

const STATUS_META = {
  QUEUED: { label: 'Đang chờ chấm...', color: '#64748b', bg: '#f1f5f9', icon: 'fa-clock' },
  RUNNING: { label: 'Đang thực thi trên Judge0...', color: '#2563eb', bg: '#eff6ff', icon: 'fa-spinner fa-spin' },
  ACCEPTED: { label: 'Accepted (Đạt 100%)', color: '#047857', bg: '#ecfdf5', icon: 'fa-circle-check' },
  WRONG_ANSWER: { label: 'Wrong Answer (Sai kết quả)', color: '#dc2626', bg: '#fef2f2', icon: 'fa-circle-xmark' },
  COMPILATION_ERROR: { label: 'Compilation Error (Lỗi biên dịch)', color: '#b45309', bg: '#fffbeb', icon: 'fa-bug' },
  RUNTIME_ERROR: { label: 'Runtime Error (Lỗi thực thi)', color: '#dc2626', bg: '#fef2f2', icon: 'fa-triangle-exclamation' },
  TIME_LIMIT_EXCEEDED: { label: 'Time Limit Exceeded (Quá thời gian)', color: '#165996', bg: '#f0f7ff', icon: 'fa-hourglass-end' },
  MEMORY_LIMIT_EXCEEDED: { label: 'Memory Limit Exceeded (Quá bộ nhớ)', color: '#7c3aed', bg: '#f5f3ff', icon: 'fa-memory' },
  INTERNAL_ERROR: { label: 'Internal Error (Lỗi máy chủ chấm)', color: '#b91c1c', bg: '#fef2f2', icon: 'fa-server' },
};

function safeParseJson(str, fallback = []) {
  if (!str) return fallback;
  try {
    const v = JSON.parse(str);
    return Array.isArray(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

export default function CodingPracticeWorkspacePage() {
  const { id, lang } = useParams();
  const lockedLang = lang ? String(lang).toLowerCase() : null;
  const navigate = useNavigate();
  const toast = useToast();
  const dialog = useDialog();

  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState(null);
  const [selectedLang, setSelectedLang] = useState(lockedLang || 'python');
  const [codeByLang, setCodeByLang] = useState({});
  const [draftStatus, setDraftStatus] = useState('');

  // Workspace UI preferences
  const [theme, setTheme] = useState(() => localStorage.getItem('cp_theme') || 'light');
  const [fontSize, setFontSize] = useState(() => Number(localStorage.getItem('cp_font') || 14));
  const [fullscreen, setFullscreen] = useState(false);
  const [leftWidthPct, setLeftWidthPct] = useState(44);
  const [dragging, setDragging] = useState(false);

  // Left panel tabs: PROBLEM | HISTORY | AI
  const [leftTab, setLeftTab] = useState('PROBLEM');
  const [revealedHints, setRevealedHints] = useState(0);

  // Submissions & Execution state
  const [history, setHistory] = useState([]);
  const [consoleTab, setConsoleTab] = useState('RESULTS'); // RESULTS | CUSTOM
  const [customInput, setCustomInput] = useState('');
  const [running, setRunning] = useState(false);
  const [activeSubmission, setActiveSubmission] = useState(null);

  // AI Tutor state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);
  const [aiInput, setAiInput] = useState('');
  const [aiCopiedIdx, setAiCopiedIdx] = useState(null);
  const [aiFeedbackMap, setAiFeedbackMap] = useState({});

  const pollTimerRef = useRef(null);
  const draftTimerRef = useRef(null);
  const aiEndRef = useRef(null);
  const aiInputRef = useRef(null);
  const askAiRef = useRef(null);

  const codingVoice = useVoiceTutor({
    enabled: leftTab === 'AI',
    onTranscriptReady: ({ transcript, autoSend }) => {
      const cleaned = String(transcript || '').trim();
      if (!cleaned) return;
      if (autoSend) {
        askAiRef.current?.('CUSTOM', cleaned, { fromVoice: true });
      } else {
        setAiInput(cleaned);
        aiInputRef.current?.focus();
      }
    },
  });
  const codingVoiceRef = useRef(codingVoice);
  codingVoiceRef.current = codingVoice;

  useEffect(() => {
    if (leftTab === 'AI') {
      aiEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [leftTab, aiMessages, aiLoading]);

  useEffect(() => {
    localStorage.setItem('cp_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('cp_font', String(fontSize));
  }, [fontSize]);

  // Resizable split-pane mouse handlers
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const pct = (e.clientX / window.innerWidth) * 100;
      setLeftWidthPct(Math.max(25, Math.min(68, pct)));
    };
    const onUp = () => setDragging(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [dragging]);

  const loadHistory = useCallback(async () => {
    try {
      const params = lockedLang ? { language: lockedLang } : {};
      const res = await api.get(`/api/coding-practice/problems/${id}/submissions`, { params });
      setHistory(res.data.submissions || []);
    } catch {
      // unauthenticated or empty
    }
  }, [id, lockedLang]);

  const loadProblem = useCallback(async () => {
    setLoading(true);
    setActiveSubmission(null);
    setRevealedHints(0);
    setAiMessages([]);
    try {
      const params = lockedLang ? { language: lockedLang } : {};
      const res = await api.get(`/api/coding-practice/problems/${id}`, { params });
      const p = res.data.problem;
      setProblem(p);

      const langs = p.languageConfigs || [];
      const targetLang = lockedLang && langs.some((lc) => lc.languageCode === lockedLang)
        ? lockedLang
        : (langs[0]?.languageCode || 'python');
      setSelectedLang(targetLang);

      const initialCodes = {};
      langs.forEach((lc) => {
        const localKey = `cp_draft_${id}_${lc.languageCode}`;
        const serverDraft = p.drafts?.[lc.languageCode];
        const localDraft = localStorage.getItem(localKey);
        initialCodes[lc.languageCode] = serverDraft ?? localDraft ?? lc.starterCode ?? '';
      });
      setCodeByLang(initialCodes);
      loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải bài tập lập trình.');
      navigate('/coding-practice');
    } finally {
      setLoading(false);
    }
  }, [id, toast, navigate, loadHistory]);

  useEffect(() => {
    loadProblem();
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [loadProblem]);

  const currentCode = codeByLang[selectedLang] ?? '';
  const currentLangConfig = (problem?.languageConfigs || []).find((l) => l.languageCode === selectedLang);

  // Auto-save draft (debounced 1500ms to Backend + instant localStorage)
  const handleCodeChange = (val) => {
    const nextCode = val ?? '';
    setCodeByLang((prev) => ({ ...prev, [selectedLang]: nextCode }));
    localStorage.setItem(`cp_draft_${id}_${selectedLang}`, nextCode);
    setDraftStatus('Đang lưu nháp...');

    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(async () => {
      try {
        await api.put(`/api/coding-practice/problems/${id}/draft`, {
          languageCode: selectedLang,
          sourceCode: nextCode,
        });
        setDraftStatus('Đã lưu nháp');
      } catch {
        setDraftStatus('Đã lưu cục bộ');
      }
    }, 1500);
  };

  const handleResetStarter = async () => {
    const ok = await dialog.confirm(
      'Khôi phục lại code mẫu ban đầu? Các thay đổi hiện tại trong trình soạn thảo sẽ bị ghi đè.',
      'Khôi phục code mẫu'
    );
    if (!ok) return;
    const starter = currentLangConfig?.starterCode || '';
    handleCodeChange(starter);
    toast.success('Đã khôi phục code mẫu.');
  };

  const startPolling = (submissionId) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await api.get(`/api/coding-practice/submissions/${submissionId}`);
        const sub = res.data.submission;
        setActiveSubmission(sub);
        if (sub.terminal) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
          setRunning(false);
          if (sub.runType === 'SUBMIT') {
            loadHistory();
            if (sub.status === 'ACCEPTED') {
              toast.success(`Chúc mừng! Bạn đạt ${formatScore10(sub.score)} / 10 điểm!`);
              setProblem((prev) => (prev ? { ...prev, progressStatus: 'SOLVED', bestScore: sub.score } : prev));
            }
          }
        }
      } catch {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
        setRunning(false);
      }
    }, 800);
  };

  const executeCode = async (type) => {
    if (!currentCode.trim()) {
      toast.warning('Vui lòng nhập mã nguồn trước khi chạy.');
      return;
    }
    setRunning(true);
    setConsoleTab('RESULTS');
    setActiveSubmission({
      status: 'QUEUED',
      runType: type,
      results: [],
      score: 0,
      maxScore: 10,
    });
    try {
      const endpoint =
        type === 'RUN'
          ? `/api/coding-practice/problems/${id}/run`
          : `/api/coding-practice/problems/${id}/submit`;
      const payload = {
        languageCode: selectedLang,
        sourceCode: currentCode,
      };
      if (type === 'RUN' && customInput.trim()) {
        payload.customInput = customInput;
      }
      const res = await api.post(endpoint, payload);
      startPolling(res.data.submissionId);
    } catch (err) {
      setRunning(false);
      setActiveSubmission(null);
      toast.error(err.response?.data?.error || 'Không thể gửi bài chấm.');
    }
  };

  const askAi = async (mode, customQ = '', opts = {}) => {
    const fromVoice = Boolean(opts?.fromVoice);
    setLeftTab('AI');
    codingVoiceRef.current?.stopSpeaking();
    setAiLoading(true);
    const labelMap = {
      HINT: 'Cho mình gợi ý từng bước để giải bài này',
      EXPLAIN_ERROR: 'Giải thích lỗi trong lần chạy gần nhất giúp mình',
      REVIEW_CODE: 'Phân tích độ phức tạp và gợi ý tối ưu đoạn code hiện tại',
      TRACE_EXAMPLE: 'Chạy tay từng bước (dry-run) minh họa trên ví dụ mẫu giúp mình',
      EDGE_CASES: 'Gợi ý các test case biên dễ sai cho bài này',
      STUDY_DOCS: 'Gợi ý tài liệu học tập liên quan đến bài này',
      CUSTOM: customQ,
    };
    const userMsg = labelMap[mode] || customQ;
    const historyPayload = aiMessages.slice(-6).map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: String(m.text || '').slice(0, 600),
    }));

    setAiMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    if (mode === 'CUSTOM') setAiInput('');

    const errorLog = [
      activeSubmission?.status,
      activeSubmission?.compileOutput,
      activeSubmission?.errorMessage,
      ...(activeSubmission?.results || []).filter((r) => !r.passed && r.stderr).map((r) => r.stderr),
    ]
      .filter(Boolean)
      .join('\n');

    const failedCases = (activeSubmission?.results || [])
      .filter((r) => !r.passed && !r.hidden)
      .slice(0, 3)
      .map(
        (r, i) =>
          `Case #${i + 1} (${r.status || 'FAIL'}): Input=${JSON.stringify(r.stdin ?? r.input ?? '')} | Kỳ vọng=${JSON.stringify(r.expectedOutput ?? '')} | Thực tế=${JSON.stringify(r.actualOutput ?? r.stdout ?? '')}`
      )
      .join('\n');

    try {
      const res = await api.post(`/api/coding-practice/problems/${id}/ai-assist`, {
        mode,
        languageCode: selectedLang,
        sourceCode: currentCode,
        errorLog,
        failedCases,
        question: customQ,
        history: historyPayload,
      });
      const answerText = res.data.answer || 'AI chưa trả về nội dung.';
      const msgKey = `cp-ai-${Date.now()}`;
      setAiMessages((prev) => [
        ...prev,
        { id: msgKey, role: 'ai', text: answerText, sources: res.data.sources || [] },
      ]);
      if ((fromVoice || codingVoiceRef.current?.autoSpeak) && answerText) {
        codingVoiceRef.current?.speakMessage(answerText, msgKey);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể kết nối AI Trợ giảng.');
    } finally {
      setAiLoading(false);
    }
  };
  askAiRef.current = askAi;

  if (loading || !problem) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#64748b', gap: 10 }}>
        <i className="fa-solid fa-spinner fa-spin" /> Đang tải không gian lập trình...
      </div>
    );
  }

  const examples = safeParseJson(problem.examplesJson, []);
  const hints = safeParseJson(problem.hintsJson, []);
  const verdict = activeSubmission ? STATUS_META[activeSubmission.status] || STATUS_META.INTERNAL_ERROR : null;

  return (
    <div className={`cp-ws-root ${theme === 'dark' ? 'dark' : ''}`}>
      {/* Top Bar */}
      <div className="cp-ws-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <Link
            to={lockedLang ? `/coding/${lockedLang}` : '/coding'}
            className="btn btn-outline btn-sm"
            style={{ textDecoration: 'none', whiteSpace: 'nowrap' }}
          >
            <i className="fa-solid fa-arrow-left" /> {lockedLang ? `Lộ trình ${lockedLang === 'java' ? 'Java' : 'Python'}` : 'Danh sách'}
          </Link>
          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 800, fontSize: 15 }}>
            <span style={{ color: '#2b84d8', marginRight: 6 }}>{problem.code}</span>
            {problem.title}
          </div>
          {problem.progressStatus === 'SOLVED' && (
            <span className="cp-badge cp-badge-solved">
              <i className="fa-solid fa-circle-check" /> Đã hoàn thành
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={!problem.prevProblemId}
            onClick={() => navigate(lockedLang ? `/coding/${lockedLang}/problem/${problem.prevProblemId}` : `/coding-practice/${problem.prevProblemId}`)}
            title="Bài trước"
          >
            <i className="fa-solid fa-chevron-left" /> Bài trước
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={!problem.nextProblemId}
            onClick={() => navigate(lockedLang ? `/coding/${lockedLang}/problem/${problem.nextProblemId}` : `/coding-practice/${problem.nextProblemId}`)}
            title="Bài tiếp theo"
          >
            Bài tiếp <i className="fa-solid fa-chevron-right" />
          </button>
          <select
            className="cp-select"
            style={{ padding: '5px 8px', fontSize: 12.5 }}
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            title="Cỡ chữ trình soạn thảo"
          >
            {[12, 13, 14, 15, 16, 18, 20].map((s) => (
              <option key={s} value={s}>{s}px</option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title="Chuyển giao diện sáng / tối"
          >
            <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setFullscreen((f) => !f)}
            title={fullscreen ? 'Thu nhỏ trình soạn thảo' : 'Phóng to trình soạn thảo'}
          >
            <i className={`fa-solid ${fullscreen ? 'fa-compress' : 'fa-expand'}`} />
          </button>
        </div>
      </div>

      {/* Main 2-Column Resizable Area */}
      <div className="cp-ws-main">
        {!fullscreen && (
          <>
            <div className="cp-ws-left" style={{ width: `${leftWidthPct}%` }}>
              <div className="cp-ws-tabs">
                <button
                  type="button"
                  className={`cp-ws-tab ${leftTab === 'PROBLEM' ? 'active' : ''}`}
                  onClick={() => setLeftTab('PROBLEM')}
                >
                  <i className="fa-regular fa-file-lines" /> Đề bài
                </button>
                <button
                  type="button"
                  className={`cp-ws-tab ${leftTab === 'HISTORY' ? 'active' : ''}`}
                  onClick={() => {
                    setLeftTab('HISTORY');
                    loadHistory();
                  }}
                >
                  <i className="fa-solid fa-clock-rotate-left" /> Lịch sử ({history.length})
                </button>
                <button
                  type="button"
                  className={`cp-ws-tab ${leftTab === 'AI' ? 'active' : ''}`}
                  onClick={() => setLeftTab('AI')}
                >
                  <i className="fa-solid fa-robot" /> AI Trợ giảng
                </button>
              </div>

              {leftTab === 'AI' ? (
                <div className="cp-ws-ai-shell">
                  <div className="clippy-header">
                    <div className="clippy-header-avatar">
                      <img src="/images/clippy.webp" alt="Clippy" />
                    </div>
                    <div className="clippy-header-title">
                      <strong>Clippy AI</strong>
                      <span className="clippy-header-subtitle">Trợ giảng lập trình · {selectedLang === 'java' ? 'Java' : 'Python'}</span>
                      <span className="clippy-header-status" style={{ color: codingVoice.statusMeta?.color || '#16a34a' }}>
                        <i className="clippy-status-dot" style={{ background: codingVoice.statusMeta?.color || '#16a34a' }} />
                        {aiLoading ? 'Đang phân tích code...' : codingVoice.statusMeta?.label || 'Sẵn sàng hỗ trợ'}
                      </span>
                    </div>
                    <div className="clippy-header-actions">
                      <button
                        type="button"
                        className="clippy-header-btn"
                        onClick={() => {
                          codingVoice.setAutoSpeak((v) => !v);
                          if (codingVoice.isSpeaking) codingVoice.stopSpeaking();
                        }}
                        title={codingVoice.autoSpeak ? 'Đang bật tự đọc câu trả lời (nhấn để tắt)' : 'Đang tắt tự đọc câu trả lời (nhấn để bật)'}
                      >
                        <i className={`fa-solid ${codingVoice.autoSpeak ? 'fa-volume-high' : 'fa-volume-xmark'}`} />
                      </button>
                      <button
                        type="button"
                        className="clippy-header-btn"
                        onClick={() => {
                          codingVoice.stopSpeaking();
                          setAiMessages([]);
                        }}
                        title="Cuộc trò chuyện mới"
                      >
                        <i className="fa-regular fa-pen-to-square" />
                      </button>
                    </div>
                  </div>

                  <div className="clippy-messages">
                    <div className="clippy-date-divider">Hôm nay</div>

                    <div className="clippy-msg-row assistant">
                      <div className="clippy-msg-avatar">
                        <img src="/images/clippy.webp" alt="" />
                      </div>
                      <div className="clippy-msg-col">
                        <div className="clippy-msg assistant">
                          <Markdown
                            text={`**Xin chào! 👋**\nMình là Clippy, trợ giảng lập trình AI của TechEdu. Mình có thể gợi ý từng bước, giải thích lỗi code hoặc tra cứu tài liệu cho bài **${problem.code}** (không thay thế chấm điểm bằng test case).`}
                          />
                        </div>
                      </div>
                    </div>

                    {aiMessages.map((m, idx) => {
                      const isUser = m.role === 'user';
                      return (
                        <div key={idx} className={`clippy-msg-row ${isUser ? 'user' : 'assistant'}`}>
                          {!isUser && (
                            <div className="clippy-msg-avatar">
                              <img src="/images/clippy.webp" alt="" />
                            </div>
                          )}
                          <div className="clippy-msg-col">
                            <div className={`clippy-msg ${isUser ? 'user' : 'assistant'}`}>
                              <Markdown text={m.text} />

                              {!isUser && Array.isArray(m.sources) && m.sources.length > 0 && (
                                <details className="clippy-sources">
                                  <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#2b84d8' }}>
                                    <i className="fa-solid fa-book-bookmark" /> Nguồn tham khảo ({m.sources.length})
                                  </summary>
                                  {m.sources.map((src, si) => (
                                    <div key={si} className="clippy-source-item">
                                      <strong>{src.sourceTitle || 'Tài liệu'}</strong>
                                      {src.pageNumber ? ` • Trang ${src.pageNumber}` : ''}
                                      {typeof src.similarityScore === 'number' && src.similarityScore > 0 && (
                                        <span style={{ color: '#16a34a', fontWeight: 600 }}>
                                          {' '}• {Math.round(src.similarityScore * 100)}% khớp
                                        </span>
                                      )}
                                      {src.snippet && (
                                        <div style={{ marginTop: 3, color: '#64748b' }}>
                                          {src.snippet.length > 180 ? `${src.snippet.slice(0, 180)}…` : src.snippet}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </details>
                              )}
                            </div>

                            {!isUser && (() => {
                              const msgKey = m.id || `cp-ai-${idx}`;
                              const isThisSpeaking = codingVoice.isSpeaking && codingVoice.speakingMessageKey === msgKey;
                              const isThisLoading = codingVoice.loadingAudioKey === msgKey;
                              return (
                              <div className="clippy-msg-tools">
                                {isThisSpeaking ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={codingVoice.togglePausePlayback}
                                      title={codingVoice.isPaused ? 'Tiếp tục phát' : 'Tạm dừng'}
                                      className="active"
                                    >
                                      <i className={`fa-solid ${codingVoice.isPaused ? 'fa-play' : 'fa-pause'}`} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={codingVoice.stopSpeaking}
                                      title="Dừng phát"
                                      className="active"
                                    >
                                      <i className="fa-solid fa-stop" />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => codingVoice.speakMessage(m.text, msgKey)}
                                    title={isThisLoading ? 'Đang tạo giọng nói...' : 'Nghe câu trả lời'}
                                    className={isThisLoading ? 'active' : ''}
                                  >
                                    <i className={`fa-solid ${isThisLoading ? 'fa-spinner fa-spin' : 'fa-volume-high'}`} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(m.text || '');
                                    setAiCopiedIdx(idx);
                                    setTimeout(() => setAiCopiedIdx((cur) => (cur === idx ? null : cur)), 1500);
                                  }}
                                  title={aiCopiedIdx === idx ? 'Đã sao chép' : 'Sao chép'}
                                  className={aiCopiedIdx === idx ? 'active' : ''}
                                >
                                  <i className={`fa-${aiCopiedIdx === idx ? 'solid fa-check' : 'regular fa-copy'}`} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAiFeedbackMap((prev) => ({ ...prev, [idx]: prev[idx] === 'up' ? null : 'up' }))}
                                  title="Hữu ích"
                                  className={aiFeedbackMap[idx] === 'up' ? 'active' : ''}
                                >
                                  <i className={`fa-${aiFeedbackMap[idx] === 'up' ? 'solid' : 'regular'} fa-thumbs-up`} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAiFeedbackMap((prev) => ({ ...prev, [idx]: prev[idx] === 'down' ? null : 'down' }))}
                                  title="Chưa hữu ích"
                                  className={aiFeedbackMap[idx] === 'down' ? 'active' : ''}
                                >
                                  <i className={`fa-${aiFeedbackMap[idx] === 'down' ? 'solid' : 'regular'} fa-thumbs-down`} />
                                </button>
                                <button
                                  type="button"
                                  disabled={aiLoading}
                                  onClick={() => {
                                    for (let i = idx - 1; i >= 0; i -= 1) {
                                      if (aiMessages[i]?.role === 'user' && aiMessages[i]?.text) {
                                        askAi('CUSTOM', aiMessages[i].text);
                                        return;
                                      }
                                    }
                                  }}
                                  title="Tạo lại câu trả lời"
                                >
                                  <i className="fa-solid fa-rotate" />
                                </button>
                              </div>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })}

                    {aiLoading && (
                      <div className="clippy-msg-row assistant">
                        <div className="clippy-msg-avatar">
                          <img src="/images/clippy.webp" alt="" />
                        </div>
                        <div className="clippy-msg-col">
                          <div className="clippy-msg assistant">
                            <span className="clippy-typing">
                              <span />
                              <span />
                              <span />
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={aiEndRef} />
                  </div>

                  <div className="clippy-bottom">
                    <div className="clippy-suggest-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, marginBottom: 8 }}>
                      <button type="button" className="clippy-suggest-btn" disabled={aiLoading} onClick={() => askAi('HINT')}>
                        <i className="fa-regular fa-lightbulb" />
                        <span>Gợi ý bước</span>
                      </button>
                      <button type="button" className="clippy-suggest-btn" disabled={aiLoading} onClick={() => askAi('EXPLAIN_ERROR')}>
                        <i className="fa-solid fa-bug" />
                        <span>Sửa lỗi</span>
                      </button>
                      <button type="button" className="clippy-suggest-btn" disabled={aiLoading} onClick={() => askAi('REVIEW_CODE')}>
                        <i className="fa-solid fa-magnifying-glass-chart" />
                        <span>Tối ưu Big-O</span>
                      </button>
                      <button type="button" className="clippy-suggest-btn" disabled={aiLoading} onClick={() => askAi('TRACE_EXAMPLE')}>
                        <i className="fa-solid fa-shoe-prints" />
                        <span>Chạy tay</span>
                      </button>
                      <button type="button" className="clippy-suggest-btn" disabled={aiLoading} onClick={() => askAi('EDGE_CASES')}>
                        <i className="fa-solid fa-shield-halved" />
                        <span>Test biên</span>
                      </button>
                      <button type="button" className="clippy-suggest-btn" disabled={aiLoading} onClick={() => askAi('STUDY_DOCS')}>
                        <i className="fa-solid fa-book" />
                        <span>Tài liệu RAG</span>
                      </button>
                    </div>

                    <form
                      className={`clippy-input-box${codingVoice.isListening ? ' is-recording' : ''}`}
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (aiInput.trim() && !aiLoading) askAi('CUSTOM', aiInput.trim());
                      }}
                    >
                      {codingVoice.isListening ? (
                        <div className="clippy-siri-dock">
                          <div className="clippy-siri-header">
                            <span className="clippy-siri-label">
                              <span className="clippy-rec-dot" />
                              Đang lắng nghe · {formatRecDuration(codingVoice.recordingSeconds)}
                            </span>
                            <button type="button" className="clippy-siri-close" onClick={codingVoice.cancelRecording} title="Hủy">
                              <i className="fa-solid fa-xmark" />
                            </button>
                          </div>
                          <div className="clippy-siri-stage">
                            <button
                              type="button"
                              className="clippy-siri-orb is-listening"
                              style={{ transform: `scale(${(0.96 + codingVoice.orbIntensity * 0.22).toFixed(2)})` }}
                              onClick={codingVoice.finishRecording}
                              title="Nhấn để gửi ngay (hoặc ngừng nói sẽ tự gửi)"
                            >
                              <span className="clippy-siri-orb-core" />
                              <i className="fa-solid fa-microphone" />
                            </button>
                            <div className="clippy-siri-caption">
                              {codingVoice.liveCaption || 'Hãy nói câu hỏi lập trình của bạn...'}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <textarea
                            ref={aiInputRef}
                            rows={1}
                            placeholder="Hỏi AI về thuật toán, lỗi code hoặc nhấn Micro để nói..."
                            value={aiInput}
                            onChange={(e) => setAiInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                if (aiInput.trim() && !aiLoading) askAi('CUSTOM', aiInput.trim());
                              }
                            }}
                          />
                          <div className="clippy-input-bar">
                            <div className="clippy-input-icons">
                              {codingVoice.isSpeaking && (
                                <button
                                  type="button"
                                  className="clippy-interrupt-chip"
                                  onClick={codingVoice.stopSpeaking}
                                  title="Ngắt lời AI"
                                >
                                  <i className="fa-solid fa-stop" /> Ngắt lời
                                </button>
                              )}
                            </div>
                            <div className="clippy-input-right">
                              <button
                                type="button"
                                className={`clippy-mic-prominent${codingVoice.isSpeaking ? ' is-interrupt' : ''}`}
                                title={codingVoice.isSpeaking ? 'Ngắt lời AI và nói ngay' : 'Đặt câu hỏi bằng giọng nói'}
                                onClick={codingVoice.startRecording}
                                disabled={aiLoading}
                              >
                                <i className="fa-solid fa-microphone" />
                              </button>
                              <button type="submit" className="clippy-send-btn" disabled={aiLoading || !aiInput.trim()} title="Gửi (Enter)">
                                <i className={`fa-solid ${aiLoading ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </form>

                    <div className="clippy-footer-note">
                      AI đọc trực tiếp đề bài, mã nguồn &amp; test case lỗi của bạn.
                    </div>
                  </div>
                </div>
              ) : (
              <div className="cp-ws-scroll">
                {leftTab === 'PROBLEM' && (
                  <div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                      <span className={`cp-badge cp-badge-${(problem.difficulty || 'EASY').toLowerCase()}`}>
                        {problem.difficultyLabel || problem.difficulty}
                      </span>
                      {problem.topicName && <span className="cp-badge cp-badge-lang">{problem.topicName}</span>}
                      <span className="cp-badge cp-badge-lang">
                        {problem.gradingMode === 'FUNCTION_BASED' ? 'Function-based' : 'STDIN / STDOUT'}
                      </span>
                      <span className="cp-badge cp-badge-lang">
                        <i className="fa-regular fa-clock" /> {problem.timeLimitMs}ms
                      </span>
                      <span className="cp-badge cp-badge-lang">
                        <i className="fa-solid fa-microchip" /> {Math.round((problem.memoryLimitKb || 262144) / 1024)}MB
                      </span>
                    </div>

                    <div style={{ fontSize: 14.5, lineHeight: 1.7, whiteSpace: 'pre-wrap', marginBottom: 18 }}>
                      {problem.description}
                    </div>

                    {problem.inputFormat && (
                      <div style={{ marginBottom: 14 }}>
                        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>Đầu vào (Input)</div>
                        <div style={{ fontSize: 13.5, opacity: 0.9, whiteSpace: 'pre-wrap' }}>{problem.inputFormat}</div>
                      </div>
                    )}

                    {problem.outputFormat && (
                      <div style={{ marginBottom: 14 }}>
                        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>Đầu ra (Output)</div>
                        <div style={{ fontSize: 13.5, opacity: 0.9, whiteSpace: 'pre-wrap' }}>{problem.outputFormat}</div>
                      </div>
                    )}

                    {examples.length > 0 && (
                      <div style={{ marginBottom: 16 }}>
                        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>Ví dụ minh họa</div>
                        {examples.map((ex, idx) => (
                          <div key={idx} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginBottom: 10 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#2b84d8', marginBottom: 6 }}>Ví dụ {idx + 1}</div>
                            <div style={{ fontSize: 12, fontWeight: 600 }}>Input:</div>
                            <pre className="cp-pre">{ex.input}</pre>
                            <div style={{ fontSize: 12, fontWeight: 600 }}>Output:</div>
                            <pre className="cp-pre">{ex.output}</pre>
                            {ex.explanation && (
                              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 4 }}>
                                <b>Giải thích:</b> {ex.explanation}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {problem.constraintsText && (
                      <div style={{ marginBottom: 16 }}>
                        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>Ràng buộc</div>
                        <pre className="cp-pre">{problem.constraintsText}</pre>
                      </div>
                    )}

                    {hints.length > 0 && (
                      <div style={{ marginBottom: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span style={{ fontWeight: 700, fontSize: 13.5 }}>Gợi ý ({revealedHints}/{hints.length})</span>
                          {revealedHints < hints.length && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setRevealedHints((n) => n + 1)}
                            >
                              <i className="fa-regular fa-lightbulb" /> Xem gợi ý tiếp theo
                            </button>
                          )}
                        </div>
                        {hints.slice(0, revealedHints).map((h, i) => (
                          <div
                            key={i}
                            style={{
                              padding: '10px 12px',
                              borderRadius: 8,
                              background: '#f0f7ff',
                              border: '1px solid #bae0fd',
                              color: '#134878',
                              fontSize: 13,
                              marginBottom: 8,
                            }}
                          >
                            <b>Gợi ý {i + 1}:</b> {h}
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 14, paddingTop: 12, borderTop: '1px solid #e2e8f0' }}>
                      Thang điểm: <b>10 điểm</b> ({problem.totalTestCases} test case: {(problem.publicTestCases || []).length} công khai, {problem.hiddenTestCasesCount || 0} ẩn).
                    </div>
                  </div>
                )}

                {leftTab === 'HISTORY' && (
                  <div>
                    {history.length === 0 ? (
                      <div style={{ padding: 32, textAlign: 'center', color: '#64748b', fontSize: 13.5 }}>
                        Bạn chưa có lượt nộp bài nào cho bài tập này.
                      </div>
                    ) : (
                      history.map((s) => {
                        const st = STATUS_META[s.status] || STATUS_META.INTERNAL_ERROR;
                        return (
                          <div
                            key={s.id}
                            style={{
                              border: '1px solid #e2e8f0',
                              borderRadius: 10,
                              padding: 12,
                              marginBottom: 10,
                              cursor: 'pointer',
                            }}
                            onClick={async () => {
                              try {
                                const res = await api.get(`/api/coding-practice/submissions/${s.id}`);
                                setActiveSubmission(res.data.submission);
                                setConsoleTab('RESULTS');
                              } catch {}
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <span className="cp-badge" style={{ background: st.bg, color: st.color }}>
                                <i className={`fa-solid ${st.icon}`} /> {s.status}
                              </span>
                              <b style={{ color: '#2b84d8', fontSize: 14 }}>{formatScore10(s.score)} / 10 đ</b>
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 6, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                              <span>{s.languageName} ({s.environmentVersion})</span>
                              <span>{s.passedTests}/{s.totalTests} tests · {s.executionTimeMs ?? 0}ms</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

              </div>
              )}
            </div>

            {/* Resizable Divider */}
            <div
              className={`cp-ws-resizer ${dragging ? 'dragging' : ''}`}
              onMouseDown={() => setDragging(true)}
              title="Kéo để thay đổi kích thước 2 cột"
            />
          </>
        )}

        {/* Right Pane: Monaco Editor + Test Results Console */}
        <div className="cp-ws-right">
          <div className="cp-editor-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {lockedLang ? (
                <span className="cp-badge" style={{ background: '#F0F7FF', color: '#165996', border: '1px solid #BAE0FD', padding: '6px 12px' }}>
                  <i className={lockedLang === 'java' ? 'fa-brands fa-java' : 'fa-brands fa-python'} />
                  {currentLangConfig?.languageName || (lockedLang === 'java' ? 'Java' : 'Python')}
                  {currentLangConfig?.versionLabel ? ` (${currentLangConfig.versionLabel})` : ''}
                </span>
              ) : (
                <select
                  className="cp-select"
                  style={{ padding: '6px 10px', fontWeight: 700 }}
                  value={selectedLang}
                  onChange={(e) => setSelectedLang(e.target.value)}
                >
                  {(problem.languageConfigs || []).map((l) => (
                    <option key={l.languageCode} value={l.languageCode}>
                      {l.languageName} ({l.versionLabel})
                    </option>
                  ))}
                </select>
              )}
              {draftStatus && (
                <span style={{ fontSize: 12, color: '#64748b' }}>
                  <i className="fa-regular fa-floppy-disk" /> {draftStatus}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleResetStarter} disabled={running}>
                <i className="fa-solid fa-rotate-left" /> Khôi phục mẫu
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => executeCode('RUN')} disabled={running}>
                <i className="fa-solid fa-play" /> {running && activeSubmission?.runType === 'RUN' ? 'Đang chạy...' : 'Chạy thử'}
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => executeCode('SUBMIT')} disabled={running}>
                <i className="fa-solid fa-paper-plane" /> {running && activeSubmission?.runType === 'SUBMIT' ? 'Đang chấm...' : 'Nộp bài'}
              </button>
            </div>
          </div>

          <div className="cp-editor-wrap">
            <Editor
              height="100%"
              language={currentLangConfig?.monacoLanguage || selectedLang}
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              value={currentCode}
              onChange={handleCodeChange}
              options={{
                fontSize,
                minimap: { enabled: false },
                automaticLayout: true,
                scrollBeyondLastLine: false,
                tabSize: selectedLang === 'python' ? 4 : 4,
                wordWrap: 'on',
              }}
            />
          </div>

          {/* Bottom Console */}
          <div className="cp-console">
            <div className="cp-ws-tabs" style={{ justifyContent: 'space-between', alignItems: 'center', paddingRight: 14 }}>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`cp-ws-tab ${consoleTab === 'RESULTS' ? 'active' : ''}`}
                  onClick={() => setConsoleTab('RESULTS')}
                >
                  <i className="fa-solid fa-vial-circle-check" /> Kết quả kiểm thử
                </button>
                <button
                  type="button"
                  className={`cp-ws-tab ${consoleTab === 'CUSTOM' ? 'active' : ''}`}
                  onClick={() => setConsoleTab('CUSTOM')}
                >
                  <i className="fa-solid fa-terminal" /> Đầu vào tùy chỉnh (Custom STDIN)
                </button>
              </div>
              {verdict && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 4 }}>
                  <span className="cp-badge" style={{ background: verdict.bg, color: verdict.color }}>
                    <i className={`fa-solid ${verdict.icon}`} /> {verdict.label}
                  </span>
                  {activeSubmission.terminal && activeSubmission.runType !== 'RUN' && (
                    <b style={{ color: '#2b84d8', fontSize: 13.5 }}>
                      {formatScore10(activeSubmission.score)} / {formatScore10(activeSubmission.maxScore || 10)} đ
                    </b>
                  )}
                  {activeSubmission.terminal && activeSubmission.status !== 'ACCEPTED' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={aiLoading}
                      onClick={() => askAi('EXPLAIN_ERROR')}
                      style={{
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        border: '1px solid #93c5fd',
                        fontWeight: 700,
                        fontSize: 12,
                        padding: '4px 10px',
                        borderRadius: 999,
                      }}
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" /> Hỏi AI sửa lỗi này
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="cp-ws-scroll" style={{ padding: '12px 16px' }}>
              {consoleTab === 'CUSTOM' ? (
                <div>
                  <div style={{ fontSize: 12.5, color: '#64748b', marginBottom: 6 }}>
                    Nhập đầu vào STDIN tùy chỉnh (để trống nếu muốn nút &ldquo;Chạy thử&rdquo; chạy toàn bộ test case công khai):
                  </div>
                  <textarea
                    rows={5}
                    className="cp-input"
                    style={{ width: '100%', fontFamily: 'monospace' }}
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="VD: 3 5"
                  />
                </div>
              ) : !activeSubmission ? (
                <div style={{ color: '#64748b', fontSize: 13.5, padding: 16, textAlign: 'center' }}>
                  Nhấn <b>Chạy thử</b> để kiểm tra test case công khai hoặc <b>Nộp bài</b> để chấm toàn bộ test case (thang điểm 10).
                </div>
              ) : (
                <div>
                  {activeSubmission.compileOutput && (
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: '#b45309' }}>Lỗi biên dịch:</div>
                      <pre className="cp-pre" style={{ borderColor: '#fde68a', color: '#92400e' }}>{activeSubmission.compileOutput}</pre>
                    </div>
                  )}
                  {activeSubmission.errorMessage && activeSubmission.status === 'INTERNAL_ERROR' && (
                    <div style={{ padding: '10px 12px', borderRadius: 8, background: '#fef2f2', color: '#b91c1c', fontSize: 13, marginBottom: 10 }}>
                      <i className="fa-solid fa-triangle-exclamation" /> {activeSubmission.errorMessage}
                    </div>
                  )}

                  <div style={{ display: 'grid', gap: 8 }}>
                    {(activeSubmission.results || []).map((r) => (
                      <div
                        key={r.id || r.orderIndex}
                        style={{
                          border: `1px solid ${r.passed ? '#a7f3d0' : '#fecaca'}`,
                          borderRadius: 10,
                          padding: '10px 12px',
                          background: r.passed ? 'rgba(16,185,129,0.06)' : 'rgba(239,68,68,0.05)',
                          fontSize: 13,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <span style={{ fontWeight: 700 }}>
                            <i className={`fa-solid ${r.passed ? 'fa-check' : 'fa-xmark'}`} style={{ color: r.passed ? '#059669' : '#dc2626', marginRight: 6 }} />
                            {r.testCaseName}
                            {!r.isPublic && (
                              <span style={{ marginLeft: 8, fontSize: 11.5, color: '#64748b' }}>
                                <i className="fa-solid fa-lock" /> Test ẩn
                              </span>
                            )}
                          </span>
                          <span style={{ fontSize: 12, color: '#64748b' }}>
                            {r.status} · +{formatScore10(r.scoreEarned)}/{formatScore10(r.scoreWeight)} đ · {r.executionTimeMs ?? 0}ms
                          </span>
                        </div>
                        {r.isPublic && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginTop: 8 }}>
                            <div>
                              <div style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.75 }}>Input</div>
                              <pre className="cp-pre">{r.input || '(trống)'}</pre>
                            </div>
                            {r.expectedOutput !== undefined && r.expectedOutput !== null && (
                              <div>
                                <div style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.75 }}>Kỳ vọng</div>
                                <pre className="cp-pre">{r.expectedOutput}</pre>
                              </div>
                            )}
                            <div>
                              <div style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.75 }}>Thực tế</div>
                              <pre className="cp-pre">{r.actualOutput || r.stderr || '(trống)'}</pre>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Clippy AI Assistant */}
      <AiChatWidget
        courseId={problem?.courseId || null}
        contextTitle={problem ? `${problem.code} - ${problem.title}` : ''}
      />
    </div>
  );
}
