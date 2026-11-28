import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './AiChatWidget.css';

const CLIPPY_SRC = '/images/clippy.webp';
const STORAGE_KEY = 'techedu_ai_chat_v2';
const TIPS_KEY = 'techedu_ai_tips_enabled';
const SHOWN_TIPS_KEY = 'techedu_ai_tips_shown';

const WELCOME = {
  role: 'assistant',
  text:
    'Xin chào! Mình là **Clippy** – trợ lý học tập AI của TechEdu.\n\nMình có thể giúp bạn:\n- Giải thích kiến thức bài học, Word/Excel/PowerPoint, lập trình\n- Phân tích câu làm sai trong bài thi\n- Gợi ý mẹo ôn thi chứng chỉ MOS, IC3\n\nBạn cần hỗ trợ gì nào?',
};

const PAGE_PROMPTS = {
  LESSON: ['Tóm tắt kiến thức trọng tâm của bài này', 'Cho mình một bài tập thực hành ngắn', 'Giải thích lại phần khó nhất của bài'],
  PRACTICE: ['Mẹo làm bài trắc nghiệm hiệu quả', 'Hàm VLOOKUP và XLOOKUP khác nhau thế nào?', 'Cách học gõ 10 ngón nhanh'],
  EXAM: ['Các mẹo quan trọng khi làm bài thi là gì?', 'Cách phân bổ thời gian khi thi thử', 'Ôn thi MOS Word cần tập trung gì?'],
  CLASSROOM: ['Cách chuẩn bị trước buổi học trực tuyến', 'Gợi ý cách ghi chú hiệu quả'],
  HOME: ['Nên bắt đầu học từ khóa nào?', 'Lộ trình ôn thi chứng chỉ MOS', 'Các phím tắt Excel hay dùng'],
};

function detectPageType(pathname) {
  if (/^\/(courses\/\d+|lessons\/)/.test(pathname)) return 'LESSON';
  if (/^\/(exam|certbank\/student)/.test(pathname)) return 'EXAM';
  if (/^\/(practice|challenges|flashcards)/.test(pathname)) return 'PRACTICE';
  if (/^\/classrooms/.test(pathname)) return 'CLASSROOM';
  return 'HOME';
}

/* ---------- Lightweight safe Markdown renderer (no innerHTML) ---------- */
function renderInline(text, keyPrefix) {
  const out = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) out.push(<strong key={`${keyPrefix}-b${i}`}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={`${keyPrefix}-c${i}`}>{tok.slice(1, -1)}</code>);
    else out.push(<em key={`${keyPrefix}-i${i}`}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
    i++;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function renderTextBlock(block, key) {
  const lines = block.split('\n');
  const nodes = [];
  let list = null;
  let para = [];

  const flushPara = () => {
    if (para.length) {
      nodes.push(
        <p key={`${key}-p${nodes.length}`}>
          {para.map((l, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <br />}
              {renderInline(l, `${key}-p${nodes.length}-${idx}`)}
            </React.Fragment>
          ))}
        </p>
      );
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      const Tag = list.type;
      nodes.push(
        <Tag key={`${key}-l${nodes.length}`}>
          {list.items.map((it, idx) => (
            <li key={idx}>{renderInline(it, `${key}-li${nodes.length}-${idx}`)}</li>
          ))}
        </Tag>
      );
      list = null;
    }
  };

  lines.forEach((raw) => {
    const line = raw.trimEnd();
    const ul = line.match(/^\s*[-*•]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) {
      flushPara();
      flushList();
      nodes.push(<h4 key={`${key}-h${nodes.length}`}>{renderInline(h[1], `${key}-h${nodes.length}`)}</h4>);
    } else if (ul || ol) {
      flushPara();
      const type = ul ? 'ul' : 'ol';
      if (!list || list.type !== type) {
        flushList();
        list = { type, items: [] };
      }
      list.items.push((ul || ol)[1]);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  });
  flushPara();
  flushList();
  return nodes;
}

function Markdown({ text }) {
  const parts = String(text || '').split(/```/);
  return (
    <>
      {parts.map((part, idx) => {
        if (idx % 2 === 1) {
          const nl = part.indexOf('\n');
          const code = nl >= 0 && /^[\w+#-]*$/.test(part.slice(0, nl).trim()) ? part.slice(nl + 1) : part;
          return (
            <pre key={idx}>
              <code>{code.replace(/\n$/, '')}</code>
            </pre>
          );
        }
        return <React.Fragment key={idx}>{renderTextBlock(part, `b${idx}`)}</React.Fragment>;
      })}
    </>
  );
}

/* ------------------------------ Widget ------------------------------ */
export default function AiChatWidget({ lessonId = null, courseId = null, contextTitle = '' }) {
  const location = useLocation();
  const { user } = useAuth();
  const pageType = detectPageType(location.pathname);

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {
      /* ignore */
    }
    return [WELCOME];
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ checked: false, online: false, message: '' });
  const [contextMode, setContextMode] = useState(lessonId ? 'LESSON' : courseId ? 'COURSE' : 'ALL');
  const [bubble, setBubble] = useState(null);
  const [unread, setUnread] = useState(0);
  const [quickPrompts, setQuickPrompts] = useState(PAGE_PROMPTS[pageType]);
  const [tipsEnabled, setTipsEnabled] = useState(() => localStorage.getItem(TIPS_KEY) !== 'false');
  const [copiedIdx, setCopiedIdx] = useState(null);

  const endRef = useRef(null);
  const inputRef = useRef(null);
  const openRef = useRef(open);
  openRef.current = open;

  // Persist chat history for the browser session
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-60)));
    } catch {
      /* ignore */
    }
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, loading]);

  useEffect(() => {
    setContextMode(lessonId ? 'LESSON' : courseId ? 'COURSE' : 'ALL');
  }, [lessonId, courseId]);

  useEffect(() => {
    setQuickPrompts(PAGE_PROMPTS[pageType]);
  }, [pageType]);

  // Check Python RAG service status when panel opens
  useEffect(() => {
    if (!open || status.checked) return;
    api
      .get('/api/ai/status')
      .then((res) => {
        const d = res.data || {};
        const online = d.active !== false && d.status !== 'offline' && d.online !== false;
        setStatus({ checked: true, online, message: d.message || '' });
      })
      .catch(() => setStatus({ checked: true, online: false, message: 'Không kết nối được dịch vụ AI.' }));
  }, [open, status.checked]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      setBubble(null);
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && openRef.current) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pushAssistant = useCallback((msg) => {
    setMessages((prev) => [...prev, { role: 'assistant', ...msg }]);
    if (!openRef.current) setUnread((u) => u + 1);
  }, []);

  /* ---------- Core: ask AI (RAG) ---------- */
  const ask = useCallback(
    async (question) => {
      const text = String(question || '').trim();
      if (!text || loading) return;
      setMessages((prev) => [...prev, { role: 'user', text }]);
      setInput('');
      setLoading(true);
      try {
        const res = await api.post('/api/ai/ask', {
          question: text,
          courseId: contextMode !== 'ALL' ? courseId : null,
          lessonId: contextMode === 'LESSON' ? lessonId : null,
          contextMode,
        });
        const d = res.data || {};
        if (d.success === false && !d.answer) {
          pushAssistant({ text: d.errorMessage || 'Mình chưa trả lời được câu này, bạn thử hỏi lại nhé.', error: true });
        } else {
          pushAssistant({ text: d.answer || 'Mình chưa có câu trả lời phù hợp.', sources: d.sources || [] });
        }
      } catch (err) {
        pushAssistant({
          text: err.response?.data?.errorMessage || err.response?.data?.error || 'Xin lỗi, dịch vụ AI Tutor tạm thời không phản hồi. Vui lòng thử lại sau.',
          error: true,
        });
      } finally {
        setLoading(false);
      }
    },
    [loading, contextMode, courseId, lessonId, pushAssistant]
  );

  /* ---------- Explain a wrong answer ---------- */
  const explainMistake = useCallback(
    async (questionContent, selectedAnswer, correctAnswer, subjectOrTopic) => {
      setOpen(true);
      setMessages((prev) => [
        ...prev,
        {
          role: 'user',
          text: `Giải thích giúp mình vì sao làm sai:\n${questionContent}\n${selectedAnswer}\n${correctAnswer}`,
        },
      ]);
      setLoading(true);
      try {
        const res = await api.post('/api/ai/explain-error', {
          questionContent,
          selectedAnswer,
          correctAnswer,
          subjectOrTopic,
        });
        pushAssistant({ text: res.data?.explanation || 'Mình chưa phân tích được câu này.' });
      } catch (err) {
        pushAssistant({ text: err.response?.data?.error || 'Không thể phân tích câu hỏi lúc này.', error: true });
      } finally {
        setLoading(false);
      }
    },
    [pushAssistant]
  );

  // Expose global hooks used by result pages and other modules
  useEffect(() => {
    window.explainQuestionWithAi = explainMistake;
    window.openAiTutor = (prompt) => {
      setOpen(true);
      if (prompt) setTimeout(() => ask(prompt), 50);
    };
    return () => {
      if (window.explainQuestionWithAi === explainMistake) delete window.explainQuestionWithAi;
    };
  }, [explainMistake, ask]);

  /* ---------- Proactive tips per page ---------- */
  useEffect(() => {
    if (!tipsEnabled) return undefined;
    const pageKey = `${location.pathname}`;
    let shown = [];
    try {
      shown = JSON.parse(sessionStorage.getItem(SHOWN_TIPS_KEY) || '[]');
    } catch {
      shown = [];
    }
    if (shown.includes(pageKey)) return undefined;

    let cancelled = false;
    let hideTimer;
    const timer = setTimeout(async () => {
      if (openRef.current) return;
      try {
        const res = await api.post('/api/ai/proactive-tip', {
          lessonId,
          courseId,
          pageType,
          contextTitle: contextTitle || document.title,
          studentName: user?.fullName || null,
        });
        const d = res.data || {};
        const text = d.speechBubble || d.tip;
        if (cancelled || !text || openRef.current) return;
        setBubble({ text, prompts: (d.quickPrompts || []).slice(0, 2) });
        if (Array.isArray(d.quickPrompts) && d.quickPrompts.length) {
          setQuickPrompts(d.quickPrompts.slice(0, 4));
        }
        sessionStorage.setItem(SHOWN_TIPS_KEY, JSON.stringify([...shown, pageKey].slice(-40)));
        hideTimer = setTimeout(() => setBubble(null), 14000);
      } catch {
        /* AI service offline – stay silent */
      }
    }, 3500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(hideTimer);
      setBubble(null);
    };
  }, [location.pathname, lessonId, courseId, pageType, contextTitle, tipsEnabled, user?.fullName]);

  const toggleTips = () => {
    const next = !tipsEnabled;
    setTipsEnabled(next);
    localStorage.setItem(TIPS_KEY, String(next));
    if (!next) setBubble(null);
  };

  const clearChat = () => {
    setMessages([WELCOME]);
    sessionStorage.removeItem(STORAGE_KEY);
  };

  const copyText = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      /* ignore */
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    ask(input);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      ask(input);
    }
  };

  const statusLabel = useMemo(() => {
    if (!status.checked) return { color: '#fde68a', text: 'Đang kiểm tra kết nối...' };
    return status.online
      ? { color: '#4ade80', text: 'Đang trực tuyến • Hỏi đáp 24/7' }
      : { color: '#fca5a5', text: 'AI đang ngoại tuyến' };
  }, [status]);

  return (
    <>
      {open && (
        <div className={`clippy-panel${expanded ? ' is-expanded' : ''}`} role="dialog" aria-label="Trợ lý AI Clippy">
          <div className="clippy-header">
            <div className="clippy-header-avatar">
              <img src={CLIPPY_SRC} alt="Clippy" />
            </div>
            <div className="clippy-header-title">
              <strong>Clippy – Trợ lý AI TechEdu</strong>
              <span title={status.message}>
                <i className="clippy-status-dot" style={{ background: statusLabel.color }} />
                {statusLabel.text}
              </span>
            </div>
            <button type="button" className="clippy-header-btn" onClick={toggleTips} title={tipsEnabled ? 'Tắt gợi ý tự động' : 'Bật gợi ý tự động'}>
              <i className={`fa-solid ${tipsEnabled ? 'fa-lightbulb' : 'fa-power-off'}`} />
            </button>
            <button type="button" className="clippy-header-btn" onClick={clearChat} title="Cuộc trò chuyện mới">
              <i className="fa-solid fa-rotate-left" />
            </button>
            <button type="button" className="clippy-header-btn" onClick={() => setExpanded((x) => !x)} title={expanded ? 'Thu nhỏ' : 'Mở rộng'}>
              <i className={`fa-solid ${expanded ? 'fa-compress' : 'fa-expand'}`} />
            </button>
            <button type="button" className="clippy-header-btn" onClick={() => setOpen(false)} title="Đóng">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>

          {(courseId || lessonId) && (
            <div className="clippy-context-bar">
              <span>Phạm vi:</span>
              {lessonId && (
                <button type="button" className={contextMode === 'LESSON' ? 'active' : ''} onClick={() => setContextMode('LESSON')}>
                  <i className="fa-solid fa-book-open" /> Bài học này
                </button>
              )}
              {courseId && (
                <button type="button" className={contextMode === 'COURSE' ? 'active' : ''} onClick={() => setContextMode('COURSE')}>
                  <i className="fa-solid fa-layer-group" /> Cả khóa học
                </button>
              )}
              <button type="button" className={contextMode === 'ALL' ? 'active' : ''} onClick={() => setContextMode('ALL')}>
                <i className="fa-solid fa-globe" /> Toàn bộ
              </button>
            </div>
          )}

          <div className="clippy-messages">
            {messages.map((m, idx) => (
              <div key={idx} className={`clippy-msg-row ${m.role}`}>
                {m.role === 'assistant' && (
                  <div className="clippy-msg-avatar">
                    <img src={CLIPPY_SRC} alt="" />
                  </div>
                )}
                <div className={`clippy-msg ${m.role}${m.error ? ' error' : ''}`}>
                  {m.role === 'assistant' ? <Markdown text={m.text} /> : m.text}

                  {m.role === 'assistant' && Array.isArray(m.sources) && m.sources.length > 0 && (
                    <details className="clippy-sources">
                      <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#0369a1' }}>
                        <i className="fa-solid fa-book-bookmark" /> Nguồn tham khảo ({m.sources.length})
                      </summary>
                      {m.sources.map((s, si) => (
                        <div key={si} className="clippy-source-item">
                          <strong>{s.sourceTitle || 'Tài liệu'}</strong>
                          {s.pageNumber ? ` • Trang ${s.pageNumber}` : ''}
                          {typeof s.similarityScore === 'number' && s.similarityScore > 0 && (
                            <span style={{ color: '#16a34a', fontWeight: 600 }}> • {Math.round(s.similarityScore * 100)}% khớp</span>
                          )}
                          {s.snippet && <div style={{ marginTop: 3, color: '#64748b' }}>{s.snippet.length > 180 ? `${s.snippet.slice(0, 180)}…` : s.snippet}</div>}
                        </div>
                      ))}
                    </details>
                  )}

                  {m.role === 'assistant' && idx > 0 && !m.error && (
                    <div className="clippy-msg-tools">
                      <button type="button" onClick={() => copyText(m.text, idx)}>
                        <i className={`fa-solid ${copiedIdx === idx ? 'fa-check' : 'fa-copy'}`} />
                        {copiedIdx === idx ? 'Đã sao chép' : 'Sao chép'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="clippy-msg-row assistant">
                <div className="clippy-msg-avatar">
                  <img src={CLIPPY_SRC} alt="" />
                </div>
                <div className="clippy-msg assistant">
                  <span className="clippy-typing">
                    <span />
                    <span />
                    <span />
                  </span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {quickPrompts?.length > 0 && (
            <div className="clippy-chips">
              {quickPrompts.map((p) => (
                <button key={p} type="button" disabled={loading} onClick={() => ask(p)}>
                  <i className="fa-solid fa-wand-magic-sparkles" /> {p}
                </button>
              ))}
            </div>
          )}

          <form className="clippy-input" onSubmit={onSubmit}>
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Hỏi Clippy bất cứ điều gì..."
            />
            <button type="submit" className="clippy-send-btn" disabled={loading || !input.trim()} title="Gửi (Enter)">
              <i className={`fa-solid ${loading ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
            </button>
          </form>
          <div className="clippy-footer-note">AI có thể sai sót – hãy đối chiếu với giáo trình chính thức.</div>
        </div>
      )}

      <div className="clippy-launcher">
        {!open && bubble && (
          <div className="clippy-bubble">
            <button type="button" className="clippy-bubble-close" onClick={() => setBubble(null)} title="Ẩn">
              <i className="fa-solid fa-xmark" />
            </button>
            <Markdown text={bubble.text} />
            <div className="clippy-bubble-actions">
              {bubble.prompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setOpen(true);
                    setTimeout(() => ask(p), 50);
                  }}
                >
                  {p}
                </button>
              ))}
              <button type="button" onClick={() => setOpen(true)}>
                Trò chuyện
              </button>
            </div>
          </div>
        )}
        <button
          type="button"
          className={`clippy-mascot-btn${loading ? ' is-thinking' : ''}`}
          onClick={() => setOpen((o) => !o)}
          title={open ? 'Đóng trợ lý AI' : 'Hỏi Clippy – Trợ lý AI'}
          aria-label="Trợ lý AI Clippy"
        >
          <img src={CLIPPY_SRC} alt="Clippy" draggable={false} />
          {!open && unread > 0 && <span className="clippy-badge">{unread}</span>}
        </button>
      </div>
    </>
  );
}
