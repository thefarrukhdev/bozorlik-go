import React from 'react';
import { cn } from '../utils';

export interface BrandLogoProps {
  panelLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showText?: boolean;
}

const SIZE_MAP = {
  sm: { box: 'h-8 w-8 rounded-xl', title: 'text-base', pill: 'text-[10px] px-1.5 py-0.5' },
  md: { box: 'h-10 w-10 rounded-2xl', title: 'text-lg', pill: 'text-[11px] px-2 py-0.5' },
  lg: { box: 'h-12 w-12 rounded-2xl', title: 'text-2xl', pill: 'text-xs px-2.5 py-0.5' },
};

export function BrandLogo({
  panelLabel,
  size = 'md',
  className,
  showText = true,
}: BrandLogoProps) {
  const s = SIZE_MAP[size];
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 text-white shadow-sm ring-1 ring-brand-800/20',
          s.box,
        )}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="h-[62%] w-[62%]"
        >
          <path
            d="M7 12.5C7 11.4 7.9 10.5 9 10.5H23C24.1 10.5 25 11.4 25 12.5L23.3 23.2C23.1 24.5 22 25.5 20.6 25.5H11.4C10 25.5 8.9 24.5 8.7 23.2L7 12.5Z"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M11.5 10.5V9.2C11.5 6.9 13.5 5 16 5C18.5 5 20.5 6.9 20.5 9.2V10.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M13 17.2L15.1 19.3L19.4 15"
            stroke="#FED7AA"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent-500 ring-2 ring-white" />
      </div>

      {showText && (
        <div className="flex items-center gap-2">
          <span className={cn('font-extrabold tracking-tight text-slate-900', s.title)}>
            Bozorlik<span className="text-brand-600">Go</span>
          </span>
          {panelLabel ? (
            <span
              className={cn(
                'rounded-full bg-accent-100 font-bold uppercase tracking-wider text-accent-600',
                s.pill,
              )}
            >
              {panelLabel}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}
