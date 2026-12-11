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
  /** Leading square marker. Static: state is conveyed by colour, never by motion. */
  dot?: boolean;
}

const BADGE_STYLES: Record<BadgeVariant, string> = {
  neutral: 'border-surface-border bg-surface-muted text-brand-600',
  brand: 'border-brand-700 bg-brand-700 text-surface-canvas',
  accent: 'border-accent-500/40 bg-accent-50 text-accent-600',
  info: 'border-sky-700/25 bg-sky-50 text-sky-800',
  warning: 'border-amber-700/30 bg-amber-50 text-amber-900',
  success: 'border-emerald-700/30 bg-emerald-50 text-emerald-800',
  danger: 'border-rose-700/30 bg-rose-50 text-rose-800',
};

const DOT_COLORS: Record<BadgeVariant, string> = {
  neutral: 'bg-brand-500',
  brand: 'bg-surface-canvas',
  accent: 'bg-accent-500',
  info: 'bg-sky-600',
  warning: 'bg-amber-600',
  success: 'bg-emerald-600',
  danger: 'bg-rose-600',
};

export function Badge({
  variant = 'neutral',
  size = 'sm',
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border font-mono font-medium uppercase tracking-wide',
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs',
        BADGE_STYLES[variant],
        className,
      )}
      {...props}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn('h-1.5 w-1.5 shrink-0', DOT_COLORS[variant])}
        />
      ) : null}
      {children}
    </span>
  );
}
