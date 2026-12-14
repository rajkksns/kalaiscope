'use client';

import { useId } from 'react';
import { cn } from '@/lib/utils';

type LockupSize = 'sm' | 'md' | 'lg';

interface KalaiScopeMarkProps {
  className?: string;
}

interface KalaiScopeLockupProps {
  size?: LockupSize;
  showTamilBadge?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<
  LockupSize,
  {
    mark: string;
    wordmark: string;
    gap: string;
    pillText: string;
  }
> = {
  sm: {
    mark: 'size-9',
    wordmark: 'text-xl',
    gap: 'gap-2.5',
    pillText: 'text-[11px] px-2.5 py-0.5',
  },
  md: {
    mark: 'size-11',
    wordmark: 'text-2xl md:text-3xl',
    gap: 'gap-3',
    pillText: 'text-xs px-3 py-1',
  },
  lg: {
    mark: 'size-12 md:size-14',
    wordmark: 'text-3xl md:text-[2.5rem]',
    gap: 'gap-3.5',
    pillText: 'text-xs md:text-[13px] px-3 py-1',
  },
};

export function KalaiScopeMark({ className }: KalaiScopeMarkProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `ks-bg-${uid}`;
  const waveId = `ks-wave-${uid}`;

  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0 select-none', className)}
    >
      <defs>
        <linearGradient id={bgId} x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#171133" />
          <stop offset="55%" stopColor="#2c1669" />
          <stop offset="100%" stopColor="#4c1d95" />
        </linearGradient>
        <linearGradient id={waveId} x1="20" y1="64" x2="108" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="50%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#60a5fa" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="120" height="120" rx="28" fill={`url(#${bgId})`} />
      <rect
        x="5"
        y="5"
        width="118"
        height="118"
        rx="27"
        stroke="#8b5cf6"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      <circle cx="64" cy="64" r="42" stroke="#c4b5fd" strokeOpacity="0.22" strokeWidth="2" />

      <g fillOpacity="0.92">
        <polygon points="64,20 75,39 64,46 53,39" fill="#a78bfa" />
        <polygon points="102,42 91,61 79,55 80,41" fill="#3b82f6" />
        <polygon points="102,86 80,87 79,73 91,67" fill="#10b981" />
        <polygon points="64,108 53,89 64,82 75,89" fill="#f59e0b" />
        <polygon points="26,86 37,67 49,73 48,87" fill="#06b6d4" />
        <polygon points="26,42 48,41 49,55 37,61" fill="#f43f5e" />
      </g>

      <circle
        cx="64"
        cy="64"
        r="24"
        fill="#110c27"
        fillOpacity="0.88"
        stroke="#c4b5fd"
        strokeOpacity="0.32"
        strokeWidth="1.5"
      />

      <path
        d="M 22 65 L 38 65 C 44 65 47 38 53 38 C 59 38 62 90 68 90 C 74 90 78 49 84 49 C 89 49 92 65 98 65 L 106 65"
        stroke={`url(#${waveId})`}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 22 65 L 38 65 C 44 65 47 38 53 38 C 59 38 62 90 68 90 C 74 90 78 49 84 49 C 89 49 92 65 98 65 L 106 65"
        stroke="#ffffff"
        strokeOpacity="0.92"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KalaiScopeLockup({
  size = 'md',
  showTamilBadge = true,
  className,
}: KalaiScopeLockupProps) {
  const scale = SIZE_CLASSES[size];

  return (
    <div className={cn('inline-flex flex-col items-center gap-2.5 select-none', className)}>
      <span className="sr-only">KalaiScope</span>
      {showTamilBadge && (
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border border-violet-500/20 bg-violet-500/10 font-semibold text-violet-800 dark:border-violet-400/25 dark:bg-violet-400/15 dark:text-violet-200',
            scale.pillText,
          )}
        >
          <span
            lang="ta"
            style={{
              fontFamily: "'Noto Sans Tamil', 'Nirmala UI', var(--font-sans), sans-serif",
            }}
          >
            கலை
          </span>
          <span className="text-violet-500 dark:text-violet-300">·</span>
          <span>KalaiScope</span>
        </span>
      )}

      <div aria-hidden="true" className={cn('inline-flex items-center', scale.gap)}>
        <KalaiScopeMark className={scale.mark} />
        <span
          className={cn(
            'font-extrabold tracking-tight leading-none text-slate-900 dark:text-slate-50',
            scale.wordmark,
          )}
        >
          <span>Kalai</span>
          <span className="text-violet-700 dark:text-violet-300">Scope</span>
        </span>
      </div>
    </div>
  );
}
