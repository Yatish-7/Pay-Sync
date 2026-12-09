import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ConfirmContext = createContext(null);

/**
 * Provides a promise-based confirmation card via useConfirm().
 *   const ok = await confirm({ title, message, confirmLabel, tone });
 * The card is shown high on the screen (not a native browser popup).
 */
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback((options) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setState({
        title: options.title || 'Are you sure?',
        message: options.message || '',
        confirmLabel: options.confirmLabel || 'Confirm',
        cancelLabel: options.cancelLabel || 'Cancel',
        tone: options.tone || 'primary', // 'primary' | 'danger'
        icon: options.icon,
      });
    });
  }, []);

  const close = (result) => {
    setState(null);
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
  };

  const danger = state?.tone === 'danger';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[14vh]">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] animate-fadeIn"
            onClick={() => close(false)}
          />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-soft border border-slate-200 p-6 animate-scaleIn">
            <div className="flex items-start gap-4">
              <div
                className={`shrink-0 w-11 h-11 rounded-xl grid place-items-center text-xl ${
                  danger ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-600'
                }`}
              >
                {state.icon || (danger ? '🗑️' : '💾')}
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900">{state.title}</h3>
                {state.message && (
                  <p className="mt-1 text-sm text-slate-500 leading-relaxed">{state.message}</p>
                )}
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                onClick={() => close(false)}
                className="press px-4 py-2 rounded-lg border border-slate-300 font-medium text-slate-600 hover:bg-slate-50"
              >
                {state.cancelLabel}
              </button>
              <button
                autoFocus
                onClick={() => close(true)}
                className={`press px-5 py-2 rounded-lg font-semibold text-white shadow-sm ${
                  danger
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-brand-600 hover:bg-brand-700 hover:shadow-glow'
                }`}
              >
                {state.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within a ConfirmProvider');
  return ctx;
}
