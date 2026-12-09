import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(null);

const ICONS = {
  success: '✓',
  error: '!',
  info: 'i',
  loading: '',
};

const STYLES = {
  success: 'border-green-200 bg-green-50 text-green-800',
  error: 'border-red-200 bg-red-50 text-red-800',
  info: 'border-brand-200 bg-brand-50 text-brand-800',
  loading: 'border-slate-200 bg-white text-slate-700',
};

const DOT = {
  success: 'bg-green-500',
  error: 'bg-red-500',
  info: 'bg-brand-500',
  loading: 'bg-slate-400',
};

/** Provides animated toast notifications via useToast(). */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    ({ type = 'info', message, duration = 3000 }) => {
      const id = ++idRef.current;
      setToasts((prev) => [...prev, { id, type, message }]);
      if (type !== 'loading' && duration > 0) {
        setTimeout(() => remove(id), duration);
      }
      return id;
    },
    [remove]
  );

  const update = useCallback((id, patch) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    if (patch.type && patch.type !== 'loading') {
      setTimeout(() => remove(id), patch.duration ?? 2600);
    }
  }, [remove]);

  const api = {
    success: (message, duration) => push({ type: 'success', message, duration }),
    error: (message, duration) => push({ type: 'error', message, duration }),
    info: (message, duration) => push({ type: 'info', message, duration }),
    loading: (message) => push({ type: 'loading', message, duration: 0 }),
    update,
    dismiss: remove,
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2.5 w-[min(92vw,22rem)]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-slideInRight flex items-center gap-3 rounded-xl border px-4 py-3 shadow-soft ${
              STYLES[t.type] || STYLES.info
            }`}
          >
            {t.type === 'loading' ? (
              <span className="w-5 h-5 rounded-full border-2 border-slate-300 border-t-brand-600 animate-spin shrink-0" />
            ) : (
              <span
                className={`w-5 h-5 rounded-full grid place-items-center text-white text-xs font-bold shrink-0 ${
                  DOT[t.type] || DOT.info
                }`}
              >
                {ICONS[t.type]}
              </span>
            )}
            <span className="text-sm font-medium flex-1">{t.message}</span>
            <button
              onClick={() => remove(t.id)}
              className="text-slate-400 hover:text-slate-700 text-lg leading-none"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}
