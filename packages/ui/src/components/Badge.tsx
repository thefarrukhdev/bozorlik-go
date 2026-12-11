import React from 'react';
import { cn } from '../utils';

export type BadgeVariant =
  | 'neutral'
  | 'brand'
  | 'accent'
  | 'info'
  | 'warning'
  | 'success'
  | 'danger';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  dot?: boolean;
  pulse?: boolean;
}

const BADGE_STYLES: Record<BadgeVariant, string> = {
  neutral: 'bg-stone-100 text-slate-700 ring-stone-200/80',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200/80',
  accent: 'bg-accent-50 text-accent-600 ring-accent-100',
  info: 'bg-sky-50 text-sky-700 ring-sky-200/80',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200/80',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  danger: 'bg-rose-50 text-rose-700 ring-rose-200/80',
};

const DOT_COLORS: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-400',
  brand: 'bg-brand-600',
  accent: 'bg-accent-500',
  info: 'bg-sky-500',
  warning: 'bg-amber-500',
  success: 'bg-emerald-500',
  danger: 'bg-rose-500',
};

export function Badge({
  variant = 'neutral',
  size = 'sm',
  dot = false,
  pulse = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ring-inset whitespace-nowrap',
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs',
        BADGE_STYLES[variant],
        className,
      )}
      {...props}
    >
      {dot ? (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full shrink-0',
            DOT_COLORS[variant],
            pulse && 'animate-pulse',
          )}
        />
      ) : null}
      {children}
    </span>
  );
}
