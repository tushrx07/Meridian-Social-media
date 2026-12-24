import { getInitials } from '../api/client';

const PALETTE = [
  'from-[#FEDA75] via-[#D62976] to-[#4F5BD5]',
  'from-[#3797F0] to-[#7C3AED]',
  'from-[#FA7E1E] to-[#D62976]',
  'from-[#00C6FF] to-[#0072FF]',
  'from-[#11998E] to-[#38EF7D]',
];

function gradientFor(name = '') {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return PALETTE[sum % PALETTE.length];
}

export default function Avatar({ user, size = 'md', online = false, ring = false }) {
  const sizes = {
    xs: 'w-7 h-7 text-[11px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-11 h-11 text-sm',
    story: 'w-[58px] h-[58px] text-base',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-[150px] h-[150px] text-4xl',
  };

  const inner = user?.avatar ? (
    <img
      src={user.avatar}
      alt={user.name || 'User'}
      className={`${sizes[size]} rounded-full object-cover border border-black/10 dark:border-white/10`}
    />
  ) : (
    <div
      className={`${sizes[size]} rounded-full bg-gradient-to-tr ${gradientFor(
        user?.name
      )} text-white font-semibold flex items-center justify-center select-none`}
    >
      {getInitials(user?.name)}
    </div>
  );

  return (
    <div className="relative inline-flex shrink-0">
      {ring ? (
        <div className="p-[2.5px] rounded-full ig-ring">
          <div className="p-[2px] rounded-full bg-white dark:bg-black">{inner}</div>
        </div>
      ) : (
        inner
      )}
      {online && (
        <span
          title="Active now"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#1CD14F] ring-2 ring-white dark:ring-black"
        />
      )}
    </div>
  );
}
