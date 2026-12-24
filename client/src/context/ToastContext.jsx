import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, options = 'default') => {
      const opts = typeof options === 'string' ? { type: options } : options || {};
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          message,
          type: opts.type || 'default',
          actionLabel: opts.actionLabel || null,
          onAction: opts.onAction || null,
        },
      ]);
      setTimeout(() => {
        dismiss(id);
      }, 4000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-md"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className={`pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-[8px] text-[13px] font-medium shadow-toast border ${
                t.type === 'error'
                  ? 'bg-[var(--color-danger)] text-white border-transparent'
                  : 'bg-[var(--color-text)] text-[var(--color-bg)] border-transparent'
              }`}
            >
              <span>{t.message}</span>
              {t.actionLabel && t.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    t.onAction();
                    dismiss(t.id);
                  }}
                  className="font-semibold underline underline-offset-2 opacity-90 hover:opacity-100 whitespace-nowrap"
                >
                  {t.actionLabel}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  return ctx || { showToast: () => {}, dismiss: () => {} };
}
