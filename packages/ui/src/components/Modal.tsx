'use client';

import { X } from 'lucide-react';
import React, { useEffect } from 'react';
import { cn } from '../utils';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  mobileSheet?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

const MAX_WIDTH_MAP = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
  '2xl': 'sm:max-w-2xl',
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'lg',
  mobileSheet = true,
  children,
  footer,
  className,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4',
        mobileSheet ? 'items-end sm:items-center' : 'items-center p-4',
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          'flex w-full max-h-[92vh] flex-col overflow-hidden bg-white shadow-elevated ring-1 ring-black/5',
          mobileSheet ? 'rounded-t-3xl sm:rounded-3xl' : 'rounded-3xl',
          MAX_WIDTH_MAP[maxWidth],
          className,
        )}
      >
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-3 border-b border-surface-border px-5 py-4 shrink-0">
            <div className="min-w-0">
              {title ? (
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  {title}
                </h2>
              ) : null}
              {subtitle ? (
                <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-xl p-1.5 text-slate-400 transition hover:bg-surface-muted hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="border-t border-surface-border bg-surface-canvas px-5 py-3.5 shrink-0">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
