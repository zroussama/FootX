import { useState } from 'react';
import { sanitizeSafeUrl } from '../lib/competitions';

interface TeamCrestProps {
  src?: string | null;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TeamCrestProps['size']>, string> = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-16 h-16 text-base',
};

export function TeamCrest({ src, name, size = 'md', className = '' }: TeamCrestProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeSafeUrl(src);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (!safeSrc || failed) {
    return (
      <div
        aria-hidden="true"
        className={`${SIZE_CLASSES[size]} rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-semibold text-slate-600 shrink-0 select-none ${className}`}
      >
        {initials || 'FC'}
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={`${name} crest`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${SIZE_CLASSES[size]} object-contain shrink-0 ${className}`}
    />
  );
}
