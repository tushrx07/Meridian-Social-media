export function Skeleton({ className = '' }) {
  return <div className={`shimmer-bg rounded-[8px] ${className}`} aria-hidden="true" />;
}

export function FeedSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading posts">
      {[1, 2].map((n) => (
        <div key={n} className="space-y-3 pb-5 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2.5">
            <Skeleton className="w-8 h-8 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-2.5 w-16" />
            </div>
          </div>
          <Skeleton className="h-[380px] w-full rounded-[8px]" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Badge({ children, tone = 'neutral', className = '' }) {
  const tones = {
    neutral: 'bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)]',
    accent: 'bg-[var(--color-accent-subtle)] text-[var(--color-accent)]',
    danger: 'bg-[var(--color-danger)] text-white',
    success: 'bg-[var(--color-bg-hover)] text-[var(--color-success)]',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[4px] text-[12px] font-medium leading-tight ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Tooltip({ text, children }) {
  return (
    <span className="relative inline-flex group">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-[120ms] absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-[4px] bg-[var(--color-text)] text-[var(--color-bg)] text-[12px] whitespace-nowrap z-40"
      >
        {text}
      </span>
    </span>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center gap-2.5">
      {Icon && (
        <div className="w-12 h-12 rounded-full border border-[var(--color-border)] flex items-center justify-center text-[var(--color-text-secondary)] mb-1">
          <Icon className="w-6 h-6" strokeWidth={1.5} />
        </div>
      )}
      <h3 className="text-[15px] font-semibold text-[var(--color-text)]">{title}</h3>
      {description && (
        <p className="text-[14px] text-[var(--color-text-secondary)] max-w-xs">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Could not load content',
  description = 'Check your connection and try again.',
  onRetry,
}) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center gap-2.5" role="alert">
      <h3 className="text-[15px] font-semibold text-[var(--color-text)]">{title}</h3>
      <p className="text-[14px] text-[var(--color-text-secondary)] max-w-xs">{description}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 h-9 px-4 rounded-[8px] text-[14px] font-medium bg-[var(--color-bg-hover)] text-[var(--color-text)] hover:bg-[var(--color-border)] transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  );
}
