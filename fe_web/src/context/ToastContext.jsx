import React, { createContext, useContext, useState, useCallback, useRef, useMemo } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const hideToast = useCallback(() => {
    setToast(null);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const showToast = useCallback((message, type = 'success', duration = 4500) => {
    if (!message) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, type, id: Date.now() });
    timerRef.current = setTimeout(() => {
      setToast(null);
    }, duration);
  }, []);

  const success = useCallback((msg) => showToast(msg, 'success'), [showToast]);
  const error = useCallback((msg) => showToast(msg, 'error'), [showToast]);
  const warning = useCallback((msg) => showToast(msg, 'warning'), [showToast]);
  const info = useCallback((msg) => showToast(msg, 'info'), [showToast]);

  const getStyle = (type) => {
    if (type === 'error') {
      return { background: '#fef2f2', border: '1px solid #fecaca', borderLeft: '5px solid #ef4444', color: '#991b1b' };
    }
    if (type === 'warning') {
      return { background: '#fffbeb', border: '1px solid #fde68a', borderLeft: '5px solid #f59e0b', color: '#92400e' };
    }
    if (type === 'info') {
      return { background: '#eff6ff', border: '1px solid #bfdbfe', borderLeft: '5px solid #3b82f6', color: '#1e40af' };
    }
    return { background: '#fff7ed', border: '1px solid #e5e7eb', borderLeft: '5px solid #fdba74', color: '#f97316' };
  };

  const getIcon = (type) => {
    if (type === 'error') return <i className="fa-solid fa-circle-exclamation" style={{ fontSize: 20, color: '#ef4444', flexShrink: 0 }} />;
    if (type === 'warning') return <i className="fa-solid fa-triangle-exclamation" style={{ fontSize: 20, color: '#f59e0b', flexShrink: 0 }} />;
    if (type === 'info') return <i className="fa-solid fa-circle-info" style={{ fontSize: 20, color: '#3b82f6', flexShrink: 0 }} />;
    return <i className="fa-solid fa-circle-check" style={{ fontSize: 20, color: '#fdba74', flexShrink: 0 }} />;
  };

  const toastApi = useMemo(
    () => ({ showToast, hideToast, success, error, warning, info }),
    [showToast, hideToast, success, error, warning, info]
  );

  return (
    <ToastContext.Provider value={toastApi}>
      {children}
      {toast && (
        <div
          key={toast.id}
          className="techedu-toast-popup"
          style={{
            position: 'fixed',
            top: 24,
            right: 24,
            zIndex: 999999,
            maxWidth: 420,
            minWidth: 290,
            padding: '14px 18px',
            borderRadius: 14,
            boxShadow: '0 16px 36px -6px rgba(15, 23, 42, 0.22), 0 4px 12px rgba(15, 23, 42, 0.08)',
            fontSize: 14,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            overflow: 'hidden',
            ...getStyle(toast.type),
          }}
        >
          {getIcon(toast.type)}
          <span style={{ flex: 1, lineHeight: 1.45 }}>{toast.message}</span>
          <button
            type="button"
            onClick={hideToast}
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 20, opacity: 0.7, marginLeft: 6, padding: '0 2px', lineHeight: 1 }}
            title="Đóng"
          >
            &times;
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
