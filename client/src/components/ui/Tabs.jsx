import { motion } from 'framer-motion';

export function Tabs({ items = [], activeKey, onChange, layoutId = 'meridian-tab', className = '' }) {
  return (
    <div
      role="tablist"
      className={`flex items-center border-b border-[var(--color-border)] ${className}`}
    >
      {items.map((item) => {
        const active = item.key === activeKey;
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange?.(item.key)}
            className={`relative flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-3 text-[13px] font-medium transition-colors duration-[120ms] ${
              active
                ? 'text-[var(--color-text)]'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
            }`}
          >
            {Icon && <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2.2 : 1.75} />}
            <span>{item.label}</span>
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--color-text)]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
