'use client';

import { Locale } from '@bozorlik/shared';
import React from 'react';
import { cn } from '../utils';

export interface LocaleSwitcherProps {
  locale: Locale;
  onChange: (next: Locale) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export function LocaleSwitcher({
  locale,
  onChange,
  size = 'sm',
  className,
}: LocaleSwitcherProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-surface-border bg-surface-muted p-0.5',
        className,
      )}
      role="group"
      aria-label="Language switcher"
    >
      {(['uz', 'ru'] as const).map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => onChange(code)}
            className={cn(
              'rounded-lg font-bold uppercase transition-all cursor-pointer',
              size === 'sm' ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs',
              active
                ? 'bg-white text-brand-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-800',
            )}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
