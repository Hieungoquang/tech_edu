import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatRecDuration, useVoiceTutor } from './voice/useVoiceTutor';
import {
  AgentActionCard,
  FlashcardSetCard,
  SocraticQuizCard,
  StepGuideCard,
  parseClippyRichCards,
} from './voice/ClippyRichCards';
import './AiChatWidget.css';

function readImageFileToAttachment(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Không phải tệp hình ảnh.'));
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      resolve({
        name: file.name || `screenshot-${Date.now()}.png`,
        mimeType: file.type || 'image/png',
        base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
        previewUrl: dataUrl,
      });
    };
    reader.onerror = () => reject(new Error('Không thể đọc hình ảnh.'));
    reader.readAsDataURL(file);
  });
}

const CLIPPY_SRC = '/images/clippy.webp';
const STORAGE_KEY = 'techedu_ai_chat_v2';
const TIPS_KEY = 'techedu_ai_tips_enabled';
const SHOWN_TIPS_KEY = 'techedu_ai_tips_shown';
const WELCOMED_KEY = 'techedu_clippy_welcomed';
const ONBOARDING_DONE_PREFIX = 'techedu_onboarding_done_';
const JUST_REGISTERED_KEY = 'techedu_just_registered_email';
const WAKE_WORD_KEY = 'techedu_hey_clippy_enabled';
const POSITION_KEY = 'techedu_clippy_pos_v1';

const MASCOT_SIZE = 54;
const VIEWPORT_MARGIN = 12;

function clampMascotPos(pos) {
  if (typeof window === 'undefined') return { right: 22, bottom: 18 };
  const maxRight = Math.max(VIEWPORT_MARGIN, window.innerWidth - MASCOT_SIZE - VIEWPORT_MARGIN);
  const maxBottom = Math.max(VIEWPORT_MARGIN, window.innerHeight - MASCOT_SIZE - VIEWPORT_MARGIN);
  const right = Math.min(Math.max(Number(pos?.right ?? 22), VIEWPORT_MARGIN), maxRight);
  const bottom = Math.min(Math.max(Number(pos?.bottom ?? 18), VIEWPORT_MARGIN), maxBottom);
  return { right: Math.round(right), bottom: Math.round(bottom) };
}

function loadSavedMascotPos() {
  try {
    const raw = JSON.parse(localStorage.getItem(POSITION_KEY) || 'null');
    if (raw && typeof raw.right === 'number' && typeof raw.bottom === 'number') {
      return clampMascotPos(raw);
    }
  } catch {
    /* ignore */
  }
  return clampMascotPos({ right: 22, bottom: 18 });
}

const WAKE_WORD_REGEX =
  /(?:(?:hey|hây|hê|hay|hãy|ê|ok|okay|này|ơi|chào)\s*(?:clippy|clipy|clip\s*py|clip\s*bi|clip\s*pi|clip\s*đi|cờ\s*líp\s*pi|cờ\s*líp\s*bi|cờ\s*líp|líp\s*pi|líp\s*bi|creepy|grippy|lippy|clip)|(?:clippy|clipy|clip\s*py|clip\s*bi|clip\s*pi|cờ\s*líp\s*pi|cờ\s*líp\s*bi|clip\s+ơi))(?:\s+ơi)?[\s,.:!?-]*/i;

function extractWakeWordCommand(transcript) {
  const raw = String(transcript || '').trim();
  if (!raw) return null;
  const match = raw.match(WAKE_WORD_REGEX);
  if (!match) return null;
  const after = raw.slice(match.index + match[0].length).trim();
  return { matched: true, command: after };
}

function playWakeChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
  } catch {
    /* ignore audio restriction */
  }
}

function getOnboardingSteps(displayName, role) {
  if (role === 'INSTRUCTOR') {
    return [
      {
        title: `Chào mừng giảng viên ${displayName}!`,
        text: 'Mình là **Clippy**, trợ lý AI của TechEdu. Hãy xem nhanh 3 bước làm quen với Cổng Giảng viên nhé!',
        ctaLabel: 'Mở Bảng điều khiển',
        ctaTo: '/instructor/dashboard',
      },
      {
        title: 'Quản lý khóa học & bài giảng',
        text: 'Tạo khóa học, thêm bài giảng video/tài liệu/thực hành và cấu hình nguồn tri thức **RAG** để AI hỗ trợ học viên chính xác hơn.',
        ctaLabel: 'Quản lý khóa học',
        ctaTo: '/instructor/courses',
      },
      {
        title: 'Lớp trực tuyến & chấm bài',
        text: 'Tạo phòng **Google Meet** nhanh chóng, chấm bài thực hành Office và giải đáp câu hỏi học viên ngay trên hệ thống.',
        ctaLabel: 'Quản lý lớp trực tuyến',
        ctaTo: '/instructor/classrooms',
      },
    ];
  }
  return [
    {
      title: `Chào mừng ${displayName} đến với TechEdu!`,
      text: 'Chúc mừng bạn đã tham gia hệ thống học & luyện thi CNTT! Mình là **Clippy** – trợ lý AI sẽ hướng dẫn bạn làm quen trong 4 bước ngắn.',
      ctaLabel: null,
      ctaTo: null,
    },
    {
      title: '1. Học khóa học & bài giảng',
      text: 'Vào mục **Học tập** để chọn khóa Word, Excel, PowerPoint hoặc CNTT cơ bản. Trong mỗi bài học có video, tài liệu PDF, ghi chú cá nhân và bài thực hành.',
      ctaLabel: 'Xem khóa học',
      ctaTo: '/courses',
    },
    {
      title: '2. Luyện tập kiến thức & Đánh giá năng lực',
      text: 'Vào **Luyện tập** để tự chọn môn, chủ đề, độ khó hoặc ôn lại các câu từng sai. Sang **Đánh giá năng lực** để đo lường chuẩn đầu ra trên thang điểm 10 kèm AI phân tích.',
      ctaLabel: 'Mở Đánh giá năng lực',
      ctaTo: '/assessments',
    },
    {
      title: '3. Hỏi Clippy AI & Nhận chứng chỉ',
      text: 'Gặp bài khó hay lỗi công thức Excel/Word, hãy bấm vào **biểu tượng Clippy** ở góc phải để hỏi mình 24/7. Hoàn thành khóa học để nhận **Chứng chỉ số có mã QR**!',
      ctaLabel: 'Bắt đầu học ngay',
      ctaTo: '/courses',
    },
  ];
}

function buildWelcomeMessage() {
  return {
    role: 'assistant',
    isWelcome: true,
    createdAt: new Date().toISOString(),
    text: `**Xin chào! 👋**\nMình là Clippy, trợ giảng AI của TechEdu. Mình có thể giúp bạn giải thích bài học, luyện tập và ôn thi Tin học văn phòng. Bạn muốn học gì hôm nay?`,
  };
}

const SUGGESTION_CARDS = [
  {
    label: 'Lộ trình học tập',
    icon: 'fa-solid fa-graduation-cap',
    prompt: 'Nên bắt đầu học từ khóa nào?',
  },
  {
    label: 'Giải thích bài học',
    icon: 'fa-regular fa-file-lines',
    prompt: 'Giải thích kiến thức trọng tâm của bài học này',
  },
  {
    label: 'Đánh giá năng lực',
    icon: 'fa-regular fa-clipboard',
    prompt: 'Lộ trình ôn tập và nâng cao kết quả Đánh giá năng lực CNTT',
  },
  {
    label: 'Mẹo và thủ thuật',
    icon: 'fa-regular fa-lightbulb',
    prompt: 'Chia sẻ các mẹo và phím tắt Tin học văn phòng hay dùng',
  },
];

function formatMsgTime(iso) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function parseExerciseCard(rawText) {
  const text = String(rawText || '');
  const match = text.match(/\[EXERCISE_CARD:(\{[\s\S]*?\})\]/);
  if (!match) return { cleanText: text, exercise: null };
  try {
    const exercise = JSON.parse(match[1]);
    const cleanText = text.replace(match[0], '').trim();
    return { cleanText, exercise };
  } catch {
    return { cleanText: text, exercise: null };
  }
}

function getSuggestedTasks(role) {
  if (role === 'ADMIN') {
    return [
      { label: 'Bảng điều khiển Admin', icon: 'fa-gauge-high', to: '/admin/dashboard' },
      { label: 'Duyệt khóa học', icon: 'fa-circle-check', to: '/admin/courses/moderation' },
      { label: 'Quản lý tài khoản', icon: 'fa-users-gear', to: '/admin/accounts' },
      { label: 'Thống kê hệ thống', icon: 'fa-chart-line', to: '/admin/analytics' },
    ];
  }
  if (role === 'INSTRUCTOR') {
    return [
      { label: 'Bảng điều khiển', icon: 'fa-chalkboard-user', to: '/instructor/dashboard' },
      { label: 'Quản lý khóa học', icon: 'fa-book-open', to: '/instructor/courses' },
      { label: 'Chấm bài học viên', icon: 'fa-pen-to-square', to: '/instructor/grading' },
      { label: 'Hỏi đáp học viên', icon: 'fa-comments', to: '/instructor/qna' },
    ];
  }
  return [
    { label: 'Học khóa học', icon: 'fa-graduation-cap', to: '/courses' },
    { label: 'Luyện tập kiến thức', icon: 'fa-list-check', to: '/practice' },
    { label: 'Đánh giá năng lực', icon: 'fa-award', to: '/assessments' },
    { label: 'Xem tiến độ học tập', icon: 'fa-chart-pie', to: '/progress' },
  ];
}

const PAGE_PROMPTS = {
  LESSON: ['Tóm tắt kiến thức trọng tâm của bài này', 'Cho mình một bài tập thực hành ngắn', 'Giải thích lại phần khó nhất của bài'],
  COURSES: ['Nên bắt đầu học từ khóa nào?', 'Lộ trình nâng cao năng lực CNTT', 'So sánh Word, Excel và PowerPoint'],
  PRACTICE: ['Mẹo làm bài trắc nghiệm hiệu quả', 'Hàm VLOOKUP và XLOOKUP khác nhau thế nào?', 'Các phím tắt Excel hay dùng'],
  TYPING: ['Cách đặt ngón tay chuẩn 10 ngón', 'Mẹo tăng tốc độ gõ lên 60 WPM', 'Cách giảm tỷ lệ gõ sai'],
  EXAM: ['Chiến lược phân bổ thời gian làm bài đánh giá', 'Các lỗi hay mất điểm khi làm bài Office', 'Ôn tập Word và Excel cần tập trung gì?'],
  CLASSROOM: ['Cách chuẩn bị trước buổi học trực tuyến', 'Gợi ý cách ghi chú hiệu quả'],
  COMMUNITY: ['Giải thích nhanh lỗi #N/A trong Excel', 'Mẹo tạo mục lục tự động trong Word'],
  CERTIFICATES: ['Điều kiện để được cấp chứng chỉ là gì?', 'Cách thêm chứng chỉ vào CV'],
  PROGRESS: ['Lập kế hoạch ôn tập 7 ngày hiệu quả', 'Cách cải thiện các chủ đề còn yếu'],
  INSTRUCTOR: ['Gợi ý 5 câu hỏi đánh giá năng lực Excel cơ bản', 'Gợi ý rubric chấm bài thực hành Word'],
  ADMIN: ['Kiểm tra cấu trúc ngân hàng câu hỏi', 'Cách tối ưu tài liệu cho RAG'],
  HOME: ['Nên bắt đầu học từ khóa nào?', 'Lộ trình nâng cao năng lực CNTT', 'Các phím tắt Excel hay dùng'],
};

function detectPageType(pathname) {
  if (/^\/(courses\/lesson|courses\/\d+|lessons\/\d+)/.test(pathname)) return 'LESSON';
  if (/^\/courses/.test(pathname)) return 'COURSES';
  if (/^\/practice\/typing/.test(pathname)) return 'TYPING';
  if (/^\/(assessments|exam|certbank\/student)/.test(pathname)) return 'EXAM';
  if (/^\/(practice|challenges|flashcards)/.test(pathname)) return 'PRACTICE';
  if (/^\/classrooms/.test(pathname)) return 'CLASSROOM';
  if (/^\/community/.test(pathname)) return 'COMMUNITY';
  if (/^\/certificates/.test(pathname)) return 'CERTIFICATES';
  if (/^\/progress/.test(pathname)) return 'PROGRESS';
  if (/^\/instructor/.test(pathname)) return 'INSTRUCTOR';
  if (/^\/admin/.test(pathname)) return 'ADMIN';
  return 'HOME';
}

function isActiveExamRoom(pathname) {
  return (
    /^\/assessments\/room\//.test(pathname) ||
    /^\/exam\/\d+\/room/.test(pathname) ||
    /^\/certbank\/student\/room\//.test(pathname)
  );
}

function getPageBubble(pageType, displayName, role, contextTitle) {
  switch (pageType) {
    case 'LESSON':
      return {
        text: `Đang học **${contextTitle || 'bài giảng này'}** phải không? Mình có thể tóm tắt nhanh hoặc giải thích phần khó giúp bạn!`,
        prompts: ['Tóm tắt kiến thức trọng tâm bài này', 'Cho mình 1 ví dụ thực hành nhanh'],
        tasks: [],
      };
    case 'COURSES':
      return {
        text: 'Bạn đang chọn khóa học? Mình có thể gợi ý lộ trình học **Word, Excel, PowerPoint** phù hợp với trình độ của bạn!',
        prompts: ['Nên bắt đầu học từ khóa nào?', 'Lộ trình ôn thi chứng chỉ CNTT'],
        tasks: [],
      };
    case 'PRACTICE':
      return {
        text: 'Sẵn sàng **luyện tập** chưa? Mình có thể gợi ý mẹo làm trắc nghiệm nhanh hoặc giải thích công thức Excel/Word cho bạn!',
        prompts: ['Mẹo phân biệt VLOOKUP và XLOOKUP', 'Mẹo làm trắc nghiệm nhanh & chính xác'],
        tasks: [{ label: 'Phòng gõ 10 ngón', icon: 'fa-keyboard', to: '/practice/typing' }],
      };
    case 'TYPING':
      return {
        text: 'Mẹo gõ **10 ngón**: đặt 2 ngón trỏ lên phím **F** và **J**, ưu tiên độ chính xác trên 95% trước khi tăng tốc độ WPM!',
        prompts: ['Cách đặt ngón tay chuẩn 10 ngón', 'Mẹo tăng tốc độ lên 60 WPM'],
        tasks: [],
      };
    case 'EXAM':
      return {
        text: 'Chuẩn bị làm **bài đánh giá năng lực**? Khi đang làm bài AI sẽ tạm ẩn — bạn có thể ôn nhanh các mẹo quan trọng trước khi bắt đầu!',
        prompts: ['Phân bổ thời gian làm bài hợp lý', 'Lỗi hay mất điểm khi làm bài Office'],
        tasks: [],
      };
    case 'CLASSROOM':
      return {
        text: 'Bạn đang xem **Lớp học trực tuyến**! Mình có thể giúp bạn chuẩn bị câu hỏi hoặc tóm tắt kiến thức trước giờ học.',
        prompts: ['Cách ghi chú hiệu quả khi học online', 'Chuẩn bị gì trước buổi thực hành?'],
        tasks: [],
      };
    case 'COMMUNITY':
      return {
        text: 'Đang xem **Diễn đàn thảo luận**? Có thắc mắc về Excel, Word hay bài tập cứ hỏi mình để nhận giải đáp ngay nhé!',
        prompts: ['Giải thích lỗi #N/A trong Excel', 'Mẹo tạo mục lục tự động trong Word'],
        tasks: [],
      };
    case 'CERTIFICATES':
      return {
        text: 'Đây là **Hồ sơ chứng chỉ số** của bạn! Muốn xem cách đạt thêm chứng chỉ mới hoặc đưa chứng chỉ vào CV không?',
        prompts: ['Điều kiện được cấp chứng chỉ là gì?', 'Cách thêm chứng chỉ vào CV'],
        tasks: [{ label: 'Luyện thi chứng chỉ', icon: 'fa-file-signature', to: '/practice' }],
      };
    case 'PROGRESS':
      return {
        text: 'Cùng xem **tiến độ học tập** nhé! Mình có thể lập kế hoạch ôn tập 20 phút/ngày để bạn cải thiện các chủ đề còn yếu.',
        prompts: ['Lập kế hoạch ôn tập 7 ngày', 'Cách cải thiện chủ đề còn yếu'],
        tasks: [{ label: 'Luyện tập ngay', icon: 'fa-list-check', to: '/practice' }],
      };
    case 'INSTRUCTOR':
      return {
        text: `Chào giảng viên **${displayName}**! Mình có thể gợi ý câu hỏi trắc nghiệm, đề cương bài giảng hoặc tiêu chí chấm thực hành.`,
        prompts: ['Gợi ý 5 câu trắc nghiệm Excel', 'Gợi ý rubric chấm bài Word'],
        tasks: [],
      };
    case 'ADMIN':
      return {
        text: `Chào quản trị viên **${displayName}**! Hôm nay bạn muốn kiểm tra mục nào của hệ thống?`,
        prompts: [],
        tasks: [
          { label: 'Ngân hàng câu hỏi', icon: 'fa-database', to: '/admin/question-bank' },
          { label: 'Thống kê hệ thống', icon: 'fa-chart-line', to: '/admin/analytics' },
        ],
      };
    default:
      return {
        text: `Chào **${displayName}**! Hôm nay bạn muốn bắt đầu với công việc nào?`,
        prompts: [],
        tasks: getSuggestedTasks(role),
      };
  }
}

/* ---------- Lightweight safe Markdown renderer (no innerHTML) ---------- */
function normalizeInlineLatex(text) {
  if (!text) return '';
  const latexMap = [
    [/\\(rightarrow|to)\b/g, '→'],
    [/\\leftarrow\b/g, '←'],
    [/\\leftrightarrow\b/g, '↔'],
    [/\\Rightarrow\b/g, '⇒'],
    [/\\Leftarrow\b/g, '⇐'],
    [/\\Leftrightarrow\b/g, '⇔'],
    [/\\times\b/g, '×'],
    [/\\div\b/g, '÷'],
    [/\\(leq|le)\b/g, '≤'],
    [/\\(geq|ge)\b/g, '≥'],
    [/\\(neq|ne)\b/g, '≠'],
    [/\\approx\b/g, '≈'],
    [/\\pm\b/g, '±'],
    [/\\cdot\b/g, '·'],
    [/\\(ldots|dots)\b/g, '…'],
  ];
  // Replace inline $...$ blocks containing known LaTeX commands (skipping code spans)
  return text.replace(/(`[^`]+`)|\$([^$\n]+)\$/g, (match, codeSpan, mathBody) => {
    if (codeSpan) return codeSpan;
    let cleaned = mathBody.trim();
    let changed = false;
    for (const [pattern, symbol] of latexMap) {
      if (pattern.test(cleaned)) {
        cleaned = cleaned.replace(pattern, symbol);
        changed = true;
      }
    }
    return changed ? cleaned : match;
  }).replace(/\\(rightarrow|to)\b/g, '→');
}

function renderInline(rawText, keyPrefix) {
  const text = normalizeInlineLatex(rawText);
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

export function Markdown({ text }) {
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
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const displayName = user?.fullName || user?.userName || 'bạn';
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
    return [buildWelcomeMessage(displayName)];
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
  const [feedbackMap, setFeedbackMap] = useState({});
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(null); // null | 0..N-1
  const [gradingExerciseId, setGradingExerciseId] = useState(null);
  const [activeExercise, setActiveExercise] = useState(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  // Opt-in only: never enable background wake-word mic by default
  const [wakeWordEnabled, setWakeWordEnabled] = useState(() => localStorage.getItem(WAKE_WORD_KEY) === 'true');
  const [wakeListening, setWakeListening] = useState(false);
  const [attachedFile, setAttachedFile] = useState(null);
  const [attachedImage, setAttachedImage] = useState(null);
  const [mascotPos, setMascotPos] = useState(() => loadSavedMascotPos());
  const [dragging, setDragging] = useState(false);

  const dragStateRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    startRight: 22,
    startBottom: 18,
  });
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const onResize = () => {
      setMascotPos((prev) => clampMascotPos(prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleMascotPointerDown = useCallback((e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startRight: mascotPos.right,
      startBottom: mascotPos.bottom,
    };

    const onPointerMove = (moveEvt) => {
      const st = dragStateRef.current;
      if (!st.active) return;
      const dx = moveEvt.clientX - st.startX;
      const dy = moveEvt.clientY - st.startY;
      if (!st.moved && Math.hypot(dx, dy) > 5) {
        st.moved = true;
        setDragging(true);
      }
      if (st.moved) {
        moveEvt.preventDefault();
        const next = clampMascotPos({
          right: st.startRight - dx,
          bottom: st.startBottom - dy,
        });
        setMascotPos(next);
      }
    };

    const onPointerUp = () => {
      const st = dragStateRef.current;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      if (st.moved) {
        suppressClickRef.current = true;
        setDragging(false);
        setMascotPos((latest) => {
          try {
            localStorage.setItem(POSITION_KEY, JSON.stringify(latest));
          } catch {
            /* ignore */
          }
          return latest;
        });
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
      }
      st.active = false;
      st.moved = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  }, [mascotPos.right, mascotPos.bottom]);

  const isOnLeftHalf =
    typeof window !== 'undefined' && mascotPos.right > window.innerWidth / 2;

  const panelPositionStyle = useMemo(() => {
    if (typeof window === 'undefined') return undefined;
    const panelWidth = Math.min(expanded ? 680 : 390, window.innerWidth - 24);
    const panelHeight = Math.min(expanded ? window.innerHeight - 124 : 640, window.innerHeight - 124);
    const mascotLeft = window.innerWidth - mascotPos.right - MASCOT_SIZE;
    const mascotTop = window.innerHeight - mascotPos.bottom - MASCOT_SIZE;

    let left = isOnLeftHalf ? mascotLeft : mascotLeft + MASCOT_SIZE - panelWidth;
    left = Math.min(Math.max(left, VIEWPORT_MARGIN), Math.max(VIEWPORT_MARGIN, window.innerWidth - panelWidth - VIEWPORT_MARGIN));

    let top = mascotTop - panelHeight - 14;
    if (top < VIEWPORT_MARGIN) {
      top = mascotTop + MASCOT_SIZE + 14;
    }
    top = Math.min(Math.max(top, VIEWPORT_MARGIN), Math.max(VIEWPORT_MARGIN, window.innerHeight - panelHeight - VIEWPORT_MARGIN));

    return {
      left: `${Math.round(left)}px`,
      top: `${Math.round(top)}px`,
      right: 'auto',
      bottom: 'auto',
    };
  }, [expanded, isOnLeftHalf, mascotPos.bottom, mascotPos.right]);

  const endRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const pendingExerciseRef = useRef(null);
  const recognitionRef = useRef(null);
  const wakeRecognitionRef = useRef(null);
  const voiceBaseRef = useRef('');
  const voiceFinalTextRef = useRef('');
  const voiceAutoSubmittedRef = useRef(false);
  const askRef = useRef(null);
  const openRef = useRef(open);
  openRef.current = open;
  const bubbleRef = useRef(bubble);
  bubbleRef.current = bubble;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const getConversationHistory = useCallback(() => {
    return (messagesRef.current || [])
      .filter((m) => !m.isWelcome && !m.error && m.text)
      .slice(-8)
      .map((m) => ({ role: m.role, text: String(m.text).slice(0, 600) }));
  }, []);

  const handleVoiceTranscriptReady = useCallback((transcript, { autoSend, fromVoice }) => {
    const clean = String(transcript || '').trim();
    if (!clean) return;
    if (autoSend) {
      askRef.current?.(clean, { fromVoice: Boolean(fromVoice) });
    } else {
      setInput((prev) => (prev ? `${prev.trim()} ${clean}` : clean));
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, []);

  const voiceTutor = useVoiceTutor({
    enabled: Boolean(user && open),
    onTranscriptReady: handleVoiceTranscriptReady,
  });

  const voiceTutorRef = useRef(voiceTutor);
  voiceTutorRef.current = voiceTutor;

  const onboardingSteps = useMemo(
    () => getOnboardingSteps(displayName, user?.role),
    [displayName, user?.role]
  );

  const userKey = user ? String(user.id || user.email || displayName) : '';

  const finishOnboarding = useCallback(() => {
    setOnboardingStep(null);
    if (!userKey) return;
    try {
      localStorage.setItem(`${ONBOARDING_DONE_PREFIX}${userKey}`, 'true');
      localStorage.removeItem(JUST_REGISTERED_KEY);
      sessionStorage.setItem(WELCOMED_KEY, userKey);
    } catch {
      /* ignore */
    }
  }, [userKey]);

  // Reset widget state on logout; show first-time onboarding guide OR returning-user greeting bubble
  useEffect(() => {
    if (!user) {
      setOpen(false);
      setBubble(null);
      setOnboardingStep(null);
      return undefined;
    }

    setMessages((prev) => {
      if (prev.length === 1 && prev[0]?.role === 'assistant') {
        return [buildWelcomeMessage(displayName)];
      }
      return prev;
    });

    let justRegistered = false;
    let onboardingDone = false;
    try {
      const regEmail = (localStorage.getItem(JUST_REGISTERED_KEY) || '').toLowerCase();
      if (regEmail && user.email && regEmail === user.email.toLowerCase()) {
        justRegistered = true;
      }
      onboardingDone = localStorage.getItem(`${ONBOARDING_DONE_PREFIX}${userKey}`) === 'true';
    } catch {
      /* ignore */
    }

    // First-time user (just registered or never completed onboarding on this browser)
    if (justRegistered || !onboardingDone) {
      const showTimer = setTimeout(() => {
        if (openRef.current) return;
        setBubble(null);
        setOnboardingStep(0);
      }, 450);
      return () => clearTimeout(showTimer);
    }

    // Returning users: keep Clippy collapsed as a compact floating button (no auto-popup bubble)
    setBubble(null);
    return undefined;
  }, [user, userKey, displayName]);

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
    if (!user || !open || status.checked) return;
    api
      .get('/api/ai/status')
      .then((res) => {
        const d = res.data || {};
        const online = d.active !== false && d.status !== 'offline' && d.online !== false;
        setStatus({ checked: true, online, message: d.message || '' });
      })
      .catch(() => setStatus({ checked: true, online: false, message: 'Không kết nối được dịch vụ AI.' }));
  }, [user, open, status.checked]);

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
    const onOpenClippy = () => {
      setOpen(true);
      setBubble(null);
      setOnboardingStep(null);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('app:open-clippy', onOpenClippy);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('app:open-clippy', onOpenClippy);
    };
  }, []);

  const pushAssistant = useCallback((msg) => {
    setMessages((prev) => [...prev, { role: 'assistant', createdAt: new Date().toISOString(), ...msg }]);
    if (!openRef.current) setUnread((u) => u + 1);
  }, []);

  /* ---------- Feature 1: Execute AI Agent Action (Navigate / Complete Lesson) ---------- */
  const executeAgentAction = useCallback(
    async (action) => {
      if (!action) return;
      if (action.type === 'NAVIGATE' && action.path) {
        navigate(action.path);
        return;
      }
      if (action.type === 'COMPLETE_LESSON' && action.lessonId) {
        try {
          await api.post(`/api/web/lessons/${action.lessonId}/complete`);
          pushAssistant({
            text: 'Đã đánh dấu **hoàn thành bài học** thành công và cập nhật tiến độ + XP của bạn!',
          });
          window.dispatchEvent(new CustomEvent('app:lesson-completed', { detail: { lessonId: action.lessonId } }));
        } catch (err) {
          pushAssistant({
            text: err.response?.data?.error || 'Không thể đánh dấu hoàn thành bài học lúc này.',
            error: true,
          });
        }
      }
    },
    [navigate, pushAssistant]
  );

  /* ---------- Core: ask AI (RAG + 6 Agent Features + Multimodal Vision) ---------- */
  const ask = useCallback(
    async (question, opts = {}) => {
      const rawText = String(question || '').trim();
      const pendingImg = attachedImage;
      if ((!rawText && !pendingImg) || loading) return;
      const text = rawText || 'Hãy xem ảnh chụp màn hình này, chỉ ra lỗi và hướng dẫn mình cách sửa từng bước nhé!';
      const fromVoice = Boolean(opts?.fromVoice);
      voiceTutorRef.current?.stopSpeaking();
      const attachedNote = attachedFile ? `\n\n📎 Đính kèm: ${attachedFile.name}` : '';
      const fullPrompt = attachedFile ? `${text} (Tệp đính kèm: ${attachedFile.name})` : text;
      setMessages((prev) => [
        ...prev,
        {
          role: 'user',
          text: `${text}${attachedNote}`,
          imagePreviewUrl: pendingImg?.previewUrl || null,
          createdAt: new Date().toISOString(),
        },
      ]);
      setInput('');
      setAttachedFile(null);
      setAttachedImage(null);
      setLoading(true);
      try {
        const res = await api.post('/api/ai/ask', {
          question: fullPrompt,
          courseId: contextMode !== 'ALL' ? courseId : null,
          lessonId: contextMode === 'LESSON' ? lessonId : null,
          contextMode,
          history: getConversationHistory(),
          imageBase64: pendingImg?.base64 || null,
          imageMimeType: pendingImg?.mimeType || null,
        });
        const d = res.data || {};
        if (d.success === false && !d.answer) {
          pushAssistant({ text: d.errorMessage || 'Mình chưa trả lời được câu này, bạn thử hỏi lại nhé.', error: true });
        } else {
          const parsedEx = parseExerciseCard(d.answer || 'Mình chưa có câu trả lời phù hợp.');
          const parsedRich = parseClippyRichCards(parsedEx.cleanText);
          const exerciseObj = d.exercise || parsedEx.exercise || null;
          if (exerciseObj) {
            setActiveExercise(exerciseObj);
          }
          const nextMsgKey = `msg-${Date.now()}`;
          pushAssistant({
            id: nextMsgKey,
            text: parsedRich.cleanText,
            sources: d.sources || [],
            exercise: exerciseObj,
            agentAction: d.agentAction || parsedRich.agentAction || null,
            quizCard: d.quiz || parsedRich.quizCard || null,
            flashcardSet: d.flashcardSet || parsedRich.flashcardSet || null,
            stepGuide: d.stepGuide || parsedRich.stepGuide || null,
          });
          // Feature 1: Auto-execute navigation or lesson completion right away
          const actionToRun = d.agentAction || parsedRich.agentAction;
          if (actionToRun?.autoExecute) {
            setTimeout(() => executeAgentAction(actionToRun), 450);
          }
          // Siri-like behavior: always speak back when user asked by voice (or when autoSpeak is enabled)
          if ((fromVoice || voiceTutorRef.current?.autoSpeak) && parsedRich.cleanText) {
            voiceTutorRef.current.speakMessage(parsedRich.cleanText, nextMsgKey);
          }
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
    [loading, attachedFile, attachedImage, contextMode, courseId, lessonId, getConversationHistory, pushAssistant, executeAgentAction]
  );

  /* ---------- Submit & Grade Practice Exercise ---------- */
  const triggerSubmitForExercise = useCallback((exercise) => {
    if (!exercise || gradingExerciseId) return;
    pendingExerciseRef.current = exercise;
    if (fileInputRef.current) {
      fileInputRef.current.accept = exercise.acceptedTypes || '.docx,.xlsx,.pptx,.pdf,.txt';
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  }, [gradingExerciseId]);

  const handleFilePicked = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      const exercise = pendingExerciseRef.current || activeExercise;
      if (!file || !exercise) return;

      setMessages((prev) => [
        ...prev,
        {
          role: 'user',
          text: `📎 Đã nộp bài thực hành: **${file.name}**`,
          createdAt: new Date().toISOString(),
        },
      ]);
      setGradingExerciseId(exercise.id);
      setLoading(true);
      try {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch(`/api/rag/exercise/${encodeURIComponent(exercise.id)}/grade`, {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok || data.success === false) {
          pushAssistant({
            text: data.error || 'Không thể chấm bài lúc này. Bạn hãy thử nộp lại nhé.',
            error: true,
          });
        } else {
          pushAssistant({
            text: data.summary || 'Đã hoàn tất chấm bài thực hành của bạn!',
            gradeResult: { ...data, exercise },
          });
        }
      } catch {
        pushAssistant({
          text: 'Lỗi kết nối khi tải bài lên để chấm điểm. Vui lòng kiểm tra Python RAG Service và thử lại.',
          error: true,
        });
      } finally {
        setGradingExerciseId(null);
        setLoading(false);
      }
    },
    [activeExercise, pushAssistant]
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
    const isProgressPage = location.pathname.startsWith('/progress');
    if (!user || !tipsEnabled || onboardingStep !== null || pageType === 'HOME' || isProgressPage || isActiveExamRoom(location.pathname)) {
      return undefined;
    }
    const pageKey = `${pageType}:${location.pathname}`;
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
      if (openRef.current || bubbleRef.current?.isWelcome) return;

      const localBubble = getPageBubble(pageType, displayName, user.role, contextTitle);

      // Only query RAG proactive-tip on LESSON pages where lessonId/courseId provides rich context
      if (pageType === 'LESSON' && (lessonId || courseId)) {
        try {
          const res = await api.post('/api/ai/proactive-tip', {
            lessonId,
            courseId,
            pageType,
            contextTitle: contextTitle || document.title,
            studentName: displayName,
          });
          const d = res.data || {};
          const text = d.speechBubble || d.tip;
          const isGeneric = !text || text.trim().toLowerCase() === 'cần mình giúp gì không?';
          if (!cancelled && !openRef.current && !bubbleRef.current?.isWelcome && !isGeneric) {
            setBubble({ text, tasks: [], prompts: (d.quickPrompts || localBubble.prompts).slice(0, 2) });
            if (Array.isArray(d.quickPrompts) && d.quickPrompts.length) {
              setQuickPrompts(d.quickPrompts.slice(0, 4));
            }
            sessionStorage.setItem(SHOWN_TIPS_KEY, JSON.stringify([...shown, pageKey].slice(-40)));
            hideTimer = setTimeout(() => setBubble(null), 14000);
            return;
          }
        } catch {
          /* fallback to local tailored bubble */
        }
      }

      if (cancelled || openRef.current || bubbleRef.current?.isWelcome) return;
      setBubble(localBubble);
      sessionStorage.setItem(SHOWN_TIPS_KEY, JSON.stringify([...shown, pageKey].slice(-40)));
      hideTimer = setTimeout(() => setBubble(null), 14000);
    }, 2500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(hideTimer);
      setBubble((curr) => (curr?.isWelcome ? curr : null));
    };
  }, [user, displayName, location.pathname, lessonId, courseId, pageType, contextTitle, tipsEnabled, onboardingStep]);

  /* ---------- Feature 5: Behavioral Proactive Coach (linger on lesson / mistakes / post-exam) ---------- */
  useEffect(() => {
    if (!user || !tipsEnabled || onboardingStep !== null || isActiveExamRoom(location.pathname)) {
      return undefined;
    }
    const isMistakes = location.pathname.startsWith('/mistakes');
    const isPostExam = location.pathname.startsWith('/assessments/result') || location.pathname.startsWith('/exam/result');
    const isLesson = pageType === 'LESSON' && Boolean(lessonId || courseId);

    if (!isLesson && !isMistakes && !isPostExam) return undefined;

    const triggerReason = isMistakes ? 'mistakes' : isPostExam ? 'post_exam' : 'linger';
    const coachKey = `coach:${triggerReason}:${location.pathname}`;
    try {
      const done = JSON.parse(sessionStorage.getItem('techedu_coach_shown') || '[]');
      if (done.includes(coachKey)) return undefined;
    } catch {
      /* ignore */
    }

    let cancelled = false;
    let hideTimer = null;
    const delayMs = triggerReason === 'linger' ? 90000 : 4500;
    const timer = setTimeout(async () => {
      if (cancelled || openRef.current || bubbleRef.current?.isWelcome) return;
      try {
        const res = await api.post('/api/ai/proactive-tip', {
          lessonId,
          courseId,
          pageType,
          contextTitle: contextTitle || document.title,
          studentName: displayName,
          triggerReason,
        });
        const d = res.data || {};
        const tipText = d.speechBubble || d.tip;
        if (!cancelled && !openRef.current && tipText) {
          setBubble({
            text: tipText,
            tasks: [],
            prompts: (d.quickPrompts || []).slice(0, 2),
          });
          try {
            const done = JSON.parse(sessionStorage.getItem('techedu_coach_shown') || '[]');
            sessionStorage.setItem('techedu_coach_shown', JSON.stringify([...done, coachKey].slice(-30)));
          } catch {
            /* ignore */
          }
          hideTimer = setTimeout(() => setBubble(null), 16000);
        }
      } catch {
        /* non-blocking */
      }
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(hideTimer);
    };
  }, [user, tipsEnabled, onboardingStep, location.pathname, pageType, lessonId, courseId, contextTitle, displayName]);

  const toggleTips = () => {
    const next = !tipsEnabled;
    setTipsEnabled(next);
    localStorage.setItem(TIPS_KEY, String(next));
    if (!next) setBubble(null);
  };

  const clearChat = () => {
    setMessages([buildWelcomeMessage(displayName)]);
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

  askRef.current = ask;

  const stopVoiceInput = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  }, []);

  const startCommandListening = useCallback((initialBase = '') => {
    setVoiceError('');
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Trình duyệt của bạn chưa hỗ trợ nhập liệu bằng giọng nói (hãy dùng Chrome hoặc Edge).');
      return;
    }

    // Tạm dừng wake-word listener để tránh xung đột micro
    try {
      wakeRecognitionRef.current?.abort();
    } catch {
      /* ignore */
    }
    setWakeListening(false);

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'vi-VN';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      voiceBaseRef.current = String(initialBase || '').trim();
      voiceFinalTextRef.current = '';
      voiceAutoSubmittedRef.current = false;

      recognition.onstart = () => {
        setListening(true);
        setVoiceError('');
      };

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0]?.transcript || '';
        }
        const combined = [voiceBaseRef.current, transcript.trim()].filter(Boolean).join(' ');
        voiceFinalTextRef.current = combined;
        setInput(combined);
      };

      recognition.onerror = (event) => {
        const code = event?.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setVoiceError('Bạn chưa cấp quyền truy cập Micro cho trình duyệt.');
        } else if (code === 'no-speech') {
          setVoiceError('Không nghe thấy giọng nói. Bạn thử nói gần micro hơn nhé.');
        } else if (code !== 'aborted') {
          setVoiceError('Không thể nhận diện giọng nói lúc này.');
        }
        setListening(false);
      };

      recognition.onend = () => {
        setListening(false);
        const textToSend = (voiceFinalTextRef.current || '').trim();
        if (textToSend && !voiceAutoSubmittedRef.current) {
          voiceAutoSubmittedRef.current = true;
          voiceFinalTextRef.current = '';
          askRef.current?.(textToSend);
        } else {
          inputRef.current?.focus();
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setVoiceError('Không thể khởi động micro. Vui lòng thử lại.');
      setListening(false);
    }
  }, []);

  const toggleVoiceInput = useCallback(() => {
    if (listening) {
      stopVoiceInput();
      return;
    }
    startCommandListening(input);
  }, [listening, input, stopVoiceInput, startCommandListening]);

  const toggleWakeWord = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!wakeWordEnabled && !SpeechRecognition) {
      setVoiceError('Trình duyệt chưa hỗ trợ Web Speech API (hãy dùng Chrome hoặc Edge).');
      return;
    }
    const next = !wakeWordEnabled;
    if (next) {
      // Unlock persistent audio element inside this click gesture so hands-free "Hey Clippy" replies can speak immediately
      voiceTutorRef.current?.ensureAudioUnlocked?.();
      setVoiceError('');
    }
    setWakeWordEnabled(next);
    try {
      localStorage.setItem(WAKE_WORD_KEY, String(next));
    } catch {
      /* ignore */
    }
    if (!next) {
      try {
        wakeRecognitionRef.current?.abort();
      } catch {
        /* ignore */
      }
      wakeRecognitionRef.current = null;
      setWakeListening(false);
    }
  }, [wakeWordEnabled]);

  // Chế độ lắng nghe nền lệnh đánh thức "Hey Clippy" (chỉ bật khi người dùng chủ động kích hoạt; tự tạm dừng khi đang nghe/xử lý/đọc để chống vọng âm & tự khôi phục sau khi trả lời xong)
  useEffect(() => {
    if (
      !user ||
      !wakeWordEnabled ||
      listening ||
      loading ||
      voiceTutor.isSpeaking ||
      voiceTutor.isListening ||
      voiceTutor.isProcessing ||
      isActiveExamRoom(location.pathname)
    ) {
      try {
        wakeRecognitionRef.current?.abort();
      } catch {
        /* ignore */
      }
      wakeRecognitionRef.current = null;
      setWakeListening(false);
      return undefined;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return undefined;

    let cancelled = false;
    let restartTimer = null;
    let interimTriggerTimer = null;
    let handoffTimer = null;
    let needsGesture = false;

    const triggerWake = (rec, commandText) => {
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
      wakeRecognitionRef.current = null;
      setWakeListening(false);
      clearTimeout(interimTriggerTimer);
      clearTimeout(restartTimer);
      playWakeChime();
      setOpen(true);
      setBubble(null);
      setOnboardingStep(null);
      const cleanCmd = (commandText || '').trim();
      if (cleanCmd.length >= 2) {
        handoffTimer = setTimeout(() => {
          askRef.current?.(cleanCmd, { fromVoice: true });
        }, 180);
      } else {
        // Chờ Chrome giải phóng micro hoàn toàn (~380ms) rồi mới bật Siri Voice Tutor nghe câu hỏi
        handoffTimer = setTimeout(() => {
          voiceTutorRef.current?.startRecording?.();
        }, 380);
      }
    };

    const startWakeListener = () => {
      if (cancelled) return;
      try {
        if (wakeRecognitionRef.current) {
          try {
            wakeRecognitionRef.current.abort();
          } catch {
            /* ignore */
          }
          wakeRecognitionRef.current = null;
        }
        const rec = new SpeechRecognition();
        rec.lang = 'vi-VN';
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 3;

        let triggeredInSession = false;

        rec.onstart = () => {
          needsGesture = false;
          if (!cancelled) setWakeListening(true);
        };

        rec.onresult = (event) => {
          if (cancelled || triggeredInSession) return;

          // Kiểm tra cả câu hiện tại lẫn ghép 2 segment gần nhất (phòng khi "Hey" và "Clippy" tách 2 kết quả)
          const startIdx = Math.max(0, event.resultIndex - 1);
          let combinedRecent = '';
          let matchedParsed = null;
          let matchedIsFinal = false;

          for (let i = startIdx; i < event.results.length; i += 1) {
            const res = event.results[i];
            if (i >= event.resultIndex) {
              for (let a = 0; a < res.length; a += 1) {
                const altText = (res[a]?.transcript || '').trim();
                const parsed = extractWakeWordCommand(altText);
                if (parsed) {
                  matchedParsed = parsed;
                  matchedIsFinal = Boolean(res.isFinal);
                  break;
                }
              }
            }
            combinedRecent = `${combinedRecent} ${(res[0]?.transcript || '').trim()}`.trim();
          }

          if (!matchedParsed && combinedRecent) {
            const parsedCombined = extractWakeWordCommand(combinedRecent);
            if (parsedCombined) {
              matchedParsed = parsedCombined;
              const lastRes = event.results[event.results.length - 1];
              matchedIsFinal = Boolean(lastRes?.isFinal);
            }
          }

          if (!matchedParsed) return;

          if (matchedIsFinal) {
            triggeredInSession = true;
            triggerWake(rec, matchedParsed.command);
            return;
          }

          // Nếu đã nghe rõ "Hey Clippy" ở kết quả tạm, chờ nhẹ để gom tiếp câu hỏi (nếu có) rồi kích hoạt
          clearTimeout(interimTriggerTimer);
          const capturedCmd = matchedParsed.command;
          interimTriggerTimer = setTimeout(() => {
            if (cancelled || triggeredInSession) return;
            triggeredInSession = true;
            triggerWake(rec, capturedCmd);
          }, capturedCmd.length >= 2 ? 1100 : 750);
        };

        rec.onerror = (event) => {
          const code = event?.error;
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            needsGesture = true;
            setWakeListening(false);
            setVoiceError('Chưa có quyền Micro để nghe lệnh "Hey Clippy". Hãy cho phép Micro trên thanh địa chỉ.');
            return;
          }
          setWakeListening(false);
        };

        rec.onend = () => {
          if (wakeRecognitionRef.current === rec) {
            wakeRecognitionRef.current = null;
          }
          setWakeListening(false);
          if (!cancelled && !triggeredInSession && !needsGesture) {
            restartTimer = setTimeout(startWakeListener, 500);
          }
        };

        wakeRecognitionRef.current = rec;
        rec.start();
      } catch {
        needsGesture = true;
        setWakeListening(false);
      }
    };

    const onFirstUserGesture = () => {
      voiceTutorRef.current?.ensureAudioUnlocked?.();
      if (!cancelled && (!wakeRecognitionRef.current || needsGesture)) {
        needsGesture = false;
        startWakeListener();
      }
    };

    window.addEventListener('pointerdown', onFirstUserGesture, { passive: true });
    window.addEventListener('keydown', onFirstUserGesture, { passive: true });
    startWakeListener();

    return () => {
      cancelled = true;
      clearTimeout(restartTimer);
      clearTimeout(interimTriggerTimer);
      clearTimeout(handoffTimer);
      window.removeEventListener('pointerdown', onFirstUserGesture);
      window.removeEventListener('keydown', onFirstUserGesture);
      try {
        wakeRecognitionRef.current?.abort();
      } catch {
        /* ignore */
      }
      wakeRecognitionRef.current = null;
      setWakeListening(false);
    };
  }, [
    user,
    wakeWordEnabled,
    listening,
    loading,
    voiceTutor.isSpeaking,
    voiceTutor.isListening,
    voiceTutor.isProcessing,
    location.pathname,
  ]);

  useEffect(() => {
    if (!open && listening) {
      stopVoiceInput();
    }
  }, [open, listening, stopVoiceInput]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
        wakeRecognitionRef.current?.abort();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const onSubmit = (e) => {
    e.preventDefault();
    voiceAutoSubmittedRef.current = true;
    if (listening) stopVoiceInput();
    ask(input);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      voiceAutoSubmittedRef.current = true;
      if (listening) stopVoiceInput();
      ask(input);
    }
  };

  const statusLabel = useMemo(() => {
    if (voiceTutor.voiceState === 'listening') return { color: '#ef4444', text: 'Đang lắng nghe...' };
    if (voiceTutor.voiceState === 'processing' || loading) return { color: '#f59e0b', text: 'Đang xử lý...' };
    if (voiceTutor.voiceState === 'speaking') return { color: '#10b981', text: 'Đang trả lời bằng giọng nói' };
    if (voiceTutor.voiceState === 'disconnected') return { color: '#ef4444', text: 'Mất kết nối' };
    if (!status.checked) return { color: '#f59e0b', text: 'Đang kết nối...' };
    return status.online
      ? { color: '#22c55e', text: 'Sẵn sàng hỗ trợ' }
      : { color: '#ef4444', text: 'AI đang ngoại tuyến' };
  }, [status, loading, voiceTutor.voiceState]);

  const regenerateAt = (assistantIdx) => {
    for (let i = assistantIdx - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user' && messages[i]?.text) {
        ask(messages[i].text);
        return;
      }
    }
  };

  if (authLoading || !user || isActiveExamRoom(location.pathname)) return null;

  return (
    <>
      {open && (
        <div
          className={`clippy-panel${expanded ? ' is-expanded' : ''}`}
          style={panelPositionStyle}
          role="dialog"
          aria-label="Clippy AI"
        >
          {/* Header */}
          <div className="clippy-header">
            <div className="clippy-header-avatar">
              <img src={CLIPPY_SRC} alt="Clippy" />
            </div>
            <div className="clippy-header-title">
              <strong>Clippy AI</strong>
              <span className="clippy-header-subtitle">Trợ giảng thông minh · TechEdu</span>
              <span
                className="clippy-header-status"
                title={status.message}
                style={{ color: status.checked && !status.online ? '#dc2626' : '#16a34a' }}
              >
                <i className="clippy-status-dot" style={{ background: statusLabel.color }} />
                {statusLabel.text}
              </span>
            </div>
            <div className="clippy-header-actions">
              <button type="button" className="clippy-header-btn" onClick={clearChat} title="Cuộc trò chuyện mới">
                <i className="fa-regular fa-pen-to-square" />
              </button>
              <button type="button" className="clippy-header-btn" onClick={() => setExpanded((x) => !x)} title={expanded ? 'Thu nhỏ' : 'Mở rộng'}>
                <i className={`fa-solid ${expanded ? 'fa-down-left-and-up-right-to-center' : 'fa-up-right-and-down-left-from-center'}`} />
              </button>
              <button
                type="button"
                className="clippy-header-btn"
                onClick={() => setMoreMenuOpen((v) => !v)}
                title="Cài đặt giọng nói & tùy chọn"
              >
                <i className="fa-solid fa-sliders" />
              </button>
              <button
                type="button"
                className="clippy-header-btn"
                onClick={() => {
                  voiceTutor.cancelRecording();
                  voiceTutor.stopSpeaking();
                  setOpen(false);
                }}
                title="Đóng"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            {moreMenuOpen && (
              <div className="clippy-more-menu clippy-settings-menu" role="menu">
                <div className="clippy-settings-section">
                  <span className="clippy-settings-label">Giọng đọc tiếng Việt (100% vi-VN)</span>
                  <div className="clippy-voice-list">
                    {voiceTutor.voices.map((v) => {
                      const isSelected = voiceTutor.selectedVoice === v.id;
                      const isPreviewLoading = voiceTutor.previewingVoiceId === v.id;
                      const isPreviewPlaying =
                        voiceTutor.isSpeaking && voiceTutor.speakingMessageKey === `preview:${v.id}`;
                      return (
                        <div key={v.id} className={`clippy-voice-row${isSelected ? ' active' : ''}`}>
                          <button
                            type="button"
                            className="clippy-voice-select-btn"
                            onClick={() => voiceTutor.setSelectedVoice(v.id)}
                          >
                            <i
                              className={
                                isSelected ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'
                              }
                            />
                            <span>{v.label}</span>
                          </button>
                          <button
                            type="button"
                            className={`clippy-voice-preview-btn${isPreviewPlaying ? ' is-playing' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              voiceTutor.previewVoice(v.id);
                            }}
                            title={isPreviewPlaying ? 'Dừng nghe thử' : 'Nghe thử giọng này'}
                          >
                            <i
                              className={
                                isPreviewLoading
                                  ? 'fa-solid fa-spinner fa-spin'
                                  : isPreviewPlaying
                                  ? 'fa-solid fa-stop'
                                  : 'fa-solid fa-volume-high'
                              }
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="clippy-settings-section">
                  <span className="clippy-settings-label">Tốc độ đọc</span>
                  <div className="clippy-speed-group">
                    {[0.75, 1.0, 1.25, 1.5].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        className={`clippy-speed-pill${voiceTutor.playbackRate === spd ? ' active' : ''}`}
                        onClick={() => voiceTutor.setPlaybackRate(spd)}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                <label className="clippy-settings-toggle">
                  <span>Tự động đọc câu trả lời</span>
                  <input
                    type="checkbox"
                    checked={voiceTutor.autoSpeak}
                    onChange={(e) => voiceTutor.setAutoSpeak(e.target.checked)}
                  />
                </label>

                <label className="clippy-settings-toggle">
                  <span>Trò chuyện liên tục (tự gửi)</span>
                  <input
                    type="checkbox"
                    checked={voiceTutor.continuousMode}
                    onChange={(e) => voiceTutor.setContinuousMode(e.target.checked)}
                  />
                </label>

                <label className="clippy-settings-toggle">
                  <span>Nhận diện &ldquo;Hey Clippy&rdquo;</span>
                  <input
                    type="checkbox"
                    checked={wakeWordEnabled}
                    onChange={() => toggleWakeWord()}
                  />
                </label>

                <div className="clippy-settings-divider" />

                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setOpen(false);
                    setBubble(null);
                    setOnboardingStep(0);
                  }}
                >
                  <i className="fa-regular fa-circle-question" style={{ color: '#2b84d8' }} />
                  Hướng dẫn người mới
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    toggleTips();
                  }}
                >
                  <i className={`fa-solid ${tipsEnabled ? 'fa-lightbulb' : 'fa-power-off'}`} style={{ color: '#2b84d8' }} />
                  {tipsEnabled ? 'Tắt gợi ý tự động' : 'Bật gợi ý tự động'}
                </button>
              </div>
            )}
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

          {/* Unified Chat Body */}
          <div className="clippy-messages" onClick={() => moreMenuOpen && setMoreMenuOpen(false)}>
            <div className="clippy-date-divider">Hôm nay</div>

            {messages.map((m, idx) => (
              <div key={idx} className={`clippy-msg-row ${m.role}`}>
                {m.role === 'assistant' && (
                  <div className="clippy-msg-avatar">
                    <img src={CLIPPY_SRC} alt="" />
                  </div>
                )}
                <div className="clippy-msg-col">
                  <div className={`clippy-msg ${m.role}${m.error ? ' error' : ''}`}>
                    {m.role === 'user' && m.imagePreviewUrl && (
                      <div className="clippy-msg-image-wrap">
                        <img src={m.imagePreviewUrl} alt="Ảnh chụp màn hình đã gửi" className="clippy-msg-image" />
                      </div>
                    )}
                    {m.role === 'assistant' ? <Markdown text={m.text} /> : <Markdown text={m.text} />}

                    {m.role === 'assistant' && m.agentAction && (
                      <AgentActionCard action={m.agentAction} onRunAction={executeAgentAction} />
                    )}

                    {m.role === 'assistant' && m.quizCard && (
                      <SocraticQuizCard
                        quiz={m.quizCard}
                        onSpeakText={(txt) => {
                          if (voiceTutor.autoSpeak) voiceTutor.speakMessage(txt, `quiz-${idx}`);
                        }}
                      />
                    )}

                    {m.role === 'assistant' && m.flashcardSet && (
                      <FlashcardSetCard
                        deck={m.flashcardSet}
                        onNavigate={(path) => {
                          navigate(path);
                        }}
                      />
                    )}

                    {m.role === 'assistant' && m.stepGuide && (
                      <StepGuideCard
                        guide={m.stepGuide}
                        onSpeakText={(txt) => voiceTutor.speakMessage(txt, `guide-${idx}`)}
                      />
                    )}

                    {m.role === 'assistant' && m.exercise && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: '12px 13px',
                          borderRadius: 12,
                          background: '#f0f7ff',
                          border: '1px solid #bae0fd',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13, color: '#134878' }}>
                            <i className="fa-solid fa-file-pdf" style={{ color: '#1d6fb8', fontSize: 16 }} />
                            <span>Phiếu bài tập PDF</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                            {m.exercise.difficulty && (
                              <span
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  background: '#fef3c7',
                                  color: '#92400e',
                                }}
                              >
                                {m.exercise.difficulty}
                              </span>
                            )}
                            {m.exercise.software && (
                              <span
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  background: '#e0effe',
                                  color: '#165996',
                                }}
                              >
                                {m.exercise.software}
                              </span>
                            )}
                          </div>
                        </div>
                        {m.exercise.exerciseType && (
                          <div style={{ fontSize: 11.5, color: '#134878', fontWeight: 600, marginBottom: 4 }}>
                            Dạng bài: {m.exercise.exerciseType}
                          </div>
                        )}
                        <div style={{ fontSize: 12.5, color: '#431407', marginBottom: 10, lineHeight: 1.4 }}>
                          {m.exercise.title}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                          <a
                            href={m.exercise.pdfUrl}
                            target="_blank"
                            rel="noreferrer"
                            download
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '7px 11px',
                              borderRadius: 8,
                              background: '#2b84d8',
                              color: '#ffffff',
                              fontSize: 12,
                              fontWeight: 700,
                              textDecoration: 'none',
                            }}
                          >
                            <i className="fa-solid fa-download" /> Tải đề PDF
                          </a>
                          <button
                            type="button"
                            disabled={loading || gradingExerciseId === m.exercise.id}
                            onClick={() => triggerSubmitForExercise(m.exercise)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '7px 11px',
                              borderRadius: 8,
                              background: '#16a34a',
                              color: '#ffffff',
                              border: 'none',
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: loading ? 'not-allowed' : 'pointer',
                              opacity: loading ? 0.65 : 1,
                            }}
                          >
                            <i className={`fa-solid ${gradingExerciseId === m.exercise.id ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`} />
                            {gradingExerciseId === m.exercise.id ? 'Đang chấm...' : 'Nộp bài'}
                          </button>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => ask('Tạo một đề bài tập thực hành khác mới lạ hơn cho bài học này')}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '7px 10px',
                              borderRadius: 8,
                              background: '#ffffff',
                              color: '#134878',
                              border: '1px solid #7cc4fa',
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: loading ? 'not-allowed' : 'pointer',
                              opacity: loading ? 0.65 : 1,
                            }}
                            title="Sinh một đề bài thực hành mới với tình huống khác"
                          >
                            <i className="fa-solid fa-shuffle" /> Đề khác
                          </button>
                        </div>
                      </div>
                    )}

                    {m.role === 'assistant' && m.gradeResult && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: '12px 13px',
                          borderRadius: 12,
                          background: '#f8fafc',
                          border: '1px solid #cbd5e1',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                          <span style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                            <i className="fa-solid fa-award" style={{ color: '#2b84d8', marginRight: 5 }} />
                            Kết quả chấm bài AI
                          </span>
                          <span
                            style={{
                              fontSize: 14,
                              fontWeight: 800,
                              padding: '3px 10px',
                              borderRadius: 999,
                              background:
                                m.gradeResult.score >= 8
                                  ? '#dcfce7'
                                  : m.gradeResult.score >= 5
                                  ? '#fef3c7'
                                  : '#fee2e2',
                              color:
                                m.gradeResult.score >= 8
                                  ? '#15803d'
                                  : m.gradeResult.score >= 5
                                  ? '#b45309'
                                  : '#b91c1c',
                            }}
                          >
                            {m.gradeResult.score} / {m.gradeResult.maxScore || 10} điểm
                          </span>
                        </div>

                        {Array.isArray(m.gradeResult.criteriaResults) && m.gradeResult.criteriaResults.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
                            {m.gradeResult.criteriaResults.map((cr, ci) => (
                              <div
                                key={ci}
                                style={{
                                  fontSize: 12,
                                  padding: '6px 8px',
                                  borderRadius: 8,
                                  background: '#ffffff',
                                  border: '1px solid #e2e8f0',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontWeight: 700, color: '#1e293b' }}>
                                  <span>{cr.criterion}</span>
                                  <span style={{ color: '#2b84d8', whiteSpace: 'nowrap' }}>
                                    {cr.earned}/{cr.max}đ
                                  </span>
                                </div>
                                {cr.comment && <div style={{ color: '#475569', marginTop: 2 }}>{cr.comment}</div>}
                              </div>
                            ))}
                          </div>
                        )}

                        {Array.isArray(m.gradeResult.strengths) && m.gradeResult.strengths.length > 0 && (
                          <div style={{ fontSize: 12, color: '#15803d', marginBottom: 6 }}>
                            <strong>Điểm tốt:</strong> {m.gradeResult.strengths.join('; ')}
                          </div>
                        )}

                        {Array.isArray(m.gradeResult.improvements) && m.gradeResult.improvements.length > 0 && (
                          <div style={{ fontSize: 12, color: '#b45309', marginBottom: 8 }}>
                            <strong>Cần cải thiện:</strong> {m.gradeResult.improvements.join('; ')}
                          </div>
                        )}

                        {m.gradeResult.exercise && (
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => triggerSubmitForExercise(m.gradeResult.exercise)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '6px 11px',
                              borderRadius: 8,
                              background: '#ffffff',
                              color: '#0f172a',
                              border: '1px solid #cbd5e1',
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: loading ? 'not-allowed' : 'pointer',
                            }}
                          >
                            <i className="fa-solid fa-rotate-right" /> Nộp lại bài làm
                          </button>
                        )}
                      </div>
                    )}

                    {m.role === 'assistant' && Array.isArray(m.sources) && m.sources.length > 0 && (
                      <details className="clippy-sources">
                        <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#2b84d8' }}>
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
                  </div>

                  {m.role === 'assistant' && !m.isWelcome && !m.error && (() => {
                    const msgKey = m.id || `idx-${idx}`;
                    const isThisLoading = voiceTutor.loadingAudioKey === msgKey;
                    const isThisSpeaking = voiceTutor.isSpeaking && voiceTutor.speakingMessageKey === msgKey;
                    return (
                      <div className="clippy-msg-tools">
                        {isThisSpeaking ? (
                          <>
                            <button
                              type="button"
                              onClick={voiceTutor.togglePausePlayback}
                              title={voiceTutor.isPaused ? 'Tiếp tục phát' : 'Tạm dừng'}
                              className="active"
                            >
                              <i className={`fa-solid ${voiceTutor.isPaused ? 'fa-play' : 'fa-pause'}`} />
                            </button>
                            <button
                              type="button"
                              onClick={voiceTutor.stopSpeaking}
                              title="Dừng phát"
                              className="active"
                            >
                              <i className="fa-solid fa-stop" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => voiceTutor.speakMessage(m.text, msgKey)}
                            title={isThisLoading ? 'Đang tạo giọng nói...' : 'Nghe / Nghe lại câu trả lời'}
                            className={isThisLoading ? 'active' : ''}
                          >
                            <i className={`fa-solid ${isThisLoading ? 'fa-spinner fa-spin' : 'fa-volume-high'}`} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => copyText(m.text, idx)}
                          title={copiedIdx === idx ? 'Đã sao chép' : 'Sao chép'}
                          className={copiedIdx === idx ? 'active' : ''}
                        >
                          <i className={`fa-${copiedIdx === idx ? 'solid fa-check' : 'regular fa-copy'}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeedbackMap((prev) => ({ ...prev, [idx]: prev[idx] === 'up' ? null : 'up' }))}
                          title="Hữu ích"
                          className={feedbackMap[idx] === 'up' ? 'active' : ''}
                        >
                          <i className={`fa-${feedbackMap[idx] === 'up' ? 'solid' : 'regular'} fa-thumbs-up`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeedbackMap((prev) => ({ ...prev, [idx]: prev[idx] === 'down' ? null : 'down' }))}
                          title="Chưa hữu ích"
                          className={feedbackMap[idx] === 'down' ? 'active' : ''}
                        >
                          <i className={`fa-${feedbackMap[idx] === 'down' ? 'solid' : 'regular'} fa-thumbs-down`} />
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => regenerateAt(idx)}
                          title="Tạo lại câu trả lời"
                        >
                          <i className="fa-solid fa-rotate" />
                        </button>
                        <span className="clippy-msg-time">{formatMsgTime(m.createdAt)}</span>
                      </div>
                    );
                  })()}
                </div>
              </div>
            ))}

            {/* Welcome Suggested Questions (inside chat body, auto-hidden once conversation begins) */}
            {messages.length <= 1 && !loading && (
              <div className="clippy-welcome-suggest">
                <div className="clippy-suggest-label">Gợi ý bắt đầu nhanh</div>
                <div className="clippy-suggest-grid">
                  {SUGGESTION_CARDS.map((card) => (
                    <button
                      key={card.label}
                      type="button"
                      className="clippy-suggest-btn"
                      disabled={loading}
                      onClick={() => ask(card.prompt)}
                    >
                      <i className={card.icon} />
                      <span>{card.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="clippy-msg-row assistant">
                <div className="clippy-msg-avatar">
                  <img src={CLIPPY_SRC} alt="" />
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
            <div ref={endRef} />
          </div>

          {/* Fixed Unified Multimodal Composer */}
          <div className="clippy-bottom">
            {(voiceTutor.errorMsg || voiceError) && (
              <div className="clippy-inline-error">
                <span>
                  <i className="fa-solid fa-circle-exclamation" /> {voiceTutor.errorMsg || voiceError}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    voiceTutor.clearError();
                    setVoiceError('');
                  }}
                  aria-label="Ẩn thông báo lỗi"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
            )}

            {attachedImage && (
              <div className="clippy-attached-image-chip">
                <img src={attachedImage.previewUrl} alt="Ảnh đính kèm" />
                <div className="clippy-attached-image-meta">
                  <strong>{attachedImage.name}</strong>
                  <span>Sẵn sàng phân tích ảnh bằng AI Vision</span>
                </div>
                <button type="button" onClick={() => setAttachedImage(null)} aria-label="Bỏ ảnh đính kèm">
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
            )}

            {attachedFile && (
              <div className="clippy-attached-chip">
                <i className="fa-solid fa-paperclip" />
                <span>{attachedFile.name}</span>
                <button type="button" onClick={() => setAttachedFile(null)} aria-label="Bỏ đính kèm">
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
            )}

            <form
              className={`clippy-input-box${voiceTutor.isListening ? ' is-recording' : ''}`}
              onSubmit={onSubmit}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx,.pdf,.txt"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (pendingExerciseRef.current || activeExercise) {
                    handleFilePicked(e);
                  } else if (file.type?.startsWith('image/')) {
                    try {
                      const imgObj = await readImageFileToAttachment(file);
                      setAttachedImage(imgObj);
                      setAttachedFile(null);
                    } catch {
                      setVoiceError('Không thể đọc tệp ảnh này.');
                    }
                    e.target.value = '';
                  } else {
                    setAttachedFile(file);
                    setAttachedImage(null);
                    e.target.value = '';
                  }
                }}
              />

              {voiceTutor.isListening ? (
                <div className="clippy-siri-dock">
                  <div className="clippy-siri-header">
                    <span className="clippy-siri-label">
                      <span className="clippy-rec-dot" />
                      Đang lắng nghe · {formatRecDuration(voiceTutor.recordingSeconds)}
                    </span>
                    <button
                      type="button"
                      className="clippy-siri-close"
                      onClick={voiceTutor.cancelRecording}
                      title="Hủy"
                    >
                      <i className="fa-solid fa-xmark" />
                    </button>
                  </div>

                  <div className="clippy-siri-stage">
                    <button
                      type="button"
                      className="clippy-siri-orb is-listening"
                      style={{ transform: `scale(${(0.96 + voiceTutor.orbIntensity * 0.24).toFixed(2)})` }}
                      onClick={voiceTutor.finishRecording}
                      title="Nhấn để gửi ngay (hoặc ngừng nói 1.4 giây để tự gửi)"
                    >
                      <span className="clippy-siri-orb-core" />
                      <i className="fa-solid fa-microphone" />
                    </button>
                    <div className="clippy-siri-caption">
                      {voiceTutor.liveCaption || 'Hãy nói câu hỏi của bạn... (ngừng nói sẽ tự gửi)'}
                    </div>
                  </div>
                </div>
              ) : voiceTutor.isProcessing ? (
                <div className="clippy-rec-processing">
                  <span className="clippy-siri-orb is-mini is-thinking">
                    <span className="clippy-siri-orb-core" />
                  </span>
                  <span>Clippy đang xử lý câu hỏi của bạn...</span>
                </div>
              ) : (
                <>
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      if (voiceError) setVoiceError('');
                      if (voiceTutor.errorMsg) voiceTutor.clearError();
                    }}
                    onKeyDown={onKeyDown}
                    onPaste={async (e) => {
                      const items = e.clipboardData?.items;
                      if (!items) return;
                      for (let i = 0; i < items.length; i += 1) {
                        const item = items[i];
                        if (item.type && item.type.startsWith('image/')) {
                          e.preventDefault();
                          const blob = item.getAsFile();
                          if (blob) {
                            try {
                              const imgObj = await readImageFileToAttachment(blob);
                              setAttachedImage(imgObj);
                              setAttachedFile(null);
                            } catch {
                              setVoiceError('Không thể dán ảnh từ clipboard.');
                            }
                          }
                          break;
                        }
                      }
                    }}
                    placeholder="Nhập câu hỏi, dán ảnh lỗi (Ctrl+V) hoặc nhấn Micro để nói..."
                  />
                  <div className="clippy-input-bar">
                    <div className="clippy-input-icons">
                      <button
                        type="button"
                        className="clippy-input-icon-btn"
                        title={activeExercise ? `Nộp bài tập: ${activeExercise.title}` : 'Đính kèm hình ảnh / tài liệu'}
                        onClick={() => {
                          if (activeExercise) {
                            triggerSubmitForExercise(activeExercise);
                          } else if (fileInputRef.current) {
                            pendingExerciseRef.current = null;
                            fileInputRef.current.accept = '.png,.jpg,.jpeg,.webp,.pdf,.docx,.xlsx,.pptx,.txt';
                            fileInputRef.current.value = '';
                            fileInputRef.current.click();
                          }
                        }}
                      >
                        <i className="fa-solid fa-paperclip" />
                      </button>

                      {voiceTutor.isSpeaking && (
                        <button
                          type="button"
                          className="clippy-interrupt-chip"
                          onClick={voiceTutor.stopSpeaking}
                          title="Ngắt lời AI"
                        >
                          <i className="fa-solid fa-stop" /> Ngắt lời
                        </button>
                      )}
                    </div>

                    <div className="clippy-input-right">
                      <button
                        type="button"
                        className={`clippy-mic-prominent${voiceTutor.isSpeaking ? ' is-interrupt' : ''}`}
                        title={voiceTutor.isSpeaking ? 'Ngắt lời AI và nói ngay' : 'Đặt câu hỏi bằng giọng nói'}
                        aria-label="Đặt câu hỏi bằng giọng nói"
                        onClick={voiceTutor.startRecording}
                        disabled={loading}
                      >
                        <i className="fa-solid fa-microphone" />
                      </button>

                      <button type="submit" className="clippy-send-btn" disabled={loading || (!input.trim() && !attachedImage)} title="Gửi (Enter)">
                        <i className={`fa-solid ${loading ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {!voiceTutor.isListening && wakeListening && (
                <div className="clippy-voice-hint" style={{ color: '#059669', fontWeight: 600 }}>
                  <i className="fa-solid fa-ear-listen" /> Đang lắng nghe lệnh &ldquo;Hey Clippy&rdquo;...
                </div>
              )}
            </form>
            <div className="clippy-footer-note">AI có thể sai sót. Hãy đối chiếu với giáo trình chính thức.</div>
          </div>
        </div>
      )}

      <div
        className={`clippy-launcher${dragging ? ' is-dragging' : ''}${isOnLeftHalf ? ' is-left-side' : ''}`}
        style={{ right: `${mascotPos.right}px`, bottom: `${mascotPos.bottom}px` }}
      >
        {!open && onboardingStep !== null && onboardingSteps[onboardingStep] && (
          <div className="clippy-bubble" style={{ maxWidth: 345, padding: '14px 16px' }}>
            <button
              type="button"
              className="clippy-bubble-close"
              onClick={finishOnboarding}
              title="Bỏ qua hướng dẫn"
            >
              <i className="fa-solid fa-xmark" />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: '#fef08a',
                  color: '#854d0e',
                }}
              >
                HƯỚNG DẪN NGƯỜI MỚI • {onboardingStep + 1}/{onboardingSteps.length}
              </span>
            </div>

            <div style={{ fontWeight: 800, fontSize: 14.5, color: '#111111', marginBottom: 6 }}>
              {onboardingSteps[onboardingStep].title}
            </div>

            <div style={{ fontSize: 13.2, color: '#3f3a1e', lineHeight: 1.5 }}>
              <Markdown text={onboardingSteps[onboardingStep].text} />
            </div>

            {onboardingSteps[onboardingStep].ctaTo && (
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    const target = onboardingSteps[onboardingStep].ctaTo;
                    if (onboardingStep === onboardingSteps.length - 1) {
                      finishOnboarding();
                    }
                    navigate(target);
                  }}
                  style={{
                    border: '1px solid #4a9dec',
                    background: '#f0f7ff',
                    color: '#2b84d8',
                    borderRadius: 999,
                    padding: '5px 12px',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <i className="fa-solid fa-arrow-up-right-from-square" style={{ marginRight: 5, fontSize: 11 }} />
                  {onboardingSteps[onboardingStep].ctaLabel}
                </button>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginTop: 12,
                paddingTop: 10,
                borderTop: '1px solid #f3e096',
              }}
            >
              <div style={{ display: 'flex', gap: 5 }}>
                {onboardingSteps.map((_, idx) => (
                  <span
                    key={idx}
                    style={{
                      width: idx === onboardingStep ? 16 : 6,
                      height: 6,
                      borderRadius: 999,
                      background: idx === onboardingStep ? '#4a9dec' : '#e5cf7b',
                      transition: 'all 0.2s ease',
                    }}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                {onboardingStep > 0 ? (
                  <button
                    type="button"
                    onClick={() => setOnboardingStep((s) => Math.max(0, s - 1))}
                    style={{
                      border: '1px solid #e9c95a',
                      background: '#fff',
                      color: '#6b5a12',
                      borderRadius: 8,
                      padding: '4px 10px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Trước
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={finishOnboarding}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#8a7a3a',
                      padding: '4px 8px',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Bỏ qua
                  </button>
                )}

                {onboardingStep < onboardingSteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setOnboardingStep((s) => s + 1)}
                    style={{
                      border: 'none',
                      background: '#4a9dec',
                      color: '#fff',
                      borderRadius: 8,
                      padding: '5px 12px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Tiếp theo →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={finishOnboarding}
                    style={{
                      border: 'none',
                      background: '#16a34a',
                      color: '#fff',
                      borderRadius: 8,
                      padding: '5px 12px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Hoàn tất ✓
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {!open && onboardingStep === null && bubble && (
          <div className="clippy-bubble">
            <button type="button" className="clippy-bubble-close" onClick={() => setBubble(null)} title="Ẩn">
              <i className="fa-solid fa-xmark" />
            </button>
            <Markdown text={bubble.text} />
            <div className="clippy-bubble-actions">
              {(bubble.tasks || []).map((t) => (
                <button
                  key={t.to}
                  type="button"
                  onClick={() => {
                    setBubble(null);
                    navigate(t.to);
                  }}
                >
                  <i className={`fa-solid ${t.icon}`} />
                  {t.label}
                </button>
              ))}
              {(bubble.prompts || []).map((p) => (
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
                <i className="fa-solid fa-comments" />
                Trò chuyện với AI
              </button>
            </div>
          </div>
        )}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexDirection: isOnLeftHalf ? 'row-reverse' : 'row',
          }}
        >
          {!open && (
            <button
              type="button"
              onClick={toggleWakeWord}
              title={
                wakeListening
                  ? 'Đang lắng nghe lệnh "Hey Clippy" (bấm để tắt)'
                  : wakeWordEnabled
                  ? 'Bấm để kích hoạt micro nghe "Hey Clippy"'
                  : 'Bấm để bật gọi rảnh tay "Hey Clippy"'
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 999,
                border: wakeListening ? '1px solid #86efac' : '1px solid #bae0fd',
                background: wakeListening ? '#f0fdf4' : '#ffffff',
                color: wakeListening ? '#15803d' : '#134878',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(15, 23, 42, 0.1)',
                whiteSpace: 'nowrap',
              }}
            >
              <i
                className={`fa-solid ${wakeListening ? 'fa-microphone-lines' : 'fa-microphone-slash'}`}
                style={{ color: wakeListening ? '#16a34a' : '#2b84d8' }}
              />
              <span>{wakeListening ? '"Hey Clippy"' : 'Bật "Hey Clippy"'}</span>
            </button>
          )}
          <button
            type="button"
            className={`clippy-mascot-btn${loading ? ' is-thinking' : ''}${dragging ? ' is-dragging' : ''}`}
            onPointerDown={handleMascotPointerDown}
            onClick={() => {
              if (suppressClickRef.current) return;
              setOpen((o) => !o);
            }}
            title={open ? 'Kéo để di chuyển • Bấm để đóng trợ lý AI' : 'Kéo để di chuyển • Bấm để hỏi Clippy AI'}
            aria-label="Trợ lý AI Clippy"
          >
            <img src={CLIPPY_SRC} alt="Clippy" draggable={false} />
            {!open && unread > 0 && <span className="clippy-badge">{unread}</span>}
          </button>
        </div>
      </div>
    </>
  );
}
