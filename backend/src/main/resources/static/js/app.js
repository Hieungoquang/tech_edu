/**
 * IT-Certify Hub - Application JavaScript
 * Main functionality for the learning platform
 */
if (!window.__techeduDialogInitialized && typeof document !== 'undefined') {
    const dlgScript = document.createElement('script');
    dlgScript.src = '/js/dialog.js';
    (document.head || document.documentElement).appendChild(dlgScript);
}

// Toggle mobile navigation menu
function toggleNav() {
    const mainNav = document.getElementById('mainNav');
    if (mainNav) {
        mainNav.classList.toggle('open');
    }
}

// Close menu when clicking outside
document.addEventListener('click', function (event) {
    const nav = document.getElementById('mainNav');
    const toggle = document.querySelector('.nav-toggle');

    if (nav && toggle && !nav.contains(event.target) && !toggle.contains(event.target)) {
        nav.classList.remove('open');
    }
});

// Flip flashcard animation
function flipCard() {
    const flashcard = document.getElementById('flashcard');
    if (flashcard) {
        flashcard.classList.toggle('open');
    }
}

// Initialize tooltips and popovers
document.addEventListener('DOMContentLoaded', function () {
    // Add smooth scroll behavior
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });

    // Add active class to current navigation link
    const currentLocation = location.pathname;
    const menuItems = document.querySelectorAll('.main-nav a');
    menuItems.forEach(item => {
        if (item.getAttribute('href') === currentLocation) {
            item.classList.add('active');
        }
    });

    // Initialize any data attributes for interactive elements
    initializeInteractiveElements();
    
    // Auto initialize Rich Text Editors for lesson content
    initRichTextEditors();
});

// Initialize interactive elements
function initializeInteractiveElements() {
    // Add click handlers to quiz answers
    const answers = document.querySelectorAll('.answer');
    answers.forEach(answer => {
        answer.addEventListener('click', function () {
            answers.forEach(a => a.classList.remove('selected'));
            this.classList.add('selected');
        });
    });

    // Add hover effects to cards
    const cards = document.querySelectorAll('.card, .course-card, .feature-card');
    cards.forEach(card => {
        card.addEventListener('mouseenter', function () {
            this.style.transition = 'all 0.3s ease';
        });
    });
}

// Format time remaining (for exam room)
function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Update timer display
function updateTimer(timerElement, secondsRemaining) {
    if (timerElement && secondsRemaining > 0) {
        timerElement.textContent = formatTime(secondsRemaining);
    }
}

// Validate form inputs
function validateForm(formOrId) {
    const form = (typeof formOrId === 'string') ? document.getElementById(formOrId) : formOrId;
    if (!form) return true;

    let isValid = true;
    const inputs = form.querySelectorAll('input[required], textarea[required], select[required]');

    inputs.forEach(input => {
        if (!input.value.trim()) {
            input.classList.add('error');
            isValid = false;
        } else {
            input.classList.remove('error');
        }
    });

    return isValid;
}

// Handle form submissions
function handleFormSubmit(e) {
    if (e.target.tagName === 'FORM') {
        if (!validateForm(e.target)) {
            e.preventDefault();
        }
    }
}

document.addEventListener('submit', handleFormSubmit);

// Add loading state to buttons
document.addEventListener('click', function (e) {
    if (e.target.classList.contains('btn') && !e.target.classList.contains('no-loading')) {
        // Only apply loading effect on submit buttons, not modal-trigger buttons
        if (e.target.type === 'submit') {
            e.target.style.opacity = '0.7';
            setTimeout(() => {
                e.target.style.opacity = '1';
            }, 2000);
        }
    }
});

// Utility: Get URL parameters
function getUrlParameter(name) {
    const url = new URL(window.location.href);
    return url.searchParams.get(name);
}

// Utility: Show notification
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 20px;
        border-radius: 8px;
        background: ${type === 'success' ? '#38bdf8' : type === 'error' ? '#ef4444' : '#3b82f6'};
        color: white;
        font-weight: 600;
        z-index: 9999;
        animation: slideIn 0.3s ease;
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// Export functions for use in HTML
window.toggleNav = toggleNav;
window.flipCard = flipCard;
window.showNotification = showNotification;
window.validateForm = validateForm;

/**
 * Lightweight Rich Text Editor (WYSIWYG) Engine
 */
function initRichTextEditors() {
    const textareas = document.querySelectorAll('textarea[name="content"]:not([data-no-rte="true"]):not([data-rte="false"]), textarea.rte-editor, textarea[data-rte="true"]');
    
    textareas.forEach(textarea => {
        if (textarea.dataset.rteInitialized) return;
        textarea.dataset.rteInitialized = 'true';
        
        textarea.style.display = 'none';

        const wrapper = document.createElement('div');
        wrapper.className = 'rte-wrapper';

        const toolbar = document.createElement('div');
        toolbar.className = 'rte-toolbar';
        toolbar.innerHTML = `
            <div class="rte-btn-group">
                <button type="button" class="rte-btn" data-cmd="bold" title="In đậm (Ctrl+B)"><i class="fa-solid fa-bold"></i></button>
                <button type="button" class="rte-btn" data-cmd="italic" title="In nghiêng (Ctrl+I)"><i class="fa-solid fa-italic"></i></button>
                <button type="button" class="rte-btn" data-cmd="underline" title="Gạch chân (Ctrl+U)"><i class="fa-solid fa-underline"></i></button>
                <button type="button" class="rte-btn" data-cmd="strikeThrough" title="Gạch ngang"><i class="fa-solid fa-strikethrough"></i></button>
            </div>
            <div class="rte-btn-group">
                <button type="button" class="rte-btn" data-cmd="formatBlock" data-val="H2" title="Tiêu đề 2">H2</button>
                <button type="button" class="rte-btn" data-cmd="formatBlock" data-val="H3" title="Tiêu đề 3">H3</button>
                <button type="button" class="rte-btn" data-cmd="formatBlock" data-val="P" title="Đoạn văn">P</button>
            </div>
            <div class="rte-btn-group">
                <button type="button" class="rte-btn" data-cmd="insertUnorderedList" title="Danh sách chấm"><i class="fa-solid fa-list-ul"></i></button>
                <button type="button" class="rte-btn" data-cmd="insertOrderedList" title="Danh sách số"><i class="fa-solid fa-list-ol"></i></button>
            </div>
            <div class="rte-btn-group">
                <button type="button" class="rte-btn" data-cmd="justifyLeft" title="Căn trái"><i class="fa-solid fa-align-left"></i></button>
                <button type="button" class="rte-btn" data-cmd="justifyCenter" title="Căn giữa"><i class="fa-solid fa-align-center"></i></button>
                <button type="button" class="rte-btn" data-cmd="justifyRight" title="Căn phải"><i class="fa-solid fa-align-right"></i></button>
            </div>
            <div class="rte-btn-group">
                <button type="button" class="rte-btn" data-cmd="createLink" title="Chèn liên kết URL"><i class="fa-solid fa-link"></i></button>
                <button type="button" class="rte-btn" data-cmd="insertCode" title="Chèn khối mã nguồn (Code Block)"><i class="fa-solid fa-code"></i></button>
                <button type="button" class="rte-btn" data-cmd="insertHorizontalRule" title="Đường phân cách"><i class="fa-solid fa-minus"></i></button>
            </div>
            <div class="rte-btn-group">
                <button type="button" class="rte-btn" data-cmd="removeFormat" title="Xóa định dạng"><i class="fa-solid fa-eraser"></i></button>
                <button type="button" class="rte-btn rte-btn-toggle" data-cmd="toggleCode" title="Xem / Sửa mã HTML"><i class="fa-solid fa-code-compare"></i> HTML</button>
            </div>
        `;

        const editor = document.createElement('div');
        editor.className = 'rte-content';
        editor.contentEditable = 'true';
        editor.setAttribute('data-placeholder', textarea.getAttribute('placeholder') || 'Nhập nội dung bài học...');
        editor.innerHTML = textarea.value || '';

        const sourceTextarea = document.createElement('textarea');
        sourceTextarea.className = 'rte-source';
        sourceTextarea.style.display = 'none';
        sourceTextarea.value = textarea.value || '';

        wrapper.appendChild(toolbar);
        wrapper.appendChild(editor);
        wrapper.appendChild(sourceTextarea);
        textarea.parentNode.insertBefore(wrapper, textarea.nextSibling);

        textarea.rteEditor = editor;
        textarea.rteSource = sourceTextarea;
        textarea.rteWrapper = wrapper;

        let isCodeMode = false;

        function syncToTextarea() {
            if (isCodeMode) {
                textarea.value = sourceTextarea.value;
                editor.innerHTML = sourceTextarea.value;
            } else {
                textarea.value = editor.innerHTML;
                sourceTextarea.value = editor.innerHTML;
            }
        }

        editor.addEventListener('input', syncToTextarea);
        editor.addEventListener('blur', syncToTextarea);
        sourceTextarea.addEventListener('input', syncToTextarea);
        sourceTextarea.addEventListener('blur', syncToTextarea);

        if (textarea.form) {
            textarea.form.addEventListener('submit', syncToTextarea);
        }

        toolbar.addEventListener('click', function (e) {
            const btn = e.target.closest('.rte-btn');
            if (!btn) return;
            e.preventDefault();

            const cmd = btn.getAttribute('data-cmd');
            const val = btn.getAttribute('data-val');

            if (cmd === 'toggleCode') {
                isCodeMode = !isCodeMode;
                if (isCodeMode) {
                    sourceTextarea.value = editor.innerHTML;
                    editor.style.display = 'none';
                    sourceTextarea.style.display = 'block';
                    btn.classList.add('active');
                } else {
                    editor.innerHTML = sourceTextarea.value;
                    sourceTextarea.style.display = 'none';
                    editor.style.display = 'block';
                    btn.classList.remove('active');
                }
                syncToTextarea();
                return;
            }

            if (isCodeMode) return;

            editor.focus();

            if (cmd === 'createLink') {
                const url = prompt('Nhập URL liên kết (https://...):', 'https://');
                if (url && url !== 'https://') {
                    document.execCommand('createLink', false, url);
                }
            } else if (cmd === 'insertCode') {
                const selectedText = window.getSelection().toString() || 'console.log("Hello IT-Certify Hub");';
                const codeHtml = `<pre style="background:#0c4a6e; color:#f5faff; padding:12px 16px; border-radius:8px; font-family:monospace;"><code>${escapeRteHtml(selectedText)}</code></pre><p><br></p>`;
                document.execCommand('insertHTML', false, codeHtml);
            } else if (cmd === 'formatBlock') {
                document.execCommand('formatBlock', false, `<${val}>`);
            } else if (cmd) {
                document.execCommand(cmd, false, val || null);
            }

            syncToTextarea();
        });
    });
}

function escapeRteHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function syncRTEValue(textareaIdOrElement, value) {
    const textarea = typeof textareaIdOrElement === 'string' 
        ? document.getElementById(textareaIdOrElement) 
        : textareaIdOrElement;

    if (!textarea) return;
    
    textarea.value = value || '';

    if (textarea.rteEditor) {
        textarea.rteEditor.innerHTML = value || '';
        if (textarea.rteSource) {
            textarea.rteSource.value = value || '';
        }
    }
}

window.initRichTextEditors = initRichTextEditors;
window.syncRTEValue = syncRTEValue;

/**
 * Quiz File Upload & Instant Preview Handlers
 */
function toggleQuizOption(radio) {
    const parent = radio.closest('.admin-card-body, .auth-form, form');
    if (!parent) return;
    const selectWrap = parent.querySelector('.quiz-select-wrap');
    const uploadWrap = parent.querySelector('.quiz-upload-wrap');
    if (radio.value === 'upload') {
        if (selectWrap) selectWrap.style.display = 'none';
        if (uploadWrap) uploadWrap.style.display = 'block';
    } else {
        if (selectWrap) selectWrap.style.display = 'block';
        if (uploadWrap) uploadWrap.style.display = 'none';
    }
}

function handleQuizFileSelect(input) {
    const parent = input.closest('.quiz-upload-wrap');
    if (!parent) return;
    const fileNameSpan = parent.querySelector('.quiz-file-name');
    const previewBox = parent.querySelector('.quiz-preview-box');
    const statusSpan = parent.querySelector('.quiz-preview-status');
    const countSpan = parent.querySelector('.quiz-preview-count');
    const listDiv = parent.querySelector('.quiz-preview-list');

    if (!input.files || input.files.length === 0) {
        if (fileNameSpan) fileNameSpan.textContent = 'Chưa chọn file (.txt, .docx, .xlsx, .csv, .json)';
        if (previewBox) previewBox.style.display = 'none';
        return;
    }

    const file = input.files[0];
    if (fileNameSpan) fileNameSpan.textContent = file.name + ' (' + Math.round(file.size / 1024) + ' KB)';

    const formData = new FormData();
    formData.append('quizFile', file);

    if (previewBox) previewBox.style.display = 'block';
    if (statusSpan) statusSpan.textContent = '⏳ Đang tự động phân tích và nhận diện câu hỏi...';

    fetch('/lessons/parse-quiz-file', {
        method: 'POST',
        body: formData
    })
    .then(res => res.json())
    .then(data => {
        if (data.success && data.count > 0) {
            if (statusSpan) statusSpan.textContent = '🎉 Nhận diện tự động thành công từ ' + data.fileName;
            if (countSpan) countSpan.textContent = data.count + ' câu hỏi';
            
            if (listDiv) {
                listDiv.style.display = 'block';
                let html = '';
                data.questions.forEach((q, idx) => {
                    html += `<div style="padding:3px 0; border-bottom:1px solid rgba(0,0,0,0.05);"><b>Câu ${idx + 1}:</b> ${q.questionText || ''} <span style="color:#0284c7; font-weight:bold;">[Đ/A: ${q.correctAnswer || 'A'}]</span></div>`;
                });
                listDiv.innerHTML = html;
            }
        } else {
            if (statusSpan) statusSpan.textContent = '⚠️ ' + (data.message || 'Chưa nhận diện được câu hỏi. Hãy kiểm tra định dạng file.');
            if (countSpan) countSpan.textContent = '0 câu';
            if (listDiv) listDiv.style.display = 'none';
        }
    })
    .catch(err => {
        if (statusSpan) statusSpan.textContent = '❌ Lỗi đọc file: ' + err.message;
        if (countSpan) countSpan.textContent = '0 câu';
    });
}

function toggleExerciseType(radio) {
    const parent = radio.closest('.admin-card-body, .auth-form, form') || radio.parentElement.parentElement.parentElement;
    if (!parent) return;
    const val = radio.value;
    const quizBlock = parent.querySelector('.exercise-quiz-block');
    const practiceBlock = parent.querySelector('.exercise-practice-block');
    const noneBlock = parent.querySelector('.exercise-none-block');

    if (quizBlock) quizBlock.style.display = (val === 'quiz' || val === 'both') ? 'block' : 'none';
    if (practiceBlock) practiceBlock.style.display = (val === 'practice' || val === 'both') ? 'block' : 'none';
    if (noneBlock) noneBlock.style.display = (val === 'none') ? 'block' : 'none';
}

function togglePracticeMode(radio) {
    const parent = radio.closest('.exercise-practice-block');
    if (!parent) return;
    const textWrap = parent.querySelector('.practice-text-wrap');
    const uploadWrap = parent.querySelector('.practice-upload-wrap');
    if (radio.value === 'upload') {
        if (textWrap) textWrap.style.display = 'none';
        if (uploadWrap) uploadWrap.style.display = 'block';
    } else {
        if (textWrap) textWrap.style.display = 'flex';
        if (uploadWrap) uploadWrap.style.display = 'none';
    }
}

function handlePracticeFileSelect(input) {
    const parent = input.closest('.practice-upload-wrap');
    if (!parent) return;
    const fileNameSpan = parent.querySelector('.practice-file-name');
    if (!input.files || input.files.length === 0) {
        if (fileNameSpan) fileNameSpan.textContent = 'Chưa chọn file đề bài (.pdf, .docx, .zip, .cpp, .java, .py, .sql, .txt)';
        return;
    }
    const file = input.files[0];
    if (fileNameSpan) fileNameSpan.textContent = '📄 ' + file.name + ' (' + Math.round(file.size / 1024) + ' KB)';
}

function toggleFileSourceMode(radio) {
    const parent = radio.closest('.practice-upload-wrap');
    if (!parent) return;
    const localBox = parent.querySelector('.practice-file-local-box');
    const docBox = parent.querySelector('.practice-file-doc-box');
    const fileInput = parent.querySelector('.practice-file-input');
    const docSelect = parent.querySelector('.doc-select-input');
    if (radio.value === 'doc') {
        if (localBox) localBox.style.display = 'none';
        if (docBox) docBox.style.display = 'block';
        if (fileInput) fileInput.value = '';
    } else {
        if (localBox) localBox.style.display = 'block';
        if (docBox) docBox.style.display = 'none';
        if (docSelect) docSelect.value = '';
    }
}

window.toggleQuizOption = toggleQuizOption;
window.handleQuizFileSelect = handleQuizFileSelect;
window.toggleExerciseType = toggleExerciseType;
window.togglePracticeMode = togglePracticeMode;
window.handlePracticeFileSelect = handlePracticeFileSelect;
window.toggleFileSourceMode = toggleFileSourceMode;





