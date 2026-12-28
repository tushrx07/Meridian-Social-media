import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export function DropdownMenu({ trigger, items = [], align = 'right', direction = 'down' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onDown(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative inline-block">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.12, ease: [0.2, 0, 0, 1] }}
            className={`absolute z-50 min-w-[200px] bg-[var(--color-bg)] border border-[var(--color-border)] rounded-[12px] shadow-floating p-1 ${
              direction === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            } ${align === 'left' ? 'left-0' : 'right-0'}`}
          >
            {items.map((item, idx) => {
              if (item.divider) {
                return (
                  <div
                    key={`div-${idx}`}
                    className="my-1 border-t border-[var(--color-border)]"
                    role="separator"
                  />
                );
              }
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    item.onSelect?.();
                  }}
                  className={`w-full px-3 py-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left transition-colors duration-[120ms] hover:bg-[var(--color-bg-hover)] ${
                    item.danger ? 'text-[var(--color-danger)]' : 'text-[var(--color-text)]'
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />}
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.active && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent)]" />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
