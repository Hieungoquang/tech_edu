// Shared HTML sanitization, responsive image editing, and relative-asset utilities
// for TechEdu lesson editor & lesson player.

export const FALLBACK_IMAGE_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="220" viewBox="0 0 480 220">
      <rect width="480" height="220" rx="14" fill="#f0f7ff" stroke="#bae0fd" stroke-width="2"/>
      <g transform="translate(212,56)" fill="none" stroke="#4a9dec" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <rect x="4" y="4" width="48" height="40" rx="6"/>
        <circle cx="18" cy="18" r="4" fill="#4a9dec"/>
        <path d="M4 34 L18 22 L30 32 L38 24 L52 36"/>
      </g>
      <text x="240" y="132" text-anchor="middle" font-family="Lexend,Arial,sans-serif" font-size="14" font-weight="700" fill="#111111">Không thể tải hình ảnh</text>
      <text x="240" y="154" text-anchor="middle" font-family="Lexend,Arial,sans-serif" font-size="12" fill="#78716c">Kiểm tra lại đường dẫn hoặc tải ảnh lên máy chủ</text>
    </svg>`
  );

export function sanitizeLessonHtml(raw) {
  if (!raw) return '';
  let html = String(raw);
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) html = bodyMatch[1];

  html = html
    .replace(/<!doctype[^>]*>/gi, '')
    .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<(object|embed|applet|form|svg)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(meta|link|base|object|embed|applet)[^>]*\/?>/gi, '')
    .replace(/<\/?(?:html|body)[^>]*>/gi, '')
    // Strip inline event handlers (onclick, onerror, onload, etc.)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Neutralize javascript:/vbscript:/dangerous data: URIs
    .replace(
      /(href|src|xlink:href|poster|action)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:(?!image\/(?:png|jpeg|jpg|gif|webp|svg\+xml);))[^"']*\2/gi,
      '$1=$2#$2'
    );

  return html.trim();
}

export function applyAutoLineBreak(raw) {
  if (!raw || !raw.trim()) return raw;
  const cleaned = sanitizeLessonHtml(raw);
  const hasBlockHtml = /<(p|div|h[1-6]|ul|ol|li|table|section|article|aside|figure|br|img)\b/i.test(cleaned);

  if (hasBlockHtml) {
    return cleaned
      .replace(/>\s*</g, '>\n<')
      .replace(/(<\/(?:p|h[1-6]|div|li|ul|ol|aside|figure|blockquote|table|section|article)>)/gi, '$1\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  let text = cleaned.replace(/\r\n/g, '\n').trim();
  if (!text.includes('\n')) {
    text = text
      .replace(/\s+(\d+\.\s+)/g, '\n$1')
      .replace(/\s+([•▪▸]\s+)/g, '\n$1')
      .replace(/([.!?])\s+(?=[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ])/g, '$1\n');
  }
  const paragraphs = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  return paragraphs.map((p) => `<p>${p}</p>`).join('\n');
}

function escapeAttr(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeText(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildLessonFigureHtml({ src, alt = '', caption = '', width = '100%', align = 'center' }) {
  const safeAlign = ['left', 'center', 'right'].includes(align) ? align : 'center';
  const safeWidth = width && String(width).trim() ? String(width).trim() : '100%';
  const captionHtml = caption && caption.trim()
    ? `\n  <figcaption>${escapeText(caption.trim())}</figcaption>`
    : '';
  return `<figure class="lesson-figure lesson-align-${safeAlign}">\n  <img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" style="width: ${escapeAttr(safeWidth)}; max-width: 100%; height: auto;" loading="lazy" />${captionHtml}\n</figure>`;
}

export function extractImagesFromHtml(html) {
  if (!html || typeof DOMParser === 'undefined') return [];
  try {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const imgs = Array.from(doc.querySelectorAll('img'));
    return imgs.map((img, index) => {
      const figure = img.closest('figure');
      const figcaption = figure ? figure.querySelector('figcaption') : null;
      let align = 'center';
      if (figure?.classList.contains('lesson-align-left')) align = 'left';
      else if (figure?.classList.contains('lesson-align-right')) align = 'right';
      const width = img.style?.width || img.getAttribute('width') || '100%';
      return {
        index,
        src: img.getAttribute('src') || '',
        alt: img.getAttribute('alt') || '',
        caption: figcaption ? figcaption.textContent.trim() : '',
        width,
        align,
      };
    });
  } catch {
    return [];
  }
}

export function updateImageInHtml(html, targetIndex, { src, alt = '', caption = '', width = '100%', align = 'center' }) {
  if (!html || typeof DOMParser === 'undefined') return html;
  try {
    const doc = new DOMParser().parseFromString(`<div id="__root__">${html}</div>`, 'text/html');
    const root = doc.getElementById('__root__');
    const imgs = Array.from(root.querySelectorAll('img'));
    const img = imgs[targetIndex];
    if (!img) return html;

    const safeAlign = ['left', 'center', 'right'].includes(align) ? align : 'center';
    const safeWidth = width && String(width).trim() ? String(width).trim() : '100%';

    img.setAttribute('src', src);
    img.setAttribute('alt', alt);
    img.setAttribute('loading', 'lazy');
    img.style.width = safeWidth;
    img.style.maxWidth = '100%';
    img.style.height = 'auto';

    let figure = img.closest('figure');
    if (!figure) {
      figure = doc.createElement('figure');
      img.parentNode.insertBefore(figure, img);
      figure.appendChild(img);
    }
    figure.className = `lesson-figure lesson-align-${safeAlign}`;

    let figcaption = figure.querySelector('figcaption');
    if (caption && caption.trim()) {
      if (!figcaption) {
        figcaption = doc.createElement('figcaption');
        figure.appendChild(figcaption);
      }
      figcaption.textContent = caption.trim();
    } else if (figcaption) {
      figcaption.remove();
    }

    return root.innerHTML;
  } catch {
    return html;
  }
}

export function removeImageFromHtml(html, targetIndex) {
  if (!html || typeof DOMParser === 'undefined') return html;
  try {
    const doc = new DOMParser().parseFromString(`<div id="__root__">${html}</div>`, 'text/html');
    const root = doc.getElementById('__root__');
    const imgs = Array.from(root.querySelectorAll('img'));
    const img = imgs[targetIndex];
    if (!img) return html;
    const figure = img.closest('figure');
    if (figure) figure.remove();
    else img.remove();
    return root.innerHTML.trim();
  } catch {
    return html;
  }
}

export function isRelativeImageSrc(src) {
  if (!src) return false;
  const s = src.trim();
  if (!s || s === '#') return false;
  if (/^(https?:\/\/|\/uploads\/|\/images\/|data:image\/|blob:)/i.test(s)) return false;
  return true;
}

export function findRelativeImageSources(html) {
  const imgs = extractImagesFromHtml(html);
  const seen = new Set();
  const result = [];
  imgs.forEach((im) => {
    if (isRelativeImageSrc(im.src) && !seen.has(im.src)) {
      seen.add(im.src);
      const basename = im.src.split(/[\\/]/).pop() || im.src;
      result.push({ src: im.src, basename });
    }
  });
  return result;
}

export function replaceRelativeImageSrcs(html, basenameToUrlMap) {
  if (!html || typeof DOMParser === 'undefined') return { html, replacedCount: 0 };
  try {
    const doc = new DOMParser().parseFromString(`<div id="__root__">${html}</div>`, 'text/html');
    const root = doc.getElementById('__root__');
    const imgs = Array.from(root.querySelectorAll('img'));
    let replacedCount = 0;
    imgs.forEach((img) => {
      const src = img.getAttribute('src') || '';
      if (!isRelativeImageSrc(src)) return;
      const base = (src.split(/[\\/]/).pop() || src).toLowerCase();
      const decodedBase = decodeURIComponent(base).toLowerCase();
      const newUrl = basenameToUrlMap[base] || basenameToUrlMap[decodedBase];
      if (newUrl) {
        img.setAttribute('src', newUrl);
        img.setAttribute('loading', 'lazy');
        if (!img.style.maxWidth) img.style.maxWidth = '100%';
        if (!img.style.height) img.style.height = 'auto';
        replacedCount += 1;
      }
    });
    return { html: root.innerHTML, replacedCount };
  } catch {
    return { html, replacedCount: 0 };
  }
}

export function handlePreviewImgError(e) {
  const target = e.target;
  if (target && target.tagName === 'IMG' && target.dataset.fallbackApplied !== '1') {
    target.dataset.fallbackApplied = '1';
    target.src = FALLBACK_IMAGE_SVG;
  }
}
