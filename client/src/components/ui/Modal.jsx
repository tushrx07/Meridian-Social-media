import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { IconButton } from './Button';

export function Modal({ open, onClose, title, size = 'md', children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    window.__meridianLenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      window.__meridianLenis?.start();
    };
  }, [open, onClose]);

  const maxWidths = {
    sm: 'sm:max-w-[400px]',
    md: 'sm:max-w-[520px]',
    lg: 'sm:max-w-[740px]',
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title || 'Dialog'}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.35 }}
            onDragEnd={(_e, info) => {
              if (info.offset.y > 90 || info.velocity.y > 450) {
                onClose?.();
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidths[size]} bg-[var(--color-bg)] border border-[var(--color-border)] rounded-t-[12px] sm:rounded-[12px] shadow-floating overflow-hidden max-h-[90vh] flex flex-col`}
          >
            <div className="sm:hidden flex justify-center pt-2 pb-1">
              <div className="w-9 h-1 rounded-full bg-[var(--color-border-strong)]" />
            </div>

            {title && (
              <div className="h-12 px-4 border-b border-[var(--color-border)] flex items-center justify-between shrink-0">
                <h2 className="text-[15px] font-semibold text-[var(--color-text)] truncate">
                  {title}
                </h2>
                <IconButton label="Close" size="sm" onClick={onClose}>
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </IconButton>
              </div>
            )}

            <div className="flex-1 overflow-y-auto scroll-contain p-4">{children}</div>

            {footer && (
              <div className="px-4 py-3 border-t border-[var(--color-border)] flex items-center justify-end gap-2 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
