export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const sizes = {
    sm: 'h-8 px-3 text-[13px]',
    md: 'h-9 px-4 text-[14px]',
  };

  const variants = {
    primary:
      'bg-[var(--color-accent)] text-[var(--color-text-inverse)] hover:bg-[var(--color-accent-hover)]',
    secondary: 'bg-[var(--color-bg-hover)] text-[var(--color-text)] hover:bg-[var(--color-border)]',
    ghost: 'bg-transparent text-[var(--color-text)] hover:bg-[var(--color-bg-hover)]',
    danger: 'bg-[var(--color-danger)] text-white hover:bg-[var(--color-danger-hover)]',
  };

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] font-medium whitespace-nowrap transition-colors duration-[120ms] active:scale-[0.97] disabled:opacity-45 disabled:pointer-events-none ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const sizes = {
    sm: 'w-8 h-8',
    md: 'w-9 h-9',
  };

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center rounded-[8px] text-[var(--color-text)] hover:bg-[var(--color-bg-hover)] transition-colors duration-[120ms] active:scale-[0.97] disabled:opacity-45 disabled:pointer-events-none ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
