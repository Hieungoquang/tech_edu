import React, { useEffect, useRef, useState } from 'react';
import { POST_EDITOR_CATEGORIES, renderSafeMarkdownPreview } from './communityUtils';

const MAX_TITLE_LEN = 180;
const MAX_CONTENT_LEN = 10000;

export default function DiscussionEditor({
  open,
  mode = 'create', // 'create' | 'edit'
  initialPost = null,
  submitting = false,
  onClose,
  onSubmit,
  confirmDiscard,
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Microsoft Excel');
  const [content, setContent] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [errors, setErrors] = useState({});
  const textareaRef = useRef(null);

  const initialTitle = initialPost?.title || '';
  const initialCategory = initialPost?.category || 'Microsoft Excel';
  const initialContent = initialPost?.content || '';

  useEffect(() => {
    if (open) {
      setTitle(initialPost?.title || '');
      setCategory(initialPost?.category || 'Microsoft Excel');
      setContent(initialPost?.content || '');
      setPreviewMode(false);
      setErrors({});
    }
  }, [open, initialPost]);

  if (!open) return null;

  const isDirty =
    title !== initialTitle ||
    category !== initialCategory ||
    content !== initialContent;

  const handleRequestClose = async () => {
    if (submitting) return;
    if (isDirty && confirmDiscard) {
      const ok = await confirmDiscard(
        'Bạn có thay đổi chưa được lưu. Bạn có chắc muốn đóng hộp thoại này?',
        'Hủy thay đổi'
      );
      if (!ok) return;
    }
    onClose();
  };

  const applyFormat = (before, after = '', placeholder = '') => {
    setPreviewMode(false);
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const selected = content.slice(start, end) || placeholder;
    const nextValue = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(nextValue);
    setTimeout(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    }, 0);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (title.trim().length < 3) {
      nextErrors.title = 'Tiêu đề bài viết phải có ít nhất 3 ký tự.';
    } else if (title.trim().length > MAX_TITLE_LEN) {
      nextErrors.title = `Tiêu đề không được vượt quá ${MAX_TITLE_LEN} ký tự.`;
    }
    if (!content.trim()) {
      nextErrors.content = 'Nội dung bài viết không được để trống.';
    } else if (content.length > MAX_CONTENT_LEN) {
      nextErrors.content = `Nội dung không được vượt quá ${MAX_CONTENT_LEN} ký tự.`;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({
      title: title.trim(),
      category,
      content: content.trim(),
    });
  };

  return (
    <div
      className="comm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comm-editor-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleRequestClose();
      }}
    >
      <form className="comm-modal" onSubmit={handleSubmit}>
        <div className="comm-modal-header">
          <h2 id="comm-editor-title" style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 9 }}>
            <i
              className={mode === 'edit' ? 'fa-regular fa-pen-to-square' : 'fa-solid fa-pen-nib'}
              style={{ color: '#2b84d8' }}
            />
            <span>{mode === 'edit' ? 'Chỉnh sửa bài viết' : 'Tạo bài viết thảo luận mới'}</span>
          </h2>
          <button
            type="button"
            className="comm-menu-trigger"
            onClick={handleRequestClose}
            aria-label="Đóng"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="comm-modal-body">
          {/* Title */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label htmlFor="comm-post-title-input" style={{ fontSize: '0.86rem', fontWeight: 700, color: '#334155' }}>
                Tiêu đề bài viết <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <span style={{ fontSize: '0.76rem', color: title.length > MAX_TITLE_LEN ? '#dc2626' : '#94a3b8' }}>
                {title.length}/{MAX_TITLE_LEN}
              </span>
            </div>
            <input
              id="comm-post-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="Ví dụ: Cách kết hợp INDEX và MATCH trong Excel không bị lỗi #N/A"
              maxLength={MAX_TITLE_LEN + 20}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: `1px solid ${errors.title ? '#ef4444' : '#e2e8f0'}`,
                fontSize: '0.94rem',
                color: '#0f172a',
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />
            {errors.title && (
              <div style={{ marginTop: 4, fontSize: '0.8rem', color: '#dc2626' }}>{errors.title}</div>
            )}
          </div>

          {/* Category */}
          <div>
            <label htmlFor="comm-post-cat-select" style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>
              Chuyên mục
            </label>
            <select
              id="comm-post-cat-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 10,
                border: '1px solid #e2e8f0',
                fontSize: '0.9rem',
                color: '#0f172a',
                background: '#ffffff',
                boxSizing: 'border-box',
                outline: 'none',
              }}
            >
              {POST_EDITOR_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Content Editor with Toolbar & Preview */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label htmlFor="comm-post-content-input" style={{ fontSize: '0.86rem', fontWeight: 700, color: '#334155' }}>
                Nội dung <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <span style={{ fontSize: '0.76rem', color: content.length > MAX_CONTENT_LEN ? '#dc2626' : '#94a3b8' }}>
                {content.length}/{MAX_CONTENT_LEN} ký tự
              </span>
            </div>

            <div className="comm-editor-toolbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                <button type="button" className="comm-toolbar-btn" title="In đậm" onClick={() => applyFormat('**', '**', 'chữ đậm')}>
                  <i className="fa-solid fa-bold" />
                </button>
                <button type="button" className="comm-toolbar-btn" title="In nghiêng" onClick={() => applyFormat('*', '*', 'chữ nghiêng')}>
                  <i className="fa-solid fa-italic" />
                </button>
                <button type="button" className="comm-toolbar-btn" title="Tiêu đề mục" onClick={() => applyFormat('\n## ', '\n', 'Tiêu đề mục')}>
                  <i className="fa-solid fa-heading" />
                </button>
                <button type="button" className="comm-toolbar-btn" title="Danh sách gạch đầu dòng" onClick={() => applyFormat('\n- ', '', 'Mục danh sách')}>
                  <i className="fa-solid fa-list-ul" />
                </button>
                <button type="button" className="comm-toolbar-btn" title="Danh sách đánh số" onClick={() => applyFormat('\n1. ', '', 'Bước 1')}>
                  <i className="fa-solid fa-list-ol" />
                </button>
                <button type="button" className="comm-toolbar-btn" title="Trích dẫn" onClick={() => applyFormat('\n> ', '', 'Nội dung trích dẫn')}>
                  <i className="fa-solid fa-quote-left" />
                </button>
                <button type="button" className="comm-toolbar-btn" title="Mã nguồn / Công thức" onClick={() => applyFormat('\n```\n', '\n```\n', '=VLOOKUP(A2, B2:D10, 2, FALSE)')}>
                  <i className="fa-solid fa-code" />
                </button>
                <button type="button" className="comm-toolbar-btn" title="Chèn liên kết" onClick={() => applyFormat('[', '](https://)', 'Tên liên kết')}>
                  <i className="fa-solid fa-link" />
                </button>
                <button type="button" className="comm-toolbar-btn" title="Chèn hình ảnh (URL)" onClick={() => applyFormat('![', '](https://)', 'Mô tả ảnh')}>
                  <i className="fa-regular fa-image" />
                </button>
              </div>

              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  onClick={() => setPreviewMode(false)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 7,
                    border: '1px solid #e2e8f0',
                    background: !previewMode ? '#f0f7ff' : '#ffffff',
                    color: !previewMode ? '#1d6fb8' : '#64748b',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Soạn thảo
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode(true)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 7,
                    border: '1px solid #e2e8f0',
                    background: previewMode ? '#f0f7ff' : '#ffffff',
                    color: previewMode ? '#1d6fb8' : '#64748b',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Xem trước
                </button>
              </div>
            </div>

            {previewMode ? (
              <div
                className="comm-editor-preview"
                dangerouslySetInnerHTML={{ __html: renderSafeMarkdownPreview(content) }}
              />
            ) : (
              <textarea
                id="comm-post-content-input"
                ref={textareaRef}
                className="comm-editor-textarea"
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  if (errors.content) setErrors((prev) => ({ ...prev, content: undefined }));
                }}
                placeholder="Mô tả chi tiết câu hỏi, kiến thức hoặc ví dụ minh họa của bạn..."
                style={{ borderColor: errors.content ? '#ef4444' : undefined }}
              />
            )}
            {errors.content && (
              <div style={{ marginTop: 4, fontSize: '0.8rem', color: '#dc2626' }}>{errors.content}</div>
            )}
          </div>
        </div>

        <div className="comm-modal-footer">
          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Hỗ trợ định dạng Markdown cơ bản
          </span>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleRequestClose}
              disabled={submitting}
              style={{ borderRadius: 10, padding: '8px 16px', fontWeight: 700 }}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="community-create-btn"
              disabled={submitting}
              style={{ padding: '8px 18px', borderRadius: 10, opacity: submitting ? 0.7 : 1 }}
            >
              {submitting ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin" />
                  <span>{mode === 'edit' ? 'Đang lưu...' : 'Đang đăng...'}</span>
                </>
              ) : (
                <>
                  <i className={mode === 'edit' ? 'fa-solid fa-floppy-disk' : 'fa-solid fa-paper-plane'} />
                  <span>{mode === 'edit' ? 'Lưu thay đổi' : 'Đăng bài viết'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
