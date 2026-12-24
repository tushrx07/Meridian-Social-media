export function BrandMark({ compact = false, className = '' }) {
  if (compact) {
    return (
      <span
        className={`inline-flex items-center justify-center w-8 h-8 rounded-[8px] bg-[var(--color-text)] text-[var(--color-bg)] text-[15px] font-semibold tracking-tight select-none ${className}`}
        aria-label="Meridian"
      >
        M
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-2 select-none text-[var(--color-text)] ${className}`}
    >
      <span className="inline-flex items-center justify-center w-7 h-7 rounded-[6px] bg-[var(--color-text)] text-[var(--color-bg)] text-[14px] font-semibold leading-none">
        M
      </span>
      <span className="text-[20px] font-semibold tracking-[-0.03em] leading-none">Meridian</span>
    </span>
  );
}

export function VerifiedBadge({ size = 14, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-label="Verified account"
      role="img"
      className={`inline-block shrink-0 ${className}`}
    >
      <circle cx="8" cy="8" r="7" fill="var(--color-accent)" />
      <path
        d="M5 8.2L7 10.2L11.2 6"
        stroke="var(--color-text-inverse)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
