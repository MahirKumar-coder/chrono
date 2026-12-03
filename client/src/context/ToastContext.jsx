import { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = 'info', duration = 4000) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  const toast = {
    success: (msg, duration) => addToast(msg, 'success', duration),
    error: (msg, duration) => addToast(msg, 'error', duration),
    info: (msg, duration) => addToast(msg, 'info', duration),
  };

  return (
    <ToastContext.Provider value={{ toast, removeToast }}>
      {children}

      {/* Toast Viewport (Bottom-Right) */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={() => removeToast(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

function ToastItem({ toast, onClose }) {
  const styles = {
    success: 'bg-zinc-900 text-white border-zinc-800',
    error: 'bg-red-600 text-white border-red-700',
    info: 'bg-white text-zinc-900 border-zinc-200',
  };

  const badge = {
    success: 'OK',
    error: 'ERR',
    info: 'INFO',
  };

  return (
    <div
      role="status"
      className={`pointer-events-auto flex items-start justify-between gap-3 px-4 py-3 rounded-lg border shadow-lg transition-all duration-200 ${styles[toast.type]}`}
    >
      <div className="flex items-start gap-2.5 text-sm">
        <span className="font-mono text-[10px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded bg-black/15 mt-0.5">
          {badge[toast.type]}
        </span>
        <p className="leading-snug font-medium">{toast.message}</p>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="text-xs opacity-70 hover:opacity-100 font-mono leading-none pt-0.5 cursor-pointer"
      >
        ✕
      </button>
    </div>
  );
}

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context.toast;
};