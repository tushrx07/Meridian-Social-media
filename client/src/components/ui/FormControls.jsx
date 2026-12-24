import { forwardRef } from 'react';

const fieldBase =
  'w-full rounded-[8px] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-[var(--color-text)] placeholder:text-[var(--color-text-secondary)] px-3 transition-colors duration-[120ms] focus:outline-none focus:border-[var(--color-border-strong)] disabled:opacity-50';

export const Input = forwardRef(function Input(
  { label, error, hint, id, className = '', ...props },
  ref
) {
  return (
    <label htmlFor={id} className="block space-y-1.5 w-full">
      {label && (
        <span className="block text-[13px] font-medium text-[var(--color-text)]">{label}</span>
      )}
      <input
        ref={ref}
        id={id}
        className={`${fieldBase} h-10 ${error ? 'border-[var(--color-danger)]' : ''} ${className}`}
        {...props}
      />
      {error ? (
        <span className="block text-[12px] text-[var(--color-danger)]">{error}</span>
      ) : (
        hint && <span className="block text-[12px] text-[var(--color-text-secondary)]">{hint}</span>
      )}
    </label>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, hint, id, rows = 3, className = '', ...props },
  ref
) {
  return (
    <label htmlFor={id} className="block space-y-1.5 w-full">
      {label && (
        <span className="block text-[13px] font-medium text-[var(--color-text)]">{label}</span>
      )}
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        className={`${fieldBase} py-2.5 resize-none ${
          error ? 'border-[var(--color-danger)]' : ''
        } ${className}`}
        {...props}
      />
      {error ? (
        <span className="block text-[12px] text-[var(--color-danger)]">{error}</span>
      ) : (
        hint && <span className="block text-[12px] text-[var(--color-text-secondary)]">{hint}</span>
      )}
    </label>
  );
});

export function Select({ label, id, children, className = '', ...props }) {
  return (
    <label htmlFor={id} className="block space-y-1.5 w-full">
      {label && (
        <span className="block text-[13px] font-medium text-[var(--color-text)]">{label}</span>
      )}
      <select id={id} className={`${fieldBase} h-10 pr-8 ${className}`} {...props}>
        {children}
      </select>
    </label>
  );
}

export function Switch({ checked, onChange, label, description, disabled = false }) {
  return (
    <div className="flex items-center justify-between gap-4">
      {(label || description) && (
        <div className="min-w-0">
          {label && (
            <div className="text-[14px] font-medium text-[var(--color-text)]">{label}</div>
          )}
          {description && (
            <div className="text-[13px] text-[var(--color-text-secondary)]">{description}</div>
          )}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label || 'Toggle'}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={`relative inline-flex h-6 w-10 shrink-0 rounded-full border transition-colors duration-[120ms] disabled:opacity-45 ${
          checked
            ? 'bg-[var(--color-accent)] border-[var(--color-accent)]'
            : 'bg-[var(--color-bg-hover)] border-[var(--color-border-strong)]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-[var(--color-bg)] transition-transform duration-[120ms] mt-[3px] ${
            checked ? 'translate-x-[19px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </div>
  );
}

export function Checkbox({ checked, onChange, label, id, disabled = false }) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-center gap-2.5 select-none ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
        className="h-4 w-4 rounded-[4px] accent-[var(--color-accent)] border-[var(--color-border-strong)]"
      />
      {label && <span className="text-[14px] text-[var(--color-text)]">{label}</span>}
    </label>
  );
}
