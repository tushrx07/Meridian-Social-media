import { getInitials } from '../api/client';

/**
 * Flat Avatar component matching Meridian design tokens.
 * ringState: 'unseen' (solid accent), 'seen' (muted grey), 'close' (solid green), or boolean.
 */
export default function Avatar({
  user,
  size = 'md',
  online = false,
  ring = false,
  ringState = null,
}) {
  const sizes = {
    xs: 'w-7 h-7 text-[11px]',
    sm: 'w-8 h-8 text-[12px]',
    md: 'w-11 h-11 text-[13px]',
    story: 'w-[58px] h-[58px] text-[16px]',
    lg: 'w-14 h-14 text-[16px]',
    xl: 'w-[140px] h-[140px] text-[32px]',
  };

  const resolvedRing = ringState || (ring ? 'unseen' : null);
  const ringColors = {
    unseen: 'var(--color-accent)',
    seen: 'var(--color-ring-seen)',
    close: 'var(--color-close-friends)',
  };

  const inner = user?.avatar ? (
    <img
      src={user.avatar}
      alt={user.name || user.username || 'User'}
      className={`${sizes[size]} rounded-full object-cover border border-[var(--color-border)] bg-[var(--color-bg-hover)]`}
    />
  ) : (
    <div
      className={`${sizes[size]} rounded-full bg-[var(--color-bg-hover)] border border-[var(--color-border)] text-[var(--color-text)] font-medium flex items-center justify-center select-none`}
      aria-label={user?.name || user?.username || 'User'}
    >
      {getInitials(user?.name || user?.username)}
    </div>
  );

  return (
    <div className="relative inline-flex shrink-0">
      {resolvedRing ? (
        <div
          className="p-[2px] rounded-full"
          style={{ border: `2px solid ${ringColors[resolvedRing]}` }}
        >
          {inner}
        </div>
      ) : (
        inner
      )}
      {online && (
        <span
          title="Active now"
          aria-label="Active now"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[var(--color-success)] ring-2 ring-[var(--color-bg)]"
        />
      )}
    </div>
  );
}
