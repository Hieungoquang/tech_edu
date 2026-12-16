import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

const DialogContext = createContext(null);

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const [inputValue, setInputValue] = useState('');

  const normalizeArgs = (messageOrOpts, defaultTitle) => {
    if (messageOrOpts && typeof messageOrOpts === 'object' && !React.isValidElement(messageOrOpts)) {
      return {
        title: messageOrOpts.title || defaultTitle,
        message: messageOrOpts.message || '',
        confirmText: messageOrOpts.confirmText || 'Đồng ý',
        cancelText: messageOrOpts.cancelText || 'Hủy',
        danger: Boolean(messageOrOpts.danger),
        defaultValue: messageOrOpts.defaultValue || '',
      };
    }
    return {
      title: defaultTitle,
      message: messageOrOpts ?? '',
      confirmText: 'Đồng ý',
      cancelText: 'Hủy',
      danger: false,
      defaultValue: '',
    };
  };

  const confirm = useCallback((message, title = 'Xác nhận') => {
    const cfg = normalizeArgs(message, title);
    return new Promise((resolve) => {
      setDialog({ type: 'confirm', ...cfg, resolve });
    });
  }, []);

  const alert = useCallback((message, title = 'Thông báo') => {
    const cfg = normalizeArgs(message, title);
    return new Promise((resolve) => {
      setDialog({ type: 'alert', ...cfg, resolve });
    });
  }, []);

  const prompt = useCallback((message, defaultValue = '', title = 'Nhập thông tin') => {
    const cfg = normalizeArgs(message, title);
    setInputValue(cfg.defaultValue || defaultValue || '');
    return new Promise((resolve) => {
      setDialog({ type: 'prompt', ...cfg, resolve });
    });
  }, []);

  useEffect(() => {
    window.appConfirm = confirm;
    window.appAlert = alert;
    window.appPrompt = prompt;
  }, [confirm, alert, prompt]);

  const handleClose = (result) => {
    if (dialog?.resolve) dialog.resolve(result);
    setDialog(null);
  };

  return (
    <DialogContext.Provider value={{ confirm, alert, prompt }}>
      {children}
      {dialog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 999998,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => handleClose(dialog.type === 'prompt' ? null : false)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 16,
              width: '100%',
              maxWidth: 440,
              padding: 24,
              boxShadow: '0 24px 48px rgba(15, 23, 42, 0.25)',
              border: '1px solid #e2e8f0',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 10px', fontSize: 18, fontWeight: 700, color: '#111111' }}>
              {dialog.title}
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: 14, color: '#334155', lineHeight: 1.55, whiteSpace: 'pre-line' }}>
              {dialog.message}
            </p>
            {dialog.type === 'prompt' && (
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                autoFocus
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  marginBottom: 16,
                  fontSize: 14,
                  boxSizing: 'border-box',
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleClose(inputValue);
                }}
              />
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              {dialog.type !== 'alert' && (
                <button
                  type="button"
                  onClick={() => handleClose(dialog.type === 'prompt' ? null : false)}
                  style={{
                    padding: '9px 16px',
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#334155',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {dialog.cancelText || 'Hủy'}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleClose(dialog.type === 'prompt' ? inputValue : true)}
                style={{
                  padding: '9px 18px',
                  borderRadius: 10,
                  border: 'none',
                  background: dialog.danger ? '#dc2626' : '#2b84d8',
                  color: '#fff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {dialog.confirmText || 'Đồng ý'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog() {
  return useContext(DialogContext);
}
