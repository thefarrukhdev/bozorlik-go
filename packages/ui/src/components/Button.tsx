'use client';

import { Loader2 } from 'lucide-react';
import React from 'react';
import { cn } from '../utils';

export type ButtonVariant =
  | 'primary'
  | 'emerald'
  | 'accent'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

// `primary` is ink on paper; `accent` (anor red) is the single emphasis colour
// and should mark at most one action per screen. `emerald` is a legacy alias of
// `primary` kept so existing call sites compile.
const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'border border-brand-700 bg-brand-700 text-surface-canvas hover:bg-brand-800 active:bg-brand-900',
  emerald:
    'border border-brand-700 bg-brand-700 text-surface-canvas hover:bg-brand-800 active:bg-brand-900',
  accent:
    'border border-accent-500 bg-accent-500 text-white hover:bg-accent-600 active:bg-accent-600',
  secondary:
    'border border-transparent bg-surface-muted text-brand-700 hover:bg-brand-100 active:bg-brand-200',
  outline:
    'border border-surface-border bg-surface-card text-brand-700 hover:border-brand-700 active:bg-surface-muted',
  ghost:
    'border border-transparent bg-transparent text-brand-600 hover:bg-surface-muted active:bg-brand-100',
  danger:
    'border border-rose-700 bg-rose-700 text-white hover:bg-rose-800 active:bg-rose-900',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-md gap-1.5',
  md: 'h-10 px-4 text-sm rounded-md gap-2',
  lg: 'h-11 px-5 text-sm rounded-md gap-2',
  xl: 'h-12 px-6 text-base rounded-md gap-2.5',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      fullWidth = false,
      className,
      children,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const isDisabled = Boolean(disabled || loading);
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={cn(
          'inline-flex cursor-pointer items-center justify-center font-semibold transition-colors duration-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:pointer-events-none disabled:opacity-50',
          VARIANT_STYLES[variant],
          SIZE_STYLES[size],
          fullWidth && 'w-full',
          className,
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        {children}
        {!loading && rightIcon ? (
          <span className="shrink-0">{rightIcon}</span>
        ) : null}
      </button>
    );
  },
);
Button.displayName = 'Button';
