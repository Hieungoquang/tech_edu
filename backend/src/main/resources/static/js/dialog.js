/**
 * TechEdu Global Dialog System (Replaces native browser alert() and confirm() across all pages)
 */
(function () {
    if (window.__techeduDialogInitialized) return;
    window.__techeduDialogInitialized = true;

    let activeEvent = null;
    let activeTrigger = null;
    window.__techeduConfirmBypass = false;

    // Track the most recent user interaction (click or form submit) in capturing phase
    document.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('#techeduGlobalDialogOverlay')) {
            return;
        }
        activeEvent = e;
        activeTrigger = (e.target && e.target.closest)
            ? (e.target.closest('a, button, input[type="submit"], input[type="button"], [onclick]') || e.target)
            : e.target;
    }, true);

    document.addEventListener('submit', function (e) {
        activeEvent = e;
        activeTrigger = e.target;
    }, true);

    function ensureDialogElements() {
        let overlay = document.getElementById('techeduGlobalDialogOverlay');
        if (overlay) return overlay;

        const style = document.createElement('style');
        style.id = 'techeduGlobalDialogStyles';
        style.textContent = `
            .techedu-dialog-overlay {
                position: fixed;
                inset: 0;
                background: rgba(15, 23, 42, 0.45);
                backdrop-filter: blur(4px);
                -webkit-backdrop-filter: blur(4px);
                z-index: 2147483640;
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
                opacity: 0;
                transition: opacity 0.18s ease;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            }
            .techedu-dialog-overlay.open {
                display: flex;
                opacity: 1;
            }
            .techedu-dialog-box {
                background: #ffffff;
                border-radius: 20px;
                width: 100%;
                max-width: 440px;
                padding: 26px 26px 22px;
                box-shadow: 0 20px 45px -10px rgba(15, 23, 42, 0.18), 0 4px 12px rgba(15, 23, 42, 0.06);
                border: 1px solid #dbeafe;
                transform: scale(0.95) translateY(6px);
                transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
                text-align: center;
                position: relative;
            }
            .techedu-dialog-overlay.open .techedu-dialog-box {
                transform: scale(1) translateY(0);
            }
            .techedu-dialog-icon {
                width: 56px;
                height: 56px;
                border-radius: 50%;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                font-size: 24px;
                margin-bottom: 14px;
            }
            .techedu-dialog-icon.warning {
                background: #fffbeb;
                color: #d97706;
                border: 1px solid #fde68a;
            }
            .techedu-dialog-icon.error {
                background: #fff1f2;
                color: #e11d48;
                border: 1px solid #fecdd3;
            }
            .techedu-dialog-icon.success {
                background: #f0f7ff;
                color: #0284c7;
                border: 1px solid #dbeafe;
            }
            .techedu-dialog-icon.info {
                background: #f0f7ff;
                color: #0284c7;
                border: 1px solid #dbeafe;
            }
            .techedu-dialog-title {
                margin: 0 0 8px 0;
                font-size: 18px;
                font-weight: 800;
                color: #0c4a6e;
                line-height: 1.35;
            }
            .techedu-dialog-message {
                margin: 0 0 22px 0;
                font-size: 14.5px;
                color: #2b5b7c;
                line-height: 1.6;
                white-space: pre-line;
                word-break: break-word;
            }
            .techedu-dialog-actions {
                display: flex;
                gap: 10px;
                justify-content: center;
            }
            .techedu-dialog-btn {
                flex: 1;
                max-width: 180px;
                padding: 10px 18px;
                border-radius: 12px;
                font-size: 14px;
                font-weight: 700;
                cursor: pointer;
                transition: all 0.16s ease;
                border: 1.5px solid transparent;
                font-family: inherit;
            }
            .techedu-dialog-btn-cancel {
                background: #f0f7ff;
                color: #2b5b7c;
                border-color: #527a9a;
            }
            .techedu-dialog-btn-cancel:hover {
                background: #edf6ff;
                color: #0c4a6e;
                border-color: #527a9a;
            }
            .techedu-dialog-btn-confirm {
                background: #e0f2fe;
                color: #0369a1;
                border-color: #0284c7;
                box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
            }
            .techedu-dialog-btn-confirm:hover {
                background: #bae6fd;
                border-color: #38bdf8;
                transform: translateY(-1px);
            }
            .techedu-dialog-btn-confirm.danger {
                background: #ffe4e6;
                color: #be123c;
                border-color: #fda4af;
                box-shadow: 0 4px 12px rgba(244, 63, 94, 0.14);
            }
            .techedu-dialog-btn-confirm.danger:hover {
                background: #fecdd3;
                border-color: #fb7185;
            }
            .techedu-dialog-btn-confirm.warning {
                background: #fef3c7;
                color: #b45309;
                border-color: #fcd34d;
                box-shadow: 0 4px 12px rgba(245, 158, 11, 0.14);
            }
            .techedu-dialog-btn-confirm.warning:hover {
                background: #fde68a;
                border-color: #fbbf24;
            }
        `;
        document.head.appendChild(style);

        overlay = document.createElement('div');
        overlay.id = 'techeduGlobalDialogOverlay';
        overlay.className = 'techedu-dialog-overlay';
        overlay.innerHTML = `
            <div class="techedu-dialog-box" role="dialog" aria-modal="true">
                <div id="techeduDialogIcon" class="techedu-dialog-icon info">
                    <i class="fa-solid fa-bell"></i>
                </div>
                <h3 id="techeduDialogTitle" class="techedu-dialog-title">Thông báo</h3>
                <p id="techeduDialogMessage" class="techedu-dialog-message"></p>
                <div class="techedu-dialog-actions">
                    <button type="button" id="techeduDialogCancelBtn" class="techedu-dialog-btn techedu-dialog-btn-cancel">Hủy</button>
                    <button type="button" id="techeduDialogConfirmBtn" class="techedu-dialog-btn techedu-dialog-btn-confirm">Đồng ý</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        return overlay;
    }

    function detectTone(text, isConfirm) {
        const lower = (text || '').toLowerCase();
        if (isConfirm) {
            if (lower.includes('xóa') || lower.includes('hủy') || lower.includes('rời khỏi') || lower.includes('rời phòng')) {
                return {
                    type: 'warning',
                    icon: 'fa-solid fa-triangle-exclamation',
                    title: 'Xác nhận thao tác',
                    btnClass: (lower.includes('xóa') ? 'danger' : 'warning'),
                    confirmText: lower.includes('xóa') ? 'Xóa ngay' : (lower.includes('rời') ? 'Rời phòng' : 'Xác nhận')
                };
            }
            return {
                type: 'info',
                icon: 'fa-solid fa-circle-question',
                title: 'Xác nhận',
                btnClass: '',
                confirmText: 'Đồng ý'
            };
        }

        if (lower.includes('lỗi') || lower.includes('không thể') || lower.includes('thất bại') || lower.includes('❌')) {
            return {
                type: 'error',
                icon: 'fa-solid fa-circle-exclamation',
                title: 'Thông báo lỗi',
                btnClass: 'danger',
                confirmText: 'Đóng'
            };
        }
        if (lower.includes('cảnh báo') || lower.includes('vui lòng') || lower.includes('⚠️') || lower.includes('⏱️') || lower.includes('🔒') || lower.includes('chưa')) {
            return {
                type: 'warning',
                icon: 'fa-solid fa-triangle-exclamation',
                title: 'Lưu ý',
                btnClass: 'warning',
                confirmText: 'Đã hiểu'
            };
        }
        if (lower.includes('thành công') || lower.includes('✅') || lower.includes('🎉') || lower.includes('đã lưu') || lower.includes('đã nạp')) {
            return {
                type: 'success',
                icon: 'fa-solid fa-circle-check',
                title: 'Thành công',
                btnClass: '',
                confirmText: 'Đóng'
            };
        }
        return {
            type: 'info',
            icon: 'fa-solid fa-bell',
            title: 'Thông báo hệ thống',
            btnClass: '',
            confirmText: 'Đóng'
        };
    }

    function cleanDisplayMessage(msg) {
        if (msg === null || msg === undefined) return '';
        return String(msg)
            .replace(/^[⚠️❌✅🎉⏱️🔒💡]+\s*/u, '')
            .trim();
    }

    function openCustomDialog(message, isConfirm, onConfirm, onCancel, customOptions) {
        if (!document.body) {
            document.addEventListener('DOMContentLoaded', function () {
                openCustomDialog(message, isConfirm, onConfirm, onCancel, customOptions);
            });
            return;
        }

        const overlay = ensureDialogElements();
        const iconWrap = document.getElementById('techeduDialogIcon');
        const titleEl = document.getElementById('techeduDialogTitle');
        const msgEl = document.getElementById('techeduDialogMessage');
        const cancelBtn = document.getElementById('techeduDialogCancelBtn');
        const confirmBtn = document.getElementById('techeduDialogConfirmBtn');

        const tone = Object.assign(detectTone(String(message || ''), isConfirm), customOptions || {});

        iconWrap.className = 'techedu-dialog-icon ' + tone.type;
        iconWrap.innerHTML = `<i class="${tone.icon}"></i>`;
        titleEl.textContent = tone.title;
        msgEl.textContent = cleanDisplayMessage(message);

        cancelBtn.style.display = isConfirm ? 'inline-block' : 'none';
        cancelBtn.textContent = tone.cancelText || 'Hủy';

        confirmBtn.className = 'techedu-dialog-btn techedu-dialog-btn-confirm' + (tone.btnClass ? ' ' + tone.btnClass : '');
        confirmBtn.textContent = tone.confirmText || (isConfirm ? 'Đồng ý' : 'Đóng');

        if (window.__techeduDialogKeyHandler) {
            document.removeEventListener('keydown', window.__techeduDialogKeyHandler);
            window.__techeduDialogKeyHandler = null;
        }

        function closeDialog() {
            overlay.classList.remove('open');
            setTimeout(() => {
                if (!overlay.classList.contains('open')) {
                    overlay.style.display = 'none';
                }
            }, 180);
            document.removeEventListener('keydown', keyHandler);
            if (window.__techeduDialogKeyHandler === keyHandler) {
                window.__techeduDialogKeyHandler = null;
            }
        }

        function keyHandler(e) {
            if (e.key === 'Escape') {
                closeDialog();
                if (typeof onCancel === 'function') onCancel();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                closeDialog();
                if (typeof onConfirm === 'function') onConfirm();
            }
        }

        cancelBtn.onclick = function () {
            closeDialog();
            if (typeof onCancel === 'function') onCancel();
        };

        confirmBtn.onclick = function () {
            closeDialog();
            if (typeof onConfirm === 'function') onConfirm();
        };

        overlay.onclick = function (e) {
            if (e.target === overlay) {
                closeDialog();
                if (typeof onCancel === 'function') onCancel();
            }
        };

        overlay.style.display = 'flex';
        void overlay.offsetWidth;
        overlay.classList.add('open');
        setTimeout(() => confirmBtn.focus(), 50);
        window.__techeduDialogKeyHandler = keyHandler;
        document.addEventListener('keydown', keyHandler);
    }

    // Public helpers
    window.showAlertModal = function (message, onClose, options) {
        openCustomDialog(message, false, onClose, onClose, options);
    };

    window.showConfirmModal = function (message, onConfirm, onCancel, options) {
        openCustomDialog(message, true, onConfirm, onCancel, options);
    };

    // Override window.alert globally
    window.alert = function (message) {
        openCustomDialog(message, false);
    };

    // Override window.confirm globally with automatic event replay
    window.confirm = function (message) {
        if (window.__techeduConfirmBypass) {
            window.__techeduConfirmBypass = false;
            return true;
        }

        const capturedEvent = activeEvent;
        const capturedTrigger = activeTrigger;

        if (capturedEvent) {
            try {
                capturedEvent.preventDefault();
                capturedEvent.stopPropagation();
            } catch (err) {}
        }

        openCustomDialog(message, true, function () {
            // User clicked Confirm
            window.__techeduConfirmBypass = true;
            setTimeout(function () {
                window.__techeduConfirmBypass = false;
            }, 400);

            if (!capturedTrigger) return;

            // If it was a form submission
            if (capturedTrigger.tagName === 'FORM') {
                if (typeof capturedTrigger.requestSubmit === 'function') {
                    capturedTrigger.requestSubmit();
                } else {
                    capturedTrigger.submit();
                }
                return;
            }

            // If it was an anchor link with href
            if (capturedTrigger.tagName === 'A') {
                const href = capturedTrigger.getAttribute('href');
                // Disable beforeunload warning when leaving exam rooms after confirmation
                window.__techeduForceLeave = true;
                window.onbeforeunload = null;
                try { window.isSubmitted = true; } catch (e) {}

                if (href && href !== '#' && !href.toLowerCase().startsWith('javascript:')) {
                    window.location.href = capturedTrigger.href;
                    return;
                }
            }

            // Otherwise re-trigger click on the button/element so its inline onclick or submit continues
            if (typeof capturedTrigger.click === 'function') {
                capturedTrigger.click();
            }
        });

        return false;
    };
})();
