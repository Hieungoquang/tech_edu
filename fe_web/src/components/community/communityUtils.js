/**
 * Shared formatting, category metadata, and Markdown utilities for Discussion Forum.
 */

export const FORUM_CATEGORIES = [
  {
    key: 'Tất cả',
    label: 'Tất cả bài viết',
    icon: 'fa-solid fa-layer-group',
    color: '#475569',
    bg: '#f1f5f9',
    border: '#cbd5e1',
  },
  {
    key: '💡 Mẹo & Thủ thuật',
    label: 'Mẹo & Thủ thuật',
    icon: 'fa-solid fa-lightbulb',
    color: '#ca8a04',
    bg: '#fefce8',
    border: '#fde047',
  },
  {
    key: 'Microsoft Excel',
    label: 'Microsoft Excel',
    icon: 'fa-solid fa-file-excel',
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#bbf7d0',
  },
  {
    key: 'Microsoft Word',
    label: 'Microsoft Word',
    icon: 'fa-solid fa-file-word',
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
  },
  {
    key: 'Microsoft PowerPoint',
    label: 'Microsoft PowerPoint',
    icon: 'fa-solid fa-file-powerpoint',
    color: '#1d6fb8',
    bg: '#f0f7ff',
    border: '#bae0fd',
  },
  {
    key: 'CNTT & Khác',
    label: 'CNTT & Khác',
    icon: 'fa-solid fa-microchip',
    color: '#6366f1',
    bg: '#eef2ff',
    border: '#c7d2fe',
  },
];

export const POST_EDITOR_CATEGORIES = FORUM_CATEGORIES.filter((c) => c.key !== 'Tất cả');

export const SORT_OPTIONS = [
  { value: 'latest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'popular', label: 'Nhiều lượt thích nhất' },
  { value: 'mostCommented', label: 'Nhiều bình luận nhất' },
  { value: 'unanswered', label: 'Chưa có phản hồi' },
];

export function stripCategoryEmoji(cat) {
  return String(cat || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
}

export function getCategoryMeta(catValue) {
  const norm = stripCategoryEmoji(catValue).toLowerCase();
  const found = FORUM_CATEGORIES.find((c) => {
    const cNorm = stripCategoryEmoji(c.key).toLowerCase();
    return norm && (norm.includes(cNorm) || cNorm.includes(norm));
  });
  return (
    found || {
      key: catValue || 'CNTT & Khác',
      label: stripCategoryEmoji(catValue) || 'Thảo luận',
      icon: 'fa-solid fa-tag',
      color: '#475569',
      bg: '#f1f5f9',
      border: '#cbd5e1',
    }
  );
}

export function getRoleBadge(role) {
  const r = String(role || 'STUDENT').toUpperCase();
  if (r === 'ADMIN') {
    return { label: 'Quản trị viên', bg: '#fef2f2', color: '#dc2626', border: '#fecaca' };
  }
  if (r === 'INSTRUCTOR') {
    return { label: 'Giảng viên', bg: '#f0f7ff', color: '#1d6fb8', border: '#bae0fd' };
  }
  return { label: 'Học viên', bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' };
}

export function getAvatarBg(role) {
  const r = String(role || 'STUDENT').toUpperCase();
  if (r === 'ADMIN') return '#dc2626';
  if (r === 'INSTRUCTOR') return '#2b84d8';
  return '#64748b';
}

export function formatRelativeTime(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return String(dt);
  const diffMs = Date.now() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Strips raw Markdown syntax cleanly so discussion cards show crisp plain-text previews.
 */
export function stripMarkdownPreview(text, maxLen = 220) {
  if (!text) return '';
  const cleaned = String(text)
    .replace(/```[\s\S]*?```/g, ' [Đoạn mã] ')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trim()}...`;
}

/**
 * Escapes HTML and converts basic Markdown to safe HTML for live editor preview.
 */
export function renderSafeMarkdownPreview(md) {
  if (!md || !md.trim()) {
    return '<p style="color:#94a3b8;font-style:italic;margin:0;">Chưa có nội dung để xem trước.</p>';
  }
  const escapeHtml = (str) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  let html = escapeHtml(md);

  // Code blocks
  html = html.replace(/```([\s\S]*?)```/g, (_, code) => {
    return `<pre style="background:#0f172a;color:#f8fafc;padding:12px 14px;border-radius:10px;overflow-x:auto;font-size:13px;margin:10px 0;"><code>${code.trim()}</code></pre>`;
  });
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code style="background:#f1f5f9;color:#1d6fb8;padding:2px 6px;border-radius:5px;font-size:0.88em;">$1</code>');
  // Headings
  html = html.replace(/^###\s+(.*)$/gm, '<h4 style="margin:12px 0 6px;font-size:1rem;font-weight:800;color:#0f172a;">$1</h4>');
  html = html.replace(/^##\s+(.*)$/gm, '<h3 style="margin:14px 0 6px;font-size:1.12rem;font-weight:800;color:#0f172a;">$1</h3>');
  html = html.replace(/^#\s+(.*)$/gm, '<h2 style="margin:14px 0 8px;font-size:1.25rem;font-weight:800;color:#0f172a;">$1</h2>');
  // Blockquotes
  html = html.replace(/^&gt;\s?(.*)$/gm, '<blockquote style="border-left:3px solid #2b84d8;margin:8px 0;padding:4px 12px;color:#475569;background:#f0f7ff;border-radius:0 8px 8px 0;">$1</blockquote>');
  // Images (http/https or relative /)
  html = html.replace(/!\[([^\]]*)\]\(((?:https?:\/\/|\/)[^)]+)\)/g, '<img src="$2" alt="$1" style="max-width:100%;border-radius:10px;margin:8px 0;border:1px solid #e2e8f0;" />');
  // Links
  html = html.replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:#2b84d8;font-weight:600;text-decoration:underline;">$1</a>');
  // Bold & italic
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  // Lists
  html = html.replace(/^[-*]\s+(.*)$/gm, '<li style="margin-left:18px;list-style:disc;">$1</li>');
  html = html.replace(/^\d+\.\s+(.*)$/gm, '<li style="margin-left:18px;list-style:decimal;">$1</li>');
  // Line breaks
  html = html.replace(/\n/g, '<br />');
  return html;
}
