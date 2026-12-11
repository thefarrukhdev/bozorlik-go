import React from 'react';
import { cn } from '../utils';

export interface BrandLogoProps {
  panelLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showText?: boolean;
}

const SIZE_MAP = {
  sm: { box: 'h-7 w-7', title: 'text-base', pill: 'text-[10px] px-1.5 py-0.5' },
  md: { box: 'h-9 w-9', title: 'text-lg', pill: 'text-[11px] px-1.5 py-0.5' },
  lg: { box: 'h-11 w-11', title: 'text-2xl', pill: 'text-xs px-2 py-0.5' },
};

/**
 * Mark: a till receipt with a torn (zig-zag) lower edge and a ticked line item.
 * Wordmark: "Bozorlik" in the UI face, "Go" in mono + anor.
 */
export function BrandLogo({
  panelLabel,
  size = 'md',
  className,
  showText = true,
}: BrandLogoProps) {
  const s = SIZE_MAP[size];
  return (
    <div className={cn('inline-flex select-none items-center gap-2.5', className)}>
      <div
        className={cn(
          'flex shrink-0 items-center justify-center rounded-md bg-brand-700 text-surface-canvas',
          s.box,
        )}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-[64%] w-[64%]">
          <path
            d="M5 3H19V21L17 19.5L15 21L13 19.5L11 21L9 19.5L7 21L5 19.5V3Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M8.5 8H15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M8.5 12.2L10.4 14L15 10.6"
            stroke="#E4573D"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {showText && (
        <div className="flex items-center gap-2">
          <span className={cn('font-bold tracking-tight text-brand-700', s.title)}>
            Bozorlik<span className="font-mono font-medium text-accent-500">Go</span>
          </span>
          {panelLabel ? (
            <span
              className={cn(
                'rounded-sm border border-surface-border font-mono font-medium uppercase tracking-wider text-brand-500',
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
